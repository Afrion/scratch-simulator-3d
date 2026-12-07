/* Харнесс золотого яичка и холода: запускает игру, включает нужное событие
   и ставит камеру. Режим — __MODE__ (gold | gold0 | ice | igor | mex | jew |
   quake | rus | neg | chn | none), камера — __POS__.
   Отчёт пишется в конце виртуального времени (12 с), чтобы видеть
   установившееся состояние события, а не переходный момент. */
(function () {
  var errs = [];
  window.addEventListener('error', function (e) { errs.push(String(e.message || e.error)); });
  /* Ошибки компиляции шейдеров Three пишет в console.error, а window.onerror
     их не перехватывает — перехватываем console.error/warn прямо здесь. */
  var _ce = console.error, _cw = console.warn;
  console.error = function () { errs.push('E:' + Array.prototype.join.call(arguments, ' ')); _ce.apply(console, arguments); };
  console.warn = function () { errs.push('W:' + Array.prototype.join.call(arguments, ' ')); _cw.apply(console, arguments); };
  var tries = 0;
  function run() {
    if (!window.__DBG || !window.__GS) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var d = window.__DBG, g = window.__GS;
    var el = document.getElementById('startScreen');
    if (el) el.style.display = 'none';
    [].forEach.call(document.querySelectorAll('.hud, #toasts, #cornerBar'), function (e) {
      e.style.opacity = '0.08';
    });
    g.phase = 'play';
    g.nextEventAt = 1e9;                      // случайные события не мешают съёмке
    var mode = '__MODE__';
    var isGold = (mode === 'gold' || mode === 'gold0');
    if (isGold) {
      g.eventName = 'gold'; g.eventMult = 15; g.eventEnd = g.playTime + 60;
      g.goldIndex = (mode === 'gold0') ? 0 : 1;
      g.goldAmount = 1;                        // виртуального времени на разгон не хватает
    } else if (mode === 'ice') {
      g.eventName = 'ice'; g.eventMult = -1; g.eventEnd = g.playTime + 60;
      g.iceTarget = 1;
      if (d.coldSet) d.coldSet(1); else { g.iceStand = 1; g.cold = 1; }
    } else if (mode === 'igor') {
      /* «Игорь»: вся мошонка в дениме — материал меняет карту и bump */
      g.eventName = 'igor'; g.eventMult = 200; g.eventEnd = g.playTime + 60;
      g.denim = 1; d.denimFx(1); d.fxHair(g.cold, 0, -1, 1);
    } else if (mode === 'jew') {
      /* «Ювелир»: мошонка превратилась в бриллиант — гранёный слой поверх
         той же кожи; вспышку блика держим включённой, чтобы на снимке
         грани светились */
      g.eventName = 'jew'; g.eventMult = 500; g.eventEnd = g.playTime + 60;
      g.gem = 1; g.gemFlare = 1;
      if (d.gemFx) d.gemFx(1, 3.7);
      /* волосы под камнем обязан прятать игровой цикл, но в headless он
         почти не крутится — прогоняем один шаг волос явно (тот же вызов) */
      if (d.updateHair) d.updateHair(0);
    } else if (mode === 'mex') {
      /* «Мексиканец»: сомбреро на «шее» + пружинящий шаг */
      g.eventName = 'mex'; g.eventMult = 50; g.eventEnd = g.playTime + 60;
      g.sombrero = 1; g.salsa = 1; d.sombr(1, 0.3);
    } else if (mode === 'rus') {
      /* «Русский»: на долях бумажные пояса «ВОДКА», ниже мошонки балалайка,
         сверху ушанка. Щетину под бумагой прячет игровой цикл; в headless он
         почти не крутится — прогоняем один шаг волос явно (тот же вызов). */
      g.eventName = 'rus'; g.eventMult = 50; g.eventEnd = g.playTime + 60;
      g.vodka = 1; g.ushanka = 1;
      if (d.ushFx) d.ushFx(1, 0.3);
      if (d.vodFx) d.vodFx(1);
      if (d.balFx) d.balFx(1, 0.3);
      if (d.updateHair) d.updateHair(0);
    } else if (mode === 'neg') {
      /* «нИгорь»: кожа тёмно-коричневая, мешок сильно вырос (рост вокруг
         GROW.piv, поэтому низ не уходит за пол), сверху бандана */
      g.eventName = 'neg'; g.eventMult = 50; g.eventEnd = g.playTime + 60;
      g.bandana = 1; g.negSkin = 1; g.negGrow = 1;
      if (d.bandFx) d.bandFx(1, 0.3);
      if (d.skin) d.skin();
    } else if (mode === 'chn') {
      /* «Китаец»: доли сильно сжались к своим центрам, сверху соломенная
         конусная шляпа (она своего размера — не уменьшается вместе с ними),
         а вся щетина седая. Цвет волос в headless красим явно: цикл animate
         почти не крутится, а applyHairView — тот же вызов, что в игре. */
      g.eventName = 'chn'; g.eventMult = 50; g.eventEnd = g.playTime + 60;
      g.coneHat = 1; g.chnShrink = 1; g.chnGray = 1;
      if (d.coneFx) d.coneFx(1, 0.3);
      if (d.hairUpd) d.hairUpd();
    } else if (mode === 'quake') {
      g.eventName = 'quake'; g.eventMult = 10; g.eventEnd = g.playTime + 60;
      g.quake = 1;
    }
    /* Параметры прогона без пересборки:
       {"rough":0.24,"envi":2.0,"emis":[..],"cc":0.4,"bump":0.03,
        "kick":[x,y,z,fx,fy,fz],"kickN":20} */
    var gp = '__GP__';
    var GJ = null;
    try { if (gp.charAt(0) === '{') GJ = JSON.parse(gp); } catch (e) { errs.push('GP:' + e.message); }
    if (isGold && d.gmat && GJ) {
      if (GJ.rough !== undefined) d.gmat.roughness = GJ.rough;
      if (GJ.envi !== undefined) { d.genvi[0] = GJ.envi; d.genvi[1] = (GJ.envi2 === undefined ? 0 : GJ.envi2); }
      if (GJ.emis !== undefined) d.gmat.emissive.setRGB(GJ.emis[0], GJ.emis[1], GJ.emis[2]);
      if (GJ.cc !== undefined && d.gmat.clearcoat !== undefined) d.gmat.clearcoat = GJ.cc;
      if (GJ.bump !== undefined) d.gmat.bumpScale = GJ.bump;
      d.gmat.needsUpdate = true;
    }
    var p = '__POS__'.split(',').map(Number);
    /* физику проматываем вперёд: виртуального времени на установление
       позы (cremaster подтягивает яички, мешок сжимается) не хватает */
    if (mode !== 'none') {
      var lim = (mode === 'quake') ? 0.18 : -1;
      for (var q = 0; q < 520; q++) {
        d.step(1 / 60, q / 60);
        /* «землетрясение» снимаем в сильный взмах, а не в момент, когда доли
           как раз прошли середину: ждём, пока хотя бы одна доля уедет далеко */
        if (lim > 0 && q > 300) {
          var mxl = 0;
          for (var ll = 0; ll < 2; ll++) {
            var tt = d.tests[ll];
            mxl = Math.max(mxl, Math.abs(tt.x), Math.abs(tt.z));
          }
          if (mxl > lim) { q = 520; }
        }
      }
      d.apply();
      /* костюм новых событий едет ЗА кожей: после промотки физики его надо
         переставить (в игре это делает цикл animate каждый кадр) */
      if (d.ushFx) d.ushFx(g.ushanka || 0, 0.3);
      if (d.vodFx) d.vodFx(g.vodka || 0);
      if (d.balFx) d.balFx(g.vodka || 0, 0.3);
      if (d.bandFx) d.bandFx(g.bandana || 0, 0.3);
      if (d.coneFx) d.coneFx(g.coneHat || 0, 0.3);
      if (d.skin) d.skin();
    }
    if (mode === 'ice' && d.mistSpawn) {
      for (var q2 = 0; q2 < 200; q2++) d.mistSpawn(1, 1 / 60);
      d.mistUpd(0.35, 1);
    }
    /* «почесали»: удар по доле и прокрутка физики, чтобы кадр был в момент
       сильной деформации — золото и изморозь должны ехать вместе с кожей */
    if (GJ && GJ.kick !== undefined) {
      d.kick(GJ.kick[0], GJ.kick[1], GJ.kick[2], GJ.kick[3], GJ.kick[4], GJ.kick[5]);
      for (var kk = 0; kk < (GJ.kickN || 22); kk++) d.step(1 / 60, kk / 60);
      d.apply();
    }
    d.ctl.autoRotate = false;
    d.ctl.enableDamping = false;
    d.cam.position.set(p[0], p[1], p[2]);
    d.ctl.target.set(p[3] || 0, p[4] === undefined ? 0.08 : p[4], p[5] || 0);
    d.ctl.update();
    /* Камеру надо ДЕРЖАТЬ каждый кадр: animate() возвращает autoRotate= true
       (js5_loop.js:570 — `autoRotate = (phase==='play'||phase==='start')`), и
       обзор уезжает на сотни градусов за виртуальные секунды бюджета. Без
       блокировки кадр снимался не там, где его просили аргументом pos.
       rAF-колбэк идёт после animate() в том же кадре. */
    (function lock() {
      d.ctl.autoRotate = false;
      d.cam.position.set(p[0], p[1], p[2]);
      d.ctl.update();
      requestAnimationFrame(lock);
    })();
    setTimeout(function () {
      var ctx = d.renderer.getContext();
      var mask = d.geo.attributes.aGold, nz = 0, mmax = 0;
      for (var i = 0; i < mask.count; i++) { if (mask.array[i] > 0.01) nz++; if (mask.array[i] > mmax) mmax = mask.array[i]; }
      var hc = 'no-hair';
      if (d.hairMeshes && d.hairMeshes.length) {
        var mm = d.hairMeshes[0].mesh;
        if (mm.instanceColor) {
          var nc = 0, a0 = mm.instanceColor.array;
          for (var z = 0; z < mm.count * 3; z += 3) if (a0[z] !== 1) nc++;
          hc = 'col ' + nc + '/' + mm.count + ' r0=' + a0[0].toFixed(2);
        } else hc = 'instColor=null';
      }
      var bbox = [-1, -1, -1, 0];
      try { bbox = d.bb(); } catch (e) { errs.push('BB:' + e.message); }
      var msg = 'GC mode=' + mode + ' t=' + g.playTime.toFixed(1) +
        ' wdh=' + bbox[0].toFixed(3) + '/' + bbox[1].toFixed(3) + '/' + bbox[2].toFixed(3) +
        ' lowY=' + bbox[3].toFixed(3) +
        ' goldAmt=' + (g.goldAmount || 0).toFixed(2) +
        ' cold=' + (g.cold || 0).toFixed(2) +
        ' ice=' + (g.iceStand || 0).toFixed(2) +
        ' goldVis=' + (d.gold ? (d.gold.visible ? 1 : 0) : -1) +
        ' maskNZ=' + nz + '/' + mask.count + ' max=' + mmax.toFixed(2) +
        ' opacity=' + (d.gmat ? d.gmat.opacity.toFixed(2) : '-') +
        ' envMap=' + (d.gmat && d.gmat.envMap ? d.gmat.envMap.mapping : 'none') +
        ' sh=' + JSON.stringify(d.gmat && d.gmat.userData ? d.gmat.userData.shaderFlags : null) +
        ' vis=' + (d.gold ? (d.gold.visible ? 1 : 0) : -1) +
        ' inScene=' + (d.gold ? (d.gold.parent ? 1 : 0) : -1) +
        ' calls=' + d.renderer.info.render.calls +
        ' progs=' + d.renderer.info.programs.length +
        ' glErr=' + ctx.getError() +
        ' bump=' + (d.mesh ? d.mesh.material.bumpScale.toFixed(3) : '-') +
        ' hair=' + hc +
        ' mist=' + (d.mist ? 1 : 0) +
        ' denim=' + (g.denim || 0).toFixed(2) + ' map=' + d.mats()[2] +
        ' sombr=' + (g.sombrero || 0).toFixed(2) + '/' + (d.sombrObj() && d.sombrObj().visible ? 1 : 0) +
        ' salsa=' + (g.salsa || 0).toFixed(2) +
        ' gem=' + (g.gem || 0).toFixed(2) +
        ' gemVis=' + (d.gemObj ? (d.gemObj() && d.gemObj().visible ? 1 : 0) : -1) +
        ' gemOp=' + (d.gemObj && d.gemObj() ? d.gemObj().material.opacity.toFixed(2) : '-') +
        ' gemU=' + (d.gemU ? d.gemU.uFlare.value.toFixed(2) : '-') +
        ' gemSh=' + JSON.stringify(d.gemFlags ? d.gemFlags() : null) +
        ' hairVis=' + (d.hairVis ? d.hairVis() : -1) +
        ' rus=' + (g.vodka || 0).toFixed(2) + '/' + (g.ushanka || 0).toFixed(2) +
        ' ushVis=' + (d.ushObj && d.ushObj() ? (d.ushObj().visible ? 1 : 0) : -1) +
        ' vodVis=' + (d.vodObj && d.vodObj() ? (d.vodObj().visible ? 1 : 0) : -1) +
        ' balVis=' + (d.balVis ? d.balVis() : -1) +
        ' neg=' + (g.negSkin || 0).toFixed(2) + '/' + (g.negGrow || 0).toFixed(2) +
        ' bandVis=' + (d.bandObj && d.bandObj() ? (d.bandObj().visible ? 1 : 0) : -1) +
        ' chn=' + (g.coneHat || 0).toFixed(2) + '/' + (g.chnShrink || 0).toFixed(2) +
        ' chnGray=' + (g.chnGray || 0).toFixed(2) +
        ' hairTone=' + (d.hairTone ? [d.hairTone()[0].toFixed(2), d.hairTone()[3].toFixed(2)].join('/') : '-') +
        ' coneVis=' + (d.coneObj && d.coneObj() ? (d.coneObj().visible ? 1 : 0) : -1) +
        ' errs=' + (errs.length ? errs.join(' | ').slice(0, 420) : 'none');
      document.title = msg;
      var pre = document.createElement('pre');
      pre.style.cssText = 'position:fixed;left:0;bottom:0;z-index:99;margin:0;padding:4px 8px;' +
        'font:11px/1.3 monospace;color:#fff;background:rgba(0,0,0,.8);white-space:pre-wrap';
      pre.textContent = msg;
      document.body.appendChild(pre);
    }, 12000);
  }
  run();
})();
