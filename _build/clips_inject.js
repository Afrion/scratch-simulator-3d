/* Проверка ВСТРОЕННОГО звука: все три клипа (игорь-8.m4a, mexican.m4a и
   sasha-you-are-a-jeweler.m4a) лежат в
   файле как base64 и должны честно декодироваться в AudioBuffer.
   decodeAudioData работает в РЕАЛЬНОМ времени, а chkrun.ps1 живёт на
   виртуальном — поэтому тест гоняется через audrun.ps1 с большим бюджетом:
     & _build\audrun.ps1 clips_inject.js 600000 120000
   Результат — в <title>: длительности, размеры base64, состояние контекста. */
(function () {
  var tries = 0, decErr = [];
  window.onerror = function (m, s, l) { decErr.push('' + m + '@' + l); };
  function run() {
    if (!window.__DBG) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var d = window.__DBG;
    /* Эмбеддинг сверяется побайтово: из base64 в файле восстанавливаем
       исходные байты m4a и считаем длину + контрольную сумму. Хеш
       считается здесь же, в PowerShell — над настоящим файлом; если
       совпало, значит вшитый звук цел (обрезки/подмены нет). */
    function ck(b64) {
      var bin = atob(b64), h = 0;
      for (var i = 0; i < bin.length; i++) h = ((h * 31 + bin.charCodeAt(i)) & 0x7fffffff);
      return bin.length + ':' + h;
    }
    var ckI = ck(d.b64s('igor')), ckM = ck(d.b64s('mex')), ckJ = ck(d.b64s('jew'));
    var c0 = d.clips();
    document.title = 'CLIPS start len=' + c0.len.join('/') + ' head=' + c0.head + ' ctx=' + c0.ctx;
    d.loadClips();
    (function wait(left) {
      var c = d.clips();
      document.title = 'CLIPS ok=' + (c.igor > 0 ? 1 : 0) + (c.mex > 0 ? 1 : 0) + (c.jew > 0 ? 1 : 0) +
        ' dur=' + c.igor + '/' + c.mex + '/' + c.jew + ' st=' + c.st.join('/') +
        ' err=' + c.err.join('/') +
        ' ck=' + ckI + '|' + ckM + '|' + ckJ +
        ' len=' + c.len.join('/') +
        ' ctx=' + c.ctx +
        ' left=' + left +
        ' errs=' + (decErr.length ? decErr.join(';').slice(0, 120) : 'none');
      if ((c.igor > 0 && c.mex > 0 && c.jew > 0) || left <= 0) return;
      setTimeout(function () { wait(left - 1); }, 400);
    })(400);
  }
  run();
})();
