/* Собирает игру в ОДИН html-файл.

      node tools/build.js            → dist/index.html   (боевая сборка)
      node tools/build.js --debug    → dist/debug.html   (с окнами __DBG / __GS)

   Внутри артефакта всё своё: CSS из src/hud.css, конфиг из config/, сэмплы
   из audio/ (base64). Внешних ссылок ровно две — Three.js и OrbitControls.

   Конфиг складывается слоями (поздний перекрывает ранний):
      config/default.json            то, что в репозитории
      S3D_SUPABASE_URL / S3D_SUPABASE_KEY   переменные окружения (в CI — из secrets)
      config/local.json              локальный файл, в репозиторий не попадает
   Пустой url/anonKey = таблица лидеров мягко выключена, игра работает без БД. */
const fs = require('fs'), p = require('path');

const TOOL = __dirname;
const ROOT = p.join(TOOL, '..');
const SRC = p.join(ROOT, 'src');
const DIST = p.join(ROOT, 'dist');
const debug = process.argv.indexOf('--debug') >= 0;

/* Порядок склейки менять нельзя: js1..js6 сливаются в ОДИН IIFE, и переменные
   верхнего уровня (S, CFG, W, FORM, CM, WOB, TEST, AU, hairData, …) общие.
   js1_core открывает IIFE, js6_meta закрывает. */
const files = ['js1_core.js', 'js2_body.js', 'js3_scene.js', 'js4_game.js',
               'js5_loop.js', 'js6_meta.js'];

/* ---------------- конфиг ---------------- */
function readJson(f, optional) {
  if (!fs.existsSync(f)) {
    if (optional) return null;
    throw new Error('нет файла конфига: ' + f);
  }
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); }
  catch (e) { throw new Error('битый JSON в ' + f + ': ' + e.message); }
}
function deepMerge(a, b) {
  const o = Object.assign({}, a);
  for (const k in b) {
    const v = b[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) {
      o[k] = deepMerge(o[k], v);
    } else o[k] = v;
  }
  return o;
}
const cfg = readJson(p.join(ROOT, 'config', 'default.json'));
const env = {};
if (process.env.S3D_SUPABASE_URL) env.leaderboard = { url: process.env.S3D_SUPABASE_URL };
if (process.env.S3D_SUPABASE_KEY) env.leaderboard = deepMerge(env.leaderboard || {}, { anonKey: process.env.S3D_SUPABASE_KEY });
const local = readJson(p.join(ROOT, 'config', 'local.json'), true);
const full = deepMerge(deepMerge(cfg, { runtime: env }), local || {});

/* В страницу уходит meta + runtime: сборочное (cdn, список звука) странице не нужно. */
const runtime = deepMerge({ meta: (full.meta || {}) }, full.runtime || {});
/* Чит-панель — инструмент разработки. Боевая сборка обязана строить её ВЫКЛЮЧЕННОЙ
   (иначе любой посетитель крутит очки в общей таблице лидеров), а --debug включает
   её автоматически: возиться с config/local.json ради отладки не нужно. */
if (debug) runtime.debug = deepMerge(runtime.debug || {}, { cheatPanel: true });

/* ---------------- исходники ---------------- */
const headRaw = fs.readFileSync(p.join(SRC, 'shell_head.html'), 'utf8');
if (headRaw.indexOf('/*__HUD_CSS__*/') < 0) throw new Error('в shell_head.html нет маркера /*__HUD_CSS__*/');
const head = headRaw.split('/*__HUD_CSS__*/').join(fs.readFileSync(p.join(SRC, 'hud.css'), 'utf8'));

let js = files.map(f => {
  const fp = p.join(SRC, 'js', f);
  if (!fs.existsSync(fp)) throw new Error('нет исходника ' + fp);
  return fs.readFileSync(fp, 'utf8');
}).join('\n');

/* ---------------- конфиг в код ---------------- */
if (js.indexOf('__CFG_JSON__') < 0) throw new Error('в исходниках нет токена конфига __CFG_JSON__');
js = js.split('__CFG_JSON__').join(JSON.stringify(runtime));

/* ---------------- вшитый звук ----------------
   Сэмплы (голос Игоря, марьячи, реплика Ювелира) едут внутри страницы как
   base64: игра обязана оставаться ОДНИМ файлом. Список — в конфиге
   (build.audio), файлы в audio/. Нет файла — пустая строка и предупреждение:
   звук синтезируется, игра не падает. Base64 раздувает звук на ~33 % — это
   осознанная плата за самодостаточный файл. */
for (const item of ((full.build && full.build.audio) || [])) {
  const tok = '__AUDIO_' + item.key + '__';
  if (js.indexOf(tok) < 0) throw new Error('audio token not found: ' + tok);
  const fp = p.join(ROOT, 'audio', item.file);
  if (!fs.existsSync(fp)) {
    console.warn('WARN: нет файла audio/' + item.file + ' — ' + item.key + ' будет синтезироваться');
    js = js.split(tok).join('');
    continue;
  }
  js = js.split(tok).join(fs.readFileSync(fp).toString('base64'));
}

/* ---------------- отладочные хуки (только --debug) ---------------- */
if (debug) {
  const hooks = fs.readFileSync(p.join(TOOL, 'debug_hooks.js'), 'utf8');
  if (js.indexOf('  bindInput();') < 0) throw new Error('bindInput() not found — hooks cannot be injected');
  js = js.replace('  bindInput();', hooks + '\n  bindInput();');
}

const cdn = (((full.build && full.build.cdn) || []).map(u => '<script src="' + u + '"></script>')).join('\n');
const out = head + '\n' + cdn + '\n<script>\n' + js + '\n</script>\n</body>\n</html>\n';
if (!fs.existsSync(DIST)) fs.mkdirSync(DIST, { recursive: true });
const target = debug ? p.join(DIST, 'debug.html') : p.join(DIST, 'index.html');
fs.writeFileSync(target, out);
/* GitHub Pages: .nojekyll отключает обработку Jekyll, иначе папки вида _site и
   подчёркнутые файлы вырезаются, а сборка просто копируется как есть */
if (!debug) fs.writeFileSync(p.join(DIST, '.nojekyll'), '');
/* сборщик печатает ЧИСЛО СИМВОЛОВ, а не байт: кириллица в комментариях в UTF-8
   идёт по 2 байта */
console.log((debug ? 'dist/debug.html' : 'dist/index.html') + ' written, ' + out.length + ' chars' +
  ' | supabase=' + (runtime.leaderboard && runtime.leaderboard.url ? 'on' : 'off') +
  ' | ver=' + ((full.meta && full.meta.version) || '?'));
