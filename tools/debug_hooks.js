/* Отладочные хуки: вставляются СБОРЩИКОМ перед bindInput(); только в
   dist/debug.html. В боевом index.html их быть не должно.
   Это текст (не модуль): он попадает внутрь общего IIFE игры, поэтому видит
   все переменные js1..js6 напрямую. */
  window.__DBG = {
    cam: camera, ctl: controls, group: group, wob: WOB, mesh: sacMesh, floor: floor.position.y,
    renderer: renderer, scene: scene, geo: sacGeo,
    gold: goldMesh, gmat: goldMat, clight: coldLight, mist: mist, env: GOLD_ENV,
    genvi: GOLD_ENVI, goldEdge: GOLD_EDGE, goldMaskAt: goldMaskAt,
    gmaskL: goldL, gmaskR: goldR, goldTouchMin: (typeof GOLD_TOUCH !== "undefined" ? GOLD_TOUCH : -1),
    hairs: hairData ? hairData.count : 0, au: AU,
    hairData: hairData, hairMeshes: hairMeshes, sacPoint: sacPoint, dent: DENT, cm: CM,
    hairms: (window.__HAIRMS || -1),
    kick: function (x, y, z, fx, fy, fz) { wobKick(x, y, z, fx, fy, fz); },
    step: function (dt, t) { wobStep(dt, t); },
    squeeze: function (p) { wobSqueeze(p); },
    updateHair: function (tt) { updateHair(tt); }, slotOf: (typeof _slotOf !== "undefined" ? _slotOf : null),
    tests: TEST,
    lim: function () { return [T_LIM, NET_LIM, BODY_LIM]; },
    coldSet: function (v) { S.cold = v; S.iceStand = v; colorDirty = true; },
    mistSpawn: spawnMist, mistUpd: updateMist,
    evStart: startEvent, evEnd: endEvent, evUpd: updateEvents, eggsUpd: updateEggs,
    scratch: scratchMove, score: function (b) { addScore(b); }, ach: checkAchievements,
    pause: pauseGame, resume: resumeGame, restart: restartGame,
    ui: updateUI, frost: setFrost, goldMask: function () { return goldMask; },
    strokeDbg: function () { return [lastX, lastY, scratchAccum, scratchCount]; },
    pinkBuf: pinkBuffer, rubVoice: rubVoice, rubApply: rubApply,
    rubStart: rubStart, rubStop: rubStop, rubFrame: rubFrame,
    fxGold: setGoldLook, fxCold: setColdFx, fxHair: applyHairFx,
    denimFx: setDenimFx, sombr: setSombreroLook, sombrObj: function () { return sombrero; },
    gemFx: setGemLook, gemObj: function () { return gemMesh; },
    gemFlags: function () { return (gemMat && gemMat.userData.shaderFlags) || null; },
    gemEnv: function () { return GEM_ENV; }, gemU: GEM_U, gemCut: [GEM_LAT, GEM_LON, GEM_OFF],
    sombrKids: function () { return sombrero ? sombrero.children.length : 0; },
    maracaFx: setMaracaLook, maracaObj: function () { return maracaMesh; },
    maracaFlags: function () { return (maracaMat && maracaMat.userData.shaderFlags) || null; },
    /* костюм трёх новых событий (js2f) + форма, на которой он держится */
    ushFx: setUshankaLook, ushObj: function () { return ushanka; },
    bandFx: setBandanaLook, bandObj: function () { return bandana; },
    coneFx: setConeLook, coneObj: function () { return coneHat; },
    vodFx: setVodkaLook, vodObj: function () { return labelPair; },
    vodKids: function () { return labelPair ? labelPair.children.length : 0; },
    vodF: function (i) { var f = VOD_F[i]; return [f.x, f.y, f.z, f.gx, f.gy, f.gz]; },
    vodK: function () {
      /* константы наклейки: проверка посадки обязана считать теми же числами,
         что и геометрия, а не дублировать их (углы — в градусах) */
      return [ST_K, ST_AZ[0] * 57.29578, ST_AZ[1] * 57.29578,
              ST_EL * 57.29578, ST_W * 57.29578, ST_H * 57.29578];
    },
    vodFit: function (i) {
      /* прилегание наклейки — [сколько вершин внутри кожи, максимальный
         зазор бумаги над кожей]. По направлению каждой вершины наклейки
         ищем самый большой радиус кожи: вершина внутри кожи — лист режет
         долю; большой зазор — этикетка висит над яичком. [-1, 0] — замера нет */
      var m = labelMeshes[i];
      if (!m || !m.geometry || !wobBase || !wobWL) return [-1, 0];
      var c = LOBE_C[i], W = i ? wobWR : wobWL, P = wobBase;
      var pos = m.geometry.attributes.position, bad = 0, gap = 0;
      for (var k = 0; k < pos.count; k++) {
        var px = pos.getX(k), py = pos.getY(k), pz = pos.getZ(k);
        var lp = Math.sqrt(px * px + py * py + pz * pz);
        if (lp < 1e-4) continue;
        var ax = px / lp, ay = py / lp, az2 = pz / lp, mx = 0;
        for (var j = 0, nn = W.length; j < nn; j++) {
          if (W[j] <= 0.45) continue;
          var dx = P[j * 3] - c.x, dy = P[j * 3 + 1] - c.y, dz = P[j * 3 + 2] - c.z;
          var L = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (L < 1e-4) continue;
          var dot = (dx * ax + dy * ay + dz * az2) / L;
          if (dot > 0.999 && L > mx) mx = L;
        }
        if (mx <= 0) continue;
        if (lp < mx * 1.002) bad++;
        if (lp - mx > gap) gap = lp - mx;
      }
      return [bad, gap];
    },
    furTone: function () {
      /* средний тон меха: «шапка тёмная» меряется по текстуре, а не по
         material.color — тон несёт map, а color у меха белый (множитель) */
      if (!FUR_TEX || !FUR_TEX.image) return -1;
      var im = FUR_TEX.image, g2 = im.getContext ? im.getContext('2d') : null;
      if (!g2) return -1;
      var px = g2.getImageData(0, 0, im.width, im.height).data, s = 0, n = 0;
      for (var k = 0; k < px.length; k += 4) { s += (px[k] + px[k + 1] + px[k + 2]) / 3; n++; }
      return s / n;
    },
    localBox: function (o) {
      /* габарит узла в ЛОКАЛЬНЫХ координатах group: сравнивать с кожей
         (wobBase — тоже локальные) можно только в них; world у group со
         сдвигом и ростом формы */
      if (!o) return null;
      group.updateMatrixWorld(true); o.updateMatrixWorld(true);
      var inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
      var v = new THREE.Vector3(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      o.traverse(function (m) {
        if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return;
        var mm = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld);
        var p = m.geometry.attributes.position;
        for (var k = 0; k < p.count; k++) {
          v.set(p.getX(k), p.getY(k), p.getZ(k)).applyMatrix4(mm);
          if (v.x < lo[0]) lo[0] = v.x; if (v.y < lo[1]) lo[1] = v.y;
          if (v.z < lo[2]) lo[2] = v.z;
          if (v.x > hi[0]) hi[0] = v.x; if (v.y > hi[1]) hi[1] = v.y;
          if (v.z > hi[2]) hi[2] = v.z;
        }
      });
      return [lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]];
    },
    vodVis: function () {
      /* сколько этикеток ДЕЙСТВИТЕЛЬНО рисуется: в r128 невидимый узел
         вырезает из обхода всё поддерево, поэтому считаем и родителя, и меши
         (traverse детей посещает независимо от visible) */
      if (!labelPair) return 0;
      var n = 0;
      for (var i = 0; i < labelPair.children.length; i++) {
        var one = labelPair.children[i];
        if (labelPair.visible && one.visible && one.isMesh) n++;
      }
      return n;
    },
    balFx: setBalalaikaLook, balObj: function () { return balalaika; },
    balKids: function () { return balalaika ? balalaika.children.length : 0; },
    balVis: function () { return (balalaika && balalaika.visible) ? 1 : 0; },
    kids: function (o) { return o && o.children ? o.children.length : 0; },
    shp: function () { var q = shapeCalc(); return [q.on ? 1 : 0, q.gx, q.gy, q.gz, q.piv, q.lobe]; },
    shapeC: { grow: GROW, shrink: SHRINK, sink: BOTTLE_SINK },
    paintGeo: function () { return sacGeo.attributes.aPaint ? [sacGeo.attributes.aPaint.count, sacGeo.attributes.aPaintM.count] : null; },
    denimTex: function () { return DENIM_MAP; },
    hairVis: function () { var v = 0; for (var i = 0; i < hairMeshes.length; i++) if (hairMeshes[i].mesh.visible) v++; return v; },
    skinFx: function () { return [SKIN_FX.cold, SKIN_FX.denim]; },
    mats: function () { var m = sacMesh.material; return [m.roughness, m.bumpScale, m.map === DENIM_MAP ? 1 : 0]; },
    evInfo: EVENT_INFO, evKind: function (r) { return pickEvent(r); },
    eggs: { tap: function (x, y) { registerTap(x, y); }, superItch: triggerSuperItch,
      sleep: triggerSleep, wake: wakeUp, over: triggerOverheat, eggsUpd: updateEggs,
      word: function (s) { feedKeyBuffer(s); } },
    clips: function () { var o = {}, nm = ["igor", "mex", "jew", "rus", "neg", "chn"], i, n, c;
      for (i = 0; i < nm.length; i++) {
        n = nm[i]; c = AU.clip[n];
        o[n] = c ? +c.duration.toFixed(2) : -1;
        o.st = (o.st || []).concat([c === undefined ? "wait" : (c === null ? "fail" : "ok")]);
        o.len = (o.len || []).concat([CLIP_B64[n].length || 0]);
        o.src = (o.src || []).concat([clipSrc(n)]);
        o.url = (o.url || []).concat([CLIP_URL[n] || ""]);
        o.err = (o.err || []).concat([AU.clipErr[n] || ""]);
      }
      o.ctx = AU.ctx ? AU.ctx.state : "none";
      o.head = CLIP_B64.mex ? CLIP_B64.mex.slice(0, 12) : (CLIP_URL.mex || ""); return o; },
    b64s: function (n) { return CLIP_B64[n] || ""; },
    clipUrls: function () { var nm = ["igor", "mex", "jew", "rus", "neg", "chn"], o = [];
      for (var i = 0; i < nm.length; i++) o.push(CLIP_URL[nm[i]] || ""); return o; },
    clipSrc: function (n) { return clipSrc(n); },
    loadClips: function () { audioInit(); clipLoad("igor"); clipLoad("mex"); clipLoad("jew");
      clipLoad("rus"); clipLoad("neg"); clipLoad("chn"); },
    voice: function (n, on) { if (on) voicePlay(n, 0.9); else voiceStop(n); },
    voiceOn: function () { var o = []; for (var n in AU.voice) if (AU.voice[n]) o.push(n); return o; },
    music: function (on) { if (on) mariachiStart(); else mariachiStop(); },
    snore: function (on) { if (on) snoreStart(); else snoreStop(); },
    dirty: function () { colorDirty = true; },
    /* перекрасить кожу СЕЙЧАС: в игре это делает цикл animate, а инжекту
       нужно сравнить вершинные цвета сразу после смены события */
    skin: function () { updateSacColor(); },
    skinAvg: function () { var c = sacGeo.attributes.color, n = c.count, r = 0, g2 = 0, b = 0;
      for (var i = 0; i < n; i++) { r += c.getX(i); g2 += c.getY(i); b += c.getZ(i); }
      return [r / n, g2 / n, b / n]; },
    /* ---------- имя игрока, помощь, таблица лидеров (js6_meta) ---------- */
    cfg: function () { return CFG; },
    cfgSet: function (path, v) { var ps = String(path).split('.'), o = CFG, i;
      for (i = 0; i < ps.length - 1; i++) { if (!o[ps[i]] || typeof o[ps[i]] !== "object") o[ps[i]] = {}; o = o[ps[i]]; }
      o[ps[ps.length - 1]] = v; return CFG; },
    name: function (v) { if (v === undefined) return playerName(); return setPlayerName(v); },
    nameLoad: function () { return loadPlayerName(); },
    who: function () { var e = $("who"); return e ? e.textContent : ""; },
    cookie: function (n, v, d) { if (v === undefined) return cookieGet(n); cookieSet(n, v, d); return cookieGet(n); },
    clean: function (s) { return cleanName(s); },
    open: function (id) { openUi(id); }, close: function () { closeUi(); },
    uiOpen: function () { return uiOpenId(); },
    lb: function () { return { on: lbConfigured(), rows: LB.rows, err: LB.err, sent: LB.sent,
      busy: LB.busy, mine: lbMine(), best: LB.best, posted: LB.posted, bestErr: LB.bestErr || "" }; },
    lbFetch: function (done) { lbFetch(done); },
    lbSubmit: function (s, t, force) { return lbSubmit(s, t, force); },
    /* единственный сигнал «есть чем гордиться»: его зовёт addScore/saveBest,
       а решает таблица (пороги, пауза, «хуже не шлём» по sent И по базе) */
    lbRecord: function () { return lbRecord(); },
    lbBest: function (done) { return lbMineBest(done); },
    lbRender: function () { lbRender(); },
    lbState: function () { return LB; },
    /* оповещение о рекорде: оно копится («игрок побил свой рекорд») и
       выходит ОДИН тост, когда палец замолчал (или на паузе/рестарте) */
    rec: function () { return { pending: !!S.recordPending, prev: S.recordPrev || 0,
      shown: !!S.newRecordShown, quiet: REC_QUIET, sent: LB.sent, inTable: LB.best }; },
    recFlush: function (force) { return flushRecordToast(!!force); },
    bb: function () { sacGeo.computeBoundingBox(); var b = sacGeo.boundingBox;
      return [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, b.min.y]; },
    apply: function () { wobApply(); }, reset: function () { wobReset(); }, wbase: wobBase, wl: wobWL, wr: wobWR, wn: wobWN, wb: wobWB, bl: wobBL, br: wobBR, dwt: wobDent
  };
  window.__GS = S;
