/* Проверка «ЗЕМЛЕТРЯСЕНИЯ»: доли должны ОТПУГИВАТЬСЯ в РАЗНЫЕ стороны и не
   вываливаться за пределы хода. Физика гоняется настоящими wobStep/wobApply:
   ставим S.quake = 1 (как в startEvent) и крутим 6 секунд по 1/60.
   Отчёт: размах каждой доли (мм сцены → см через CM), максимум по модулю
   против лимитов T_LIM/NET_LIM/BODY_LIM, NaN, изменение габарита меша.
   Запуск: node tools/check.js dist/debug.html quake_inject.js                   */
(function () {
  var tries = 0, errs = [];
  window.onerror = function (m, s, l) { errs.push('' + m + '@' + l); };
  function run() {
    if (!window.__DBG || !window.__GS) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var d = window.__DBG, g = window.__GS;
    var WOB = d.wob, T = d.tests, CM = d.cm;
    d.reset();
    g.quake = 1; g.eventName = 'quake';
    var mx = [0, 0], netMx = 0, bodyMx = 0, nan = 0, qsum = 0;
    var bb0 = d.bb();
    var steps = 360, dt = 1 / 60;
    /* трясёмся: амплитуды снимаем после переходного процесса */
    for (var i = 0; i < steps; i++) {
      d.step(dt, i * dt);
      d.apply();
      var s = 0;
      for (var l = 0; l < 2; l++) {
        var t = T[l];
        var a = [t.x, t.y, t.z], k;
        for (k = 0; k < 3; k++) if (!isFinite(a[k])) nan++;
        var m = Math.max(Math.abs(t.x), Math.abs(t.y), Math.abs(t.z));
        if (m > mx[l]) mx[l] = m;
        s += m;
      }
      var nb = Math.max(Math.abs(WOB.net.x), Math.abs(WOB.net.y), Math.abs(WOB.net.z));
      var bb = Math.max(Math.abs(WOB.body.x), Math.abs(WOB.body.y), Math.abs(WOB.body.z));
      if (nb > netMx) netMx = nb;
      if (bb > bodyMx) bodyMx = bb;
      if (!isFinite(nb) || !isFinite(bb)) nan++;
      if (i > 60) qsum += s;
    }
    var bb1 = d.bb();
    /* сколько доля уходит в сторону и в разные ли стороны: знаки средних
       смещений левой и правой доли должны различаться (тряска несогласованная) */
    var diff = 0;
    for (var l2 = 0; l2 < 2; l2++) {
      if ((T[0].x > 0) !== (T[1].x > 0)) diff |= 1;
      if ((T[0].z > 0) !== (T[1].z > 0)) diff |= 2;
    }
    var avgPerSec = qsum / (steps - 60) * 60;
    var LIM = d.lim();
    document.title = 'QK lobes=' + mx[0].toFixed(3) + '/' + mx[1].toFixed(3) +
      ' mm=' + (mx[0] / CM * 10).toFixed(1) + '/' + (mx[1] / CM * 10).toFixed(1) +
      ' net=' + netMx.toFixed(3) + '/' + LIM[1].toFixed(3) +
      ' body=' + bodyMx.toFixed(3) + '/' + LIM[2].toFixed(3) +
      ' tlim=' + LIM[0].toFixed(3) +
      ' rate=' + avgPerSec.toFixed(2) +
      ' wdh=' + bb0[0].toFixed(3) + '->' + bb1[0].toFixed(3) +
      ' lowY=' + bb0[3].toFixed(3) + '->' + bb1[3].toFixed(3) +
      ' signdiff=' + diff + ' nan=' + nan + ' errs=' + (errs.length ? errs.join(';').slice(0, 120) : 'none');
  }
  run();
})();
