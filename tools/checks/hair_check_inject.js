/* Проверка волос: сколько их, насколько точно корешки сидят на коже,
   разброс длины и цвета материалов. Результат — в document.title.
   Только для debug-сборки, в index.html не попадает. */
(function () {
  var tries = 0;
  function run() {
    var d = window.__DBG;
    if (!d) { if (++tries < 400) { setTimeout(run, 30); return; } document.title = 'NO-DEBUG-BUILD'; return; }
    try {
      d.reset(); d.apply();                 // кожа в покое: корешки меряем по базовой поверхности
      var hd = d.hairData;
      if (!hd) { document.title = 'FAIL no hairData'; return; }
      var n = hd.count, sp = [0, 0, 0], CMv = d.cm;
      var maxGap = 0, sum = 0, far = 0;
      var lmin = 1e9, lmax = -1e9, lsum = 0, lq = [0, 0, 0, 0, 0];
      var nan = 0;
      for (var i = 0; i < n; i++) {
        var px = hd.px[i], py = hd.py[i], pz = hd.pz[i];
        if (!(isFinite(px) && isFinite(py) && isFinite(py))) { nan++; continue; }
        var L = Math.sqrt(px * px + py * py + pz * pz);
        d.sacPoint(px / L, py / L, pz / L, sp);
        var rs = Math.sqrt(sp[0] * sp[0] + sp[1] * sp[1] + sp[2] * sp[2]);
        var gap = Math.abs(L - rs);                     // юниты; 1 юнит = 26.7 мм
        if (gap > maxGap) maxGap = gap;
        sum += gap;
        if (gap > 0.004) far++;                         // больше 0.1 мм — это уже «висит»
        var l = hd.len[i] / CMv;                        // см
        if (l < lmin) lmin = l;
        if (l > lmax) lmax = l;
        lsum += l;
        lq[Math.min(4, (l / 0.4) | 0)]++;
      }
      var cols = [], hm = d.hairMeshes || [];
      for (var m = 0; m < hm.length; m++) {
        cols.push(hm[m].mesh.material.color.getHexString() + 'x' + hm[m].mesh.count);
      }
      document.title = 'HAIR n=' + n +
        ' gap_max_mm=' + (maxGap / CMv * 10).toFixed(3) +
        ' gap_mean_mm=' + (sum / n / CMv * 10).toFixed(3) +
        ' gap>0.1mm=' + far +
        ' nan=' + nan +
        ' len_cm=' + lmin.toFixed(2) + '..' + lmax.toFixed(2) + ' mid=' + (lsum / n).toFixed(2) +
        ' hist=[' + lq.join('/') + ']' +
        ' meshes=' + hm.length + ' [' + cols.join(' ') + ']' +
        ' build_ms=' + d.hairms;
    } catch (e) { document.title = 'FAIL ' + e.message; }
  }
  run();
})();
