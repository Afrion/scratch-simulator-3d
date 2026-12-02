// Временный статический сервер для проверки живого цикла игры (node _build/serve.js [port])
const http = require('http'), fs = require('fs'), p = require('path');
const root = p.join(__dirname, '..');
const port = Number(process.argv[2] || 8731);
http.createServer((req, res) => {
  let f = decodeURIComponent(req.url.split('?')[0]);
  if (f === '/') f = '/_build/debug.html';
  const fp = p.join(root, f);
  if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
}).listen(port, () => console.log('serving ' + root + ' on ' + port));
