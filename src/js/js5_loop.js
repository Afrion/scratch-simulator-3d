/* ---------------- UI ---------------- */
var elFrost = $('frost');
/* Изморозь по краям экрана. «Холодно» должно читаться не только по объекту:
   лёгкий сизый холод по краям кадра и по верхней части — тот же сигнал,
   что иней на стекле. Непрозрачность управляется степенью холода. */
function setFrost(c) {
  if (!elFrost) return;
  var v = Math.round(clamp(c, 0, 1) * 100) / 100;
  if (elFrost._v === v) return;
  elFrost._v = v;
  elFrost.style.opacity = v.toFixed(2);
}

function fmtTime(sec) {
  var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}
/* Красная виньетка «перегрева» по краям кадра. Непрозрачность ведёт копилка
   перегрева (0..5 с), на пике — 0.4, как просили. */
var elOver = $('overheat');
function setVignette(v) {
  if (!elOver) return;
  var k = Math.round(clamp(v, 0, 1) * 100) / 100;
  if (elOver._v === k) return;
  elOver._v = k;
  elOver.style.opacity = k.toFixed(2);
}
/* «Zzz» спящей мошонки — DOM-частицы: их не надо вписывать в лимит P_MAX
   трёхмерной системы, и они честно выглядят как буквы, а не как точки. */
var elZzz = $('zzz');
function spawnZzz() {
  if (!elZzz) return;
  while (elZzz.children.length > 7) elZzz.removeChild(elZzz.firstChild);
  var s = document.createElement('span');
  s.className = 'zzz-particle';
  s.textContent = ['Z', 'z', 'Z'][Math.random() * 3 | 0];
  s.style.left = (46 + Math.random() * 10).toFixed(1) + 'vw';
  s.style.animationDuration = (2.6 + Math.random() * 1.4).toFixed(2) + 's';
  s.style.fontSize = (20 + Math.random() * 22).toFixed(0) + 'px';
  elZzz.appendChild(s);
  setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 4200);
}
/* Конфетти кодового слова — тоже DOM: у трёхмерной системы частиц один
   цвет на всех, а здесь нужны разноцветные клочки. */
var CONF_COLORS = ['#ff5f6d', '#ffd35c', '#43e08a', '#4fb8ff', '#c67cff', '#ff8a3d'];
function confettiBurst() {
  var box = $('confetti');
  if (!box) return;
  for (var i = 0; i < 36; i++) {
    var s = document.createElement('i');
    s.className = 'confetti';
    s.style.left = '50%';
    s.style.top = '46%';
    s.style.background = CONF_COLORS[i % CONF_COLORS.length];
    s.style.setProperty('--dx', (Math.random() * 2 - 1).toFixed(2));
    s.style.setProperty('--dy', (0.4 + Math.random() * 1.4).toFixed(2));
    s.style.setProperty('--rz', (Math.random() * 720 - 360).toFixed(0) + 'deg');
    s.style.animationDuration = (1.1 + Math.random() * 0.9).toFixed(2) + 's';
    box.appendChild(s);
    (function (el) { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2200); })(s);
  }
}

/* Конфетти ОТ РАМКИ БАННЕРА — для самого редкого события (rar 4). Клочки
   вылетают из левого и правого краёв рамки в стороны, вверх и вниз, а не
   из центра экрана, как у кодового слова: источник свечения — сама рамка. */
function bannerConfetti() {
  var box = $('confetti');
  if (!box || !elBanner) return;
  var r = elBanner.getBoundingClientRect();
  if (!r.width) return;
  for (var i = 0; i < 34; i++) {
    var s = document.createElement('i');
    s.className = 'confetti bnr';
    var left = (i % 2 === 0);
    s.style.left = ((left ? r.left : r.right) - 4).toFixed(0) + 'px';
    s.style.top = (r.top + 2 + Math.random() * Math.max(10, r.height)).toFixed(0) + 'px';
    s.style.background = CONF_COLORS[i % CONF_COLORS.length];
    var dir = left ? -1 : 1;
    s.style.setProperty('--dx', (dir * (0.18 + Math.random() * 0.95)).toFixed(2));
    s.style.setProperty('--dy', (Math.random() * 1.5 - 0.35).toFixed(2));
    s.style.setProperty('--rz', (Math.random() * 720 - 360).toFixed(0) + 'deg');
    s.style.animationDuration = (1.0 + Math.random() * 0.9).toFixed(2) + 's';
    box.appendChild(s);
    (function (el) { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2200); })(s);
  }
}

function fmtMult(v) {
  var r = Math.round(v * 10) / 10;
  return (r % 1 === 0 ? String(r) : r.toFixed(1));
}
function eventStatus() {
  var k = S.eventName;
  if (!k || !EVENT_INFO[k]) return null;
  /* множитель печатаем ЖИВОЙ (S.eventMult), а не из EVENT_INFO: у
     «ледяного ветра» он каждый виток чесания становится глубже */
  var mx = fmtMult(S.eventMult);
  if (k === 'gold') return S.goldTouch === 1 ? 'ЗОЛОТОЕ ЯИЧКО · ЧЕШИ ПО НЕМУ'
    : (S.goldTouch === 0 ? 'МИМО ЗОЛОТОГО · ОЧКИ НЕ ИДУТ' : 'ЗОЛОТОЕ ЯИЧКО · x' + mx);
  if (k === 'ice') return 'ХОЛОДНО · МИНУС x' + fmtMult(Math.abs(S.eventMult));
  if (k === 'igor') return 'ИГОРЬ · ДЖИНСА СКОЛЬЗИТ ПЛОХО · x' + mx;
  if (k === 'mex') return 'МЕКСИКАНЕЦ · МАРЬЯЧИ · x' + mx;
  if (k === 'quake') return 'ЗЕМЛЕТРЯСЕНИЕ · ТРЯСЁТ · x' + mx;
  if (k === 'jew') return 'ЮВЕЛИР · БРИЛЛИАНТ · x' + mx;
  return null;
}
function updateUI() {
  elScore.textContent = S.score;
  /* цифры загораются красным, когда «ледяной ветер» снимает очки, и
     пульсируют при перегреве — оба сигнала читаются боковым зрением */
  var neg = S.negFlash > 0.01;
  if (neg !== elScore._neg) { elScore._neg = neg; elScore.classList.toggle('neg', neg); }
  var hot = S.overheated;
  if (hot !== elScore._hot) { elScore._hot = hot; elScore.classList.toggle('hot', hot); }
  var evMult = S.eventName ? S.eventMult : 1;
  var total = S.combo * evMult * bonusMult();
  elMult.textContent = 'x' + fmtMult(total);
  elMult.style.color = (total < 0 ? '#8fe4ff' : MULT_COLORS[S.comboTier]);
  elTimer.textContent = fmtTime(S.playTime);
  elBest.textContent = 'РЕКОРД: ' + S.best;
  /* «золотое яичко»: пока событие идёт, подсказываем, куда ставить палец —
     без неё игрок видит тишину в очках и думает, что игра сломалась */
  var gt = S.goldTouch, st = eventStatus();
  if (!st) {
    st = S.sleeping ? 'МОШОНКА СПИТ · РАЗБУДИ'
      : (S.bonus > 1 && nowS() < S.bonusUntil ? 'БОНУС ' + S.bonusLabel
        : (S.cold > 0.30 ? 'ХОЛОДНО · МОШОНКА СЖАЛАСЬ'
          : (S.over ? 'ЧЕШЕМ!' : 'ЦЕЛЬСЯ ПО МОШОНКЕ')));
  }
  elStatus.textContent = st;
  elStatus.style.color = gt >= 0 ? (gt === 1 ? '#ffe9a8' : '#ffd35c')
    : (S.eventName === 'ice' || S.cold > 0.30 ? '#a8dcff' : (S.eventName ? '#ffc9a8' : ''));
  elStatus.style.opacity = (S.over || gt >= 0 || S.eventName) ? '0.9' : '0.5';
  setVignette(S.overheated ? Math.min(0.4, 0.12 + S.overheat * 0.06) : S.overheat * 0.05);
  updateWhoHud();            // «ИГРОК: …» под рекордом — функция из js6_meta
  if (chOpen) cheatState();          // панель проверки обновляется тем же тактом
}

/* Рекорд в двух местах сразу: счётчик в HUD и строчка на стартовом экране.
   Нужна, когда значение прилетело из таблицы лидеров (js6) — стартовый экран
   к тому моменту уже нарисован, и без этого на нём висел бы устаревший ноль. */
function refreshBestHud() {
  if (elBest) elBest.textContent = 'РЕКОРД: ' + S.best;
  if (elStartBest) elStartBest.textContent = 'ЛУЧШИЙ РЕЗУЛЬТАТ: ' + S.best;
}

/* ---------------- PAUSE / RESTART ---------------- */
function setMuted(m) {
  AU.muted = m;
  if (AU.master) { try { AU.master.gain.value = m ? 0 : 0.55; } catch (e) {} }
  var label = 'ЗВУК: ' + (m ? 'ВЫКЛ' : 'ВКЛ');
  $('muteBtn').textContent = label;
  $('muteBtn2').textContent = label;
}
function toggleMute() { audioInit(); audioResume(); setMuted(!AU.muted); }

function pauseGame() {
  if (S.phase !== 'play') return;
  S.phase = 'pause';
  rubStop();
  /* рекорд сообщаем до того, как покажем статистику паузы: игрок мог выйти
     из чесания прямо в паузу, и тост он тогда не увидел бы вовсе */
  flushRecordToast(true);
  /* имя вставляем через textContent: имя игрока приходит из куки и может
     содержать что угодно, разметка из него строить нельзя */
  $('pauseStats').innerHTML = 'Игрок: <b id="pauseWho"></b> &nbsp;·&nbsp; Очки: <b>' + S.score +
    '</b> &nbsp;·&nbsp; Время: <b>' + fmtTime(S.playTime) +
    '</b> &nbsp;·&nbsp; Рекорд: <b>' + S.best + '</b>';
  var pw = $('pauseWho'); if (pw) pw.textContent = playerName();
  $('pauseMenu').classList.remove('hidden');
  saveBest();
}
function resumeGame() {
  if (S.phase !== 'pause') return;
  $('pauseMenu').classList.add('hidden');
  closeUi();            // помощь/рекорды, из-за которых игра встала, убираем
  S.phase = 'play';
  audioResume();
}
function restartGame() {
  saveBest();
  /* тост о побитом рекорде — ДО обнуления счёта: иначе игрок, который ушёл
     из захода прямо в «НОВЫЙ ЗАХОД», про него вообще не узнает */
  flushRecordToast(true);
  rubStop(); snoreStop(); mariachiStop(); jewStop();
  S.score = 0; S.combo = 1; S.comboTier = 0; S.fastTime = 0;
  S.playTime = 0; S.nextEventAt = S.playTime + rand(30, 60);
  S.ach = {}; S.newRecordShown = false;
  S.recordPending = false; S.recordPrev = 0;
  endEvent();
  S.quake = 0; S.squeeze = 0; S.goldAmount = 0; S.goldIndex = -1; S.iceStand = 0; S.iceTarget = 0;
  S.goldTouch = -1;
  S.cold = 0;
  /* всё, что накопилось за заход: достижения событий, пасхалки, джинса,
     сомбреро, роспись под маракасы, бонусы, тряска */
  S.goldScore = 0; S.eventsSurvived = 0; S.x5time = 0;
  S.denim = 0; S.sombrero = 0; S.salsa = 0; S.maraca = 0;
  S.gem = 0; S.gemFlare = 0; S.flareT = 0; S.flareHit = 0; S.iceBurn = 0;
  /* костюм и форма новых событий: ушанка/бутылки, бандана/тёмная кожа/рост,
     конусная шляпа/сдувание/седина щетины. Не снятые предметы пережили бы рестарт. */
  S.ushanka = 0; S.vodka = 0; S.bandana = 0; S.negSkin = 0; S.negGrow = 0;
  S.coneHat = 0; S.chnShrink = 0; S.chnGray = 0;
  S.tapHistory.length = 0; S.tapCool = 0;
  S.idleTime = 0; S.sleeping = false; S.keyBuf = '';
  S.overheat = 0; S.overheated = false;
  S.sideAvg = 0; S.sideTime = 0; S.sideLean = 0; S.sideLeanNow = 0;
  S.bonus = 1; S.bonusUntil = 0; S.bonusLabel = '';
  S.shake = 0; S.negFlash = 0; S.pointerT = nowS();
  setGoldLook(0, -1); setColdFx(0); setDenimFx(0); setSombreroLook(0, 0); setMaracaLook(0);
  setGemLook(0, 0);
  setUshankaLook(0, 0); setBandanaLook(0, 0); setConeLook(0, 0);
  setVodkaLook(0); setBalalaikaLook(0, 0);
  voiceStopAll();          // длинная дорожка события не должна пережить рестарт
  applyHairView();         // и крашеная щетина (изморозь, деним, седина)
  group.rotation.z = 0;
  if (elOver) { elOver._v = -1; elOver.style.opacity = '0'; }
  if (elZzz) elZzz.innerHTML = '';
  var cb = $('confetti'); if (cb) cb.innerHTML = '';
  elScore.classList.remove('neg'); elScore.classList.remove('hot');
  elScore._neg = elScore._hot = false;
  if (coldLight) coldLight.intensity = 0;
  if (mistData) { mistData.life.fill(0); for (var mi = 0; mi < M_MAX; mi++) mistData.arr[mi * 3 + 1] = -1000; }
  if (typeof setFrost === 'function') setFrost(0);
  wobReset();
  if (irrit) irrit.fill(0);
  if (partData) { partData.life.fill(0); for (var i = 0; i < P_MAX; i++) partData.arr[i * 3 + 1] = -1000; }
  scratchAccum = 0; lastX = lastY = null;
  colorDirty = true;
  $('pauseMenu').classList.add('hidden');
  S.phase = 'play';
  updateUI();
  toast('НОВЫЙ ЗАХОД', 'чешем дальше');
}
function startGame() {
  /* имя из стартового поля уходит в куку (и в localStorage) до первого
     начисленного очка: иначе первый рекорд некому приписать */
  applyNameInput();
  closeUi();
  audioInit(); audioResume();
  $('startScreen').classList.add('hidden');
  S.phase = 'play';
  S.nextEventAt = S.playTime + rand(25, 45);
  S.bestSaved = S.best;
  /* личный рекорд подтягиваем из таблицы: на другом устройстве localStorage
     пустой, и без этого игра меряла бы очки с нуля и объявляла рекордом
     что угодно, пока в базе лежит вдесятеро больше */
  lbMineBest();
  updateUI();
}

/* ---------------- СЛУЖЕБНЫЙ ФЛАГ В SUPABASE (переключатель панели) ---------
   Статическая страница не видит переменных GitHub: они существуют только в
   момент шага Actions. Поэтому переключатель чита лежит там, куда игра и так
   ходит, — в Supabase, одна строка таблицы settings (supabase/schema.sql).
   Флаг читается В МОМЕНТ набора c-h-e-a-t, значит его смена в Supabase Studio
   действует на уже открытой странице: без перезагрузки, без пересборки и без
   нового релиза.

   anon имеет только select (права на insert/update/delete отозваны в схеме),
   так что из браузера флаг не переключить. Адрес и ключ — те же, что у таблицы
   лидеров (lbCfg/lbSend в js6_meta.js): если их нет, панель решается только по
   артефакту, а запросов к базе нет вовсе.

   Объявлено ИМЕННО ЗДЕСЬ, до панели: bindCheat → cheatState вызываются внутри
   js5, и переменная флага обязана быть инициализирована к этому моменту —
   иначе cheatState падает на неинициализированной CF и обрывает bindInput():
   клавиатура игры (Esc, m, кодовое слово, сама панель) отваливается целиком. */
var CF = { val: null, err: '', at: -1e9, busy: 0 };

function cfCfg() {
  var d = (CFG.runtime && CFG.runtime.debug) || {};
  return { table: String(d.cheatTable || 'settings'),
           id: String(d.cheatFlagId || 'cheat_enabled'),
           syncMs: (typeof d.cheatSyncMs === 'number' ? d.cheatSyncMs : 2000),
           timeoutMs: lbCfg().timeoutMs };
}
/* Флаг имеет смысл читать, только если база подключена: те же адрес и anon-ключ,
   что у таблицы лидеров. */
function cfConfigured() { return lbConfigured(); }

/* Значение строки → true / false / null. PostgREST отдаёт колонку boolean как
   JSON true/false, но если колонку поменяли на text, прилетит 'true'. null =
   значение НЕ прочитано: строки нет, база недоступна или в строке мусор —
   тогда решает то, что зашито в артефакт. */
function cfParse(v) {
  if (v === true || v === 1 || v === '1') return true;
  if (v === false || v === 0 || v === '0') return false;
  var s = String(v === null || v === undefined ? '' : v).trim().toLowerCase();
  if (s === 'true' || s === 'yes' || s === 'on') return true;
  if (s === 'false' || s === 'no' || s === 'off') return false;
  return null;
}

/* Один GET по строке флага. force=true — «дай текущее значение сейчас» (именно
   так зовёт набор c-h-e-a-t); без force действует короткий кэш, чтобы частые
   клавиши не долбили в базу. done(err, val), val = true/false/null. */
function cfLoad(force, done) {
  done = done || function () {};
  if (!cfConfigured()) { CF.val = null; CF.err = 'база не подключена'; done(CF.err, null); return false; }
  var c = cfCfg();
  if (!force && CF.val !== null && nowS() * 1000 - CF.at < c.syncMs) { done(null, CF.val); return false; }
  if (CF.busy) { done('уже грузим', CF.val); return false; }
  CF.busy = 1; CF.at = nowS() * 1000; CF.err = '';
  lbSend('GET', '/rest/v1/' + c.table + '?select=value&id=eq.' + encodeURIComponent(c.id) + '&limit=1',
    null, function (err, data) {
      CF.busy = 0;
      if (err) { CF.val = null; CF.err = err; done(err, null); return; }
      var row = (data && data.length) ? data[0] : null;
      CF.val = row ? cfParse(row.value) : null;
      if (CF.val === null) CF.err = row ? 'значение строки не распознано' : 'строки ' + c.id + ' нет';
      done(null, CF.val);
    });
  return true;
}

/* ---------------- ПАНЕЛЬ ПРОВЕРКИ ----------------
   Служебная панель: включает любое событие и любую пасхалку по нажатию,
   чтобы проверять их по одному, а не ждать, пока выпадет случай. Открывается
   последовательностью клавиш c-h-e-a-t; читаются ФИЗИЧЕСКИЕ коды (e.code),
   поэтому раскладка (русская, немецкая, Dvorak) не важна — важны места
   на клавиатуре. */
var CH_SEQ = ['KeyC', 'KeyH', 'KeyE', 'KeyA', 'KeyT'];
/* Запасной путь для браузеров без e.code: буква клавиши -> ФИЗИЧЕСКИЙ код.
   Латинь — прямая, кириллица — по русской раскладке тех же клавиш
   (KeyC='с', KeyH='р', KeyE='у', KeyA='ф', KeyT='е'), чтобы комбинация
   работала и там, где раскладка меняет только букву. */
var CH_FALLBACK = { c: 'KeyC', h: 'KeyH', e: 'KeyE', a: 'KeyA', t: 'KeyT',
                    'с': 'KeyC', 'р': 'KeyH', 'у': 'KeyE', 'ф': 'KeyA', 'е': 'KeyT' };
var chBuf = [], chOpen = false, chLast = 0;

/* Чит-панель — инструмент разработки, а не фича: она даёт +1000 очков и
   форсирует события, а очки уходят в общую таблицу лидеров. Поэтому панель
   включается ТОЛЬКО если конфиг разрешил (runtime.debug.cheatPanel):
   в config/default.json стоит false; перебить его может переменная окружения
   CHEAT_ENABLED — её читают tools/build.js (зашивает режим в артефакт) и
   tools/serve.js (подменяет в отдаваемой странице без пересборки), см.
   tools/cheat-env.js. Значение читается ЗАНОВО на каждой клавише секрета,
   а не один раз на старте страницы.

   cheatEnabled — это ПРАВО страницы: на Pages оно true только у cheat.html, в
   index.html всегда false (гарды ci.yml и release.yml). Открывать панель прямо
   сейчас разрешает ЕЩЁ и текущий флаг в Supabase — строка settings/cheat_enabled
   (cfLoad в js6_meta.js), которую игра читает в момент набора c-h-e-a-t. Поэтому
   переключить чит можно одним кликом в Supabase Studio: без перезагрузки
   страницы, без пересборки и без нового релиза. Страница без права на чит флаг
   не запрашивает вовсе — у обычного игрока сетевого запроса нет. */
function cheatEnabled() { return cfgGet('debug.cheatPanel', false) === true; }

/* Решение «панель сейчас можно»: право страницы И флаг. null = флаг не прочитан
   (строки нет / база недоступна) → решает артефакт, ровно как до появления флага. */
function cheatAllowed(val) {
  if (!cheatEnabled()) return false;
  return (val === null || val === undefined) ? true : (val === true);
}

function cheatShow(on) {
  if (!cheatEnabled()) return false;
  var panel = $('cheat');
  if (!panel) return;
  chOpen = !!on;
  chBuf.length = 0;
  if (chOpen) {
    if (S.phase === 'start') startGame();
    else if (S.phase === 'pause') resumeGame();
    panel.classList.remove('hidden');
    cheatState();
  } else {
    panel.classList.add('hidden');
  }
}
/* Возвращает true, если комбинация только что сложилась. */
function cheatFeed(e) {
  if (!cheatEnabled()) return false;
  if (e.ctrlKey || e.metaKey || e.altKey) { chBuf.length = 0; return false; }
  var T = nowS();
  if (T - chLast > 2.5) chBuf.length = 0;       // длинная пауза — начинаем сначала
  chLast = T;
  var code = e.code || CH_FALLBACK[(e.key || '').toLowerCase()] || '';
  var want = CH_SEQ[chBuf.length];
  if (code === want) {
    chBuf.push(code);
    if (chBuf.length === CH_SEQ.length) { chBuf.length = 0; return true; }
  } else {
    chBuf.length = 0;
    if (code === CH_SEQ[0]) chBuf.push(code);    // «c» может начинать новую попытку
  }
  return false;
}
function cheatState() {
  var st = $('cheatState');
  if (!st) return;
  st.textContent = 'событие: ' + (S.eventName || 'нет') +
    ' · множитель x' + fmtMult(S.eventMult) +
    ' ·combo x' + S.combo +
    ' · очки ' + S.score +
    ' · холод ' + S.cold.toFixed(2) + ' · джинс ' + S.denim.toFixed(2) +
    ' · камень ' + S.gem.toFixed(2) + ' · минус ' + S.iceBurn.toFixed(1) +
    ' · чит-флаг: ' + (CF.val === true ? 'on' : (CF.val === false ? 'off' : '—'));
}
/* Набор c-h-e-a-t сложился: решение принимается по ТЕКУЩЕМУ флагу в Supabase,
   поэтому флаг, поменянный минуту назад, действует уже на этом нажатии.
   Запрошенное значение печатается в cheatState и, при отказе, в тосте — иначе
   «панель не открылась» выглядит как сломанная клавиатура. */
function cheatPress() {
  if (!cheatEnabled()) return;                       // страница без права на чит: ни запроса, ни панели
  if (!cfConfigured()) { cheatShow(!chOpen); return; }  // базы нет → решает зашитое в артефакт значение
  cfLoad(true, function (err, val) {
    if (!cheatAllowed(val)) {
      if (chOpen) cheatShow(false);
      cheatState();                  // строка состояния обязана показывать текущий флаг, а не последний открытый кадр
      toast('служебная панель выключена', CF.err || 'флаг cheat_enabled = false');
      return;
    }
    cheatShow(!chOpen);
  });
}
function bindCheat() {
  if (!cheatEnabled()) return;
  var panel = $('cheat');
  if (!panel) return;
  var boxEv = $('cheatEvents'), boxEg = $('cheatEggs'), boxMs = $('cheatMisc');
  function mk(box, label, fn) {
    var b = document.createElement('button');
    b.className = 'cbtn';
    b.textContent = label;
    b.addEventListener('click', function () { fn(); cheatState(); });
    box.appendChild(b);
  }
  /* имена событий — обычные, множитель в подписи, чтобы сразу видеть,
     что за сила у события на экране */
  var NAMES = { mex: 'Мексиканец', igor: 'Игорь', gold: 'Золото', ice: 'Лёд',
                quake: 'Землетрясение', jew: 'Ювелир' };
  for (var k in EVENT_INFO) {
    (function (kind) {
      mk(boxEv, (NAMES[kind] || kind) + ' x' + fmtMult(EVENT_INFO[kind].mult), function () {
        endEvent();
        startEvent(kind);
      });
    })(k);
  }
  mk(boxEv, 'стоп событие', endEvent);
  mk(boxEg, 'Сверхзуд', triggerSuperItch);
  mk(boxEg, 'уснуть', triggerSleep);
  mk(boxEg, 'разбудить', wakeUp);
  mk(boxEg, 'кодовое слово', wordEgg);
  mk(boxEg, 'перегрев', triggerOverheat);
  mk(boxEg, 'сбросить перегрев', releaseOverheat);
  mk(boxEg, 'удобно под руку', function () { triggerSide(1); });
  mk(boxMs, '+1000 очков', function () { addScore(1000, 2); });
  mk(boxMs, 'комбо x5', function () { S.combo = 5; S.comboTier = 3; S.fastTime = 5; colorDirty = true; });
  mk(boxMs, 'лёд: минус в пол', function () { S.iceBurn = ICE_CAP; if (S.eventName === 'ice') S.eventMult = -ICE_CAP; });
  mk(boxMs, 'холод в пол', function () { S.iceTarget = 1; S.iceStand = 1; S.cold = 1; colorDirty = true; });
  mk(boxMs, 'греть', function () { S.iceTarget = 0; S.iceStand = 0; });
  mk(boxMs, 'заново', restartGame);
  mk(boxMs, 'звук', toggleMute);
  $('cheatClose').addEventListener('click', function () { cheatShow(false); });
  cheatState();
}

/* ---------------- INPUT ---------------- */
function bindInput() {
  bindCheat();
  var dom = renderer.domElement;
  /* страховка для Web Audio: контекст стартует «приостановленным», если первый
     клик пришёлся не на кнопку «Начать» (клавиша, тач, клик мимо) */
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function () { audioInit(); audioResume(); }, { passive: true, once: true });
  });
  dom.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    scratchMove(e.clientX, e.clientY, false);
  }, { passive: true });
  dom.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch') return;
    lastX = lastY = null;
    scratchMove(e.clientX, e.clientY, false);
    /* «Сверхзуд» слушает именно нажатия: 5 тычков в одно место за 1.5 с */
    registerTap(e.clientX, e.clientY);
  }, { passive: true });
  dom.addEventListener('pointerleave', function () { S.over = false; lastX = lastY = null; });

  // touch -> те же координаты, что и у мыши
  dom.addEventListener('touchstart', function (e) {
    var t = e.touches[0]; if (!t) return;
    lastX = lastY = null;
    scratchMove(t.clientX, t.clientY, true);
    registerTap(t.clientX, t.clientY);
  }, { passive: true });
  dom.addEventListener('touchmove', function (e) {
    var t = e.touches[0]; if (!t) return;
    scratchMove(t.clientX, t.clientY, true);
  }, { passive: true });
  dom.addEventListener('touchend', function () { S.over = false; lastX = lastY = null; }, { passive: true });
  dom.addEventListener('touchcancel', function () { S.over = false; lastX = lastY = null; }, { passive: true });

  window.addEventListener('keydown', function (e) {
    /* пока курсор в поле ввода (имя игрока), клавиши принадлежат полю:
       иначе набор имени открыл бы служебную панель и набрал бы кодовое слово */
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (cheatFeed(e)) { cheatPress(); return; }
    if (e.key === 'Escape') {
      /* Esc сначала закрывает панель помощи/рекордов, и только потом игру */
      if (uiOpenId()) closeUi();
      else if (chOpen) cheatShow(false);
      else if (S.phase === 'play') pauseGame();
      else if (S.phase === 'pause') resumeGame();
    } else if (e.key === 'm' || e.key === 'M' || e.key === 'ь' || e.key === 'Ь') toggleMute();
    /* кодовое слово пасхалки: печатаем прямо в игре, раскладка любая.
       Модификаторы и служебные клавиши в буфер не попадают. */
    if (S.phase === 'play' && !e.ctrlKey && !e.metaKey && !e.altKey &&
        e.key && e.key.length === 1) feedKeyBuffer(e.key.toLowerCase());
  });

  $('startBtn').addEventListener('click', startGame);
  $('resumeBtn').addEventListener('click', resumeGame);
  $('restartBtn').addEventListener('click', restartGame);
  $('muteBtn').addEventListener('click', toggleMute);
  $('muteBtn2').addEventListener('click', toggleMute);

  window.addEventListener('resize', function () {
    W = window.innerWidth; H = window.innerHeight;
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    renderer.setSize(W, H);
  });
  window.addEventListener('blur', function () { if (S.phase === 'play') pauseGame(); });
  window.addEventListener('pagehide', saveBest);
  window.addEventListener('beforeunload', saveBest);
  document.addEventListener('visibilitychange', function () { if (document.hidden && S.phase === 'play') pauseGame(); });
  dom.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    fatal('Контекст WebGL потерян.<br>Обнови страницу (F5).');
  });
}

/* ---------------- LOOP ---------------- */
var clock = new THREE.Clock();
var errorCount = 0;
var coldShown = 0;                 // последнее применённое значение холода
var zzzAcc = 0;                    // таймер «Zzz» спящей мошонки

/* Волосы красятся от всех состояний сразу (холод и седина «Китайца» — цвет
   материала, деним/камень/бумага — четвёртым аргументом-гейтом, золото — по
   экземплярам); функцию квантует перекрас сама. Одна функция, потому что её
   же зовёт и инжект через хук hairUpd, а не копия вызова из animate. */
function applyHairView() {
  applyHairFx(S.cold, S.goldAmount, S.goldIndex,
              /* под этикетками «Русского» волос тоже не остаётся: пояс
                 сидит впритык к коже, и щетина торчала бы из-под бумаги */
              clamp(S.denim + S.gem + S.vodka, 0, 1),
              S.chnGray);
}

function animate() {
  requestAnimationFrame(animate);
  var dt = Math.min(0.05, clock.getDelta());
  var t = clock.elapsedTime;
  try {
    /* трение: следим за голосом шума каждый кадр — палец замолчал, и шум
       сразу начинает гаснуть, а через полсекунды граф закрывается */
    rubFrame();
    if (S.phase === 'play') {
      S.playTime += dt;
      updateEvents(dt);
      /* пасхалки живут в игровом цикле: сон, перегрев и «левша/правша»
         считаются по ВРЕМЕНИ, а не по событиям мыши */
      updateEggs(dt);
    }
    var T = nowS();
    if (S.lastScratchT > 0 && T - S.lastScratchT > 2) {
      if (S.comboTier !== 0) { S.comboTier = 0; S.combo = 1; S.fastTime = 0; colorDirty = true; }
    }
    /* «новый рекорд» сообщаем ровно один раз и только когда чесание
       закончилось: палец молчит REC_QUIET секунд. Пока палец ходит, рост
       счёта виден по счётчику в HUD, и отдельный тост только мешал бы. */
    if (S.recordPending) flushRecordToast(false);

    // затухание покраснений
    var any = false;
    for (var i = 0; i < irrit.length; i++) {
      if (irrit[i] > 0) { irrit[i] = Math.max(0, irrit[i] - dt * 1.7); if (irrit[i] > 0) any = true; }
    }
    /* Раньше флаг colorDirty сбрасывался в этой же ветке ДО перекраса, и
       однофлаговые изменения цвета (холод, смена уровня зуда, конец золота)
       до меша просто не доходили: флаг ставится между кадрами, а гасится
       до строки перекраса. Теперь перекрас держится, пока хоть один
       «постоянный» источник цвета меняется, и выключается, когда всё
       сошлось к последнему перекрашенному состоянию. */
    if (any) colorDirty = true;
    if (Math.abs(S.cold - colorSeen.cold) > 0.002 ||
        Math.abs(S.itch - colorSeen.itch) > 0.004 ||
        S.score !== colorSeen.score ||
        Math.abs(S.denim - colorSeen.denim) > 0.002 ||
        (S.goldAmount > 0.005 && Math.abs(S.goldAmount - colorSeen.gold) > 0.002)) colorDirty = true;
    if (colorDirty && (colorThrottle = (colorThrottle + 1) % 2) === 0) {
      updateSacColor();
      colorSeen.cold = S.cold; colorSeen.itch = S.itch;
      colorSeen.score = S.score; colorSeen.gold = S.goldAmount;
      colorSeen.denim = S.denim;
    }

    // золотой слой: включается/выключается вместе с событием
    setGoldLook(S.goldAmount, S.goldIndex);
    applyHairView();
    /* джинса «Игоря»: своя карта и bump; материал обновляет одна функция,
       поэтому порядок вызова с setColdFx не важен */
    if (Math.abs(SKIN_FX.denim - S.denim) > 0.004) setDenimFx(S.denim);
    /* «Ювелир»: бриллиантовый слой (непрозрачность и вспышка блика) */
    setGemLook(S.gem, t);

    // холод: свет, блеск кожи, изморозь на экране
    if (Math.abs(S.cold - coldShown) > 0.002) {
      coldShown = S.cold;
      setColdFx(coldShown);
      if (coldLight) coldLight.intensity = 1.35 * coldShown;
      setFrost(coldShown);
    }
    if (coldShown > 0.04) spawnMist(coldShown, dt);
    updateMist(dt, coldShown);

    // золотые искры
    if (S.eventName === 'gold' && Math.random() < 0.12 && S.goldIndex >= 0) {
      lobePos(S.goldIndex, _spark);
      _spark.set(_spark.x * 1.25, _spark.y + Math.random() * 0.55, _spark.z + (Math.random() < 0.5 ? -1 : 1) * 0.8);
      spawnParticles(_spark, 1);
      particles.material.color.setHex(0xffd35c);
    } else if (S.gem > 0.3) {
      /* «Ювелир»: тон искр держим ледяным, пока камень на месте, а сами
         искры срываются в момент вспышки на гранях — «бликует иногда»,
         а не светится ровно всё время. */
      particles.material.color.setHex(0xdff2ff);
      if (Math.random() < 0.06 + 0.55 * S.gemFlare) {
        lobePos(Math.random() < 0.5 ? 0 : 1, _spark);
        _spark.set(_spark.x * 1.3, _spark.y + Math.random() * 0.5,
                   _spark.z + (Math.random() < 0.5 ? -1 : 1) * 0.7);
        spawnParticles(_spark, 1);
      }
    } else if (particles.material.color.getHex() !== 0xffe4b5) {
      particles.material.color.setHex(0xffe4b5);
    }

    // физика колебаний мошонки (на паузе время стоит)
    if (S.phase !== 'pause') wobStep(dt, t);
    wobApply();
    // в покое нормали статичны — дороже считать их каждый кадр, но одно итоговое
    // пересчёт после остановки обязателен, иначе тень «замерзнет» в качнутой позе
    // (порог уменьшен вместе с амплитудой качания — иначе тень отстаёт)
    if (WOB.amp > 0.012) { WOB.norm = true; }
    if (WOB.norm) {
      sacGeo.computeVertexNormals();
      if (WOB.amp <= 0.012) WOB.norm = false;
    }

    // сжатие (пасхалка) + тряска + пружинящий шаг под мексиканскую музыку
    var sq = S.squeeze > 0 ? 1 + 0.10 * Math.sin(S.squeeze * Math.PI * 4) * S.squeeze : 1;
    group.scale.setScalar(sq);
    var gy = GROUP_Y;
    if (S.quake > 0.01) gy += Math.sin(t * 47) * 0.025 * S.quake;
    /* «мексиканец»: орган подпрыгивает в такт музыке — без этого сомбреро
       было бы наклейкой, а не событием */
    if (S.salsa > 0.001) gy += Math.abs(Math.sin(t * 3.5)) * 0.05 * S.salsa;
    group.position.y = gy;
    /* «левша/правша»: объект подставляется под руку — наклон до 15° */
    S.sideLeanNow = lerp(S.sideLeanNow, S.sideLean, 1 - Math.exp(-dt * 2.2));
    group.rotation.z = S.sideLeanNow + (S.salsa > 0.001 ? 0.05 * Math.sin(t * 3.5 + 1.2) * S.salsa : 0);
    setSombreroLook(S.sombrero, t);
    setMaracaLook(S.maraca);   // яички-маракасы проступают вслед за шляпой
    /* Костюм трёх новых событий (js2f): ушанка, бандана, соломенная шляпа,
       этикетки «ВОДКА» и балалайка. ВЫЗЫВАТЬ ПОСЛЕ wobApply: пояс едет за
       центром доли, а тот пересчитывает wobApply, иначе бумага отстаёт. */
    setUshankaLook(S.ushanka, t);
    setBandanaLook(S.bandana, t);
    setConeLook(S.coneHat, t);
    setVodkaLook(S.vodka);
    setBalalaikaLook(S.vodka, t);

    controls.autoRotate = (S.phase === 'play' || S.phase === 'start');
    /* спящая мошонка почти не крутится: 0.1 об/с вместо 0.85 — кадр
       становится спокойным, и «Zzz» над объектом читаются */
    controls.autoRotateSpeed = S.sleeping ? 0.1 : 0.85;
    controls.enableRotate = !S.over && S.phase !== 'start';
    controls.update();

    /* Тряска камеры: землетрясение (ведётся событием) и ударный «Сверхзуд»
       (затухающий всплеск). Две частоты, чтобы кадр не выглядел
       как одно гладкое качание. */
    var shk = Math.max(S.quake * 0.02, S.shake);
    if (shk > 0.0002) {
      camera.rotateX(Math.sin(t * 43) * shk * 0.7 + Math.sin(t * 97.3) * shk * 0.3);
      camera.rotateY(Math.cos(t * 37) * shk * 1.1 + Math.cos(t * 113.7) * shk * 0.4);
      camera.rotateZ(Math.sin(t * 61.1) * shk * 0.5);
    }
    /* «Zzz» над спящей мошонкой — раз в 1.3 с */
    if (S.sleeping) { zzzAcc += dt; if (zzzAcc >= 1.3) { zzzAcc = 0; spawnZzz(); } }
    else zzzAcc = 0;

    updateHair(t);
    updateParticles(dt);
    renderer.render(scene, camera);

    uiAcc += dt;
    if (uiAcc >= 0.1) { uiAcc = 0; updateUI(); }
    frames++; fpsAcc += dt;
    if (fpsAcc >= 0.5) { elFps.textContent = Math.round(frames / fpsAcc) + ' FPS'; frames = 0; fpsAcc = 0; }
  } catch (err) {
    errorCount++;
    if (errorCount === 5) fatal('Что-то сломалось в процессе рендера.<br>' + (err && err.message ? err.message : ''));
  }
}
var _spark = new THREE.Vector3();

/* ---------------- BOOT ----------------
   IIFE здесь НЕ закрыт: его закрывает js6_meta.js (он идёт последним в
   склейке). Всё, что касается имени, помощи и таблицы лидеров, стартует
   в хвосте js6_meta — после этого блока. */
try {
  initScene();
  bindInput();
  setMuted(false);
  refreshBestHud();
  updateUI();
  animate();
} catch (err) {
  fatal('Не удалось запустить сцену.<br>' + (err && err.message ? err.message : String(err)));
}

