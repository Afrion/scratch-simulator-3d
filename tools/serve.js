/* Статический сервер для честной проверки живого цикла игры: только в живом
   браузере честно крутится requestAnimationFrame (в headless он почти стоит).

     node tools/serve.js [порт]        → http://localhost:8731/  (боевая сборка)
     node tools/serve.js 8731 debug    → отдаёт dist/debug.html (с __DBG)

   Сервер поднимается над dist/: там и index.html, и debug.html, и всё, что
   нужно игре. Перед запуском собери нужную сборку. */
const http = require('http'), fs = require('fs'), p = require('path');
const root = p.join(__dirname, '..', 'dist');
const port = Number(process.argv[2] || 8731);
const which = (process.argv[3] === 'debug') ? 'debug.html' : 'index.html';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
                '.json': 'application/json', '.png': 'image/png', '.m4a': 'audio/mp4' };
http.createServer((req, res) => {
  let f = decodeURIComponent(req.url.split('?')[0]);
  if (f === '/' || f === '/index.html') f = '/' + which;
  const fp = p.join(root, f);
  if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('404 ' + f); return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[p.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
}).listen(port, () => console.log('serving ' + root + '/' + which + ' on http://localhost:' + port + '/'));
