/* Проверка правила «золотого яичка»: во время события очко капает ТОЛЬКО
   пока палец ведёт по золотой области; по обычной коже очки не идут вообще.
   Ганяем НАСТОЯЩИЕ pointermove по canvas: луч, маска доли и начисление
   проходят тот же путь, что в живой игре (addScore напрямую не зовём).
   Точки для «пальца» берём из геометрии: проецируем вершины нужной зоны в
   экран и проверяем лучом, что они не перекрыты.
   Харнесс параллельно сам считает, сколько очков ДОЛЖНО выйти: копит пиксели
   только тех отрезков, что попали в золото (сбрасывая счётчик, когда палец
   мимо). Совпадение с реальным приростом и есть доказательство правила.
   Ожидание: TITLE: GSC ok=1 exp=eq goldR+... off=0/0/0 ... errs=none */
(function () {
  var errs = [];
  window.addEventListener('error', function (e) { errs.push(String(e.message || e.error)); });
  var _ce = console.error, _cw = console.warn;
  console.error = function () { errs.push('E:' + Array.prototype.join.call(arguments, ' ')); _ce.apply(console, arguments); };
  console.warn = function () { errs.push('W:' + Array.prototype.join.call(arguments, ' ')); _cw.apply(console, arguments); };

  var tries = 0;
  function run() {
    if (!window.__DBG || !window.__GS) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var d = window.__DBG, g = window.__GS;
    var scr = document.getElementById('startScreen'); if (scr) scr.style.display = 'none';
    var btn = document.getElementById('startBtn'); if (btn) btn.click();   // реальный старт игры
    g.nextEventAt = 1e9;                                                  // случайные события не мешают
    /* Пасхалки, которые харнесс НЕ моделирует, глушим сразу: очки от «Сверхзуда»
       (+300) прилетали в свободный заход, когда все тычки pointerdown успевали в
       окно 1.5 с — на машине побстрее якоря выходят ближе, серия из пяти набиралась,
       и сравнение прироста с ожиданием ломалось (ok=0 при верной логике золота). */
    if (g.tapHistory) g.tapHistory.length = 0;
    g.tapCool = 1e9; g.overheated = 1; g.bonus = 1; g.bonusUntil = 0;
    d.ctl.autoRotate = false; d.ctl.enableDamping = false;
    d.cam.position.set(0, 0.12, 2.2);
    d.ctl.target.set(0, 0.06, 0);
    d.ctl.update();
    d.cam.updateMatrixWorld(true);
    d.mesh.updateMatrixWorld(true);

    var W = window.innerWidth, H = window.innerHeight;
    var rc = new THREE.Raycaster(), ndc = new THREE.Vector2();
    var pos = d.geo.attributes.position, ML = d.gmaskL, MR = d.gmaskR;
    if (!ML || !MR) { document.title = 'GSC nomask errs=' + errs.length; return; }
    var THR = d.goldTouchMin;

    function toScreen(x, y, z) {
      var v = new THREE.Vector3(x, y, z);
      d.mesh.localToWorld(v); v.project(d.cam);
      return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H];
    }
    function hitAt(sx, sy) {
      ndc.set((sx / W) * 2 - 1, -(sy / H) * 2 + 1);
      rc.setFromCamera(ndc, d.cam);
      return rc.intersectObject(d.mesh, false)[0];
    }
    /* маска доли по попаданию — той же логикой, что в scratchMove */
    function maskOfHit(h, gi) {
      var src = (gi === 1) ? MR : ML, f = h.face;
      if (!f || !src) return -1;
      return (src[f.a] + src[f.b] + src[f.c]) * 0.3333333;
    }
    function onGoldAt(sx, sy, gi) {
      if (gi < 0) return true;                  // события нет — засчитывается любой проход по мешку
      var h = hitAt(sx, sy);
      return !!(h && maskOfHit(h, gi) >= THR);
    }
    function anchor(mask, other, hi, minPy, stride) {
      var nrm = d.geo.attributes.normal;
      var nmat = new THREE.Matrix3().getNormalMatrix(d.mesh.matrixWorld);
      var camW = new THREE.Vector3(); d.cam.getWorldPosition(camW);
      var w = new THREE.Vector3(), nn = new THREE.Vector3(), to = new THREE.Vector3();
      var cand = [];
      for (var k = 0; k < mask.length; k += stride) {
        var m = mask[k];
        if (hi ? m < 0.92 : m > 0.06) continue;
        if (other[k] > 0.06) continue;               // чтобы зоны не пересекались
        var py = pos.getY(k);
        if (minPy !== null && py < minPy) continue;
        var lx = pos.getX(k), ly = py, lz = pos.getZ(k);
        /* сначала дешёвая проверка «лицом к камере», точную даёт луч ниже */
        w.set(lx, ly, lz); d.mesh.localToWorld(w);
        nn.set(nrm.getX(k), nrm.getY(k), nrm.getZ(k)).applyMatrix3(nmat).normalize();
        to.subVectors(camW, w).normalize();
        if (nn.dot(to) < 0.35) continue;
        var s = toScreen(lx, ly, lz);
        var sx = s[0], sy = s[1];
        if (sx < 90 || sx > W - 90 || sy < 90 || sy > H - 90) continue;
        cand.push({ x: sx, y: sy, wx: w.x, wy: w.y, wz: w.z,
                    d: (sx - W * 0.5) * (sx - W * 0.5) + (sy - H * 0.5) * (sy - H * 0.5) });
      }
      /* центр зоны, а не ближайшая к середине кадра точка: у яичек края
         сходятся в борозде, и «ближайшая» садится ровно на границу маски */
      var mx = 0, my = 0;
      for (var c2 = 0; c2 < cand.length; c2++) { mx += cand[c2].x; my += cand[c2].y; }
      mx /= cand.length; my /= cand.length;
      cand.sort(function (a, b) {
        return ((a.x - mx) * (a.x - mx) + (a.y - my) * (a.y - my)) - ((b.x - mx) * (b.x - mx) + (b.y - my) * (b.y - my));
      });
      /* из точек вокруг центра берём первую реально видимую (луч попадает в неё) */
      for (var i = 0; i < cand.length && i < 20; i++) {
        var h = hitAt(cand[i].x, cand[i].y);
        if (!h) continue;
        var wv = new THREE.Vector3(cand[i].wx, cand[i].wy, cand[i].wz);
        if (wv.distanceTo(h.point) <= 0.02) return cand[i];
      }
      return cand.length ? { x: mx, y: my } : null;
    }

    /* «палец»: круг радиусом amp вокруг якоря. acc — зеркало игрового
       scratchAccum (общий между прогонами, как в игре). Возвращает прирост
       очков, ожидание по своим подсчётам и долю пути в золоте. */
    var acc = 0;
    function resetCirc() {
      /* детектор кругов живой, но пасхалку с +50 в прогоне не нужны:
         сбрасываем его перед каждым «пальцем», чтобы мерилка очков была чистой */
      var c = d.circ; if (!c) return;
      c.cx = 0; c.cy = 0; c.lastA = null; c.accum = 0; c.shown = 0; c.dir = 0; c.lastT = 0; c.cooldown = 0;
    }
    function stroke(cx, cy, amp, steps, gi) {
      resetCirc();
      g.fastTime = 0; g.combo = 1; g.comboTier = 0;      // множителя комбо не ждём
      var mult = g.eventMult, dom = d.renderer.domElement;
      var s0 = g.score, pts = 0, inside = 0, hint = -9, half = steps >> 1;
      var px = cx + amp, py = cy, prevx = px, prevy = py;
      dom.dispatchEvent(new PointerEvent('pointerdown', { clientX: px, clientY: py, pointerType: 'mouse', bubbles: true }));
      for (var i = 0; i <= steps; i++) {
        var a = i / steps * Math.PI * 2;
        px = cx + Math.cos(a) * amp; py = cy + Math.sin(a) * amp;
        var dist = Math.sqrt((px - prevx) * (px - prevx) + (py - prevy) * (py - prevy));
        prevx = px; prevy = py;
        if (dist > 0.6) {
          if (onGoldAt(px, py, gi)) {
            inside++;
            acc += dist;
            while (acc >= 10) { acc -= 10; pts += mult; }
          } else {
            acc = 0;                                   // «недоход» мимо золота не переносим
          }
        }
        dom.dispatchEvent(new PointerEvent('pointermove', { clientX: px, clientY: py, pointerType: 'mouse', bubbles: true }));
        if (i === half) hint = g.goldTouch;          // подсказка HUD в середине движения
      }
      return { gain: g.score - s0, exp: pts, frac: inside / (steps + 1), hint: hint };
    }
    function setGold(gi) {
      g.eventName = 'gold'; g.eventMult = 10; g.eventEnd = g.playTime + 600;
      g.goldIndex = gi; g.goldAmount = 1;
      d.fxGold(1, gi);
    }
    function noEvent() {
      g.eventName = null; g.eventMult = 1; g.eventEnd = 0; g.goldIndex = -1; g.goldAmount = 0;
      g.goldTouch = -1; d.fxGold(0, -1);
    }
    /* амплитуда, при которой круг почти весь остаётся в золоте */
    var ampDbg = [];
    function fitAmp(a, gi) {
      var amps = [72, 58, 46, 36, 28, 20, 14], cov = [];
      for (var i = 0; i < amps.length; i++) {
        var good = 0, n = 0;
        for (var j = 0; j <= 36; j++) {
          var t = j / 36 * Math.PI * 2;
          n++; if (onGoldAt(a.x + Math.cos(t) * amps[i], a.y + Math.sin(t) * amps[i], gi)) good++;
        }
        cov.push((good / n).toFixed(2));
        if (good / n >= 0.95) { ampDbg.push('g' + gi + '@' + amps[i] + ':' + cov.join(',')); return amps[i]; }
      }
      ampDbg.push('g' + gi + '@11:' + cov.join(','));
      return amps[amps.length - 1];
    }

    /* якоря: правое яичко (доля 1), левое яичко (доля 0), верх мешка — там
       золота не бывает ни при какой доле */
    var aR = anchor(MR, ML, true, null, 7);
    var aL = anchor(ML, MR, true, null, 7);
    var aT = anchor(ML, MR, false, 0.10, 11);
    if (!aR || !aL || !aT) {
      document.title = 'GSC anchors=' + !!aR + !!aL + !!aT + ' errs=' + (errs.length ? errs.join('|').slice(0, 200) : 'none');
      return;
    }

    /* 1) золото на правом яичке: по золоту очки идут, по остальному — нет */
    setGold(1);
    var onR = stroke(aR.x, aR.y, fitAmp(aR, 1), 88, 1);
    var offL = stroke(aL.x, aL.y, 26, 60, 1);
    var offT = stroke(aT.x, aT.y, 26, 60, 1);
    /* 2) золото на левом яичке: зеркально (код должен брать маску нужной доли) */
    setGold(0);
    var onL = stroke(aL.x, aL.y, fitAmp(aL, 0), 88, 0);
    var offR2 = stroke(aR.x, aR.y, 26, 60, 0);
    /* 3) без события — прежнее поведение: очки идут где угодно по мешку */
    noEvent();
    var free = stroke(aT.x, aT.y, 26, 60, -1);
    var free2 = stroke(aR.x, aR.y, 26, 60, -1);
    var hintNone = g.goldTouch;

    var eq = (onR.gain === onR.exp && offL.gain === offL.exp && offT.gain === offT.exp &&
              onL.gain === onL.exp && offR2.gain === offR2.exp &&
              free.gain === free.exp && free2.gain === free2.exp);
    var ok = eq && onR.gain > 0 && onL.gain > 0 && free.gain > 0 && free2.gain > 0 &&
             offL.gain === 0 && offT.gain === 0 && offR2.gain === 0 &&
             onR.frac > 0.9 && onL.frac > 0.9 &&
             onR.hint === 1 && onL.hint === 1 &&
             offL.hint === 0 && offT.hint === 0 && offR2.hint === 0 &&
             free.hint === -1 && hintNone === -1;

    /* доли не должны перекрываться, иначе «зона золота» не отличалась бы от
       остального мешка */
    var ov = 0;
    for (var q = 0; q < ML.length; q++) if (ML[q] > 0.5 && MR[q] > 0.5) ov++;

    var msg = 'GSC ok=' + (ok ? 1 : 0) + ' eq=' + (eq ? 1 : 0) +
      ' goldR+' + onR.gain + '(' + onR.exp + ') offL+' + offL.gain + ' offT+' + offT.gain +
      ' goldL+' + onL.gain + '(' + onL.exp + ') offR+' + offR2.gain +
      ' free+' + free.gain + '+' + free2.gain +
      ' frac=' + onR.frac.toFixed(2) + '/' + onL.frac.toFixed(2) +
      ' gt=' + onR.hint + '/' + offL.hint + '/' + offT.hint + '/' + free.hint + '/' + hintNone +
      ' ov=' + ov + ' thr=' + THR + ' score=' + g.score +
      ' anch=' + aR.x.toFixed(0) + ',' + aR.y.toFixed(0) + '|' + aL.x.toFixed(0) + ',' + aL.y.toFixed(0) +
      ' dbg=' + ampDbg.join(' ') + ' wh=' + W + 'x' + H +
      ' errs=' + (errs.length ? errs.join(' | ').slice(0, 260) : 'none');
    document.title = msg;
    setTimeout(function () { document.title = msg; }, 9000);
  }
  run();
})();
