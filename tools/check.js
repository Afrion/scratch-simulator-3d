/* Портативный прогон страницы в headless Chrome: тот же механизм, что у
   tools/ps1/chkrun.ps1, но работает на Windows, macOS и Linux — поэтому его
   же зовёт GitHub Actions.

   node tools/check.js <html> <inject.js> [--budget=20000] [--timeout=150000]
                       [--autoplay] [--qs=?old=1] [--chrome=path] [--keep] [--file]
   [--expect=регулярка] — упасть с кодом 1, если такой строки нет в
   заголовке: нужно CI, чтобы падать по содержимому проверки, а не только
   по факту запуска Chrome.

   html ищется в корне проекта, затем в dist/ и tools/checks. Инжект
   вставляется перед </body> и пишет результат в <title>; раннер печатает
   TITLE: … и выходит 0, если заголовок найден, 1 — если нет.
   По умолчанию страница подаётся Chrome по http://127.0.0.1 (со своего
   мини-сервера): на file:// браузер не хранит куки, а кука с именем игрока
   — часть игры. --file возвращает старый файловый режим. Тот же сервер
    отдаёт и соседние файлы игры из dist/ (media/*.m4a), поэтому проверка
    звука честно грузит их по относительным путям. */
const fs = require('fs'), p = require('path'), os = require('os'), cp = require('child_process');

const TOOL = __dirname;
const ROOT = p.join(TOOL, '..');
const DIST = p.join(ROOT, 'dist');
const CHECKS = p.join(TOOL, 'checks');

function arg(name, def) {
  for (const a of process.argv.slice(2)) {
    const m = new RegExp('^--' + name + '=(.*)$').exec(a);
    if (m) return m[1];
  }
  return def;
}
const pos = process.argv.slice(2).filter(a => a.indexOf('--') !== 0);
const htmlArg = pos[0] || 'dist/index.html';
const injArg = pos[1] || 'err_inject.js';
const budget = Number(arg('budget', '20000'));
const timeout = Number(arg('timeout', '0'));
const qs = arg('qs', '');
const autoplay = process.argv.indexOf('--autoplay') >= 0;
const expect = arg('expect', '');
const keep = process.argv.indexOf('--keep') >= 0;

function findFile(f, extra) {
  const c = [f, p.join(ROOT, f), p.join(DIST, f), p.join(CHECKS, f)].concat(extra || []);
  for (const c1 of c) if (c1 && fs.existsSync(c1) && fs.statSync(c1).isFile()) return c1;
  return null;
}
/* debug.html — производный файл: собираем на месте, если его нет */
function ensureBuilt(file) {
  if (fs.existsSync(file)) return;
  const r = cp.spawnSync(process.execPath, [p.join(TOOL, 'build.js'), '--debug'], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('build --debug failed: ' + (r.stderr || r.stdout));
}
function chromeBin() {
  const cli = arg('chrome', '');
  if (cli) return cli;
  const env = process.env.CHROME_BIN || process.env.CHROME;
  if (env && fs.existsSync(env)) return env;
  const cands = process.platform === 'win32'
    ? [process.env['PROGRAMFILES'] + '\\Google\\Chrome\\Application\\chrome.exe',
       process.env['PROGRAMFILES(X86)'] + '\\Google\\Chrome\\Application\\chrome.exe',
       'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe']
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      : ['/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  for (const c of cands) if (c && fs.existsSync(c)) return c;
  const names = process.platform === 'win32' ? [] : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'];
  for (const n of names) {
    const w = process.platform === 'win32' ? 'where' : 'which';
    const r = cp.spawnSync(w, [n], { encoding: 'utf8' });
    if (r.status === 0) {
      const out = String(r.stdout || '').split(/\r?\n/)[0].trim();
      if (out) return out;
    }
  }
  return null;
}

const htmlFile = findFile(htmlArg);
if (!htmlFile) { console.log('MISSING html: ' + htmlArg); process.exit(1); }
const injFile = findFile(injArg);
if (!injFile) { console.log('MISSING inject: ' + injArg); process.exit(1); }
if (/debug\.html$/.test(htmlFile)) ensureBuilt(htmlFile);

const src = fs.readFileSync(htmlFile, 'utf8');
let inj = fs.readFileSync(injFile, 'utf8');
const tag = p.basename(injFile, '.js');
if (!fs.existsSync(DIST)) fs.mkdirSync(DIST, { recursive: true });
const tmp = p.join(DIST, '_chk_' + tag + '_' + p.basename(htmlFile, '.html') + '.html');
fs.writeFileSync(tmp, src.replace('</body>', '<script>\n' + inj + '\n</script>\n</body>'));

const chrome = chromeBin();
if (!chrome) { console.log('NO CHROME: поставь Chrome или задай CHROME_BIN'); fs.unlinkSync(tmp); process.exit(1); }

/* В Actions падающая проверка обязана оставить заголовок инжекта в аннотации:
   логи Actions без токена не читаются (403), а аннотации видны в UI и через API.
   Без этого красная проверка оставляет только «exit code 1» и непонятно, ЧТО
   именно не так — а заголовок инжекта и есть её результат. */
function annotate(msg) {
  if (process.env.GITHUB_ACTIONS !== 'true') return;
  console.log('::error::' + String(msg).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A'));
}

/* Прогон по http://127.0.0.1, а не по file://: на file:// браузер не даёт
   куки, а кука с именем игрока — часть игры. Файловый режим остаётся через
   --file (для отладки). */
const useHttp = process.argv.indexOf('--file') < 0;

/* профиль на каждый прогон свежий: несколько проверок можно запускать
   параллельно (общий профиль блокирует второй процесс Chrome), и куки из
   прошлого прогона не должны подкрашивать этот */
const profile = p.join(os.tmpdir(), 's3d_chk_' + tag + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
const cargs = ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--user-data-dir=' + profile, '--allow-file-access-from-files',
  /* системный прокси не должен есть 127.0.0.1: иначе страница с нашего
     мини-сервера не грузится и прогон уходит в таймаут */
  '--proxy-bypass-list=127.0.0.1;localhost',
  '--virtual-time-budget=' + budget];
if (autoplay) cargs.push('--autoplay-policy=no-user-gesture-required');
/* --size=ШхВ, по умолчанию 1280,720. Размер окна по умолчанию в headless Chrome
   зависит от платформы и версии, а проверки интерактива завязаны на экран:
   вершины проецируются в пиксели, «палец» ходит кругом в пикселях. Без явного
   окна один и тот же тест на машине разработчика и в Actions видит разную
   картинку — gold_score_inject на маленьком окне краснел именно так. */
const size = arg('size', '1280,720');
if (!/^[0-9]+,[0-9]+$/.test(size)) { console.log('SIZE: нужно --size=1280,720, а не ' + size); process.exit(1); }
cargs.push('--window-size=' + size);
/* реальный таймаут Chrome: без него зависшая страница держит прогон вечно.
   По умолчанию — бюджет + минута, audrun/clips зовут с явным значением */
cargs.push('--timeout=' + (timeout > 0 ? timeout : budget + 60000));

/* Chrome запускаем НЕ синхронно: мини-сервер живёт в этом же процессе, и
   пока spawnSync блокирует цикл событий, страница не получает ни одного
   ответа — прогон уходит в таймаут. Поэтому spawn + сбор stdout. */
function finish(url, srv) {
  const child = cp.spawn(chrome, cargs.concat(['--dump-dom', url]));
  let dom = '', err = '';
  /* страховка по стенным часам: Chrome иногда не выходит сам (профиль,
     зависший рендер), а зависший процесс потом ест CPU и тормозит все прогоны */
  const limit = (timeout > 0 ? timeout : budget + 60000) + 20000;
  const watchdog = setTimeout(function () {
    try { child.kill('SIGKILL'); } catch (e) {}
  }, limit);
  child.stdout.on('data', function (d) { if (dom.length < 300e6) dom += d; });
  child.stderr.on('data', function (d) { if (err.length < 4000) err += d; });
  child.on('error', function (e) {
    clearTimeout(watchdog);
    if (srv) srv.close();
    try { fs.unlinkSync(tmp); } catch (x) {}
    console.log('CHROME FAIL: ' + e.message);
    process.exit(1);
  });
  child.on('close', function (code) {
    clearTimeout(watchdog);
    if (srv) { srv.close(); if (srv.closeAllConnections) srv.closeAllConnections(); }
    if (!keep) { try { fs.unlinkSync(tmp); } catch (e) {} }
    const m = /<title>([^<]*)<\/title>/.exec(dom);
    if (!m) {
      console.log('NO TITLE; exit=' + code + ' bytes=' + dom.length + (err ? ' stderr=' + err.slice(0, 300) : ''));
      annotate(injArg + ': страница не написала заголовок; exit=' + code + ' bytes=' + dom.length);
      process.exit(1);
    }
    const title = m[1];
    console.log('TITLE: ' + title);
    /* --expect=регулярка: без неё прогон «зелёный» и когда проверка внутри
       инжекта провалилась (инжект всё равно пишет заголовок). Для CI это
       единственная возможность упасть по содержимому, а не по факту запуска.
       Заголовок приходит HTML-экранированным: «>» в шаблоне писать как &gt;. */
    if (expect) {
      let re = null;
      try { re = new RegExp(expect); } catch (e) {
        console.log('EXPECT: неверная регулярка: ' + e.message);
        annotate(injArg + ': неверная регулярка в --expect: ' + e.message);
        process.exit(1);
      }
      if (!re.test(title)) {
        console.log('EXPECT FAIL: /' + expect + '/ не найден');
        /* В Actions заголовок падает в аннотацию: логи без токена не читаются
           (403), а аннотации видны в UI и в API — иначе красная проверка
           оставляет только «Process completed with exit code 1». */
        annotate(injArg + ': /' + expect + '/ не найден | TITLE: ' + title);
        process.exit(1);
      }
      console.log('EXPECT ok');
    }
    process.exit(0);
  });
}

if (!useHttp) {
  finish('file:///' + tmp.replace(/\\/g, '/') + qs, null);
} else {
  const http = require('http');
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
                  '.json': 'application/json', '.png': 'image/png', '.m4a': 'audio/mp4',
                  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
  /* Страница прогона лежит в dist/, и игра берёт оттуда же соседние файлы —
     голоса из media/. Поэтому сервер отдаёт всё ВНУТРИ dist(): наружу путь не
     выпускается (проверка через relative), а 404 остаётся 404. */
  const srv = http.createServer((req, res) => {
    const f = decodeURIComponent(req.url.split('?')[0]);
    let fp = null;
    if (f === '/' + p.basename(tmp)) fp = tmp;
    else {
      const rel = p.relative(DIST, p.join(DIST, f));
      if (rel && rel !== '..' && !rel.startsWith('..' + p.sep) && !p.isAbsolute(rel)) {
        const cand = p.join(DIST, rel);
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) fp = cand;
      }
    }
    if (!fp) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('404 ' + f); return; }
    res.writeHead(200, { 'Content-Type': TYPES[p.extname(fp)] || 'application/octet-stream',
                         'Cache-Control': 'no-store' });
    res.end(fs.readFileSync(fp));
  });
  srv.on('error', function (e) { console.log('SERVER: ' + e.message); try { fs.unlinkSync(tmp); } catch (x) {} process.exit(1); });
  srv.listen(0, '127.0.0.1', function () {
    finish('http://127.0.0.1:' + srv.address().port + '/' + p.basename(tmp) + qs, srv);
  });
}
