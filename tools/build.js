/* Собирает игру в ОДИН html-файл.

      node tools/build.js            → dist/index.html   (боевая сборка)
      node tools/build.js --debug    → dist/debug.html   (с окнами __DBG / __GS)
      node tools/build.js --out=cheat.html               → dist/cheat.html
                                       (рядом с index.html, не трогая его)

   Внутри артефакта всё своё: CSS из src/hud.css, конфиг из config/. Звук едет
   РЯДОМ с страницей файлами (dist/media/*.m4a), в коде только пути — см. ниже.
   Внешних ссылок ровно две — Three.js и OrbitControls.

   Конфиг складывается слоями (поздний перекрывает ранний):
      config/default.json            то, что в репозитории
      S3D_SUPABASE_URL / S3D_SUPABASE_KEY   переменные окружения (в CI — из secrets)
      config/local.json              локальный файл, в репозиторий не попадает
      CHEAT_ENABLED=true|false       чит-панель: перебивает и конфиг, и --debug
   Пустой url/anonKey = таблица лидеров мягко выключена, игра работает без БД.
   Разбор CHEAT_ENABLED — tools/cheat-env.js (тот же модуль читает tools/serve.js). */
const fs = require('fs'), p = require('path');
const cheatEnv = require('./cheat-env.js');

const TOOL = __dirname;
const ROOT = p.join(TOOL, '..');
const SRC = p.join(ROOT, 'src');
const DIST = p.join(ROOT, 'dist');
const debug = process.argv.indexOf('--debug') >= 0;
/* --out=<имя>.html — имя файла сборки вместо dist/index.html. Нужно, чтобы
   рядом с чистым index.html собрать отдельную чит-страницу (cheat.html) и НЕ
   трогать боевой артефакт. Имя обязано быть простым файлом: сборщик пишет
   только в dist/. */
const outArg = (process.argv.filter(a => a.indexOf('--out=') === 0)[0] || '').slice(6).trim();
const outName = outArg || (debug ? 'debug.html' : 'index.html');
if (!/^[A-Za-z0-9._-]+\.html$/.test(outName)) {
  throw new Error('--out= ждёт простое имя вида cheat.html, получено: ' + outName);
}

/* Порядок склейки менять нельзя: файлы сливаются в ОДИН IIFE, и переменные
   верхнего уровня (S, CFG, W, FORM, CM, WOB, TEST, AU, hairData, …) общие.
   js1_core открывает IIFE, js6_meta закрывает. js2a..js2f — разрезанный
   js2_body: форма / физика / сетка доли+золото / слои (маракасы, камень, деним) /
   сомбреро / костюм новых событий (ушанка, бандана, конусная шляпа, бутылки
   водки). Границы — по старым баннерам секций, порядок = порядок в файле. */
const files = ['js1_core.js',
               'js2a_form.js', 'js2b_phys.js', 'js2c_sac_gold.js', 'js2d_cover.js', 'js2e_sombrero.js',
               'js2f_costume.js',
               'js3_scene.js', 'js4_game.js', 'js5_loop.js', 'js6_meta.js'];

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

/* В страницу уходит {meta, runtime}; сборочное (cdn, список звука) странице не
   нужно. ВЕТКУ runtime сохраняем как есть: cfgGet (js1_core) не-`meta`/не-`runtime`
   пути считает от CFG.runtime. Раньше runtime сливали с meta в один плоский объект,
   и в боевой странице cfgGet('debug.cheatPanel'), cfgGet('player.cookie'),
   cfgGet('bestKey') промахивались в запасные значения кода, а оверрайд из
   config/local.json молча игнорировался — из-за этого в --debug-сборке не
   загоралась чит-панель (конфиг говорил «true», игра его не видела). */
const page = { meta: (full.meta || {}), runtime: deepMerge({}, full.runtime || {}) };
/* Чит-панель — инструмент разработки. Боевая сборка обязана строить её ВЫКЛЮЧЕННОЙ
   (иначе любой посетитель крутит очки в общей таблице лидеров), а --debug включает
   её автоматически: возиться с config/local.json ради отладки не нужно.
   Переменная окружения CHEAT_ENABLED — главный переключатель: true включает панель
   и в боевой сборке (для локальной отладки через tools/serve.js), false выключает
   даже в --debug. Значение зашивается в артефакт: страница статическая, окружение
   браузера ей недоступно. На Pages такой артефакт не уедет — ci.yml и release.yml
   валят сборку, если в dist/index.html есть "cheatPanel":true. */
const cheatWarn = cheatEnv.cheatFlagWarning(process.env);
if (cheatWarn) console.warn('WARN: ' + cheatWarn);
const cheatOn = cheatEnv.resolveCheat(process.env, { debug: debug, cfg: !!(page.runtime.debug && page.runtime.debug.cheatPanel) });
page.runtime.debug = deepMerge(page.runtime.debug || {}, { cheatPanel: cheatOn });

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
const pageJson = JSON.stringify(page);
/* Страховка от прежней плоской формы: без ветки runtime cfgGet в странице считает
   все пути от {} и игра живёт на запасных значениях кода. */
if (!JSON.parse(pageJson).runtime) throw new Error('в конфиг страницы не попала ветка runtime');
js = js.split('__CFG_JSON__').join(pageJson);

/* ---------------- звук ----------------
   Звук НЕ вшивается в страницу: файлы уходят рядом, в dist/<build.audioDir>/
   (по умолчанию media/), а в коде остаются только относительные пути — их
   подставляет сборщик вместо токенов __AUDIO_URL_KEY__. Страница грузит их
   через fetch при первом запуске звука и декодирует в AudioBuffer; на
   GitHub Pages это тот же домен, поэтому CORS не мешает, а страница весит
   втрое меньше и грузится быстрее (голос нужен только когда выпадет
   событие). build.audioInline = true возвращает старый режим: base64
   внутри index.html, токен __AUDIO_KEY__ заполняется, путь пустой.
   Нет файла — пустые токен и путь плюс предупреждение: молчит только этот
   голос, работают синтезированные запасные варианты, игра не падает. */
const audioInline = !!(full.build && full.build.audioInline);
const audioDir = String((full.build && full.build.audioDir) || 'media').replace(/^\/+|\/+$/, '');
if (!fs.existsSync(DIST)) fs.mkdirSync(DIST, { recursive: true });
const mediaOut = p.join(DIST, audioDir);
let mediaLog = [];
for (const item of ((full.build && full.build.audio) || [])) {
  const tok = '__AUDIO_' + item.key + '__';
  const tokU = '__AUDIO_URL_' + item.key + '__';
  if (js.indexOf(tok) < 0 || js.indexOf(tokU) < 0) {
    throw new Error('audio tokens not found: ' + tok + ' / ' + tokU);
  }
  const fp = p.join(ROOT, 'audio', item.file);
  if (!fs.existsSync(fp)) {
    console.warn('WARN: нет файла audio/' + item.file + ' — ' + item.key + ' будет синтезироваться');
    js = js.split(tok).join('').split(tokU).join('');
    continue;
  }
  const buf = fs.readFileSync(fp);
  let url = '';
  if (audioInline) {
    js = js.split(tok).join(buf.toString('base64'));
  } else {
    if (!fs.existsSync(mediaOut)) fs.mkdirSync(mediaOut, { recursive: true });
    const dst = p.join(mediaOut, item.file);
    fs.writeFileSync(dst, buf);
    /* копия обязана совпадать с оригиналом байт в байт: обрезанный файл
       выглядит как «звук просто не играет» */
    if (!fs.readFileSync(dst).equals(buf)) throw new Error('копия ' + dst + ' не совпала с ' + fp);
    url = audioDir + '/' + item.file;
    js = js.split(tok).join('');
  }
  js = js.split(tokU).join(url);
  mediaLog.push(item.key + '=' + (url || 'base64') + '(' + buf.length + 'B)');
}

/* ---------------- отладочные хуки (только --debug) ---------------- */
if (debug) {
  const hooks = fs.readFileSync(p.join(TOOL, 'debug_hooks.js'), 'utf8');
  if (js.indexOf('  bindInput();') < 0) throw new Error('bindInput() not found — hooks cannot be injected');
  js = js.replace('  bindInput();', hooks + '\n  bindInput();');
}

const cdn = (((full.build && full.build.cdn) || []).map(u => '<script src="' + u + '"></script>')).join('\n');
const out = head + '\n' + cdn + '\n<script>\n' + js + '\n</script>\n</body>\n</html>\n';
/* Не подставленный токен сборки в артефакте = битая страница: без пути к media
   голос молчит, без конфига нет таблицы лидеров. Ловим здесь, а не только
   grep'ом в Actions; в комментарий токен вписывать нельзя — он и там «виден». */
for (const tok of ['__AUDIO_', '__CFG_JSON__', '__HUD_CSS__']) {
  if (out.indexOf(tok) >= 0) throw new Error('в артефакте остался токен сборки ' + tok);
}
if (!fs.existsSync(DIST)) fs.mkdirSync(DIST, { recursive: true });
const target = p.join(DIST, outName);
fs.writeFileSync(target, out);
/* GitHub Pages: .nojekyll отключает обработку Jekyll, иначе папки вида _site и
   подчёркнутые файлы вырезаются, а сборка просто копируется как есть */
if (!debug) fs.writeFileSync(p.join(DIST, '.nojekyll'), '');
/* сборщик печатает ЧИСЛО СИМВОЛОВ, а не байт: кириллица в комментариях в UTF-8
   идёт по 2 байта */
console.log('dist/' + outName + ' written, ' + out.length + ' chars' +
  ' | supabase=' + (page.runtime.leaderboard && page.runtime.leaderboard.url ? 'on' : 'off') +
  ' | cheat=' + (cheatOn ? 'on' : 'off') +
  (cheatEnv.cheatFlag(process.env) !== null ? '(CHEAT_ENABLED)' : (debug ? '(--debug)' : '(config)')) +
  ' | audio=' + (audioInline ? 'inline' : 'files:' + audioDir + '/') + mediaLog.join(' ') +
  ' | ver=' + ((full.meta && full.meta.version) || '?'));
