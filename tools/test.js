/* Модульные (unit) тесты БЕЗ браузера.

       node tools/test.js                 — все tests/*.test.js
       node tools/test.js tests/gold.test.js
       node tools/test.js --expect=регулярка   — код 1, если сводной строки нет в выводе

    Как это работает. Игра — ОДИН IIFE (js1 открывает `(function () {`, js6
    закрывает `})();`), наружу ничего не отдаётся. Раннер делает ровно то же,
    что tools/build.js с токенами, но строкой:
      1) читает src/js в порядке из массива `files` в tools/build.js;
      2) подставляет вместо __CFG_JSON__ ТЕСТОВЫЙ конфиг той же формы, что
         уезжает в страницу ({meta, runtime});
      3) режим 'strip' (рабочий): вырезает из текста `(function () {` и
         ПОСЛЕДНЕЕ `})();`, оборачивает в свою function(){}, добавляет
         эпилог-экспорт геттерами/сеттерами — так тест читает и пишет
         настоящие переменные области видимости игры (S, scratchAccum, CFG…);
      4) режим 'iife' (для сравнения): код идёт как есть — он исполняется,
         но снаружи не видно НИ-ОД-НО-ГО символа. Режим показан в тесте,
         чтобы было видно, почему пришлось резать IIFE.
    Внутри — свой vm-контекст со стабами окружения (THREE, document, window,
    localStorage, performance, fetch). Стаб ТОЛЬКО окружение: сама проверяемая
    логика (pickEvent, addScore, cleanName, cfgGet, goldMaskAt, scratchMove)
    исполняется НАСТОЯЩИМ кодом из src/.

    ОЖИДАЕМЫЕ XFAIL. Живые баги игры помечены knownBug(id, …) и перечислены в
    EXPECTED_XFAILS ниже. Такой тест ОБЯЗАН падать: он и есть доказательство
    бага, в выводе он печатается строкой «BUG …» и в сводке идёт как
    known-bug=N. Если он прошёл (баг починили) или если список и регистр
    разошлись — это stale-xfail, и прогон падает с кодом 1: xfail надо
    перевести в обычное утверждение (или починить баг). --strict роняет прогон
    даже при живых xfail — так CI не даст забыть про баги.

    Файлы src/, tools/ (кроме этого), .github/, config/, supabase/ не трогает. */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

/* ---------------- порядок файлов берём из сборщика ---------------- */
function buildOrder() {
  const src = fs.readFileSync(path.join(__dirname, 'build.js'), 'utf8');
  const m = src.match(/const files = \[([\s\S]*?)\];/);
  if (!m) throw new Error('в tools/build.js не найден массив files — порядок неизвестен');
  return m[1].split(',').map(s => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
}

/* ---------------- тестовый конфиг ----------------
   Форма та же, что кладёт в страницу build.js: {meta, runtime}. Значения
   специально отличаются от дефолтов в коде: иначе проверка «конфиг реально
   читается» была бы пустой. */
function deepMerge(a, b) {
  const o = Object.assign({}, a);
  Object.keys(b || {}).forEach(k => {
    const v = b[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) o[k] = deepMerge(o[k], v);
    else o[k] = v;
  });
  return o;
}
function testConfig(over) {
  const base = {
    meta: { title: 'TEST', version: '0.0-test' },
    runtime: {
      bestKey: 'test_best_key',
      player: { cookie: 'test_name', storeKey: 'test_store_key', cookieDays: 7, minLen: 3, maxLen: 12, fallback: 'ТЕСТ' },
      leaderboard: { enabled: true, url: '', anonKey: '', rpcTop: 'scores_top', rpcSubmit: 'scores_submit',
                     top: 5, timeoutMs: 10, retryMs: 0, minSubmitMs: 0, minScore: 5, maxScore: 999999 },
      debug: { cheatPanel: true }
    }
  };
  return deepMerge(base, over || {});
}

/* ---------------- стабы окружения ----------------
   Минимальные: только чтобы настоящий код загрузился и вызывался. Никакой
   подмены проверяемой логики. */
function makeElement(id, doc) {
  const el = {
    id: id, tagName: 'DIV', style: { setProperty() {} },
    children: [], parentNode: null, value: '', textContent: '', innerHTML: '',
    classList: {
      _s: Object.create(null),
      add(c) { this._s[c] = 1; }, remove(c) { delete this._s[c]; },
      contains(c) { return !!this._s[c]; }, toggle(c) { this.contains(c) ? this.remove(c) : this.add(c); }
    },
    _on: Object.create(null),
    appendChild(ch) { this.children.push(ch); ch.parentNode = this; return ch; },
    removeChild(ch) { const i = this.children.indexOf(ch); if (i >= 0) this.children.splice(i, 1); if (ch) ch.parentNode = null; return ch; },
    addEventListener(t, f) { (this._on[t] = this._on[t] || []).push(f); },
    removeEventListener() {}, setAttribute() {}, getAttribute() { return null; },
    querySelector() { return null; }, focus() {}, blur() {}, select() {}, click() {},
    getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; },
    fire(t, ev) { (this._on[t] || []).forEach(f => f(ev || { type: t, target: this })); }
  };
  Object.defineProperty(el, 'firstChild', { get() { return el.children.length ? el.children[0] : null; } });
  Object.defineProperty(el, 'clientWidth', { get() { return 800; } });
  Object.defineProperty(el, 'clientHeight', { get() { return 600; } });
  if (id === 'canvas' || id === '#canvas' || id === 'c') {
    el.getContext = function (kind) {
      if (kind === '2d') return {
        createRadialGradient() { return { addColorStop() {} }; }, createLinearGradient() { return { addColorStop() {} }; },
        fillRect() {}, clearRect() {}, drawImage() {}, getImageData(x, y, w, h) { return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }; },
        putImageData() {}, beginPath() {}, arc() {}, fill() {}, moveTo() {}, lineTo() {}, stroke() {}, save() {}, restore() {},
        translate() {}, rotate() {}, scale() {}, fillText() {}, measureText() { return { width: 0 }; }, set fillStyle(v) {}, set strokeStyle(v) {}
      };
      return { getExtension() { return null; }, getParameter() { return 0; }, getShaderPrecisionFormat() { return { rangeMin: 1, rangeMax: 1, precision: 1 }; } };
    };
    el.toDataURL = function () { return 'data:,'; };
  }
  return el;
}

function makeTHREE() {
  function V3(x, y, z) { this.x = x || 0; this.y = y || 0; this.z = z || 0; }
  V3.prototype = {
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
    clone() { return new V3(this.x, this.y, this.z); },
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; },
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; },
    addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; },
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; },
    length() { return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z); },
    lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; },
    normalize() { const l = this.length() || 1; return this.multiplyScalar(1 / l); },
    distanceTo(v) { return Math.sqrt(this.distanceToSquared(v)); },
    distanceToSquared(v) { const a = this.x - v.x, b = this.y - v.y, c = this.z - v.z; return a * a + b * b + c * c; },
    dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; },
    cross(v) { const x = this.y * v.z - this.z * v.y, y = this.z * v.x - this.x * v.z, z = this.x * v.y - this.y * v.x; return this.set(x, y, z); },
    setFromMatrixColumn(m, i) { const e = m.elements; return this.set(e[i], e[i + 1], e[i + 2]); },
    applyMatrix4() { return this; }, applyQuaternion() { return this; }, setLength(l) { return this.normalize().multiplyScalar(l); }
  };
  function Color(r, g, b) {
    this.r = this.g = this.b = 1;
    if (typeof r === 'number' && g === undefined && b === undefined) this.setHex(r);
    else if (typeof r === 'number') this.setRGB(r, g, b);
    else if (typeof r === 'string') this.setHex(parseInt(r.replace('#', ''), 16) || 0);
  }
  Color.prototype = {
    set(v) { if (v instanceof Color) return this.copy(v); if (typeof v === 'number') return this.setHex(v); return this; },
    setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; return this; },
    setHex(h) { h = Math.floor(h); this.r = ((h >> 16) & 255) / 255; this.g = ((h >> 8) & 255) / 255; this.b = (h & 255) / 255; return this; },
    getHex() { return (Math.round(this.r * 255) << 16) ^ (Math.round(this.g * 255) << 8) ^ Math.round(this.b * 255); },
    copy(c) { this.r = c.r; this.g = c.g; this.b = c.b; return this; }, clone() { return new Color().copy(this); },
    lerp(c, t) { this.r += (c.r - this.r) * t; this.g += (c.g - this.g) * t; this.b += (c.b - this.b) * t; return this; },
    lerpColors(a, b, t) { return this.copy(a).lerp(b, t); },
    multiplyScalar(s) { this.r *= s; this.g *= s; this.b *= s; return this; },
    offsetHSL() { return this; }, getHSL(t) { return (t || (t = {})).h = t.s = t.l = 0, t; },
    toArray(a) { a = a || []; a.push(this.r, this.g, this.b); return a; }, isColor: true
  };
  function Obj3D() {
    this.position = new V3(); this.rotation = new V3(); this.scale = new V3(1, 1, 1);
    this.children = []; this.parent = null; this.visible = true;
    this.matrixWorld = { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] };
    this.userData = {};
  }
  Obj3D.prototype = {
    add(o) { if (o) this.children.push(o); return this; }, remove(o) { const i = this.children.indexOf(o); if (i >= 0) this.children.splice(i, 1); return this; },
    updateMatrixWorld() {}, updateMatrix() {}, lookAt() {}, translateX() {}, applyMatrix4() { return this; },
    worldToLocal(v) { return v; }, localToWorld(v) { return v; }, getWorldPosition(v) { return v || new V3(); },
    traverse(f) { f(this); this.children.forEach(c => c.traverse && c.traverse(f)); },
    rotateX() {}, rotateY() {}, rotateZ() {}, toScreenPosition: undefined
  };
  function Q() { this.x = 0; this.y = 0; this.z = 0; this.w = 1; }
  Q.prototype = { set() { return this; }, copy() { return this; }, clone() { return new Q(); }, setFromAxisAngle() { return this; },
    setFromEuler() { return this; }, setFromUnitVectors() { return this; }, slerp() { return this; }, multiply() { return this; }, conjugate() { return this; } };
  function M4() { this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  M4.prototype = { identity() { return this; }, copy() { return this; }, lookAt() { return this; }, compose() { return this; },
    makeRotationFromQuaternion() { return this; }, setPosition() { return this; }, multiply() { return this; } };
  function V2(x, y) { this.x = x || 0; this.y = y || 0; }
  V2.prototype = { set(x, y) { this.x = x; this.y = y; return this; }, copy(v) { this.x = v.x; this.y = v.y; return this; }, clone() { return new V2(this.x, this.y); } };
  function Clock() { this.elapsedTime = 0; }
  Clock.prototype = { getDelta() { return 0.016; }, getElapsedTime() { return this.elapsedTime; } };

  const base = {
    Vector2: V2, Vector3: V3, Quaternion: Q, Matrix4: M4, Color: Color, Object3D: Obj3D, Clock: Clock,
    Group: function () { Obj3D.call(this); }, Mesh: function () { Obj3D.call(this); },
    Points: function () { Obj3D.call(this); }, Scene: function () { Obj3D.call(this); },
    PerspectiveCamera: function () { Obj3D.call(this); }, OrthographicCamera: function () { Obj3D.call(this); },
    MeshStandardMaterial: function (p) { Object.assign(this, p || {}); },
    MeshPhysicalMaterial: function (p) { Object.assign(this, p || {}); },
    MeshBasicMaterial: function (p) { Object.assign(this, p || {}); },
    PointsMaterial: function (p) { Object.assign(this, p || {}); },
    BufferGeometry: function () { this.attributes = {}; this.index = null; },
    BufferAttribute: function (a, n) { this.array = a; this.itemSize = n; this.count = a ? a.length / n : 0; },
    Float32BufferAttribute: function (a, n) { this.array = a; this.itemSize = n; this.count = a.length / n; },
    CanvasTexture: function () {}, Texture: function () {}, AmbientLight: function () {}, DirectionalLight: function () {},
    HemisphereLight: function () {}, PointLight: function () {}, SpotLight: function () {}, Fog: function () {},
    WebGLRenderer: function () {}, Raycaster: function () {}, PMREMGenerator: function () {},
    SRGBColorSpace: 'srgb', ACESFilmicToneMapping: 4, PCFSoftShadowMap: 2, RepeatWrapping: 1000,
    AdditiveBlending: 2, DoubleSide: 2, FrontSide: 0,
    MathUtils: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), lerp: (a, b, t) => a + (b - a) * t,
                 degToRad: d => d * Math.PI / 180, randFloat: (a, b) => a + Math.random() * (b - a) }
  };
  base.Group.prototype = Object.create(Obj3D.prototype);
  base.Mesh.prototype = Object.create(Obj3D.prototype);
  base.Points.prototype = Object.create(Obj3D.prototype);
  base.Scene.prototype = Object.create(Obj3D.prototype);
  base.PerspectiveCamera.prototype = Object.create(Obj3D.prototype);
  /* пропущенное имя THREE.* — не падать, а отдать пустой класс: сцена в
     unit-тестах не строится, а сами проверяемые функции THREE не зовут */
  return new Proxy(base, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k !== 'string') return undefined;
      const C = function () { Obj3D.call(this); };
      C.prototype = Object.create(Obj3D.prototype);
      C.__stubName = k;
      t[k] = C;
      return C;
    }
  });
}

function makeEnv(opts) {
  opts = opts || {};
  const els = Object.create(null);
  const doc = {
    cookie: '', title: '', hidden: false, visibilityState: 'visible',
    getElementById(id) { return els[id] || (els[id] = makeElement(id, doc)); },
    querySelector(sel) { return doc.getElementById(String(sel).replace(/^#/, '')); },
    querySelectorAll() { return []; },
    createElement(tag) { const e = makeElement('#' + tag, doc); e.tagName = String(tag).toUpperCase(); return e; },
    addEventListener() {}, removeEventListener() {},
    fullscreenElement: null
  };
  doc.body = makeElement('body', doc);
  doc.documentElement = makeElement('html', doc);
  /* Кука: стаб разберен и атрибуты, которые пишет игра (js6_meta.js:cookieSet —
     «name=v; expires=<UTC>; path=/; SameSite=Lax»), иначе «просроченная» кука
     осталась бы живой и порядок «кука → localStorage → fallback» проверялся бы
     неверно. max-age поддерживается так же, как в браузере. Атрибуты пишутся в
     env.cookieLog — тест может проверить path/SameSite/sрок прямо по строке. */
  const jar = Object.create(null);
  const cookieLog = [];
  Object.defineProperty(doc, 'cookie', {
    get() { return Object.keys(jar).map(k => k + '=' + encodeURIComponent(jar[k])).join('; '); },
    set(v) {
      const raw = String(v), bits = raw.split(';'), kv = bits[0], i = kv.indexOf('=');
      cookieLog.push(raw);
      if (i <= 0) return;
      const name = kv.slice(0, i).trim();
      let expiresAt = Infinity;                       // session-cookie
      for (let b = 1; b < bits.length; b++) {
        const at = bits[b].trim().toLowerCase();
        if (at.indexOf('max-age=') === 0) {
          const n = parseInt(at.slice(8), 10);
          if (isFinite(n)) expiresAt = Date.now() + n * 1000;
        } else if (at.indexOf('expires=') === 0) {
          const t = Date.parse(at.slice(8));
          expiresAt = isFinite(t) ? t : 0;            // нечитаемая дата = кука мертва
        }
      }
      const value = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
      if (expiresAt <= Date.now()) { delete jar[name]; return; }
      jar[name] = value;
    }
  });

  const store = Object.create(null);
  const ls = {
    getItem(k) { const v = store[String(k)]; return v === undefined ? null : v; },
    setItem(k, v) { store[String(k)] = String(v); },
    removeItem(k) { delete store[String(k)]; },
    clear() { for (const k in store) delete store[k]; }
  };

  const clock = { t: opts.t0 === undefined ? 10000 : opts.t0 };
  const timers = { ids: 0, list: [], raf: [] };
  const logs = [];
  const net = { calls: [] };

  const win = {
    innerWidth: opts.w || 1280, innerHeight: opts.h || 800, devicePixelRatio: 1,
    localStorage: ls, sessionStorage: ls, performance: { now: () => clock.t },
    requestAnimationFrame(cb) { timers.raf.push(cb); return timers.raf.length; },
    cancelAnimationFrame() {}, setTimeout() {}, clearTimeout() {}, setInterval() {}, clearInterval() {},
    addEventListener() {}, removeEventListener() {}, matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; },
    getComputedStyle() { return { getPropertyValue() { return ''; } }; },
    scrollTo() {}, focus() {}, location: { href: 'http://127.0.0.1/', search: '', hash: '', protocol: 'http:' },
    navigator: { userAgent: 'node-test', maxTouchPoints: 0 },
    WebGLRenderingContext: opts.noWebgl ? undefined : function () {},
    fetch: null
  };
  /* fetch-стаб с записью вызовов (для тестов таблицы лидеров, если понадобятся) */
  if (opts.fetch) {
    win.fetch = function (url, init) {
      net.calls.push({ url: url, init: init });
      const body = opts.fetchBody === undefined ? [] : opts.fetchBody;
      return Promise.resolve({ ok: opts.fetchOk !== false, status: 200, json: () => Promise.resolve(body), text: () => Promise.resolve(JSON.stringify(body)) });
    };
  }

  const sandbox = {
    THREE: makeTHREE(), document: doc, window: win, localStorage: ls,
    performance: { now: () => clock.t }, fetch: win.fetch,
    requestAnimationFrame: win.requestAnimationFrame, cancelAnimationFrame() {},
    setTimeout: function () { return 0; }, setInterval: function () { return 0; }, clearTimeout() {}, clearInterval() {},
    atob: b64 => Buffer.from(String(b64), 'base64').toString('binary'),
    btoa: s => Buffer.from(String(s), 'binary').toString('base64'),
    console: { log: (...a) => logs.push(['log', a.join(' ')]), warn: (...a) => logs.push(['warn', a.join(' ')]), error: (...a) => logs.push(['error', a.join(' ')]) },
    alert() {}, matchMedia: win.matchMedia, getComputedStyle: win.getComputedStyle,
    __SURFACE__: null, __LOAD_ERR__: null
  };
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  return { sandbox, doc, win, ls, store, jar, clock, timers, logs, net, els, cookieLog };
}

/* ---------------- имена, которые тест читает/пишет из области видимости ---- */
const SURFACE = [
  'CFG', 'cfgGet', 'S', 'COMBO', 'clamp', 'lerp', 'smoothstep',
  'W', 'H', 'camera', 'pointerNDC', 'raycaster', 'sacMesh', 'sacGeo', 'particles',
  'CM', 'FORM', 'formHalf', 'formDep', 'goldL', 'goldR',
  'GOLD_TOUCH', 'GOLD_EDGE', 'goldMaskAt', 'goldMaskAtHit', 'scratchMove', 'scratchAccum', 'scratchCount',
  'lastX', 'lastY', 'lastMoveT', 'addScore', 'setBonus', 'bonusMult', 'nowS', 'checkAchievements',
  'saveBest', 'saveBestLocal', 'flushRecordToast', 'REC_QUIET',
  'EVENT_INFO', 'pickEvent', 'startEvent', 'endEvent', 'updateEvents',
  'ICE_CAP', 'ICE_BURN', 'evLerp', 'shapeCalc', 'GROW', 'SHRINK', 'BOTTLE_SINK',
  'cleanName', 'playerName', 'playerNameSet', 'loadPlayerName', 'setPlayerName', 'LB', 'lbCfg', 'lbConfigured',
  'cookieGet', 'cookieSet', 'lbRecord', 'lbMineBest', 'applyRemoteBest', 'lbKey', 'NAME_BAD',
  'cheatEnabled', 'cheatShow', 'cheatFeed', 'CH_SEQ',
  'CF', 'cfCfg', 'cfConfigured', 'cfParse', 'cfLoad', 'cheatAllowed'
];

/* ---------------- ожидаемые xfail (живые баги игры) ----------------
    Список — часть контракта: каждый knownBug обязан быть здесь, а каждый
    пункт списка обязан быть зарегистрирован и ОБЯЗАН падать. Прошёл — значит
    баг починили и xfail надо перевести в обычное утверждение (stale-xfail,
    прогон краснеет). --strict роняет прогон даже при живых xfail — так CI не
    даст забыть про баги.
    Пусто = живых баг-репортов от unit-тестов нет: любой knownBug вне списка
    сразу даёт FAIL, а любой пункт списка без теста — stale-xfail. */
const EXPECTED_XFAILS = [
];

function epilogue() {
  let s = 'var __S__ = {};\n';
  SURFACE.forEach(n => {
    s += 'Object.defineProperty(__S__, ' + JSON.stringify(n) +
      ', {configurable: true, enumerable: true, get: function(){ return ' + n +
      '; }, set: function(v){ ' + n + ' = v; }});\n';
  });
  s += 'return __S__;';
  return s;
}

/* ---------------- загрузка игры ----------------
   mode 'strip' — IIFE вырезан строкой, эпилог-экспорт (рабочий путь);
   mode 'iife'  — код как есть: исполняется, но наружу ничего не отдаёт. */
function readSource(cfgOverride) {
  const files = buildOrder();
  const src = files.map(f => {
    const fp = path.join(ROOT, 'src', 'js', f);
    if (!fs.existsSync(fp)) throw new Error('нет исходника ' + fp);
    return fs.readFileSync(fp, 'utf8');
  });
  let js = src.join('\n');
  if (js.indexOf('__CFG_JSON__') < 0) throw new Error('в исходниках нет токена __CFG_JSON__');
  js = js.split('__CFG_JSON__').join(JSON.stringify(cfgOverride === null ? {} : (cfgOverride || testConfig())));
  /* звук в unit-режиме не нужен вовсе: AudioContext здесь стаб. Токены
     (base64 и путь к файлу рядом со страницей) обнуляем так же, как это
     делает сборщик при отсутствующем файле */
  ['IGOR', 'MEX', 'JEW', 'RUS', 'NEG', 'CHN'].forEach(k => {
    js = js.split('__AUDIO_' + k + '__').join('');
    js = js.split('__AUDIO_URL_' + k + '__').join('');
  });
  return { files, js };
}

function loadGame(opts) {
  opts = opts || {};
  const cfg = opts.config === undefined ? testConfig() : opts.config;
  const { files, js } = readSource(cfg);
  const env = makeEnv(opts);
  if (opts.seedStore) Object.keys(opts.seedStore).forEach(k => { env.store[k] = String(opts.seedStore[k]); });
  if (opts.seedCookie) Object.keys(opts.seedCookie).forEach(k => { env.jar[k] = String(opts.seedCookie[k]); });
  const ctx = vm.createContext(env.sandbox);

  if (opts.mode === 'iife') {
    /* ПУТЬ 1: ничего не режем. Текст тот же, что в index.html. */
    vm.runInContext(js, ctx, { filename: 'game.js' });
    return { env, files, surface: {}, chars: js.length, mode: 'iife',
             visible: Object.keys(env.sandbox).filter(k => SURFACE.indexOf(k) >= 0) };
  }

  /* ПУТЬ 2: вырезаем обёртку IIFE строкой — как build.js режет токены. */
  const openTok = '(function () {';
  const closeTok = '})();';
  const iOpen = js.indexOf(openTok);
  const iClose = js.lastIndexOf(closeTok);
  if (iOpen < 0 || iClose < 0) throw new Error('не нашёл обёртку IIFE для вырезания');
  const stripped = js.slice(0, iOpen) + js.slice(iOpen + openTok.length, iClose) + js.slice(iClose + closeTok.length);

  let surface;
  try {
    surface = vm.runInContext('(function(){\n' + stripped + '\n' + epilogue() + '\n})();', ctx, { filename: 'game.unit.js' });
  } catch (e) {
    const err = new Error('игра не загрузилась в unit-режиме: ' + e.message);
    err.stack += '\n' + String(e.stack || '').split('\n').slice(0, 6).join('\n');
    throw err;
  }
  if (!surface || typeof surface.pickEvent !== 'function') {
    throw new Error('ранний return из js1_core (THREE/WebGL-проверка) — экспорт не дошёл');
  }
  return { env, files, surface, chars: js.length, strippedChars: stripped.length, mode: 'strip',
           visible: SURFACE.filter(n => surface[n] !== undefined) };
}

/* ---------------- реестр тестов ----------------
   test(name, fn) — fn бросает исключение = провал. Реестр работает и сам:
   если файл запустили напрямую (`node tests/x.test.js`), он сам прогонит
   свои тесты и выставит код возврата. */
const SUITE = [];
const KNOWN_BUGS = [];
function test(name, fn) { SUITE.push({ name, fn, file: callerFile() }); }
function knownBug(id, name, where, fn) { KNOWN_BUGS.push({ id, name, where, fn, file: callerFile() }); }
function callerFile() {
  const st = (new Error()).stack.split('\n');
  for (let i = 2; i < st.length; i++) {
    const m = st[i].match(/\(([^()]*test[^()]*\.js):\d+:\d+\)/) || st[i].match(/at (.*test.*\.js):\d+:\d+/);
    if (m) return path.relative(ROOT, m[1]).replace(/\\/g, '/');
  }
  return '';
}

function assert(cond, msg) { if (!cond) throw new Error(msg || 'assert failed'); }
function eq(a, b, msg) {
  if (!(a === b || (a !== a && b !== b))) throw new Error((msg || 'eq') + ': получено ' + fmt(a) + ', ожидалось ' + fmt(b));
}
function ne(a, b, msg) { if (a === b) throw new Error((msg || 'ne') + ': значения совпадают — ' + fmt(a)); }
function near(a, b, tol, msg) {
  if (!(Math.abs(a - b) <= tol)) throw new Error((msg || 'near') + ': получено ' + fmt(a) + ', ожидалось ' + fmt(b) + ' ±' + tol);
}
function ok(msg) { return assert(true, msg); }
function isNum(v, msg) { if (typeof v !== 'number' || !isFinite(v)) throw new Error((msg || 'isNum') + ': ' + fmt(v)); return v; }
function fmt(v) {
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number') return String(v);
  if (v === null) return 'null';
  if (v === undefined) return 'undefined';
  try { return JSON.stringify(v).slice(0, 120); } catch (e) { return String(v); }
}
/* детерминированный ГПСЧ: статпроверки не должны зависеть от Math.random */
function rng(seed) {
  let s = seed >>> 0;
  return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

function runSuite(files, argv) {
  argv = argv || [];
  const verbose = argv.indexOf('--verbose') >= 0 || argv.indexOf('-v') >= 0;
  const strict = argv.indexOf('--strict') >= 0;
  const expect = (argv.map(a => (String(a).match(/^--expect=(.*)$/) || [])[1]).filter(Boolean))[0];
  const out = [];
  let passed = 0, failed = 0, kbRed = 0, stale = 0;
  const fails = [];
  const t0 = process.hrtime.bigint();

  files.forEach(f => {
    const abs = path.isAbsolute(f) ? f : path.join(ROOT, f);
    if (!fs.existsSync(abs)) { failed++; fails.push([f, 'нет файла теста']); return; }
    try { require(abs); } catch (e) { failed++; fails.push([path.relative(ROOT, f).replace(/\\/g, '/'), 'не загрузился: ' + e.message]); return; }
  });

  SUITE.forEach(t => {
    try {
      t.fn();
      passed++;
      if (verbose) out.push('  ok   ' + t.name);
    } catch (e) {
      failed++;
      fails.push([t.file, t.name, e]);
      out.push('  FAIL ' + t.name + '\n       ' + (e && e.message ? e.message : e));
    }
  });
  const seenX = Object.create(null);
  KNOWN_BUGS.forEach(t => {
    seenX[t.id] = 1;
    if (EXPECTED_XFAILS.indexOf(t.id) < 0) {
      failed++;
      fails.push([t.file, 'knownBug «' + t.id + '»: id нет в EXPECTED_XFAILS в tools/test.js',
        new Error('живой баг надо сначала записать в список (id, файл:строки, суть)')]);
      out.push('  FAIL knownBug «' + t.id + '» — id не заявлен в EXPECTED_XFAILS');
      return;
    }
    let red = false, why = '';
    try { t.fn(); } catch (e) { red = true; why = e && e.message ? e.message : String(e); }
    if (red) { kbRed++; out.push('  BUG  ' + t.name + '\n       ' + t.where + '\n       ' + why); }
    else {
      stale++;
      fails.push([t.file, 'xfail «' + t.id + '» прошёл',
        new Error('баг исправлен — переведи knownBug «' + t.id + '» в обычное test() и убери из EXPECTED_XFAILS')]);
      out.push('  STALE xfail «' + t.id + '» — тест ПРОШЁЛ: баг починен, переводите в обычное утверждение');
    }
  });
  /* сверка списка и регистра — только на полном прогоне: в `node --test tests/`
     и в `node tools/test.js tests/x.test.js` видна лишь часть xfail */
  if (files.length >= discoverTests().length) {
    EXPECTED_XFAILS.forEach(id => {
      if (seenX[id]) return;
      stale++;
      fails.push(['tools/test.js', 'xfail «' + id + '» не зарегистрирован ни в одном тесте',
        new Error('EXPECTED_XFAILS и регистр knownBug разошлись')]);
      out.push('  STALE xfail «' + id + '» — в списке есть, теста нет');
    });
  }

  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const summary = 'passed=' + passed + ' failed=' + failed + ' known-bug=' + kbRed +
    (stale ? ' stale-xfail=' + stale : '') + ' tests=' + (SUITE.length + KNOWN_BUGS.length) +
    ' time=' + (ms / 1000).toFixed(2) + 's';
  console.log(out.join('\n') + (out.length ? '\n' : ''));
  console.log('== ' + summary);
  if (verbose || failed || stale) {
    fails.forEach(f => console.log('!! ' + f[0] + ' — ' + f[1] + '\n   ' + (f[2] && f[2].stack ? f[2].stack.split('\n').slice(0, 3).join('\n   ') : f[2])));
  }
  if (expect && !new RegExp(expect).test(summary)) { console.log('!! --expect не найден: ' + expect); return 1; }
  if (strict && kbRed > 0) { console.log('!! --strict: ' + kbRed + ' живых багов помечены как xfail — прогон красным'); return 1; }
  return (failed > 0 || stale > 0) ? 1 : 0;
}

function discoverTests() {
  const dir = path.join(ROOT, 'tests');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => /\.test\.js$/.test(f)).sort().map(f => 'tests/' + f);
}

module.exports = { loadGame, testConfig, buildOrder, test, knownBug, assert, eq, ne, near, isNum, rng, ok, SURFACE,
                   runSuite, discoverTests, ROOT };

/* ---------------- точки входа ----------------
   a) `node tools/test.js [tests/…test.js] [flags]` — единый прогон;
   b) файл реестра (tests/*.test.js) запустили напрямую — прогнать то, что он
      сам зарегистрировал; так же работает `node --test tests/`, где каждый
      файл — самостоятельный прогон. */
if (require.main === module) {
  const argv = process.argv.slice(2);
  const given = argv.filter(a => /\.test\.js$/.test(a));
  process.exitCode = runSuite(given.length ? given : discoverTests(), argv);
} else if (module.parent && /tests[\\/][^\\/]*\.test\.js$/.test(module.parent.filename)) {
  const self = path.relative(ROOT, module.parent.filename).replace(/\\/g, '/');
  process.on('beforeExit', () => { if (!process.__TEST_RAN__) { process.__TEST_RAN__ = 1; process.exitCode = runSuite([self], process.argv.slice(2)); } });
}
