/* ============ ИМЯ ИГРОКА, ПОМОЩЬ, ТАБЛИЦА ЛИДЕРОВ ============
   Всё, что не касается физики и рендера: конфиг, кука с именем, угловые
   панели (ПОМОЩЬ / РЕКОРДЫ) и разговор с Supabase по REST.

   Файл идёт ПОСЛЕДНИМ и закрывает IIFE. Он не нужен для запуска сцены,
   поэтому ничего в boot-блоке js5_loop его не ждёт; свои обработчики он
   навешивает сам в конце файла. Объявления функций из этого файла, наоборот,
   видны всем предыдущим файлам (hoisting), поэтому js4 может спокойно звать
   lbRecord() из addScore/saveBest, а js5 — lbMineBest() при старте захода. */

/* ---------------- конфиг ----------------
   __CFG_JSON__ заменяет сборщик: config/default.json → переменные окружения
   (S3D_SUPABASE_URL / S3D_SUPABASE_KEY) → config/local.json. Держим CFG как
   есть, а читаем через cfgGet с запасным значением: игра обязана работать,
   даже если в конфиге про таблицу лидеров вообще ничего нет. */
if (typeof CFG === 'undefined') CFG = {};
var LB_DEF = {
  enabled: true, url: '', anonKey: '',
  rpcTop: 'scores_top', rpcSubmit: 'scores_submit', rpcBest: 'scores_best',
  top: 25, timeoutMs: 6000, minSubmitMs: 4000, bestSyncMs: 15000,
  minScore: 50, maxScore: 20000000
};

/* ---------------- кука и localStorage ---------------- */
function cookieGet(name) {
  try {
    var parts = String(document.cookie || '').split(';'), i, kv;
    for (i = 0; i < parts.length; i++) {
      kv = parts[i].replace(/^\s+/, '');
      if (kv.indexOf(name + '=') === 0) return decodeURIComponent(kv.slice(name.length + 1).replace(/\+/g, ' '));
    }
  } catch (e) {}
  return '';
}
function cookieSet(name, value, days) {
  try {
    var d = new Date();
    d.setTime(d.getTime() + Math.max(1, days || 1) * 864e5);
    document.cookie = name + '=' + encodeURIComponent(value) +
      '; expires=' + d.toUTCString() + '; path=/; SameSite=Lax';
    return true;
  } catch (e) { return false; }
}

/* Имя идёт в DOM только через textContent, поэтому разметиться оно не может;
   всё же чистим его так же, как это делает база: табуляция и перевод строки
   становятся обычным пробелом (иначе слова склеиваются), прочие управляющие
   символы и невидимки вычищаются, дальше — белый список. Белый список обязан
   совпадать с классом в supabase/schema.sql:77 (`^[[:alpha:][:digit:] ._-]+$`):
   буква/цифра ЛЮБОГО алфавита (там POSIX [:alpha:], в UTF-8-базе это и
   кириллица) плюс пробел, точка, дефис и подчёркивание. Если клиент пропустит
   эмодзи или «ёлочку», база ответит `bad name: chars` и рекорд молча не уйдёт.
   \p{L}/\p{N} — ES2018: в движке без них компиляция падает, и тогда остаёмся
   на прежнем ASCII-наборе (эмодзи пропустит, но имя не испарится). Пробелы
   схлопнуты, длина порезана по лимиту конфига. */
var NAME_BAD = null;
try { NAME_BAD = new RegExp('[^\\p{L}\\p{N} ._\\-]', 'gu'); } catch (e) { NAME_BAD = null; }

function cleanName(s) {
  var min = cfgGet('player.minLen', 2), max = cfgGet('player.maxLen', 20);
  var t = String(s === null || s === undefined ? '' : s)
    .replace(/[\t\n\r\u000b\u000c\u0085\u2028\u2029]/g, ' ')
    .replace(/[\u0000-\u0008\u000e-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(NAME_BAD || /[!-,\/:-@\[-^`{-~]/g, '')
    .replace(/\s+/g, ' ').trim();
  if (t.length > max) t = t.slice(0, max).replace(/\s+$/, '');
  return t.length >= min ? t : '';
}

function playerName() { return S.name || String(cfgGet('player.fallback', 'АНОН')); }
function playerNameSet() { return !!S.name; }

function loadPlayerName() {
  var ck = String(cfgGet('player.cookie', 's3d_name')),
      ls = String(cfgGet('player.storeKey', 'scratch3d_name')), n = '';
  n = cleanName(cookieGet(ck));
  if (!n) { try { n = cleanName(localStorage.getItem(ls)); } catch (e) {} }
  return n;
}

/* Сохраняем и в куку (её видит сервер при следующем заходе), и в
   localStorage: куку могут вычищать приватные режимы, а имя игрока —
   единственное, что связывает рекорд с человеком. */
function setPlayerName(raw) {
  var n = cleanName(raw);
  if (!n) return '';
  S.name = n;
  cookieSet(String(cfgGet('player.cookie', 's3d_name')), n, cfgGet('player.cookieDays', 400));
  try { localStorage.setItem(String(cfgGet('player.storeKey', 'scratch3d_name')), n); } catch (e) {}
  var el = $('nameInput'); if (el && el.value !== n) el.value = n;
  var lb = $('lbName'); if (lb && lb.value !== n) lb.value = n;
  updateWhoHud();
  /* под новым именем прежний рекорд ещё не светился: сбрасываем и кэш
     «что знает база про это имя», и счётчик отправок, и оповещение захода.
     Сначала спрашиваем базу — и только если локальный рекорд выше того, что
     она знает, отвезём его (иначе телефон зря шлёт мелочь поверх большого
     результата с компьютера). */
  LB.sent = -1; LB.best = -1; LB.bestErr = ''; LB.bestTry = 0; LB.posted = 0;
  LB.rows = null; LB.rank = -1;
  S.recordPending = false; S.recordPrev = 0; S.newRecordShown = false;
  lbMineBest(function () { if (S.best > 0) lbRecord(); });
  if (uiOpenId() === 'lbScreen') lbFetch();
  return n;
}

function updateWhoHud() {
  var el = $('who');
  if (!el) return;
  var t = playerNameSet() ? ('ИГРОК: ' + S.name) : ('ИГРОК: ' + cfgGet('player.fallback', 'АНОН') + ' · ЗАДАЙ ИМЯ');
  if (el._t !== t) { el._t = t; el.textContent = t; }
  el.style.opacity = playerNameSet() ? '0.45' : '0.65';
  el.style.color = playerNameSet() ? '' : '#ffd97a';
}

/* стартовое поле: имя применяется при нажатии «НАЧАТЬ ЧЕСАТЬ» и по Enter */
function applyNameInput(quiet) {
  var el = $('nameInput');
  if (!el) return playerName();
  var n = cleanName(el.value);
  if (n && n !== S.name) {
    setPlayerName(n);
    if (!quiet) toast('ПРИВЕТ, ' + n.toUpperCase() + '!', 'имя сохранено в куке');
  } else if (!n && el.value.trim()) {
    el.value = S.name || '';
    toast('ИМЯ СЛИШКОМ КОРОТКОЕ', 'минимум ' + cfgGet('player.minLen', 2) + ' знака');
  }
  updateWhoHud();
  return playerName();
}

/* ---------------- угловые панели: ПОМОЩЬ и РЕКОРДЫ ----------------
   Панель — всегда одна: открыть вторую, не закрыв первую, нельзя. Пока
   панель открыта в игре, игру ставим на паузу (через обычную паузу: время
   и физика стоят, событие не «сгорает», пока читаешь правила). Меню паузы
   лежит под панелью: .overlay.panel имеет z-index выше. */
var UI_PANELS = ['helpScreen', 'lbScreen'];
function uiOpenId() {
  for (var i = 0; i < UI_PANELS.length; i++) {
    var el = $(UI_PANELS[i]);
    if (el && !el.classList.contains('hidden')) return UI_PANELS[i];
  }
  return '';
}
function closeUi(keepPause) {
  var was = uiOpenId();
  for (var i = 0; i < UI_PANELS.length; i++) {
    var el = $(UI_PANELS[i]);
    if (el) el.classList.add('hidden');
  }
  /* паузу сами не снимаем: игрок сам решает, когда возвращаться в игру */
  return was;
}
function openUi(id) {
  if (!$(id)) return '';
  closeUi(true);
  if (S.phase === 'play') pauseGame();
  $(id).classList.remove('hidden');
  if (id === 'lbScreen') {
    var el = $('lbName'); if (el) el.value = S.name || '';
    lbRender();
    lbFetch();
  }
  return id;
}

/* ---------------- таблица лидеров ----------------
   LB.sent   — сколько уже ушло в базу в этом заходе (хуже не шлём);
   LB.best   — сколько об ЭТОМ имени знает БАЗА (-1 = ещё не спрашивали). Это и
               есть точка сравнения для «новый рекорд или нет»: на телефоне
               localStorage пустой, а рекорд с компьютера живёт в таблице,
               поэтому игра меряет очки по базе, а не по пустому кэшу.
   LB.posted — сколько заявок отправили МЫ (не путать с «в базе это уже есть»);
   LB.bestBusy / bestTry / bestErr — состояние запроса личного рекорда. */
var LB = { rows: null, err: '', busy: 0, sent: -1, lastTry: 0, lastFetch: 0,
           want: null, timer: 0, rank: -1,
           best: -1, posted: 0, bestBusy: 0, bestTry: 0, bestErr: '' };

/* Ключ строки в базе: имя в нижнем регистре (так же, как его считает
   scores_submit в supabase/schema.sql). */
function lbKey(name) { return String(name || '').trim().toLowerCase(); }

function lbCfg() {
  var c = {}, src = (CFG.runtime && CFG.runtime.leaderboard) || CFG.leaderboard || {};
  for (var k in LB_DEF) c[k] = (src[k] === undefined || src[k] === null) ? LB_DEF[k] : src[k];
  c.url = String(c.url || '').replace(/\/+$/, '');
  c.anonKey = String(c.anonKey || '');
  return c;
}
/* Таблица считается подключенной, только если в конфиге есть адрес и ключ:
   иначе игра работает целиком локально и не долбит в пустоту. */
function lbConfigured() {
  var c = lbCfg();
  return !!c.enabled && /^https?:\/\//.test(c.url) && c.anonKey.length > 10;
}
function lbEnabled() { return !!lbCfg().enabled; }

/* Единая дверца в PostgREST: POST для RPC и GET для чтения строки. Заголовки
   одни и те же (apikey + Bearer), keepalive — чтобы заявка рекорда успела
   уйти, когда вкладку уже закрывают. Таймаут свой: без него висящий запрос
   держит за собой LB.busy и игра больше ничего не шлёт. */
function lbSend(method, path, body, done) {
  var c = lbCfg();
  if (!window.fetch) { done('браузер без fetch', null); return; }
  var settled = false, timer = null;
  function finish(err, data) {
    if (settled) return;
    settled = true;
    if (timer) { clearTimeout(timer); timer = null; }
    done(err, data);
  }
  timer = setTimeout(function () { finish('нет ответа', null); }, c.timeoutMs);
  try {
    var opt = { method: method,
      headers: { 'Content-Type': 'application/json', 'apikey': c.anonKey, 'Authorization': 'Bearer ' + c.anonKey },
      keepalive: true };
    if (body !== null && body !== undefined) opt.body = JSON.stringify(body);
    window.fetch(c.url + path, opt).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (t) { finish('ошибка ' + r.status + ' ' + String(t || '').slice(0, 90), null); });
      }
      return r.json().then(function (j) { finish(null, j); });
    })["catch"](function (e) { finish((e && e.message) || 'сеть недоступна', null); });
  } catch (e) { finish((e && e.message) || 'сеть недоступна', null); }
}
function lbRpc(name, body, done) { return lbSend('POST', '/rest/v1/rpc/' + name, body, done); }

/* Служебный флаг чит-панели (таблица settings) живёт в js5_loop.js — рядом с
   гейтом панели: bindCheat/cheatState вызываются ещё в js5, и переменная флага
   обязана быть объявлена ДО этого вызова, иначе cheatState падает на
   неинициализированной переменной и обрывает bindInput() (клавиатура игры
   отваливается целиком). Транспорт тот же: lbSend / lbCfg отсюда. */

/* ---------------- личный рекорд игрока (синхронизация кэша с базой) --------
   Локальный кэш (localStorage) привязан к браузеру: сыграл с телефона — и там
   рекорда нет, хотя в таблице он лежит. Значит сравнивать очки надо не с
   пустым кэшем, а с тем, что знает база. Основной путь — RPC scores_best;
   если в базе её ещё нет (не перезалили schema.sql — 404), читаем строку
   напрямую через PostgREST: политика RLS разрешает select всем. */
function applyRemoteBest(score, src) {
  var v = Math.floor(+score || 0);
  if (v > Math.max(LB.best, 0)) LB.best = v;
  if (v <= 0) { lbRenderNote(); return false; }
  /* в базе это уже есть → слать нечего: шлюз «хуже не шлём» считается и по
     sent, и по тому, что база подтвердила */
  if (v > LB.sent) LB.sent = v;
  var grew = v > S.best;
  if (grew) {
    /* кэш подтягивается к базе, а не наоборот. Флаг «побили старый рекорд»,
       выставленный от устаревшего локального значения, теперь неверен */
    if (S.recordPending && S.score <= v) S.recordPending = false;
    if (S.recordPrev < v) S.recordPrev = v;
    S.best = v;
    saveBestLocal();          // чтобы офлайн следующий заход стартовал с правды
    refreshBestHud();
  }
  lbRenderNote();
  if (uiOpenId() === 'lbScreen') lbRender();
  return grew;
}

function lbMineBest(done) {
  done = done || function () {};
  if (!lbConfigured() || !playerNameSet()) { done('имя не задано'); return false; }
  if (LB.bestBusy) { done('уже грузим'); return false; }
  var c = lbCfg();
  if (LB.best >= 0 && c.bestSyncMs > 0 && nowS() * 1000 - LB.bestTry < c.bestSyncMs) { done(null); return false; }
  LB.bestBusy = 1; LB.bestTry = nowS() * 1000; LB.bestErr = '';
  lbRpc(c.rpcBest, { p_player: playerName() }, function (err, data) {
    LB.bestBusy = 0;
    if (!err) {
      var row = (data && data.length) ? data[0] : null;
      if (!row) LB.best = Math.max(LB.best, 0);   // строки нет: база знает ноль
      applyRemoteBest(row ? row.score : 0, 'rpc');
      done(null);
      return;
    }
    /* 404 = RPC в базе нет (schema.sql не перезалили) → читаем строку напрямую */
    if (String(err).indexOf('404') < 0) { LB.bestErr = err; done(err); return; }
    lbSend('GET', '/rest/v1/scores?select=score,player&player_key=eq.' +
      encodeURIComponent(lbKey(playerName())) + '&limit=1', null, function (err2, data2) {
      if (err2) { LB.bestErr = err2; done(err2); return; }
      var row2 = (data2 && data2.length) ? data2[0] : null;
      if (!row2) LB.best = Math.max(LB.best, 0);
      applyRemoteBest(row2 ? row2.score : 0, 'rest');
      done(null);
    });
  });
  return true;
}

function lbFetch(done) {
  done = done || function () {};
  if (!lbEnabled()) { LB.rows = null; LB.err = 'выключено'; lbRender(); done(LB.err); return; }
  if (!lbConfigured()) { LB.rows = null; LB.err = 'не настроено'; lbRender(); done(LB.err); return; }
  if (LB.busy) { done(LB.err || 'уже грузим'); return; }
  if (LB.rows && nowS() - LB.lastFetch < 5) { lbRender(); done(null); return; }
  LB.busy = 1;
  lbRender();
  lbRpc(lbCfg().rpcTop, { p_limit: lbCfg().top }, function (err, data) {
    LB.busy = 0;
    LB.lastFetch = nowS();
    if (err) { LB.err = err; LB.rows = LB.rows || null; }
    else {
      LB.err = '';
      LB.rows = [];
      for (var i = 0; i < (data || []).length; i++) {
        var r = data[i];
        LB.rows.push({ p: String(r.player || '?'), s: Math.round(+r.score || 0) });
      }
      /* заодно подтягиваем личный рекорд из этой же выдачи: если игрок в
         списке, отдельный запрос за его значением не нужен */
      var mr = lbMine();
      if (mr > 0) { LB.bestTry = nowS() * 1000; applyRemoteBest(LB.rows[mr - 1].s, 'top'); }
    }
    lbRender();
    done(err);
  });
}

function lbMine() {
  if (!LB.rows) return -1;
  var me = String(playerName() || '').toLowerCase();
  for (var i = 0; i < LB.rows.length; i++) if (String(LB.rows[i].p).toLowerCase() === me) return i + 1;
  return -1;
}

function lbRender() {
  var body = $('lbBody'), note = $('lbNote'), c = lbCfg();
  if (!body) return;
  while (body.firstChild) body.removeChild(body.firstChild);
  var rows = LB.rows || [];
  var me = String(playerName() || '').toLowerCase();
  for (var i = 0; i < rows.length; i++) {
    var row = document.createElement('div');
    row.className = 'lbRow' + ((i < 3) ? ' top' : '') +
      (String(rows[i].p).toLowerCase() === me ? ' me' : '');
    var rk = document.createElement('span'); rk.className = 'rk'; rk.textContent = (i + 1) + '.';
    var pl = document.createElement('span'); pl.className = 'pl'; pl.textContent = rows[i].p;
    var sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = rows[i].s;
    row.appendChild(rk); row.appendChild(pl); row.appendChild(sc);
    body.appendChild(row);
  }
  lbRenderNote();
}

function lbRenderNote() {
  var note = $('lbNote');
  if (!note) return;
  var c = lbCfg(), t = [];
  if (!lbEnabled()) t.push('Таблица лидеров выключена настройкой игры.');
  else if (!lbConfigured()) t.push('Таблица ещё не подключена: в настройках игры не задан адрес сервера. Рекорд хранится только в этом браузере.');
  else if (LB.busy) t.push('Загружаю таблицу…');
  else if (LB.err) t.push('Таблица недоступна: ' + LB.err);
  if (LB.rows && LB.rows.length) {
    var mine = lbMine();
    t.push(mine > 0 ? ('Твоё место — ' + mine + ' из ' + LB.rows.length + '.')
                    : 'Тебя пока нет в первой ' + LB.rows.length + (' (твой рекорд: ' + S.best + ').'));
  } else if (lbConfigured() && !LB.busy && !LB.err) t.push('Таблица пока пуста — сыграй заход и рекорд появится сам.');
  /* «отправлено» и «в таблице уже лежит» — разные вещи: второе игра узнаёт из
     базы и на том устройстве, где ничего не отправляла */
  if (LB.posted > 0) t.push('Отправлено в таблицу: ' + LB.sent);
  else if (LB.best > 0) t.push('В таблице у тебя: ' + LB.best + '.');
  if (LB.bestErr) t.push('Личный рекорд не получен: ' + LB.bestErr);
  var s = t.join(' ');
  if (note._t !== s) { note._t = s; note.textContent = s; }
}

/* Отправка рекорда. Дёргается из js4: при новом личном рекорде (addScore) и
   в saveBest (пауза, рестарт, закрытие страницы). Пороги minScore/maxScore —
   те же, что проверяет база: нечего слать мусор. «Хуже не шлём» считается и по
   своим отправкам, и по тому, что база уже знает про это имя (LB.best): заявка
   с телефона на 300 очков поверх рекорда в 9000 не нужна вовсе. */
function lbSubmit(score, seconds, force) {
  if (!lbConfigured()) return false;
  var c = lbCfg();
  score = Math.floor(+score || 0); seconds = Math.floor(+seconds || 0);
  if (score < c.minScore || score > c.maxScore) return false;
  LB.want = { s: score, t: seconds, f: !!force };
  if (!force && score <= Math.max(LB.sent, LB.best)) { LB.want = null; return false; }
  var wait = LB.lastTry + c.minSubmitMs - nowS() * 1000;
  if (!force && LB.busy) return false;
  if (!force && wait > 0) {
    if (!LB.timer) LB.timer = setTimeout(function () { LB.timer = 0; lbFlushSubmit(); }, wait);
    return false;
  }
  return lbFlushSubmit();
}

function lbFlushSubmit() {
  var w = LB.want;
  LB.want = null;
  if (!w || !lbConfigured()) return false;
  if (!w.f && w.s <= Math.max(LB.sent, LB.best)) return false;
  LB.busy = 1;
  LB.lastTry = nowS() * 1000;
  lbRpc(lbCfg().rpcSubmit, { p_player: playerName(), p_score: w.s, p_seconds: w.t }, function (err, data) {
    LB.busy = 0;
    if (err) {
      LB.err = err;
      lbRenderNote();
      return;
    }
    LB.sent = Math.max(LB.sent, w.s);
    LB.best = Math.max(LB.best, w.s);   // база подтвердила: там теперь не меньше
    LB.posted++;
    LB.rank = data && data.rank ? Math.round(+data.rank) : -1;
    /* Тост только при явной просьбе (force). Обычная отправка идёт, пока счёт
       растёт, то есть каждые несколько секунд, и «РЕКОРД В ТАБЛИЦЕ» мелькал бы
       пеленой. Про сам рекорд говорит один тост от flushRecordToast (js4). */
    if (w.f) toast('РЕКОРД В ТАБЛИЦЕ', playerName() + ' · ' + w.s + (LB.rank > 0 ? ' · место ' + LB.rank : ''));
    LB.lastFetch = 0;
    if (uiOpenId() === 'lbScreen') lbFetch();
    else lbRenderNote();
  });
  return true;
}

/* Единственная точка, откуда игра говорит «у меня новый рекорд»: её зовёт
   js4 из addScore и из saveBest. Дальше решает таблица — пороги, пауза
   между заявками и наличие базы. Порог СРАВНЕНИЯ — не локальный кэш, а то,
   что уже лежит в базе: иначе на новом устройстве каждая сотня очков
   считалась бы новым рекордом. */
function lbRecord() {
  if (!lbConfigured()) return false;
  if (S.best <= Math.max(LB.sent, LB.best)) return false;
  return lbSubmit(S.best, S.playTime);
}

/* ---------------- привязка ---------------- */
function bindMetaUi() {
  var h = $('helpBtn'), l = $('lbBtn');
  if (h) h.addEventListener('click', function () { openUi('helpScreen'); });
  if (l) l.addEventListener('click', function () { openUi('lbScreen'); });
  [['helpClose', 'helpScreen'], ['lbClose', 'lbScreen']].forEach(function (pr) {
    var b = $(pr[0]);
    if (b) b.addEventListener('click', function () { closeUi(); });
  });
  /* клик по тёмному фону панели (не по содержимому) тоже закрывает */
  UI_PANELS.forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener('pointerdown', function (e) { if (e.target === el) closeUi(); });
  });
  var rn = $('lbNameBtn');
  if (rn) rn.addEventListener('click', function () {
    var el = $('lbName');
    var n = setPlayerName(el ? el.value : '');
    if (!n) { if (el) el.value = S.name || ''; toast('ИМЯ СЛИШКОМ КОРОТКОЕ', 'минимум ' + cfgGet('player.minLen', 2) + ' знака'); }
    else toast('ИМЯ ОБНОВЛЕНО', n);
  });
  var rf = $('lbRefreshBtn');
  if (rf) rf.addEventListener('click', function () { LB.lastFetch = 0; lbFetch(); });
  var ni = $('nameInput');
  if (ni) {
    ni.value = S.name || '';
    ni.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.stopPropagation(); applyNameInput(); if (S.phase === 'start') startGame(); }
      /* буквы из поля старта не должны попадать в буфер кодового слова */
      e.stopPropagation();
    });
  }
  var ln = $('lbName'); if (ln) { ln.value = S.name || ''; ln.addEventListener('keydown', function (e) { e.stopPropagation(); }); }
}

/* ---------------- старт этого модуля ----------------
   Имя поднимаем из куки ДО первого кадра, чтобы «ИГРОК: …» в HUD и поле
   старта были заполнены сразу. Таблицу грузим только если база подключена. */
try {
  S.name = loadPlayerName();
} catch (e) { S.name = ''; }
updateWhoHud();
bindMetaUi();
if (lbEnabled() && lbConfigured()) {
  /* первую загрузку не делаем молча: игрок может вообще не открыть РЕКОРДЫ */
  LB.sent = -1;
  /* личный рекорд спрашиваем СРАЗУ, до первого начисленного очка: на другом
     устройстве localStorage пустой, и без значения из базы игра звала бы
     «новым рекордом» любую мелочь. Панель РЕКОРДЫ для этого открывать не
     нужно — сравнение должно работать, даже если игрок её не видит. */
  if (playerNameSet()) lbMineBest();
}
lbRenderNote();

})();
