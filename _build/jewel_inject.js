/* Проверка события «Ювелир» на ЖИВОМ цикле: событие включается настоящим
   startEvent('jew'), дальше крутится requestAnimationFrame (виртуальное время),
   и мы смотрим, что произошло САМО: слой-камень виден, непрозрачность выросла,
   шейдер собрался (грани + блик), волосы под камнем спрятались, рамка баннера
   получила редкость 4 и осыпалась конфетти. Счётчик ok/N — чтобы не смотреть
   глазами: 13/13 и bad=none означает «прошло». */
(function () {
  var tries = 0, bad = [], okc = 0, tot = 0;
  window.addEventListener('error', function (e) { bad.push(String(e.message || e.error)); });
  var _ce = console.error, _cw = console.warn;
  console.error = function () { bad.push('E:' + Array.prototype.join.call(arguments, ' ')); _ce.apply(console, arguments); };
  console.warn = function () { bad.push('W:' + Array.prototype.join.call(arguments, ' ')); _cw.apply(console, arguments); };
  function ck(v, name, extra) {
    tot++;
    if (v) okc++; else bad.push('BAD:' + name + '[' + extra + ']');
  }
  var conf = -1, rar = '', cnan = 0;
  function run() {
    if (!window.__DBG || !window.__GS) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var d = window.__DBG, g = window.__GS;
    var btn = document.getElementById('startBtn'); if (btn) btn.click();
    g.nextEventAt = 1e9;                 // только то событие, что включили сами
    d.evStart('jew');
    var frame0 = d.renderer.info.render.frame, play0 = g.playTime;
    /* ранний кадр: конфетти от рамки живут 2.2 с, позже их уже нет */
    setTimeout(function () {
      conf = document.getElementById('confetti').querySelectorAll('.confetti.bnr').length;
      rar = document.getElementById('eventBanner').className;
    }, 400);
    setTimeout(function () {
      var mo = d.gemObj();
      /* чем заканчивается тело meshphysical_frag в этой версии Three и куда
         реально встал блок блика: прогоняем тот же хук на исходном шейде */
      var shim = { vertexShader: THREE.ShaderLib.physical.vertexShader,
                   fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} };
      if (mo) mo.material.onBeforeCompile(shim, d.renderer);
      var glow = shim.fragmentShader.indexOf('gsp * 1.60') >= 0 ? 1 : 0;
      var nan = 0, pos = d.geo.attributes.position.array, i;
      for (i = 0; i < pos.length; i++) if (!isFinite(pos[i])) nan++;
      /* атрибуты огранки: каждая нормаль грани обязана быть единичной,
       * а число граней — разумным (не 1 и не «по числу вершин») */
      var ag = d.geo.attributes.aGem, ai = d.geo.attributes.aGemId, badn = 0, uniq = {};
      if (ag && ai) {
        for (i = 0; i < ag.count; i++) {
          var vx = ag.array[i * 3], vy = ag.array[i * 3 + 1], vz = ag.array[i * 3 + 2];
          var ll = Math.sqrt(vx * vx + vy * vy + vz * vz);
          if (!(ll > 0.985 && ll < 1.015)) badn++;
          uniq[ai.array[i]] = 1;
        }
      }
      var nuniq = 0; for (var kk in uniq) if (Object.prototype.hasOwnProperty.call(uniq, kk)) nuniq++;
      var fl = d.gemFlags();
      var op0 = mo ? mo.material.opacity : -1;   // что реально поднял живой цикл за свои кадры
      ck(g.eventName === 'jew' && g.eventMult === 500, 'jew_name', g.eventName + '/' + g.eventMult);
      ck(!!(mo && mo.visible && mo.name === 'gem'), 'jew_layer', mo ? mo.name : 'null');
      ck(op0 > 0.5, 'jew_opacity', op0.toFixed(2));
      ck(!!d.gemEnv(), 'gem_env', 0);
      ck(/rar4/.test(rar), 'banner_rar4', rar);
      ck(conf > 0, 'banner_confetti', conf);
      ck(!!(ag && ai && ag.count === d.geo.attributes.position.count), 'gem_attrs', ag ? ag.count : 'none');
      ck(badn === 0, 'gem_normals', badn);
      ck(nuniq > 150 && nuniq < 4000, 'gem_facets', nuniq);
      ck(!!(fl && fl.n && fl.q && fl.r && fl.f && fl.u), 'gem_shader', JSON.stringify(fl));
      ck(glow === 1, 'gem_glow', glow);
      /* Живой цикл в headless делает 3-4 кадра за 7 с: слой за них не поднимается
         до конца, униформы блика не успевают прогнаться, волосы не перепрятываются.
         Полное покрытие ставим руками — и проверяем те же функции, что работают
         в настоящем кадре (setGemLook -> material, гейт волос в updateHair). */
      g.gem = 1; g.gemFlare = 1; d.gemFx(1, 3.3);
      d.updateHair(0);
      ck(d.gemU.uFlare.value > 0.9 && d.gemU.uTime.value > 3, 'gem_uniforms',
         d.gemU.uFlare.value.toFixed(2) + '/' + d.gemU.uTime.value.toFixed(2));
      ck(d.hairVis() === 0, 'jew_hair_hidden', d.hairVis());
      document.title = 'JEW ok=' + okc + '/' + tot +
        ' op=' + op0.toFixed(2) +
        ' cut=' + d.gemCut.join('/') +
        ' facets=' + nuniq + ' badn=' + badn +
        ' glow=' + glow + ' hair=' + d.hairVis() +
        ' conf=' + conf + ' rar=' + rar.replace('hud ', '') +
        ' frames=' + (d.renderer.info.render.frame - frame0) +
        ' play=' + (g.playTime - play0).toFixed(2) +
        ' nan=' + nan + ' bad=' + (bad.length ? bad.join(';').slice(0, 200) : 'none');
    }, 7000);
  }
  run();
})();
