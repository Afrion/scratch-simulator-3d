/* Собирает единый index.html из исходников в _build.
   Ключ --debug: собирает _build/debug.html с отладочными хуками (window.__DBG)
   для скриншотов и замеров; в релизной сборке никаких хуков нет. */
const fs = require('fs'), p = require('path');
const d = __dirname;
const files = ['js1.js', 'js2.js', 'js3.js', 'js4.js', 'js5.js'];
const debug = process.argv.indexOf('--debug') >= 0;
const head = fs.readFileSync(p.join(d, 'shell_head.html'), 'utf8');
let js = files.map(f => fs.readFileSync(p.join(d, f), 'utf8')).join('\n');

/* Встроенные звуки. Игра обязана оставаться ОДНИМ файлом, поэтому сэмплы
   (голос Игоря и мексиканская музыка) въезжают в сборку как base64: файлы
   лежат в корне проекта, а в js1.js стоят токены-заглушки. Base64 раздувает
   звук примерно на 33% — это осознанная плата за самодостаточный index.html. */
const AUDIO = [['IGOR', 'игорь-8.m4a'], ['MEX', 'mexican.m4a'],
               ['JEW', 'sasha-you-are-a-jeweler.m4a']];
for (const [key, fname] of AUDIO) {
  const tok = '__AUDIO_' + key + '__';
  if (js.indexOf(tok) < 0) throw new Error('audio token not found: ' + tok);
  const fp = p.join(d, '..', fname);
  if (!fs.existsSync(fp)) {
    console.warn('WARN: нет файла ' + fname + ' — ' + key + ' будет синтезироваться');
    js = js.split(tok).join('');
    continue;
  }
  js = js.split(tok).join(fs.readFileSync(fp).toString('base64'));
}
if (debug) {
  const hooks = [
    '  window.__DBG = {',
    '    cam: camera, ctl: controls, group: group, wob: WOB, mesh: sacMesh, floor: floor.position.y,',
    '    renderer: renderer, scene: scene, geo: sacGeo,',
    '    gold: goldMesh, gmat: goldMat, clight: coldLight, mist: mist, env: GOLD_ENV,',
    '    genvi: GOLD_ENVI, goldEdge: GOLD_EDGE, goldMaskAt: goldMaskAt,',
    '    gmaskL: goldL, gmaskR: goldR, goldTouchMin: (typeof GOLD_TOUCH !== "undefined" ? GOLD_TOUCH : -1),',
    '    hairs: hairData ? hairData.count : 0, au: AU,',
    '    hairData: hairData, hairMeshes: hairMeshes, sacPoint: sacPoint, dent: DENT, cm: CM,',
    '    hairms: (window.__HAIRMS || -1),',
    '    kick: function (x, y, z, fx, fy, fz) { wobKick(x, y, z, fx, fy, fz); },',
    '    step: function (dt, t) { wobStep(dt, t); },',
    '    squeeze: function (p) { wobSqueeze(p); },',
    '    updateHair: function (tt) { updateHair(tt); }, slotOf: (typeof _slotOf !== "undefined" ? _slotOf : null),',
    '    tests: TEST,',
    '    lim: function () { return [T_LIM, NET_LIM, BODY_LIM]; },',
    '    coldSet: function (v) { S.cold = v; S.iceStand = v; colorDirty = true; },',
    '    mistSpawn: spawnMist, mistUpd: updateMist,',
    '    evStart: startEvent, evEnd: endEvent, evUpd: updateEvents, eggsUpd: updateEggs,',
    '    scratch: scratchMove, score: function (b) { addScore(b); }, ach: checkAchievements,',
    '    pause: pauseGame, resume: resumeGame, restart: restartGame,',
    '    ui: updateUI, frost: setFrost, goldMask: function () { return goldMask; },',
    '    strokeDbg: function () { return [lastX, lastY, scratchAccum, scratchCount]; },',
    '    pinkBuf: pinkBuffer, rubVoice: rubVoice, rubApply: rubApply,',
    '    rubStart: rubStart, rubStop: rubStop, rubFrame: rubFrame,',
    '    fxGold: setGoldLook, fxCold: setColdFx, fxHair: applyHairFx,',
    '    denimFx: setDenimFx, sombr: setSombreroLook, sombrObj: function () { return sombrero; },',
    '    gemFx: setGemLook, gemObj: function () { return gemMesh; },',
    '    gemFlags: function () { return (gemMat && gemMat.userData.shaderFlags) || null; },',
    '    gemEnv: function () { return GEM_ENV; }, gemU: GEM_U, gemCut: [GEM_LAT, GEM_LON, GEM_OFF],',
    '    sombrKids: function () { return sombrero ? sombrero.children.length : 0; },',
    '    maracaFx: setMaracaLook, maracaObj: function () { return maracaMesh; },',
    '    maracaFlags: function () { return (maracaMat && maracaMat.userData.shaderFlags) || null; },',
    '    paintGeo: function () { return sacGeo.attributes.aPaint ? [sacGeo.attributes.aPaint.count, sacGeo.attributes.aPaintM.count] : null; },',
    '    denimTex: function () { return DENIM_MAP; },',
    '    hairVis: function () { var v = 0; for (var i = 0; i < hairMeshes.length; i++) if (hairMeshes[i].mesh.visible) v++; return v; },',
    '    skinFx: function () { return [SKIN_FX.cold, SKIN_FX.denim]; },',
    '    mats: function () { var m = sacMesh.material; return [m.roughness, m.bumpScale, m.map === DENIM_MAP ? 1 : 0]; },',
    '    evInfo: EVENT_INFO, evKind: function (r) { return pickEvent(r); },',
    '    eggs: { tap: function (x, y) { registerTap(x, y); }, superItch: triggerSuperItch,',
    '      sleep: triggerSleep, wake: wakeUp, over: triggerOverheat, eggsUpd: updateEggs,',
    '      word: function (s) { feedKeyBuffer(s); } },',
    '    clips: function () { var o = {}, nm = ["igor", "mex", "jew"], i, n, c;',
    '      for (i = 0; i < nm.length; i++) {',
    '        n = nm[i]; c = AU.clip[n];',
    '        o[n] = c ? +c.duration.toFixed(2) : -1;',
    '        o.st = (o.st || []).concat([c === undefined ? "wait" : (c === null ? "fail" : "ok")]);',
    '        o.len = (o.len || []).concat([CLIP_B64[n].length]);',
    '        o.err = (o.err || []).concat([AU.clipErr[n] || ""]);',
    '      }',
    '      o.ctx = AU.ctx ? AU.ctx.state : "none"; o.head = CLIP_B64.mex.slice(0, 12); return o; },',
    '    b64s: function (n) { return CLIP_B64[n] || ""; },',
    '    loadClips: function () { audioInit(); clipLoad("igor"); clipLoad("mex"); clipLoad("jew"); },',
    '    music: function (on) { if (on) mariachiStart(); else mariachiStop(); },',
    '    snore: function (on) { if (on) snoreStart(); else snoreStop(); },',
    '    dirty: function () { colorDirty = true; },',
    '    bb: function () { sacGeo.computeBoundingBox(); var b = sacGeo.boundingBox;',
    '      return [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, b.min.y]; },',
    '    apply: function () { wobApply(); }, reset: function () { wobReset(); }, wbase: wobBase, wl: wobWL, wr: wobWR, wn: wobWN, wb: wobWB, bl: wobBL, br: wobBR, dwt: wobDent',
    '  };',
    '  window.__GS = S;'
  ].join('\n');
  if (js.indexOf('  bindInput();') < 0) throw new Error('bindInput() not found — hooks cannot be injected');
  js = js.replace('  bindInput();', hooks + '\n  bindInput();');
}
const cdn = [
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>',
  '<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js"></script>'
].join('\n');
const out = head + '\n' + cdn + '\n<script>\n' + js + '\n</script>\n</body>\n</html>\n';
const target = debug ? p.join(d, 'debug.html') : p.join(d, '..', 'index.html');
fs.writeFileSync(target, out);
console.log((debug ? 'debug.html' : 'index.html') + ' written, ' + out.length + ' bytes');
