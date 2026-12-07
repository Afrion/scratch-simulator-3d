/* ============ SCRATCH SIMULATOR 3D ============ */
(function () {
'use strict';

/* ---------------- КОНФИГ ----------------
   __CFG_JSON__ подставляет сборщик из config/default.json (слоями: файл →
   переменные окружения S3D_SUPABASE_URL / S3D_SUPABASE_KEY → config/local.json).
   В страницу попадает только runtime-часть. Читаем через cfgGet с запасным
   значением: пустой конфиг не должен ломать игру, а отсутствие адресов Supabase
   означает «таблица лидеров выключена». */
var CFG = __CFG_JSON__ || {};
function cfgGet(path, def) {
  /* В страницу сборщик кладёт {meta, runtime} (см. tools/build.js), а все
     настраиваемые значения игры — player.*, leaderboard.*, bestKey, debug.* —
     лежат ВНУТРИ runtime. Поэтому не-`meta`/не-`runtime` пути считаем от
     runtime-ветки: иначе cfgGet('player.minLen') гарантированно промахивается
     и всегда возвращает дефолт кода, а config/local.json молча игнорируется. */
  var parts = String(path).split('.'), o = CFG, i;
  if (parts[0] !== 'meta' && parts[0] !== 'runtime') o = (CFG && CFG.runtime) || {};
  for (i = 0; i < parts.length; i++) {
    /* только собственное поле: `in` затягивает унаследованное (cfgGet('meta.toString')
       вернул бы нативную функцию вместо запасного значения) */
    if (!o || typeof o !== 'object' || !Object.prototype.hasOwnProperty.call(o, parts[i])) return def;
    o = o[parts[i]];
  }
  return (o === undefined || o === null || o === '' || typeof o === 'function') ? def : o;
}

var $ = function (id) { return document.getElementById(id); };
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
function rand(a, b) { return a + Math.random() * (b - a); }
function hash1(n) { var s = Math.sin(n) * 43758.5453123; return s - Math.floor(s); }
/* целочисленный хеш — без периодических полос, которые даёт sin()-хеш по индексу */
function ihash(n) {
  n = (n | 0) + 0x9e3779b9 | 0;
  n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
  n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
  n = n ^ (n >>> 15);
  return (n >>> 0) / 4294967296;
}
function hash3(x, y, z) { return hash1(x * 127.1 + y * 311.7 + z * 74.7); }
function noise3(x, y, z) {
  var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  var xf = x - xi, yf = y - yi, zf = z - zi;
  var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  var a = lerp(lerp(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), lerp(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v);
  var b = lerp(lerp(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), lerp(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v);
  return lerp(a, b, w);
}
function fbm(x, y, z) {
  return noise3(x, y, z) * 0.55 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.15;
}

function fatal(msg) {
  var e = $('errorBox');
  e.style.display = 'flex';
  e.innerHTML = msg;
  var st = $('startScreen'); if (st) st.classList.add('hidden');
}

function webglAvailable() {
  try {
    var c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch (err) { return false; }
}

if (typeof THREE === 'undefined') {
  fatal('Не удалось загрузить Three.js с CDN.<br>Проверь подключение к интернету и перезагрузи страницу.');
  return;
}
if (!webglAvailable()) {
  fatal('Твой браузер не поддерживает WebGL.<br>Обнови браузер или включи аппаратное ускорение.');
  return;
}

/* ---------------- GAME STATE ---------------- */
var S = {
  phase: 'start',          // start | play | pause
  score: 0, best: 0,
  /* оповещение о рекорде: addScore выставляет recordPending (и помнит prev —
     какой рекорд был побит), а тост выходит один раз, когда палец замолчал
     (flushRecordToast в js4). newRecordShown = «тост этого захода уже был» */
  newRecordShown: false, recordPending: false, recordPrev: 0,
  comboTier: 0, combo: 1, fastTime: 0,
  lastScratchT: -10,
  pointerT: 0,                         // последний любой ход курсора/пальца (для «сна»)
  playTime: 0,
  eventMult: 1, eventName: null, eventEnd: 0, goldIndex: -1,
  goldTouch: -1,             // палец во время «золота»: 1 по золоту, 0 мимо, -1 события нет
  nextEventAt: 40,
  iceStand: 0, iceTarget: 0,
  cold: 0,                 // «замёрзтость» тканей 0..1: сжатие, цвет, туман
  quake: 0,
  itch: 0,
  squeeze: 0,
  goldAmount: 0,
  /* ---------------- события: новые состояния ----------------
     denim/sombrero/salsa/maraca — «Игорь» (джинса) и «Мексиканец»
     (сомбреро, роспись яичек под маракасы и музыка). Всё плавно гонится к
     нулю в updateEvents, поэтому переход плавный и при рестарте, и при
     досрочном конце события. */
  denim: 0, sombrero: 0, salsa: 0, maraca: 0,
  /* ---------------- «Ювелир» (самое редкое событие) ----------------
     gem — насколько мошонка превратилась в бриллиант (0..1); блик на
     гранях вспыхивает редко, его ведут flareT (пауза до вспышки),
     flareHit (текущая вспышка) и gemFlare = gem × flareHit. */
  gem: 0, gemFlare: 0, flareT: 0, flareHit: 0,
  /* ---------------- «Русский», «нИгорь», «Китаец» ----------------
      ushanka/bandana/coneHat — головные уборы трёх новых событий (0..1,
      надеваются пружиной, как сомбреро); vodka — вокруг каждой доли бумажная
      этикетка «ВОДКА», ниже мошонки балалайка (0..1); negSkin — кожа мошонки
      negGrow — мошонка сильно выросла; chnShrink — яички сильно сжались; chnGray — под «Китайцем» седеет вся щетина (0..1).
      Всё плавно гонится к нулю в updateEvents, поэтому переход плавный и
      при рестарте, и при досрочном конце события. */
  ushanka: 0, vodka: 0, bandana: 0, negSkin: 0, negGrow: 0,
  coneHat: 0, chnShrink: 0, chnGray: 0,
  iceBurn: 0,              // «ледяной ветер»: насколько глубок уже минус
  goldScore: 0,            // очки, набранные во время «золотого яичка» (ачивка a5)
  eventsSurvived: 0,       // сколько событий дожило до конца за заход (a6)
  x5time: 0,               // секунды подряд на x5 (ачивка a3)
  /* ---------------- пасхалки ---------------- */
  tapHistory: [],          // тычки по мешку {t, p} — механика «Сверхзуд»
  tapCool: 0,              // до какого момента «Сверхзуд» на кулдауне
  idleTime: 0, sleeping: false,
  keyBuf: '',              // последние нажатые клавиши — кодовое слово
  overheat: 0, overheated: false,   // перегрев: быстрое чесание 5 с подряд
  sideAvg: 0, sideTime: 0,          // «левша/правша»: средний normal.x и его срок
  sideLean: 0, sideLeanNow: 0,      // наклон мешка под руку (цель и текущий)
  bonus: 1, bonusUntil: 0,          // временный множитель (пробуждение, «удобно»)
  bonusLabel: '',
  shake: 0,                // ударная тряска камеры (пасхалка «Сверхзуд»)
  negFlash: 0,             // счёт уходил в минус — красная вспышка цифр
  ach: {},
  over: false
};
var COMBO = [1, 2, 3, 5];

/* имя игрока живёт в куке (и в localStorage как запасной путь) — его поднимает
   js6_meta перед первым кадром; здесь только поле состояния */
S.name = '';
try { S.best = parseInt(localStorage.getItem(String(cfgGet('bestKey', 'scratch3d_best'))) || '0', 10) || 0; } catch (e) { S.best = 0; }

/* ---------------- AUDIO ----------------
   AU.clip — декодированные голоса (см. CLIP_URL / CLIP_B64 ниже),
   AU.mex — играющая музыка «мексиканца», AU.synth — её синтезаторный
   запасной путь, AU.snore — храп в «режиме сна». */
var AU = { ctx: null, master: null, noise: null, pink: null, muted: false,
           rub: null, rubLast: -1e9, rubSpd: 0,
           clip: {}, clipReq: {}, clipWant: {}, clipErr: {}, mex: null, jew: null,
           voice: {}, synth: null, snore: null };

/* ---------------- ГОЛОСА ----------------
   Голоса (Игорь, марьячи, реплика «ювелир», «Русский», «нИгорь», «Китаец»)
   лежат РЯДОМ со страницей файлами:
   сборщик кладёт их в dist/media/ (build.audioDir), а в код уходят только
   относительные пути вместо токенов времени сборки (tools/build.js). Игра берёт файл по fetch
   при первом запуске звука и декодирует в AudioBuffer. На GitHub Pages файл
   отдаётся с того же адреса, что и страница, поэтому CORS не мешает.
   Зачем так: index.html весит втрое меньше и грузится сразу, а ~1.7 МБ речи
   качаются только тогда, когда событие реально началось (а у половины заходов
   не начинается ни одно). Честная цена: если открыть index.html двойным
   кликом (file://), fetch локальный файл не отдаёт — там играют синтезированные
   запасные варианты; полный звук локально даёт node tools/serve.js.
   CLIP_B64 — запасной путь (build.audioInline = true): есть base64 в токене —
   берём его, сеть не трогаем вовсе. */
var CLIP_B64 = { igor: '__AUDIO_IGOR__', mex: '__AUDIO_MEX__', jew: '__AUDIO_JEW__',
                 rus: '__AUDIO_RUS__', neg: '__AUDIO_NEG__', chn: '__AUDIO_CHN__' };
var CLIP_URL = { igor: '__AUDIO_URL_IGOR__', mex: '__AUDIO_URL_MEX__', jew: '__AUDIO_URL_JEW__',
                 rus: '__AUDIO_URL_RUS__', neg: '__AUDIO_URL_NEG__', chn: '__AUDIO_URL_CHN__' };

function b64ToBuf(b64) {
  if (!b64) return null;
  try {
    var bin = atob(b64), n = bin.length, a = new Uint8Array(n);
    for (var i = 0; i < n; i++) a[i] = bin.charCodeAt(i);
    return a.buffer;
  } catch (e) { return null; }
}
/* Декод делаем один раз на контекст: событие может начаться через минуту
   после старта, а декодирование асинхронное — поэтому все сэмпла просим
   сразу при старте звука, а не в момент события. */
function clipDecode(ab, name) {
  try {
    AU.ctx.decodeAudioData(ab,
      function (buf) { AU.clip[name] = buf; AU.clipReq[name] = 0; clipFlush(name); },
      function (e) { AU.clip[name] = null; AU.clipReq[name] = 0;
        AU.clipErr[name] = (e && e.name ? e.name : 'decode-failed'); });
  } catch (e) { AU.clip[name] = null; AU.clipReq[name] = 0; AU.clipErr[name] = 'decode-threw'; }
}
function clipSrc(name) { return CLIP_B64[name] ? 'base64' : (CLIP_URL[name] || ''); }
function clipLoad(name) {
  if (!AU.ctx || AU.clipReq[name] || AU.clip[name] !== undefined) return;
  var ab = b64ToBuf(CLIP_B64[name]);
  if (ab) { clipDecode(ab, name); return; }
  if (CLIP_B64[name]) { AU.clip[name] = null; AU.clipErr[name] = 'bad-base64'; return; }
  /* вшитого звука нет → качаем файл рядом со страницей */
  var url = CLIP_URL[name];
  if (!url) { AU.clip[name] = null; AU.clipErr[name] = 'no-src'; return; }
  if (!window.fetch) { AU.clip[name] = null; AU.clipErr[name] = 'no-fetch'; return; }
  AU.clipReq[name] = 1;
  try {
    window.fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      if (r.arrayBuffer) return r.arrayBuffer();
      return r.blob().then(function (b) { return b.arrayBuffer(); });
    }).then(function (buf) { clipDecode(buf, name); })
      ["catch"](function (e) {
        AU.clip[name] = null; AU.clipReq[name] = 0;
        AU.clipErr[name] = (e && e.message) ? e.message : 'load-failed';
      });
  } catch (e) { AU.clip[name] = null; AU.clipReq[name] = 0; AU.clipErr[name] = 'load-threw'; }
}
/* Если событие началось раньше, чем сэмпл декодировался, просьба сыграть
   откладывается в AU.clipWant и исполняется, как только буфер готов. */
function clipFlush(name) {
  var w = AU.clipWant[name];
  if (!w || !AU.clip[name]) { AU.clipWant[name] = null; return; }
  AU.clipWant[name] = null;
  if (w.kind === 'music') mariachiStart();
  else if (w.kind === 'voice') voicePlay(name, w.vol);
  else clipPlay(name, w.opts);
}
function clipPlay(name, opts) {
  if (!AU.ctx || AU.muted) return null;
  var buf = AU.clip[name];
  if (!buf) { if (buf === undefined) clipLoad(name); return null; }
  try {
    var t = AU.ctx.currentTime;
    var src = AU.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = !!(opts && opts.loop);
    var g = AU.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime((opts && opts.vol) || 0.8, t + ((opts && opts.fade) || 0.02));
    src.connect(g); g.connect(AU.master);
    src.start(t, (opts && opts.at) || 0);
    return { src: src, g: g };
  } catch (e) { return null; }
}
function clipStop(h, fade) {
  if (!h || !AU.ctx) return;
  try {
    var t = AU.ctx.currentTime, f = fade || 0.2;
    h.g.gain.cancelScheduledValues(t);
    h.g.gain.setValueAtTime(h.g.gain.value, t);
    h.g.gain.linearRampToValueAtTime(0.0001, t + f);
    h.src.stop(t + f + 0.05);
  } catch (e) {}
}
/* ---------------- ОДНОРАЗОВЫЕ ГОЛОСА СОБЫТИЙ ----------------
   «Русский», «нИгорь» и «Китаец» играют ЦЕЛОЙ дорожкой: длительность
   события подогнана под длину файла, поэтому музыка стартует один раз и
   заканчивается вместе с событием — зацикливать её не нужно (в отличие от
   марьячи «мексиканца», которое играет по кругу всё событие).
   Дорожка держится в AU.voice[имя], чтобы endEvent/restart могли заглушить
   её, если событие кончилось досрочно. */
function voicePlay(name, vol) {
  if (!AU.ctx) return null;
  var h = clipPlay(name, { vol: (vol === undefined ? 0.7 : vol), fade: 0.05 });
  if (h) { AU.voice[name] = h; return h; }
  /* буфер ещё декодируется — просим сыграть, как только будет готов */
  if (AU.clip[name] === undefined) {
    AU.clipWant[name] = { kind: 'voice', vol: (vol === undefined ? 0.7 : vol) };
    clipLoad(name);
  }
  return null;
}
function voiceStop(name) {
  /* снимаем и отложенную заявку: если буфер ещё декодировался, clipFlush
     иначе сыграл бы дорожку уже после конца события или после рестарта */
  AU.clipWant[name] = null;
  var h = AU.voice[name];
  if (!h) return;
  clipStop(h, 0.35);
  AU.voice[name] = null;
}
function voiceStopAll() {
  for (var n in AU.voice) if (AU.voice[n]) voiceStop(n);
}
/* ---------------- СИНТЕЗИРОВАННЫЙ ЗАПАС НОВЫХ ГОЛОСОВ ----------------
   Файлов рядом нет (открытие двойным кликом по index.html, пустой токен,
   сбой fetch) — играет то же самое из осцилляторов: короткий опознаваемый
   жест события, а не целый трек. Это запасной путь, а не основной. */
function rusSynth() {
  /* аккордеон: быстрый минорный перебор и длинная верхняя нота */
  var n = [440, 523, 659, 880, 659, 523];
  for (var i = 0; i < n.length; i++) {
    (function (f, k) { setTimeout(function () { beep(f, 0.22, 'triangle', 0.13); }, k * 110); })(n[i], i);
  }
  setTimeout(function () { beep(880, 0.6, 'triangle', 0.14); }, n.length * 110);
}
function negSynth() {
  /* хип-хоп: четыре удара бочки с «малым барабаном» между ними */
  if (!AU.ctx || AU.muted || !AU.noise) return;
  try {
    var t0 = AU.ctx.currentTime;
    for (var i = 0; i < 4; i++) {
      var t = t0 + i * 0.5;
      var o = AU.ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(125, t);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.2);
      var g = AU.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.30, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      o.connect(g); g.connect(AU.master);
      o.start(t); o.stop(t + 0.26);
      var s = AU.ctx.createBufferSource(); s.buffer = AU.noise;
      var bp = AU.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.8;
      var sg = AU.ctx.createGain();
      sg.gain.setValueAtTime(0.0001, t + 0.25);
      sg.gain.exponentialRampToValueAtTime(0.16, t + 0.26);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      s.connect(bp); bp.connect(sg); sg.connect(AU.master);
      s.start(t + 0.25); s.stop(t + 0.45);
    }
  } catch (e) {}
}
function chnSynth() {
  /* пентатоника «гучжэн»: щипковые ноты вверх и вниз по пяти ступеням */
  if (!AU.ctx || AU.muted) return;
  try {
    var st = AU.ctx.currentTime + 0.04, n = [523, 587, 659, 784, 880, 1046];
    for (var i = 0; i < n.length; i++) pluckNote(n[i], st + i * 0.16, 0.5, 0.14);
    for (var j = 0; j < n.length; j++) pluckNote(n[n.length - 1 - j], st + 1.05 + j * 0.16, 0.5, 0.11);
  } catch (e) {}
}

function audioInit() {
  if (AU.ctx) return;
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    AU.ctx = new AC();
    AU.master = AU.ctx.createGain();
    AU.master.gain.value = AU.muted ? 0 : 0.55;
    AU.master.connect(AU.ctx.destination);
    var len = Math.floor(AU.ctx.sampleRate * 0.4);
    var buf = AU.ctx.createBuffer(1, len, AU.ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    AU.noise = buf;
    AU.pink = pinkBuffer(AU.ctx, 2.4);
    /* встроенные сэмплы декодируем сразу: событие с музыкой может
       начаться через минуту, и ждать декод в его момент нельзя */
    clipLoad('igor'); clipLoad('mex'); clipLoad('jew');
    clipLoad('rus'); clipLoad('neg'); clipLoad('chn');
  } catch (e) { AU.ctx = null; }
}
function audioResume() { if (AU.ctx && AU.ctx.state === 'suspended') { try { AU.ctx.resume(); } catch (e) {} } }
/* мягкая установка параметра: setTargetAtTime даёт плавный ход без щелчков */
function pset(p, v, t, tc) {
  try { p.setTargetAtTime(v, t, Math.max(0.001, tc)); }
  catch (e) { try { p.value = v; } catch (e2) {} }
}

/* Розовый шум с бесшовной склейкой цикла. У трения спектр тёплый: белый шум
   визжит «песком», розовый звучит как сухая кожа. */
function pinkBuffer(ctx, secs) {
  var sr = ctx.sampleRate, len = Math.max(4096, Math.floor(sr * secs));
  var buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, peak = 1e-6;
  for (var i = 0; i < len; i++) {
    var w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.0168980;
    var v = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
    d[i] = v;
    var a = v < 0 ? -v : v; if (a > peak) peak = a;
  }
  for (var j = 0; j < len; j++) d[j] /= peak;
  /* кроссфейд на стыке: без него каждый цикл шума даёт щелчок */
  var f = Math.max(1, Math.floor(sr * 0.03));
  for (var k = 0; k < f; k++) {
    var u = k / f, q = len - f + k;
    d[q] = d[q] * (1 - u) + d[k] * u;
  }
  return buf;
}

/* «Залип и сорвался» — основа зернистости. Сухое трение кожи устроено так:
   палец липнет, натяжение растёт, потом срыв. Каждый срыв — короткий всплеск
   (атака 1..3 мс, спад 8..30 мс), а промежутки и высоты случайные. Модулятор
   строится заранее как обычный буфер. Запись кольцевая (индекс по модулю),
   поэтому у цикла нет ни стыка, ни паузы на стыке. Один такой поток уже звучит
   как скрежет; два потока с разной частотой срывов дают живую фактуру. */
function slipBuffer(ctx, secs, perSec, decayMs) {
  var sr = ctx.sampleRate, len = Math.max(4096, Math.floor(sr * secs));
  var buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  var i = 0, peak = 1e-6, guard = 0;
  while (i < len && guard++ < 100000) {
    var h = 0.42 + 0.58 * Math.random();
    var tau = Math.max(2, Math.floor(sr * decayMs * (0.5 + Math.random()) / 1000));
    var att = Math.max(1, Math.floor(sr * (1 + Math.random() * 2) / 1000));
    for (var k = 0; k < tau * 4; k++) {
      var p = (i + k) % len;
      var e = Math.exp(-k / tau) * (k < att ? k / att : 1);
      d[p] += h * e;
      if (d[p] > peak) peak = d[p];
    }
    i += Math.max(4, Math.floor((sr / perSec) * (0.45 + Math.random() * 1.5)));
  }
  for (var j = 0; j < len; j++) d[j] /= peak;
  return buf;
}
/* Голос трения КОЖИ о кожу. Прежний рецепт: два-три цикла розового шума,
   bandpass 1400, подъём +6 дБ на 3000 Гц, синусоидальное тремоло и отдельная
   дорожка с lowpass 250 Гц. На слух это ровный шипящий поток с гулом внизу —
   фен, а не палец по коже. Исправляют это четыре вещи:
   — ЗЁРНА: силу ведёт поток срывов «залип-сорвался» (slipBuffer) в двух
     слоях — крупные срывы и мелкая сыпь. Без зёрен любой спектр звучит
     «потоком воздуха», и это была главная причина «не похоже»;
   — СУХО: низ срезан highpass 300..520 Гц (кожа не гудит), тело трения
     0.86..2.3 кГц, сухой подъём 2.8..4.6 кГц, сверху воздух 4.2..6.2 кГц;
   — СКРИП: узкий резонанс (Q 6.5), который поднимается со скоростью: на
     быстром проведении появляется «ск-р-р», на медленном его почти нет;
   — МЯКОТЬ: узкая полоса ~230 Гц только на медленном ведении — это складки.
   Полоса контакта уводится вверх на каждом залипании, а не медленным синусом. */
function rubVoice(ctx, dest, buf) {
  var t = ctx.currentTime;
  var g = ctx.createGain(); g.gain.value = 0.0001;          // сила прижатия
  var mix = ctx.createGain(); mix.gain.value = 0.34;        // три голоса шума
  var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1000; bp.Q.value = 0.68;
  var pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 2900; pk.Q.value = 0.9; pk.gain.value = 2.4;
  var air = ctx.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = 4400; air.Q.value = 0.7;
  var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 340; hp.Q.value = 0.7;
  var res = ctx.createBiquadFilter(); res.type = 'bandpass'; res.frequency.value = 1700; res.Q.value = 6.5;
  var fold = ctx.createBiquadFilter(); fold.type = 'bandpass'; fold.frequency.value = 230; fold.Q.value = 1.1;
  var gDry = ctx.createGain(); gDry.gain.value = 18;        // сухое тело трения
  var gRes = ctx.createGain(); gRes.gain.value = 0.55;      // скрип-резонанс
  var gFold = ctx.createGain(); gFold.gain.value = 0.22;    // мякоть складок
  var sum = ctx.createGain(); sum.gain.value = 1;
  var z1 = ctx.createGain(); z1.gain.value = 0.24;          // база крупных зёрен
  var z2 = ctx.createGain(); z2.gain.value = 0.70;          // база мелких зёрен
  var d1 = ctx.createGain(); d1.gain.value = 0.80;          // глубина крупных
  var d2 = ctx.createGain(); d2.gain.value = 0.30;          // глубина мелких
  var srcs = [], nsrc = [];
  var rates = [1.0, 1.17, 1.38];
  for (var i = 0; i < rates.length; i++) {
    var s = ctx.createBufferSource();
    s.buffer = buf; s.loop = true; s.playbackRate.value = rates[i];
    s.connect(mix);
    try { s.start(t); } catch (e) {}
    nsrc.push(s); srcs.push(s);
  }
  mix.connect(bp); bp.connect(pk); pk.connect(air); air.connect(hp); hp.connect(gDry); gDry.connect(sum);
  mix.connect(res); res.connect(gRes); gRes.connect(sum);
  mix.connect(fold); fold.connect(gFold); gFold.connect(sum);
  /* Зёрна: поток срывов (slipBuffer) управляет силой, а не тембром.
     Два НЕЗАВИСИМЫХ потока: крупные срывы ~22/с с спадом 13 мс и мелкие
     ~48/с с спадом 6 мс; перемножаясь, они дают живую череду. Скорость
     воспроизведения меняет и частоту срывов, и их длительность — быстрый
     палец срывается чаще и короче, ровно как на самом деле. */
  var gb1 = slipBuffer(ctx, 3.2, 22, 13);
  var gb2 = slipBuffer(ctx, 2.3, 48, 6);
  var gr1 = ctx.createBufferSource(); gr1.buffer = gb1; gr1.loop = true; gr1.playbackRate.value = 0.70;
  var gr2 = ctx.createBufferSource(); gr2.buffer = gb2; gr2.loop = true; gr2.playbackRate.value = 0.70;
  gr1.connect(d1); d1.connect(z1.gain);
  gr2.connect(d2); d2.connect(z2.gain);
  try { gr1.start(t); gr2.start(t); } catch (e) {}
  srcs.push(gr1); srcs.push(gr2);
  /* пятно контакта не стоит на месте: каждое залипание уводит полосу вверх */
  var dtr = ctx.createGain(); dtr.gain.value = 220;         // дрейф полосы в центах
  gr1.connect(dtr); dtr.connect(bp.detune);
  sum.connect(z1); z1.connect(z2); z2.connect(g); g.connect(dest);
  return { g: g, bp: bp, pk: pk, air: air, hp: hp, res: res, fold: fold,
           gDry: gDry, gRes: gRes, gFold: gFold, d1: d1, d2: d2,
           gr1: gr1, gr2: gr2, srcs: srcs, nsrc: nsrc, rates: rates, off: 0 };
}
function rubStart() {
  if (AU.rub) return AU.rub;
  if (!AU.ctx || !AU.pink) return null;
  try { AU.rub = rubVoice(AU.ctx, AU.master, AU.pink); } catch (e) { AU.rub = null; }
  AU.rubSpd = 0;
  return AU.rub;
}
function rubStop() {
  var r = AU.rub;
  if (!r) return;
  AU.rub = null;
  if (!AU.ctx) return;
  try {
    var t = AU.ctx.currentTime;
    r.g.gain.cancelScheduledValues(t);
    r.g.gain.setTargetAtTime(0.0001, t, 0.04);
    var tt = t + 0.4;
    for (var i = 0; i < r.srcs.length; i++) { try { r.srcs[i].stop(tt); } catch (e) {} }
  } catch (e) {}
}
/* Применение очередной скорости скольжения к голосу трения. Отдельно от
   playScratch — чтобы тот же код можно было прогнать в OfflineAudioContext
   и измерить огибающую/спектр. */
function rubApply(r, speed, t) {
  var s = clamp(speed || 0, 0, 2000);
  var prev = AU.rubSpd;
  r.off = 0;                       /* палец снова ведёт — снимаем пометку «молчит» */
  AU.rubSpd = prev + (s - prev) * 0.35;
  /* громкость — по скорости, но степенем (не линейно): тихое ведение слышно
     шёпотом, быстрое — рычит, и между ними ~12 дБ разницы, а не пара процентов */
  var amp = clamp(0.03 + Math.pow(Math.max(1, s) / 1500, 0.7) * 0.16, 0.03, 0.2);
  /* «залип и сорвался»: на резком разгоне трение отдаёт коротким рывком */
  if (s > prev * 1.7 + 30) amp *= 1.3;
  pset(r.g.gain, amp, t, 0.014);
  /* СУХОЕ ТЕЛО: кожа не гудит, поэтому низ срезан (hp 300..520), тело трения
     в полосе 0.86..2.3 кГц, сверху сухой подъём 2.8..4.6 кГц и воздух 4.2..6.2 кГц.
     Верха специально не раздувать: шипение «фена» и есть главная причина, по
     которой прежний звук не походил на чесание. */
  var f = clamp(860 + s * 0.95, 860, 2300);
  pset(r.bp.frequency, f, t, 0.05);
  pset(r.pk.frequency, clamp(2800 + s * 0.7, 2800, 4600), t, 0.07);
  pset(r.pk.gain, clamp(2.2 + s * 0.0014, 2.2, 4.4), t, 0.1);
  pset(r.air.frequency, clamp(4200 + s * 0.9, 4200, 6200), t, 0.07);
  pset(r.hp.frequency, clamp(300 + s * 0.14, 300, 520), t, 0.09);
  /* СКРИП: узкий резонанс раскручивается со скоростью — на быстром проведении
     появляется «ск-р-р», на медленном его почти нет */
  pset(r.res.frequency, clamp(1450 + s * 0.9, 1450, 3100), t, 0.06);
  pset(r.gRes.gain, clamp(0.25 + s * 0.0007, 0.25, 1.1), t, 0.08);
  /* МЯКОТЬ: полоса складок живёт только на медленном ведении */
  pset(r.gFold.gain, clamp(0.45 - s * 0.0003, 0.05, 0.45), t, 0.12);
  /* ЗЁРНА: частота срывов за пальцем. Крупный поток — 12..23 срыва в секунду,
     мелкий — 24..46; быстрый палец срывается чаще и короче. Глубина чуть
     больше на медленном ходе (там трение вязкое, срывы крупнее). */
  var g1 = clamp(0.55 + s * 0.00028, 0.55, 1.05) * (0.88 + Math.random() * 0.24);
  var g2 = clamp(0.50 + s * 0.00026, 0.50, 0.95) * (0.85 + Math.random() * 0.30);
  pset(r.gr1.playbackRate, g1, t, 0.09);
  pset(r.gr2.playbackRate, g2, t, 0.05);
  pset(r.d1.gain, clamp(0.88 - s * 0.00016, 0.58, 0.88), t, 0.15);
  /* ДЖИНСА (событие «Игорь»): палец ведёт по ткани, а не по коже. У денима
     полоса контакта выше и ШИРЕ (плотное плетение резонирует широко), вместо
    кожного скрипа — «скрип ниток» на 2.4 кГц, мякоть складок исчезает
    вовсе, низ чуть плотнее (hp ниже), а зёрна мельче и резче (ворс). */
  var dn = S.denim || 0;
  if (dn > 0.004) {
    pset(r.bp.frequency, lerp(f, clamp(1500 + s * 1.25, 1500, 3500), dn), t, 0.05);
    pset(r.bp.Q, lerp(0.68, 0.42, dn), t, 0.1);
    pset(r.pk.frequency, lerp(clamp(2800 + s * 0.7, 2800, 4600), clamp(3400 + s * 0.9, 3400, 6200), dn), t, 0.07);
    pset(r.pk.gain, lerp(clamp(2.2 + s * 0.0014, 2.2, 4.4), clamp(3.4 + s * 0.0014, 3.4, 5.6), dn), t, 0.1);
    pset(r.air.frequency, lerp(clamp(4200 + s * 0.9, 4200, 6200), 8600, dn), t, 0.07);
    pset(r.hp.frequency, lerp(clamp(300 + s * 0.14, 300, 520), 250, dn), t, 0.09);
    pset(r.res.frequency, lerp(clamp(1450 + s * 0.9, 1450, 3100), 2450, dn), t, 0.06);
    pset(r.gRes.gain, lerp(clamp(0.25 + s * 0.0007, 0.25, 1.1), 0.85, dn), t, 0.08);
    pset(r.gFold.gain, lerp(clamp(0.45 - s * 0.0003, 0.05, 0.45), 0.02, dn), t, 0.12);
    pset(r.gDry.gain, lerp(18, 21, dn), t, 0.12);
    pset(r.d2.gain, lerp(0.30, 0.44, dn), t, 0.12);
    pset(r.gr2.playbackRate, g2 * 1.35, t, 0.05);
  }
  /* ПЕРЕГРЕВ: тон трения задран на 20%, тело шумнее — палец «визжит».
     Это тот же голос, только быстрее: ничего не перезапускается. */
  var ov = S.overheated ? 1.2 : 1;
  if (ov > 1) {
    pset(r.pk.gain, (clamp(2.2 + s * 0.0014, 2.2, 4.4)) * 1.3, t, 0.08);
    pset(r.gDry.gain, 18 * 1.25, t, 0.1);
    pset(r.gr1.playbackRate, g1 * 1.2, t, 0.09);
    pset(r.gr2.playbackRate, g2 * 1.2, t, 0.05);
  }
  /* скорость прокрутки шума чуть плавает — каждый проход пальца не копия прошлого */
  for (var k = 0; k < r.nsrc.length; k++) {
    pset(r.nsrc[k].playbackRate, r.rates[k] * (0.92 + Math.random() * 0.18) * ov, t, 0.14);
  }
}
/* Один шаг пальца по коже — не новый звук, а поправка того же голоса трения. */
function playScratch(speed, now) {
  if (!AU.ctx || AU.muted) return;
  var r = rubStart();
  if (!r) return;
  AU.rubLast = now || performance.now();
  rubApply(r, speed, AU.ctx.currentTime);
}
/* Кадровый надзиратель: палец встал или ушёл с кожи — трение сразу гаснет,
   а через полсекунды граф вовсе закрывается, чтобы не жечь процессор. */
function rubFrame(now) {
  var r = AU.rub;
  if (!r || !AU.ctx) return;
  var idle = (now || performance.now()) - AU.rubLast;
  /* погасили один раз — и не дёргаем параметр каждым кадром */
  if (idle > 80 && !r.off) { r.off = 1; pset(r.g.gain, 0.0001, AU.ctx.currentTime, 0.06); }
  if (idle > 600) rubStop();
}

function beep(freq, dur, type, vol, slideTo) {
  if (!AU.ctx || AU.muted) return;
  try {
    var t = AU.ctx.currentTime;
    var o = AU.ctx.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    var g = AU.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(AU.master);
    o.start(t); o.stop(t + dur + 0.02);
  } catch (e) {}
}

function chime() { beep(880, 0.35, 'sine', 0.14); setTimeout(function () { beep(1320, 0.45, 'sine', 0.12); }, 110); }
function rumble() {
  if (!AU.ctx || AU.muted) return;
  try {
    var t = AU.ctx.currentTime;
    var src = AU.ctx.createBufferSource(); src.buffer = AU.noise; src.loop = true;
    var lp = AU.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 90;
    var g = AU.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    src.connect(lp); lp.connect(g); g.connect(AU.master);
    src.start(t); src.stop(t + 2.3);
  } catch (e) {}
}
function sparkle() { [1046, 1318, 1568, 2093].forEach(function (f, i) { setTimeout(function () { beep(f, 0.3, 'triangle', 0.1); }, i * 90); }); }
function whoosh() { beep(2400, 0.6, 'sawtooth', 0.06, 600); }

/* ---------------- ЗВУКИ СОБЫТИЙ ----------------
    Игорь: сверху играет встроенный голос (игорь-8.m4a). Если буфер ещё не
    декодировался или кодек не поддержан, вместо голоса — синтезированная
    «труба-нытьё»: тот же comedic-жест, просто из осцилляторов. */
function sadHorn() {
  if (!AU.ctx || AU.muted) return;
  try {
    var t = AU.ctx.currentTime;
    var o = AU.ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(392, t);
    o.frequency.linearRampToValueAtTime(330, t + 0.35);
    o.frequency.linearRampToValueAtTime(392, t + 0.55);
    o.frequency.linearRampToValueAtTime(294, t + 1.0);
    var lp = AU.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 4;
    var g = AU.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.20, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
    var vib = AU.ctx.createOscillator(); vib.frequency.value = 5.5;
    var vg = AU.ctx.createGain(); vg.gain.value = 14;
    vib.connect(vg); vg.connect(o.frequency); vib.start(t); vib.stop(t + 1.1);
    o.connect(lp); lp.connect(g); g.connect(AU.master);
    o.start(t); o.stop(t + 1.1);
  } catch (e) {}
}
function igorVoice() {
  var h = clipPlay('igor', { vol: 0.95, fade: 0.01 });
  if (!h) { sadHorn(); if (AU.clip.igor === undefined) AU.clipWant.igor = { opts: { vol: 0.95 } }; }
  return h;
}
/* ---------------- ЗВУК «ЮВЕЛИРА» ----------------
    Событие играет встроенную реплику (jeweler.m4a, base64
    в файле). Если буфер ещё не декодировался или кодек его не потянул —
    синтезированный «хрусталь»: высокий колокольчик с обертонами и
    короткая стеклянная искра сверху. Тот же жест, просто из осцилляторов. */
function crystalPing() {
  if (!AU.ctx || AU.muted) return;
  try {
    [[2093, 1.0], [3136, 0.6], [4187, 0.42], [5274, 0.3]].forEach(function (p, i) {
      setTimeout(function () { beep(p[0], 0.7, 'sine', 0.1 * p[1]); }, i * 70);
    });
    var t = AU.ctx.currentTime;
    var src = AU.ctx.createBufferSource(); src.buffer = AU.noise;
    var hp = AU.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5200;
    var g = AU.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    src.connect(hp); hp.connect(g); g.connect(AU.master);
    src.start(t); src.stop(t + 0.55);
  } catch (e) {}
}
function jewelerTune() {
  var h = clipPlay('jew', { vol: 0.95, fade: 0.02 });
  if (h) { AU.jew = h; return h; }
  crystalPing();
  if (AU.clip.jew === undefined) AU.clipWant.jew = { opts: { vol: 0.95 } };
  return null;
}
function jewStop() {
  if (AU.jew) { clipStop(AU.jew, 0.35); AU.jew = null; }
}
/* ---------------- ГОЛОСА «РУССКОГО», «нИГОРЯ» И «КИТАЙЦА» ----------------
   Те же файлы рядом со страницей, что и у остальных событий, но играются
   ОДИН РАЗ: длительность события подогнана под длину дорожки, так что
   трек стартует с событием и замолкает вместе с ним.
   Синтезированный жест включается ТОЛЬКО если файл заведомо недоступен
   (AU.clip[имя] === null: file://, пустой токен сборки, сбой fetch или
   кодек). Если буфер ещё декодируется (undefined), голос встанет в
   очередь AU.clipWant и зазвучит, как только будет готов — награждать
   кадр двумя дорожками не нужно. */
function rusVoice() {
  var h = voicePlay('rus', 0.90);
  if (!h && AU.clip.rus === null) rusSynth();
  return h;
}
function negVoice() {
  var h = voicePlay('neg', 0.90);
  if (!h && AU.clip.neg === null) negSynth();
  return h;
}
function chnVoice() {
  var h = voicePlay('chn', 0.90);
  if (!h && AU.clip.chn === null) chnSynth();
  return h;
}
/* Рваный «зиппер» — джинса натягивается на мошонку. */
function denimRip() {
  if (!AU.ctx || AU.muted || !AU.noise) return;
  try {
    var t = AU.ctx.currentTime;
    var src = AU.ctx.createBufferSource(); src.buffer = AU.noise; src.loop = true;
    var bp = AU.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(700, t);
    bp.frequency.exponentialRampToValueAtTime(4200, t + 0.42);
    var g = AU.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.30, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    src.connect(bp); bp.connect(g); g.connect(AU.master);
    src.start(t); src.stop(t + 0.55);
  } catch (e) {}
}
/* Паровой клапан — «пшшш» после перегрева. */
function steam() {
  if (!AU.ctx || AU.muted || !AU.noise) return;
  try {
    var t = AU.ctx.currentTime;
    var src = AU.ctx.createBufferSource(); src.buffer = AU.noise; src.loop = true;
    var hp = AU.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1600;
    var pk = AU.ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 3800; pk.Q.value = 1.2; pk.gain.value = 8;
    var g = AU.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.26, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    src.connect(hp); hp.connect(pk); pk.connect(g); g.connect(AU.master);
    src.start(t); src.stop(t + 0.95);
  } catch (e) {}
}
/* Пружина + высокий чим: отдача «Сверхзуда». */
function spring() {
  beep(200, 0.2, 'sine', 0.22, 800);
  setTimeout(function () { beep(820, 0.26, 'triangle', 0.13, 320); }, 90);
  setTimeout(function () { beep(1560, 0.3, 'sine', 0.1); }, 150);
}
/* 8-битный победный джингл (арпеджио C-E-G-C) — кодовое слово. */
function jingle8() {
  var n = [523, 659, 784, 1046, 1318];
  n.forEach(function (f, i) {
    setTimeout(function () { beep(f, 0.16, 'square', 0.12); }, i * 90);
  });
  setTimeout(function () { beep(1046, 0.5, 'square', 0.13); }, n.length * 90);
}

/* ---------------- МУЗЫКА «МЕКСИКАНЦА» ----------------
    Основной путь — встроенный mexican.m4a по кругу. Если декодирование не
    удалось (кодек/пустой токен), играет синтезированный марьячи: труба плюс
    гуитаррон. Планирование по времени контекста, а не по кадрам, поэтому
    темп не зависит от FPS. */
function trumpetNote(f, t, dur, vol) {
  var o = AU.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
  var lp = AU.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t);
  lp.frequency.exponentialRampToValueAtTime(1200, t + dur);
  var g = AU.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
  g.gain.setValueAtTime(vol, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  var vib = AU.ctx.createOscillator(); vib.frequency.value = 6.2;
  var vg = AU.ctx.createGain(); vg.gain.value = f * 0.012;
  vib.connect(vg); vg.connect(o.frequency); vib.start(t); vib.stop(t + dur + 0.02);
  o.connect(lp); lp.connect(g); g.connect(AU.master);
  o.start(t); o.stop(t + dur + 0.02);
}
function pluckNote(f, t, dur, vol) {
  var o = AU.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
  var g = AU.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(AU.master);
  o.start(t); o.stop(t + dur + 0.02);
}
var MEX_MEL = [392, 392, 523, 659, 784, 0, 659, 523, 587, 659, 784, 880, 784, 659, 523, 0,
               587, 587, 659, 784, 880, 0, 784, 659, 523, 587, 659, 523, 440, 0, 392, 0];
var MEX_BASS = [98, 147, 98, 123];
function mariachiSynthStart() {
  if (!AU.ctx || AU.synth) return;
  var st = { i: 0, t0: AU.ctx.currentTime + 0.06, id: 0, step: 0.19 };
  st.id = setInterval(function () {
    if (!AU.ctx || AU.ctx.state !== 'running') return;
    var ahead = AU.ctx.currentTime + 0.7;
    for (var guard = 0; guard < 40; guard++) {
      var t = st.t0 + st.i * st.step;
      if (t >= ahead) break;
      var f = MEX_MEL[st.i % MEX_MEL.length];
      if (f) trumpetNote(f, t, st.step * 0.95, 0.11);
      if (st.i % 2 === 0) pluckNote(MEX_BASS[(st.i / 2) % MEX_BASS.length], t, 0.3, 0.18);
      st.i++;
    }
  }, 250);
  AU.synth = st;
}
function mariachiSynthStop() {
  if (!AU.synth) return;
  try { clearInterval(AU.synth.id); } catch (e) {}
  AU.synth = null;
}
function mariachiStart() {
  if (!AU.ctx || AU.mex) return;
  var h = clipPlay('mex', { vol: 0.5, loop: true, fade: 0.3 });
  if (!h) {
    if (AU.clip.mex === undefined) { AU.clipWant.mex = { kind: 'music' }; clipLoad('mex'); return; }
    mariachiSynthStart();
    return;
  }
  AU.mex = h;
}
function mariachiStop() {
  if (AU.mex) { clipStop(AU.mex, 0.45); AU.mex = null; }
  mariachiSynthStop();
}

/* ---------------- ХРАП В «РЕЖИМЕ СНА» ----------------
    Тихий низкочастотный гул, который дышит примерно раз в две секунды:
    розовый шум через lowpass 300 Гц плюс низкий «ррр»-осциллятор, оба
    заперты синусоидой 0.5 Гц (вдох-выдох). Это НЕ тремоло голоса трения —
    тут оно и нужно, потому что храп и есть периодический звук. */
function snoreStart() {
  if (!AU.ctx || AU.snore || !AU.pink) return;
  try {
    var t = AU.ctx.currentTime;
    var g = AU.ctx.createGain(); g.gain.value = 0.0001;
    var lp = AU.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; lp.Q.value = 0.8;
    var src = AU.ctx.createBufferSource(); src.buffer = AU.pink; src.loop = true; src.playbackRate.value = 0.45;
    var o = AU.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 62;
    var og = AU.ctx.createGain(); og.gain.value = 0.35;
    var lfo = AU.ctx.createOscillator(); lfo.frequency.value = 0.5;
    var lg = AU.ctx.createGain(); lg.gain.value = 0.055;
    var base = AU.ctx.createGain(); base.gain.value = 0.055;
    src.connect(lp); o.connect(og); og.connect(lp);
    lp.connect(base); base.connect(g); g.connect(AU.master);
    lfo.connect(lg); lg.connect(base.gain);
    src.start(t); o.start(t); lfo.start(t);
    g.gain.linearRampToValueAtTime(0.85, t + 1.2);
    AU.snore = { g: g, nodes: [src, o, lfo] };
  } catch (e) { AU.snore = null; }
}
function snoreStop() {
  if (!AU.snore) return;
  var s = AU.snore; AU.snore = null;
  if (!AU.ctx) return;
  try {
    var t = AU.ctx.currentTime;
    s.g.gain.cancelScheduledValues(t);
    s.g.gain.setValueAtTime(s.g.gain.value, t);
    s.g.gain.linearRampToValueAtTime(0.0001, t + 0.4);
    s.nodes.forEach(function (n) { try { n.stop(t + 0.5); } catch (e) {} });
  } catch (e) {}
}
