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
    paintGeo: function () { return sacGeo.attributes.aPaint ? [sacGeo.attributes.aPaint.count, sacGeo.attributes.aPaintM.count] : null; },
    denimTex: function () { return DENIM_MAP; },
    hairVis: function () { var v = 0; for (var i = 0; i < hairMeshes.length; i++) if (hairMeshes[i].mesh.visible) v++; return v; },
    skinFx: function () { return [SKIN_FX.cold, SKIN_FX.denim]; },
    mats: function () { var m = sacMesh.material; return [m.roughness, m.bumpScale, m.map === DENIM_MAP ? 1 : 0]; },
    evInfo: EVENT_INFO, evKind: function (r) { return pickEvent(r); },
    eggs: { tap: function (x, y) { registerTap(x, y); }, superItch: triggerSuperItch,
      sleep: triggerSleep, wake: wakeUp, over: triggerOverheat, eggsUpd: updateEggs,
      word: function (s) { feedKeyBuffer(s); } },
    clips: function () { var o = {}, nm = ["igor", "mex", "jew"], i, n, c;
      for (i = 0; i < nm.length; i++) {
        n = nm[i]; c = AU.clip[n];
        o[n] = c ? +c.duration.toFixed(2) : -1;
        o.st = (o.st || []).concat([c === undefined ? "wait" : (c === null ? "fail" : "ok")]);
        o.len = (o.len || []).concat([CLIP_B64[n].length]);
        o.err = (o.err || []).concat([AU.clipErr[n] || ""]);
      }
      o.ctx = AU.ctx ? AU.ctx.state : "none"; o.head = CLIP_B64.mex.slice(0, 12); return o; },
    b64s: function (n) { return CLIP_B64[n] || ""; },
    loadClips: function () { audioInit(); clipLoad("igor"); clipLoad("mex"); clipLoad("jew"); },
    music: function (on) { if (on) mariachiStart(); else mariachiStop(); },
    snore: function (on) { if (on) snoreStart(); else snoreStop(); },
    dirty: function () { colorDirty = true; },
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
      busy: LB.busy, mine: lbMine() }; },
    lbFetch: function (done) { lbFetch(done); },
    lbSubmit: function (s, t, force) { return lbSubmit(s, t, force); },
    lbRender: function () { lbRender(); },
    lbState: function () { return LB; },
    bb: function () { sacGeo.computeBoundingBox(); var b = sacGeo.boundingBox;
      return [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, b.min.y]; },
    apply: function () { wobApply(); }, reset: function () { wobReset(); }, wbase: wobBase, wl: wobWL, wr: wobWR, wn: wobWN, wb: wobWB, bl: wobBL, br: wobBR, dwt: wobDent
  };
  window.__GS = S;
