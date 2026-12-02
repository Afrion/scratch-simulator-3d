/* Скриншот HUD во время «золотого яичка»: баннер события и подсказка в
   статусной строке. Событие запускается НАСТОЯЩИМ startEvent (Math.random
   подкручен на «золото»), поэтому на снимке тот текст, что выдаёт игра.
   Режим __GT__: on — палец на золоте (goldTouch=1), off — мимо (0). */
(function () {
  var tries = 0, toastSeen = [];
  function run() {
    if (!window.__DBG || !window.__GS) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var d = window.__DBG, g = window.__GS;
    var box = document.getElementById('toasts');
    if (box) {
      new MutationObserver(function (ms) {
        ms.forEach(function (m) {
          for (var i = 0; i < m.addedNodes.length; i++) {
            var n = m.addedNodes[i];
            if (n && n.textContent) toastSeen.push(n.textContent.replace(/\s+/g, ' ').slice(0, 70));
          }
        });
      }).observe(box, { childList: true });
    }
    var btn = document.getElementById('startBtn'); if (btn) btn.click();
    g.nextEventAt = 1e9;                       // только то событие, что включим сами
    var _r = Math.random; Math.random = function () { return 0.1; };
    d.evStart();                               // реальный путь: тост, баннер, маска
    Math.random = _r;
    g.eventEnd = g.playTime + 600;
    g.goldAmount = 1; d.fxGold(1, g.goldIndex);
    d.ctl.autoRotate = false;
    var p = '__POS__'.split(',').map(Number);
    if (!isFinite(p[0])) { p = [0, 0.12, 2.2, 0, 0.06, 0]; }   // запуск без подстановки (chkrun)
    d.cam.position.set(p[0], p[1], p[2]);
    d.ctl.target.set(p[3] || 0, p[4] === undefined ? 0.06 : p[4], p[5] || 0);
    d.ctl.update();
    g.goldTouch = ('__GT__' === 'on') ? 1 : 0;
    setTimeout(function () {
      document.title = 'HUD gt=' + g.goldTouch +
        ' gi=' + g.goldIndex +
        ' banner=' + (document.getElementById('eventBanner').textContent || '-').replace(/\s+/g, ' ') +
        ' status=' + (document.getElementById('status').textContent || '-') +
        ' toast=' + (toastSeen.join(' || ') || '-');
    }, 9000);
  }
  run();
})();
