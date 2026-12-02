/* Проверка сборки: ошибки в консоли, NaN в геометрии и после физики.
   Результат пишем в document.title (читается через chrome --dump-dom). */
(function () {
  var errs = [];
  window.addEventListener('error', function (e) { errs.push(String(e.message || e.error)); });
  var tries = 0;
  function bad(arr) { var n = 0; for (var i = 0; i < arr.length; i++) if (!isFinite(arr[i])) n++; return n; }
  function report(txt) { document.title = 'CHK ' + txt + ' || errs=' + (errs.length ? errs.join(' | ') : 'none'); }
  function run() {
    var d = window.__DBG;
    if (!d) {
      if (++tries < 300) { setTimeout(run, 30); return; }
      report('NO-DEBUG-BUILD (ok for release)');
      return;
    }
    try {
      var n0 = bad(d.geo.attributes.position.array);
      /* жёсткий прогон физики: удары по обоим яичкам + вмятины кожи */
      for (var k = 0; k < 90; k++) {
        d.kick(-0.35, -0.45, 0.30, 1.6, -0.9, 0.7);
        d.kick(0.36, -0.50, -0.25, -1.4, 1.0, -0.6);
        d.step(1 / 60, k / 60);
        d.apply();
      }
      var n1 = bad(d.geo.attributes.position.array);
      d.reset(); d.apply();
      var n2 = bad(d.geo.attributes.position.array);
      var h = d.hairs;
      report('nan_base=' + n0 + ' nan_phys=' + n1 + ' nan_reset=' + n2 + ' hairs=' + h);
    } catch (e) { report('FAIL ' + e.message); }
  }
  run();
})();
