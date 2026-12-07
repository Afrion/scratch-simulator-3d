/* Смоук-тест ИНТЕРАКТИВА: прогоняет реальные пути игры (настоящие pointermove по канвасу,
   реальные startEvent/endEvent/addScore/pauseGame) и сверяет ожидания:
   комбо x2/x3/x5 по порогам 0.8/2/4 с, сброс после простоя, баннеры пяти событий
   (золото x10, лёд −1, земля x2, Игорь x0.5, мексиканец x7 — и НИКАКИХ правых тостов
   у событий), правило «очки только по золоту», реакция на холод, пасхалка «Сверхзуд»,
   достижения, пауза, рестарт, ОТСУТСТВИЕ Zen-режима. Протокол — в <title>.
   Запуск:  node tools/check.js dist/debug.html interactive_inject.js --budget=120000             */
(function () {
  var L = [], errs = [], toasts = [], tries = 0;
  window.onerror = function (m, s, l) { errs.push('' + m + '@' + l); };
  function ok(cond, name, extra) { L.push((cond ? 'ok:' : 'BAD:') + name + (extra === undefined ? '' : '[' + extra + ']')); }

  function run() {
    if (!window.__DBG || !window.__GS) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var d = window.__DBG, g = window.__GS, $ = function (i) { return document.getElementById(i); };
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        for (var i = 0; i < m.addedNodes.length; i++) {
          var n = m.addedNodes[i];
          if (n && n.textContent) toasts.push(n.textContent.replace(/\s+/g, ' '));
        }
      });
    }).observe($('toasts'), { childList: true });

    var W = window.innerWidth, H = window.innerHeight, dom = d.renderer.domElement;
    var _v = new THREE.Vector3(), rc = new THREE.Raycaster(), ndc = new THREE.Vector2();
    var ML = d.gmaskL, MR = d.gmaskR, THR = d.goldTouchMin;
    var pos = d.geo.attributes.position, nrm = d.geo.attributes.normal;

    function toScreen(x, y, z) {
      _v.set(x, y, z); d.mesh.localToWorld(_v); _v.project(d.cam);
      return [(0.5 + _v.x * 0.5) * W, (0.5 - _v.y * 0.5) * H];
    }
    function maskAt(sx, sy, gi) {
      ndc.set((sx / W) * 2 - 1, -(sy / H) * 2 + 1);
      rc.setFromCamera(ndc, d.cam);
      var h = rc.intersectObject(d.mesh, false)[0];
      if (!h || !h.face) return -1;
      var src = gi === 1 ? MR : ML;
      return (src[h.face.a] + src[h.face.b] + src[h.face.c]) / 3;
    }
    function anchor(gi, hi, stride) {          // якорь зоны: hi=1 — внутри доли gi, hi=0 — вне обеих
      var mask = gi === 1 ? MR : ML, other = gi === 1 ? ML : MR;
      var cand = [], nmat = new THREE.Matrix3().getNormalMatrix(d.mesh.matrixWorld);
      var camW = new THREE.Vector3(); d.cam.getWorldPosition(camW);
      var w = new THREE.Vector3(), nn = new THREE.Vector3(), to = new THREE.Vector3();
      for (var k = 0; k < mask.length; k += stride) {
        if (hi ? mask[k] < 0.95 : (mask[k] > 0.05 || other[k] > 0.05)) continue;
        var x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
        w.set(x, y, z); d.mesh.localToWorld(w);
        nn.set(nrm.getX(k), nrm.getY(k), nrm.getZ(k)).applyMatrix3(nmat).normalize();
        to.subVectors(camW, w).normalize();
        if (nn.dot(to) < 0.55) continue;
        var s = toScreen(x, y, z);
        if (s[0] < 130 || s[0] > W - 130 || s[1] < 110 || s[1] > H - 110) continue;
        cand.push(s);
        if (cand.length > 30) break;
      }
      if (!cand.length) return null;
      var mx = 0, my = 0;
      for (var c = 0; c < cand.length; c++) { mx += cand[c][0]; my += cand[c][1]; }
      return [mx / cand.length, my / cand.length];
    }
    function move(x, y) {
      dom.dispatchEvent(new PointerEvent('pointermove', {
        pointerId: 1, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y }));
    }
    function down(x, y) {
      dom.dispatchEvent(new PointerEvent('pointerdown', {
        pointerId: 1, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y }));
    }
    /* Тосты читаем и наблюдателем (для общего списка в конце), и синхронно:
       под виртуальным временем колбэк MutationObserver доживает только до
       следующей таймерной границы, а проверить «у события нет правого
       тоста» нужно прямо в момент события. */
    function scanToasts() {
      var box = $('toasts'), out = [];
      for (var i = 0; i < box.children.length; i++) {
        var n = box.children[i];
        if (n.__seen) continue;
        n.__seen = 1; out.push((n.textContent || '').replace(/\s+/g, ' '));
      }
      return out;
    }
    function has(arr, s) { return arr.join(' | ').indexOf(s) >= 0; }
    function burst(p, amp, steps, from, to) {   // дуга вокруг точки (от from до to радиан)
      if (!p) return;
      var f = from === undefined ? 0 : from, t = to === undefined ? Math.PI * 2 : to;
      for (var i = 0; i <= steps; i++) {
        var a = f + (t - f) * i / steps;
        move(p[0] + Math.cos(a) * amp, p[1] + Math.sin(a) * amp);
      }
    }
    /* «зигзаг»: непрерывное движение по 3 px туда-сюда в пределах ~60 px.
       Каждый указательный ход = один кадр игры (dt у scratchMove не меньше 8 мс),
       поэтому 4 с быстрого чесания = 500 таких событий. */
    function zig(p, steps, px, amp) {
      if (!p) return;
      for (var i = 0; i < steps; i++) {
        var u = (i * px) % (2 * amp), x = u <= amp ? u : 2 * amp - u;
        move(p[0] - amp + x, p[1]);
      }
    }
    var evRes = {};
    function fireEvent(key, r) {
      var mark = toasts.length, _r = Math.random;
      Math.random = function () { return r; };
      d.evStart(); Math.random = _r;
      evRes[key] = { name: String(g.eventName), mult: g.eventMult, dur: Math.round(g.eventEnd - g.playTime),
                     banner: ($('eventBanner').textContent || '-').replace(/\s+/g, ' '), mark: mark };
    }
    function nowS() { return performance.now() * 0.001; }
    function later(ms, fn) { setTimeout(fn, ms); }
    function step(name, fn) { try { fn(); } catch (e) { L.push('EXC:' + name + '[' + e.message + ']'); } }

    var P = {};
    var ST = '';
    function mark(name) { ST = name; document.title = 'IX@' + name + ' n=' + L.length + ' e=' + (errs.length ? errs.join(';').slice(0, 120) : '0'); }
    /* ---- 0: старт, камера, якоря зон ---- */
    mark('boot');
    step('boot', function () {
      $('startBtn').click();
      ok(g.phase === 'play', 'phase_play');
      ok(g.nextEventAt > 25 && g.nextEventAt <= 45, 'first_event_25_45', g.nextEventAt.toFixed(1));
      g.nextEventAt = 1e9;
      d.ctl.autoRotate = false; d.ctl.enableDamping = false;
      d.cam.position.set(0, 0.12, 2.2); d.ctl.target.set(0, 0.06, 0); d.ctl.update();
      d.cam.updateMatrixWorld(true); d.mesh.updateMatrixWorld(true);
      P.pR = anchor(1, true, 7); P.pL = anchor(0, true, 7); P.pTop = anchor(0, false, 13);
      ok(!!P.pR && !!P.pL && !!P.pTop, 'anchors_found', !!P.pR + '/' + !!P.pL + '/' + !!P.pTop);
      g.best = 1; g.bestSaved = 1; g.newRecordShown = false;
      mark('boot_done');
    });

    /* ---- 1: один непрерывный быстрый ход: x2 (0.8 с) -> x3 (2 с) -> x5 (4 с) ---- */
    later(500, function () {
      mark('combo');
      step('combo', function () {
        var s = d.strokeDbg();
        ok(s[0] === null, 'no_stroke_yet', JSON.stringify(s));
        var p = P.pR;
        zig(p, 105, 3, 30);
        ok(g.combo === 2 && g.comboTier === 1, 'tier1_x2_at_0.8s', 'combo=' + g.combo + ' fast=' + g.fastTime.toFixed(2));
        zig(p, 150, 3, 30);
        ok(g.combo === 3 && g.comboTier === 2, 'tier2_x3_at_2s', 'combo=' + g.combo + ' fast=' + g.fastTime.toFixed(2));
        zig(p, 250, 3, 30);
        ok(g.combo === 5 && g.comboTier === 3, 'tier3_x5_at_4s', 'combo=' + g.combo + ' fast=' + g.fastTime.toFixed(2));
        d.ui();
        ok($('mult').textContent === 'x5', 'mult_shown', $('mult').textContent);
        ok($('mult').style.color.toLowerCase() === 'rgb(255, 77, 94)', 'mult_color', $('mult').style.color);
        ok(g.score >= 100, 'score_ge100', g.score);
        ok(g.best >= g.score, 'best_follows', g.best + '/' + g.score);
        window.__P0 = g.playTime;
        mark('combo_done');
      });

      /* ---- 2: простой > 2 с -> x1; пауза/продолжение ---- */
      /* В headless rAF идёт редко, поэтому ждём сброса комбо с проверкой по шагам. */
      (function waitReset(left) {
        if (g.combo === 1 || left <= 0) {
          step('idle_pause', function () {
          d.ui();
          var framesRan = g.playTime - window.__P0 > 0.5;   // в headless rAF почти не идёт
          (framesRan ? ok : function (c, n, e) { L.push('skip:' + n + '[' + e + ']'); })(
            g.combo === 1 && g.fastTime === 0, 'combo_reset_after_idle',
            'combo=' + g.combo + ' fast=' + g.fastTime.toFixed(2) + ' last=' + g.lastScratchT.toFixed(2) +
            ' now=' + nowS().toFixed(2) + ' play=' + g.playTime.toFixed(2));
          d.pause();
          ok(g.phase === 'pause' && !$('pauseMenu').classList.contains('hidden'), 'pause_menu');
          ok($('pauseStats').textContent.indexOf('Очки') >= 0, 'pause_stats');
          d.resume();
          ok(g.phase === 'play' && $('pauseMenu').classList.contains('hidden'), 'resume');
        });

        /* ---- 3: девять событий; у каждого только баннер, правых тостов нет ---- */
        step('events', function () {
          var plan = [['gold', 0.60, 15], ['ice', 0.75, -1], ['quake', 0.90, 10],
                      ['igor', 0.42, 200], ['mex', 0.05, 50], ['jew', 0.995, 500],
                      ['rus', 0.15, 50], ['neg', 0.25, 50], ['chn', 0.35, 50]];
          for (var ei = 0; ei < plan.length; ei++) {
            var key = plan[ei][0], rv = plan[ei][1], mm = plan[ei][2];
            d.evEnd(); scanToasts();
            fireEvent(key, rv);
            ok(g.eventName === key && g.eventMult === mm, 'start_' + key,
               g.eventName + '/' + g.eventMult);
            ok(evRes[key].banner === d.evInfo[key].text, 'banner_' + key, evRes[key].banner);
            ok($('eventBanner').style.opacity === '1', 'banner_shown_' + key,
               $('eventBanner').style.opacity);
            var fresh = scanToasts();
            ok(fresh.length === 0, 'no_right_toast_' + key, fresh.join('|').slice(0, 60));
          }
          /* «тишины» больше нет: при любом случайном числе событие есть */
          ok(d.evKind(0) === 'mex' && d.evKind(0.999) === 'jew', 'no_quiet_event');
          d.evEnd(); fireEvent('dur_gold', 0.60);
          ok(Math.round(g.eventEnd - g.playTime) === 10, 'dur_gold_10s',
            (g.eventEnd - g.playTime).toFixed(1));
          d.evEnd(); fireEvent('dur_mex', 0.05);
          ok(Math.round(g.eventEnd - g.playTime) === 12, 'dur_mex_12s',
            (g.eventEnd - g.playTime).toFixed(1));
          d.evEnd(); fireEvent('dur_jew', 0.995);
          ok(Math.round(g.eventEnd - g.playTime) === 12, 'dur_jew_12s',
            (g.eventEnd - g.playTime).toFixed(1));
          /* три «голосовых» события длятся ровно столько, сколько играет их
             дорожка (секунды сверяются с реальным буфером в clips_inject.js) */
          d.evEnd(); fireEvent('dur_rus', 0.15);
          ok(Math.round(g.eventEnd - g.playTime) === 13, 'dur_rus_13s',
            (g.eventEnd - g.playTime).toFixed(1));
          d.evEnd(); fireEvent('dur_neg', 0.25);
          ok(Math.round(g.eventEnd - g.playTime) === 15, 'dur_neg_15s',
            (g.eventEnd - g.playTime).toFixed(1));
          d.evEnd(); fireEvent('dur_chn', 0.35);
          ok(Math.round(g.eventEnd - g.playTime) === 19, 'dur_chn_19s',
            (g.eventEnd - g.playTime).toFixed(1));
          d.evEnd();
        });

        /* ---- 4: лёд — холод, свет, изморозь, туман, сжатие, материал кожи ---- */
        step('ice', function () {
          var bb0 = d.bb();
          d.evEnd();
          fireEvent('ice2', 0.75);
          for (var i = 0; i < 200; i++) d.evUpd(0.016);
          ok(g.iceStand > 0.99 && g.cold > 0.99, 'cold_rise', 'ice=' + g.iceStand.toFixed(2) + ' cold=' + g.cold.toFixed(2));
          d.fxCold(g.cold); d.frost(g.cold); d.apply(); d.mistSpawn(g.cold, 1); d.mistUpd(0.016, g.cold);
          var bb1 = d.bb(), nMist = 0, mp = d.mist.geometry.attributes.position.array;
          for (var m = 0; m < 72; m++) if (mp[m * 3 + 1] > -999) nMist++;
          ok(parseFloat($('frost').style.opacity) > 0.9, 'frost_opacity', $('frost').style.opacity);
          ok(nMist > 0, 'mist_particles', nMist);
          ok(bb1[1] < bb0[1] * 0.85, 'body_shrinks', bb0[1].toFixed(4) + '->' + bb1[1].toFixed(4));
          var m0 = d.mesh.material;
          ok(m0.bumpScale > 0.12 && m0.roughness < 0.8, 'skin_material_fx',
             'bump=' + m0.bumpScale.toFixed(4) + ' rough=' + m0.roughness.toFixed(3));
          g.cold = 0; g.iceStand = 0;
        });

        /* ---- 5: золотое яичко — очки только по золоту ---- */
        step('gold', function () {
          d.evEnd();
          fireEvent('gold2', 0.60);
          for (var i = 0; i < 200; i++) d.evUpd(0.016);
          var gi = g.goldIndex;
          d.fxGold(g.goldAmount, gi); d.ui();
          ok(d.gold.visible && g.goldAmount > 0.9 && d.gmat.opacity > 0.8, 'gold_layer',
             'gi=' + gi + ' a=' + g.goldAmount.toFixed(2) + ' op=' + d.gmat.opacity.toFixed(2));
          var on = gi === 1 ? P.pR : P.pL, off = gi === 1 ? P.pL : P.pR;
          var mOn = maskAt(on[0], on[1], gi), mOff = maskAt(off[0], off[1], gi);
          ok(mOn >= THR && mOff < THR, 'anchors', 'on=' + mOn.toFixed(2) + ' off=' + mOff.toFixed(2));
          g.combo = 1; g.comboTier = 0; g.fastTime = 0;
          var s0 = g.score; burst(off, 12, 120); var miss = g.score - s0, gtMiss = g.goldTouch;
          g.combo = 1; g.comboTier = 0; g.fastTime = 0;
          var s1 = g.score; burst(on, 12, 120); var gain = g.score - s1, gtOn = g.goldTouch;
          d.ui();
          ok(miss === 0 && gtMiss === 0, 'gold_miss_zero', miss + ' gt=' + gtMiss);
          ok(gain > 0 && gtOn === 1, 'gold_pays', gain + ' gt=' + gtOn);
          ok(gain >= 100, 'gold_x10', gain + ' combo=' + g.combo);
          ok($('status').textContent.indexOf('ЗОЛОТОЕ ЯИЧКО') >= 0, 'status_gold', $('status').textContent);
          d.evEnd();
          ok(g.goldTouch === -1 && g.eventMult === 1 && $('eventBanner').style.opacity === '0', 'ev_end_clears');
        });

        /* ---- 6: пасхалка «Сверхзуд» — пять тычков в одну точку за 1.5 с ---- */
        step('egg', function () {
          g.score = 0; g.combo = 1; g.comboTier = 0; g.fastTime = 0;
          g.tapCool = 0; g.tapHistory.length = 0; scanToasts();
          var c = P.pR;
          for (var k = 0; k < 4; k++) down(c[0] + (k % 2) * 3, c[1] + (k % 2) * 3);
          ok(g.score === 0, 'egg_four_not_enough', g.score);
          down(c[0], c[1]);
          d.ui();
          ok($('centerMsg').textContent.indexOf('СВЕРХЗУД') >= 0, 'egg_msg',
             $('centerMsg').textContent.slice(0, 18));
          ok($('centerMsg').style.opacity === '1', 'egg_msg_shown', $('centerMsg').style.opacity);
          ok(g.score >= 300, 'egg_score', g.score);
          ok(g.squeeze > 0, 'egg_squeeze', g.squeeze.toFixed(2));
          ok(g.shake > 0.05, 'egg_shake', g.shake.toFixed(3));
          ok(g.tapCool > nowS() + 14, 'egg_cooldown', (g.tapCool - nowS()).toFixed(1));
          /* кулдаун: следующие пять тычков награды не дают */
          var sc = g.score; g.tapHistory.length = 0;
          for (var k2 = 0; k2 < 5; k2++) down(c[0], c[1]);
          ok(g.score === sc, 'egg_cooling', sc + '->' + g.score);
          /* тычки в разные места — это не «Сверхзуд» */
          g.tapCool = 0; g.tapHistory.length = 0; g.score = 0;
          for (var k3 = 0; k3 < 5; k3++) down(c[0] + k3 * 70, c[1] + k3 * 50);
          ok(g.score === 0, 'egg_far', g.score);
          /* новые пороги достижений: до 500 — тихо, на 500 — «Разогрев».
             ach чистим: «Разогрев» уже мог прийти во время «золота». */
          g.ach = {}; g.score = 499; g.combo = 1; scanToasts(); d.score(20);
          var achT = scanToasts();
          ok(g.ach.a1 === 1, 'ach_a1_500', g.score);
          ok(has(achT, 'Разогрев'), 'ach_a1_toast', achT.join('|').slice(0, 80));
          g.score = 2499; scanToasts(); d.score(20);
          ok(g.ach.a2 === 1 && has(scanToasts(), 'Мастер зуда'), 'ach_a2_2500', g.score);
        });

        /* ---- 7: Zen-режима БОЛЬШЕ НЕТ, и рестарт чистит игру ---- */
        step('restart_no_zen', function () {
          var badge = $('zenBadge'), zbtn = $('zenBtn');
          ok(badge === null && zbtn === null && !('zen' in g), 'zen_removed',
            (badge ? 'badge' : '-') + '/' + (zbtn ? 'btn' : '-') + '/' + (('zen' in g) ? 'S.zen' : '-'));
          g.nextEventAt = 1e9;                     // событие здесь не нужно
          var zs = g.score; burst(P.pR, 12, 60); d.ui();
          ok(g.score > zs, 'score_flows_without_zen', zs + '->' + g.score);
          ok($('mult').textContent.indexOf('ZEN') < 0, 'mult_not_zen', $('mult').textContent);
          ok($('status').textContent.indexOf('ZEN') < 0, 'status_not_zen', $('status').textContent);
          g.gem = 1; g.gemFlare = 1; g.iceBurn = 3;
          d.restart();
          ok(g.score === 0 && g.combo === 1 && !Object.keys(g.ach).length && g.playTime < 2, 'restart',
             'score=' + g.score + ' ach=' + Object.keys(g.ach).length + ' t=' + g.playTime.toFixed(2));
          ok(g.denim === 0 && g.sombrero === 0 && g.eventsSurvived === 0 && g.goldScore === 0 &&
             g.x5time === 0 && !g.overheated && g.overheat === 0 && g.sideLean === 0 &&
             g.bonus === 1 && g.negFlash === 0 && g.shake === 0 && g.keyBuf === '' &&
             g.gem === 0 && g.gemFlare === 0 && g.iceBurn === 0,
             'restart_eggs_clean',
             [g.denim, g.sombrero, g.eventsSurvived, g.goldScore, g.x5time, g.overheat,
              g.sideLean, g.bonus, g.gem, g.iceBurn].join('/'));
        });

        /* ---- 8: тосты (MutationObserver их складывает асинхронно) ---- */
        later(400, function () {
          step('toasts', function () {
            var t = toasts.join(' | ');
            ok(t.indexOf('НЕИСТОВО') >= 0, 'toast_neistovo');
            ok(t.indexOf('Разогрев') >= 0, 'ach_a1');
            ok(t.indexOf('Мастер зуда') >= 0, 'ach_a2');
            ok(t.indexOf('НОВЫЙ РЕКОРД') >= 0, 'toast_record');
            ok(t.indexOf('СВЕРХЗУД') >= 0, 'toast_egg');
            ok(t.indexOf('НОВЫЙ ЗАХОД') >= 0, 'toast_restart');
            /* мусора старого образца больше нет: «первый почёс» за 10 очков и
               «тишина» как исход события */
            ok(t.indexOf('Первый почёс') < 0 && t.indexOf('ТИШИНА') < 0, 'old_garbage_gone',
               t.slice(0, 90));
            /* у событий есть только баннер: в правом столбце их имён нет */
            ok(t.indexOf('ЗОЛОТОЕ ЯИЧКО') < 0 && t.indexOf('ЛЕДЯНОЙ ВЕТЕР') < 0 &&
               t.indexOf('ЗЕМЛЕТРЯСЕНИЕ') < 0 && t.indexOf('ИГОРЬ') < 0 &&
               t.indexOf('МЕКСИКАНЕЦ') < 0, 'events_have_no_toast', t.slice(0, 140));
            var bad = [], good = 0;
            for (var zi = 0; zi < L.length; zi++) {
              if (L[zi].indexOf('BAD:') === 0 || L[zi].indexOf('EXC:') === 0) bad.push(L[zi]);
              else if (L[zi].indexOf('ok:') === 0) good++;
            }
            var msg = 'IX ok=' + good + '/' + L.length +
              ' bad=' + (bad.length ? bad.join(' ').slice(0, 600) : 'none') +
              ' T=' + toasts.length + ' || errs=' +
              (errs.length ? errs.join(';').slice(0, 200) : 'none');
            document.title = msg;
          });
        });
        } else { mark('wait_reset_' + left); setTimeout(function () { waitReset(left - 1); }, 800); }
      })(14);
    });
  }
  run();
})();
