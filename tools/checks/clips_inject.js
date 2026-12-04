/* Проверка ГОЛОСОВ: все три файла (igor-8.m4a, mexican.m4a и
   sasha-you-are-a-jeweler.m4a) лежат РЯДОМ со страницей в media/ и должны
   честно грузиться по относительному пути и декодироваться в AudioBuffer.
   decodeAudioData работает в РЕАЛЬНОМ времени, а прогон живёт на виртуальном
   бюджете — поэтому тест гоняется с большим --budget/--timeout:
     node tools/check.js dist/debug.html clips_inject.js --budget=1500000 --timeout=200000
   Целостность: здесь же, в браузере, качаем тот же файл и считаем djb2 байт.
   Копию audio/ → dist/media/ делает сборщик и сверяет байт в байт; CI сверяет
   файлы cmp'ом, так что обрезанный или подменённый файл ловится с двух сторон.
   Результат — в <title>: длительности, состояния, пути, контрольные суммы. */
(function () {
  var tries = 0, decErr = [];
  window.onerror = function (m, s, l) { decErr.push('' + m + '@' + l); };
  function ckBytes(u8) {
    var h = 0;
    for (var i = 0; i < u8.length; i++) h = ((h * 31 + u8[i]) & 0x7fffffff);
    return u8.length + ':' + h;
  }
  function run() {
    if (!window.__DBG) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var d = window.__DBG;
    var nm = ['igor', 'mex', 'jew'];
    /* вшитого звука в боевой сборке нет — есть пути; if build.audioInline,
       пути пустые, и качать нечего (тогда ck = base64) */
    var urls = d.clipUrls(), src = { igor: 'wait', mex: 'wait', jew: 'wait' };
    for (var k = 0; k < nm.length; k++) {
      (function (n, url) {
        if (!url) { src[n] = 'no-url'; return; }
        try {
          window.fetch(url).then(function (r) {
            if (!r.ok) throw new Error('http ' + r.status);
            return r.arrayBuffer();
          }).then(function (ab) { src[n] = ckBytes(new Uint8Array(ab)); })
            ["catch"](function (e) { src[n] = 'err:' + (e && e.message ? e.message : 'fail'); });
        } catch (e) { src[n] = 'err:threw'; }
      })(nm[k], urls[k]);
    }
    var c0 = d.clips();
    document.title = 'CLIPS start url=' + urls.join(',') + ' src=' + c0.src.join(',') + ' ctx=' + c0.ctx;
    d.loadClips();
    (function wait(left) {
      var c = d.clips();
      var loaded = (src.igor !== 'wait' && src.mex !== 'wait' && src.jew !== 'wait');
      document.title = 'CLIPS ok=' + (c.igor > 0 ? 1 : 0) + (c.mex > 0 ? 1 : 0) + (c.jew > 0 ? 1 : 0) +
        ' dur=' + c.igor + '/' + c.mex + '/' + c.jew + ' st=' + c.st.join('/') +
        ' err=' + c.err.join('/') +
        ' ck=' + [src.igor, src.mex, src.jew].join('|') +
        ' url=' + urls.join(',') +
        ' b64=' + c.len.join('/') +
        ' ctx=' + c.ctx +
        ' left=' + left +
        ' errs=' + (decErr.length ? decErr.join(';').slice(0, 120) : 'none');
      if ((c.igor > 0 && c.mex > 0 && c.jew > 0 && loaded) || left <= 0) return;
      setTimeout(function () { wait(left - 1); }, 400);
    })(400);
  }
  run();
})();
