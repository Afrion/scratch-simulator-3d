/* Проверка БОЕВОГО index.html (без отладочных хуков): реальный клик по
   кнопке «НАЧАТЬ ЧЕСАТЬ», сколько-то секунд игры с автовращением, сбор
   ошибок консоли. Кадр снимаем скриншотом, итог — в заголовке страницы. */
(function () {
  var errs = [];
  window.addEventListener('error', function (e) { errs.push(String(e.message || e.error)); });
  var _ce = console.error, _cw = console.warn;
  console.error = function () { errs.push('E:' + Array.prototype.join.call(arguments, ' ')); _ce.apply(console, arguments); };
  console.warn = function () { errs.push('W:' + Array.prototype.join.call(arguments, ' ')); _cw.apply(console, arguments); };

  setTimeout(function () {
    var b = document.getElementById('startBtn');
    if (b) b.click(); else errs.push('no startBtn');
  }, 1200);
  /* чуть-чуть чешем, чтобы мешок пошевелился: два касания по центру экрана */
  setTimeout(function () {
    var cv = document.querySelector('canvas');
    if (!cv) { errs.push('no canvas'); return; }
    for (var k = 0; k < 2; k++) {
      var t = { clientX: 640 + k * 40, clientY: 430 };
      cv.dispatchEvent(new PointerEvent('pointerdown', t));
      cv.dispatchEvent(new PointerEvent('pointermove', t));
      cv.dispatchEvent(new PointerEvent('pointerup', t));
    }
  }, 5000);
  setTimeout(function () {
    var ph = document.getElementById('score');
    document.title = 'REL errs=' + (errs.length ? errs.join(' | ').slice(0, 240) : 'none') +
      ' score=' + (ph ? ph.textContent : '?') +
      ' canvas=' + (document.querySelector('canvas') ? 1 : 0);
  }, 9000);
})();
