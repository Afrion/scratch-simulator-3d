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
    botFx: setBottleLook, botObj: function () { return bottles; },
        botKids: function () { return bottles ? bottles.children.length : 0; },
    botF: function (i) { var f = BOT_F[i]; return [f.x, f.y, f.z, f.s]; },
    botSpan: function () { botSpans(); return [BOT_DN[0], BOT_UP[0], BOT_DN[1], BOT_UP[1]]; },
    botSp: function (i) {
      /* морф доли в бутылку: для вершин своей доли считаем радиус от оси
         бутылки относительно радиуса профиля на своей высоте.
         [доля кожи на профиле, сколько вершин режет стекло, мин/макс высота
         кожи, лежащей на бутылке, число не-единичных нормалей, всего вершин] */
      var P = sacGeo.attributes.position.array, NR = sacGeo.attributes.normal.array;
      var W = i ? wobWR : wobWL, f = BOT_F[i], L = bottleLUT(), s = f.s;
      var yA = BOTTLE_PROF[0][1], spanY = BOTTLE_PROF[BOTTLE_PROF.length - 1][1] - yA;
      var on = 0, cut = 0, bad = 0, n = 0, yb0 = 1e9, yb1 = -1e9;
      for (var k = 0, c = W.length; k < c; k++) {
        if (W[k] <= 0.35) continue;
        var lx = (P[k * 3] - f.x) / s, ly = (P[k * 3 + 1] - f.y) / s, lz = (P[k * 3 + 2] - f.z) / s;
        if (ly < yA || ly > yA + spanY) continue;
        var t = (ly - yA) / spanY * (L.n - 1), k0 = t | 0, k1 = k0 + 1 < L.n ? k0 + 1 : k0;
        var rs = L.r[k0] + (L.r[k1] - L.r[k0]) * (t - k0);      /* поверхность кожи */
        var rg = rs / BOT_SKIN;                                  /* само стекло */
        var rc = Math.sqrt(lx * lx + lz * lz);
        n++;
        if (rc <= rs * 1.02) {
          on++;
          if (ly < yb0) yb0 = ly; if (ly > yb1) yb1 = ly;
        }
        if (rc > rg * 0.99 && rc < rg * 1.15) cut++;
        var a3 = k * 3, l2 = NR[a3] * NR[a3] + NR[a3 + 1] * NR[a3 + 1] + NR[a3 + 2] * NR[a3 + 2];
        if (!(l2 > 0.64 && l2 < 1.44)) bad++;
      }
      return [n ? on / n : 0, cut, yb0, yb1, bad, n];
    },
    botVis: function () {
      /* сколько пар бутылок ДЕЙСТВИТЕЛЬНО рисуется: в r128 невидимый узел
         вырезает из обхода всё поддерево, поэтому считаем и родителя, и меши
         (traverse детей посещает независимо от visible) */
      if (!bottles) return 0;
      var n = 0;
      for (var i = 0; i < bottles.children.length; i++) {
        var one = bottles.children[i], mm = 0, vv = 0;
        one.traverse(function (o) { if (o.isMesh) { mm++; if (o.visible) vv++; } });
        if (bottles.visible && one.visible && mm > 0 && vv === mm) n++;
      }
      return n;
    },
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
