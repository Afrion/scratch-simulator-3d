/* Проверка релизной сборки (без __DBG): страница запустилась, canvas есть,
   ошибок в консоли нет. Результат — в document.title. */
(function () {
  var errs = [];
  window.addEventListener('error', function (e) { errs.push(String(e.message || e.error)); });
  function run() {
    var el = document.getElementById('startScreen');
    if (el) el.style.display = 'none';
    [].forEach.call(document.querySelectorAll('.hud, #toasts, #cornerBar'), function (e) {
      e.style.opacity = '0.08';
    });
    var c = document.querySelector('canvas');
    /* считаем волосы по сцене нельзя без отладочных хуков: проверяем, что
       страница живая и без ошибок, а волосы видны на скриншоте */
    if (c) {
      document.title = 'REL canvas=' + c.width + 'x' + c.height +
        ' errs=' + (errs.length ? errs.join(' | ') : 'none');
    } else {
      document.title = 'REL NO CANVAS errs=' + (errs.length ? errs.join(' | ') : 'none');
    }
  }
  setTimeout(run, 1200);
})();
