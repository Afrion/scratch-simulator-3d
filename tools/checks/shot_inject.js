/* временный харнесс для скриншотов — только в проверках, в сборку не попадает */
(function () {
  var tries = 0;
  function run() {
    if (!window.__DBG) { if (++tries < 200) setTimeout(run, 30); return; }
    var d = window.__DBG;
    d.ctl.autoRotate = false;
    d.ctl.enableDamping = false;
    var p = '__POS__'.split(',').map(Number);
    d.cam.position.set(p[0], p[1], p[2]);
    d.ctl.target.set(p[3] === undefined ? 0 : p[3], p[4] === undefined ? -0.10 : p[4], p[5] || 0);
    d.ctl.update();
    d.cam.updateMatrixWorld(true);
    ['startScreen', 'pauseMenu'].forEach(function (id) {
      var e = document.getElementById(id); if (e) e.style.display = 'none';
    });
    [].forEach.call(document.querySelectorAll('.hud, #toasts, #cornerBar'), function (e) {
      e.style.opacity = '0.08';
    });
    document.body.style.background = '#101018';
  }
  run();
})();
