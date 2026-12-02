/* Стоимость обновления волос за кадр: чистая математика + setMatrixAt,
   без WebGL-вызовов. Результат — в document.title. */
(function () {
  var tries = 0;
  function run() {
    var d = window.__DBG;
    if (!d) { if (++tries < 400) { setTimeout(run, 30); return; } document.title = 'NO-DEBUG-BUILD'; return; }
    try {
      var n = d.hairs, K = 1500, i;
      var t0 = performance.now();
      for (i = 0; i < K; i++) d.updateHair(i * 0.017);
      var us = (performance.now() - t0) * 1000 / K;
      /* сколько инстансов реально разложено по мешам за кадр */
      var placed = 0, cap = 0;
      for (i = 0; i < d.hairMeshes.length; i++) {
        placed += d.hairMeshes[i].next;
        cap += d.hairMeshes[i].mesh.count;
      }
      document.title = 'PERF hairs=' + n + ' placed=' + placed + ' capacity=' + cap +
        ' meshes=' + d.hairMeshes.length +
        ' updateHair=' + us.toFixed(1) + ' us/frame build=' + d.hairms + ' ms';
    } catch (e) { document.title = 'FAIL ' + e.message; }
  }
  run();
})();
