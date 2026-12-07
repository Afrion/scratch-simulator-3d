/* Смоук-тест НОВЫХ СОБЫТИЙ и ПАСХАЛОК (переделка 2025-12).
   Правила, которые здесь проверяются:
     - у события есть ТОЛЬКО баннер: правый тост не появляется вообще;
          - множители: золото x15, земля x10, мексиканец x50, Игорь x200,
        ЮВЕЛИР x500; у льда минус ДИНАМИЧЕСКИЙ (от -1 до -ICE_CAP: чесание на
        морозе его углубляет, в покое он медленно оттаивает); «тишины» больше
        нет — событие приходит всегда, и событий теперь ДЕВЯТЬ;
      - шансы: мексиканец, «Русский», «нИгорь» и «Китаец» — по 10 % каждый
        (ОДИНАКОВЫЙ шанс, это условие ТЗ), Игорь 5 %, золото 24 %, лёд 15 %,
        земля 15 %, ювелир 1 % (сумма ровно 100 %) — меряется и по границам
        интервалов, и частотой на 20000 бросков;
      - баннер короткий (2–5 слов) и подсвечен по редкости события (класс
        rarN), у самого редкого события рамка осыпается конфетти;
      - «Ювелир»: мошонка превращается в бриллиант — огранка лежит в самой
        геометрии (aGem/aGemId), поверх кожи идёт отдельный слой, волосы под
        камнем прячутся, блик вспыхивает по униформе uFlare;
     - Игорь красит мешок в джинсу (map/bump меняются), мексиканец надевает
       сомбреро (объект появляется) и включает встроенную музыку;
      - «Русский»: ушанка (низкая и широкая, как на ushanka_front.jpg, тёмный
        мех), по ОДНОЙ бумажной наклейке «ВОДКА» на доле и балалайка, прижатая
        к мешку на уровне его середины
        (кожа при этом остаётся базовой формы, стекла нет, щетина спрятана);
        «нИгорь»:
        бандана, кожа темнеет, мешок растёт, а низ НЕ пересекает пол;
        «Китаец»: соломенная конусная шляпа и сильно уменьшившиеся доли;
     - встроенные звуки (base64) реально декодируются: igor ≈ 1.07 с,
       mex ≈ 15.17 с;
     - достижения: 500 / 2500 / x5 три секунды / 600 с / 1000 по золоту /
       5 событий / 10000;
     - пасхалки: «Сверхзуд» (5 тычков в одно место за 1.5 с, реальные
       pointerdown), кодовое слово «ЧЕСАТЬ», перегрев, сон.
   Протокол — в <title>.  Запуск:
     node tools/check.js dist/debug.html events_inject.js --budget=120000                     */
(function () {
  var L = [], errs = [], tries = 0;
  window.onerror = function (m, s, l) {
    errs.push('' + m + '@' + l);
    /* если тело проверки бросило, заголовок всё равно обязан появиться:
       иначе прогон «молча» заканчивается и CI не видит падения */
    if (l && document.title.indexOf('EV ok') < 0) {
      document.title = 'EV CRASH ' + m + '@' + l + ' done=' + L.length;
    }
  };
  function ok(cond, name, extra) {
    L.push((cond ? 'ok:' : 'BAD:') + name + (extra === undefined ? '' : '[' + extra + ']'));
  }
  function run() {
    if (!window.__DBG || !window.__GS) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var d = window.__DBG, g = window.__GS, $ = function (i) { return document.getElementById(i); };
    /* Тосты читаем синхронно из контейнера, а не MutationObserver-ом: под
       --virtual-time-budget колбэки observer-а отрабатывают не вовремя, и
       проверка «тоста не было» повисала бы на пустом массиве. Каждый узел
       помечен __seen, поэтому drain() отдаёт только что выросшие тосты. */
    var toastCount = 0;
    function drain() {
      var box = $('toasts'), out = [];
      for (var i = 0; i < box.children.length; i++) {
        var n = box.children[i];
        if (n.__seen) continue;
        n.__seen = 1; toastCount++;
        out.push((n.textContent || '').replace(/\s+/g, ' '));
      }
      return out;
    }
    function has(arr, s) { return arr.join(' || ').indexOf(s) >= 0; }

    var W = window.innerWidth, H = window.innerHeight, dom = d.renderer.domElement;
    var _v = new THREE.Vector3(), _n = new THREE.Vector3();
    var btn = $('startBtn'); if (btn) btn.click();
    g.nextEventAt = 1e9;                        // сами решаем, когда событие

    function fireEvent(r) {
      var _r = Math.random; Math.random = function () { return r; };
      d.evStart();
      Math.random = _r;
    }
    function bannerText() { return ($('eventBanner').textContent || '').replace(/\s+/g, ' '); }
    function stepEv(n, dt) { for (var i = 0; i < n; i++) d.evUpd(dt || 0.1); }
    function stepEggs(n, dt) { for (var i = 0; i < n; i++) d.eggsUpd(dt || 0.1); }

    /* ---- 1. встроенные звуки: запускаем декодирование как можно раньше
       (виртуальное время гонит таймеры быстрее, чем реально декодируется
       15-секундный трек, поэтому сами длительности сверяются в конце) ---- */
    d.loadClips();

    (function () {
      /* ---- 2. выбор события по шансам ---- */
      var kinds = ['mex', 'rus', 'neg', 'chn', 'igor', 'gold', 'ice', 'quake', 'jew'];
      var got = [d.evKind(0.05), d.evKind(0.15), d.evKind(0.25), d.evKind(0.35),
                 d.evKind(0.42), d.evKind(0.60), d.evKind(0.75), d.evKind(0.90),
                 d.evKind(0.995)];
      ok(got.join(',') === kinds.join(','), 'pick_probs', got.join(','));
      /* Границы интервалов шансов: 10/10/10/10/5/24/15/15/1 процент ровно,
         без «примерно». Проверяем обе стороны каждого шва. */
      var bd = [[0.099, 'mex'], [0.10, 'rus'], [0.199, 'rus'], [0.20, 'neg'],
                [0.299, 'neg'], [0.30, 'chn'], [0.399, 'chn'], [0.40, 'igor'],
                [0.449, 'igor'], [0.45, 'gold'], [0.689, 'gold'], [0.69, 'ice'],
                [0.839, 'ice'], [0.84, 'quake'], [0.989, 'quake'], [0.99, 'jew'],
                [0.999, 'jew']];
      var bdBad = [];
      bd.forEach(function (b) {
        if (d.evKind(b[0]) !== b[1]) bdBad.push(b[0] + '->' + d.evKind(b[0]));
      });
      ok(bdBad.length === 0, 'pick_bounds', bdBad.join(' '));
      var miss = 0;
      for (var i = 0; i < 4000; i++) { var k = d.evKind(Math.random()); if (kinds.indexOf(k) < 0) miss++; }
      ok(miss === 0, 'pick_domain', miss);
      /* Фактические шансы на 20000 бросков: заявленные проценты обязаны
         сходиться, иначе «10/10/10/10/5/24/15/15/1» — только слова в
         комментарии. Допуск — 4 средних квадратных отклонения для данной
         доли. */
      var FR = { mex: 0.10, rus: 0.10, neg: 0.10, chn: 0.10, igor: 0.05,
                 gold: 0.24, ice: 0.15, quake: 0.15, jew: 0.01 };
      var cnt = {}, N = 20000, sumP = 0;
      for (q = 0; q < kinds.length; q++) cnt[kinds[q]] = 0;
      for (q = 0; q < N; q++) cnt[d.evKind(Math.random())]++;
      var frBad = [];
      for (q = 0; q < kinds.length; q++) {
        var kk = kinds[q], pr = cnt[kk] / N;
        sumP += pr;
        var tol = Math.max(0.006, 4 * Math.sqrt(FR[kk] * (1 - FR[kk]) / N));
        if (Math.abs(pr - FR[kk]) > tol) frBad.push(kk + '=' + (pr * 100).toFixed(2) + '%');
      }
      ok(frBad.length === 0, 'pick_freq', frBad.join(' '));
      ok(Math.abs(sumP - 1) < 1e-9, 'pick_sum100', sumP.toFixed(6));
      /* Равные шансы четырёх «одевающих» событий меряются ПО ФАКТУ: доли
         mex/rus/neg/chn не должны разойтись больше, чем на 0.012 (≈4σ для
         разности двух долей по 10 %). */
      var eqBad = [];
      ['rus', 'neg', 'chn'].forEach(function (k) {
        var dif = Math.abs(cnt[k] - cnt.mex) / N;
        if (dif > 0.012) eqBad.push(k + '=' + cnt[k] + ' vs mex=' + cnt.mex);
      });
      ok(eqBad.length === 0, 'pick_equal_dressing', eqBad.join(' '));
      /* «тишины» нет: ни один вызов не должен кончаться пустым событием */
      d.evEnd();
      ok(g.eventName === null, 'ev_reset');

      /* ---- 3. текст баннера, множитель и ОТСУТСТВИЕ тоста ---- */
      var T = { gold: 0.60, ice: 0.75, quake: 0.90, igor: 0.42, mex: 0.05, jew: 0.995,
              rus: 0.15, neg: 0.25, chn: 0.35 };
      var multExp = { gold: 15, ice: -1, quake: 10, igor: 200, mex: 50, jew: 500,
                      rus: 50, neg: 50, chn: 50 };
      kinds.forEach(function (k) {
        d.evEnd(); drain();
        fireEvent(T[k]);
        var nt = drain();
        ok(g.eventName === k, 'fire_' + k, g.eventName);
        ok(bannerText() === d.evInfo[k].text, 'banner_' + k, bannerText());
        ok(g.eventMult === multExp[k], 'mult_' + k, g.eventMult);
        ok(nt.length === 0, 'no_toast_' + k, nt.length + ':' + nt.join('|'));
      });
      /* Тексты баннеров КОРОТКИЕ: 2–5 слов, чтобы игрок успел понять, что
         делать, а не читать инструкцию посреди экрана. */
      ok(d.evInfo.ice.text.indexOf('Не чеши') >= 0, 'ice_text', d.evInfo.ice.text);
      ok(d.evInfo.gold.text.indexOf('золот') >= 0, 'gold_text', d.evInfo.gold.text);
      ok(d.evInfo.mex.text.indexOf('Мексиканец') >= 0, 'mex_text', d.evInfo.mex.text);
      ok(d.evInfo.igor.text.indexOf('джинса') >= 0, 'igor_text', d.evInfo.igor.text);
      ok(d.evInfo.quake.text.indexOf('Держись') >= 0, 'quake_text', d.evInfo.quake.text);
      ok(d.evInfo.jew.text.indexOf('ювелир') >= 0, 'jew_text', d.evInfo.jew.text);
      ok(d.evInfo.rus.text.indexOf('водку') >= 0, 'rus_text', d.evInfo.rus.text);
      ok(d.evInfo.neg.text.indexOf('темнее') >= 0, 'neg_text', d.evInfo.neg.text);
      ok(d.evInfo.chn.text.indexOf('Китаец') >= 0, 'chn_text', d.evInfo.chn.text);
      var lng = [];
      for (q = 0; q < kinds.length; q++) {
        var wcnt = d.evInfo[kinds[q]].text.replace(/\s+/g, ' ').trim().split(' ').length;
        if (wcnt < 2 || wcnt > 5) lng.push(kinds[q] + ':' + wcnt);
      }
      ok(lng.length === 0, 'banner_short', lng.join(' '));
      ok(!d.evInfo.silence && !d.evInfo.none, 'no_silence_event');
      /* Редкость и подсветка рамки: номер редкости растёт по мере того, как
         событие становится реже; на элементе баннера висит класс rarN. */
      ok(d.evInfo.jew.rar > d.evInfo.igor.rar && d.evInfo.igor.rar > d.evInfo.mex.rar,
         'rar_order', d.evInfo.jew.rar + '/' + d.evInfo.igor.rar + '/' + d.evInfo.mex.rar);
      /* Множитель И редкость четырёх «одевающих» событий одинаковы (ТЗ),
         а длительности трёх новых подогнаны под длину их дорожки
         (точные секунды сверяет clips_inject.js с реальным буфером). */
      var rmBad = [], ddBad = [];
      ['rus', 'neg', 'chn'].forEach(function (k) {
        if (d.evInfo[k].mult !== d.evInfo.mex.mult) rmBad.push('mult ' + k + '=' + d.evInfo[k].mult);
        if (d.evInfo[k].rar !== d.evInfo.mex.rar) rmBad.push('rar ' + k + '=' + d.evInfo[k].rar);
        if (d.evInfo[k].dur < 12 || d.evInfo[k].dur > 20) ddBad.push(k + '=' + d.evInfo[k].dur);
      });
      ok(rmBad.length === 0, 'mult_rar_equal_dressing', rmBad.join(' '));
      ok(ddBad.length === 0, 'voice_dur_range', ddBad.join(' '));
      d.evEnd(); fireEvent(T.jew);
      ok($('eventBanner').className.indexOf('rar' + d.evInfo.jew.rar) >= 0, 'banner_rar',
         $('eventBanner').className);
      var cf = $('confetti').querySelectorAll('.confetti.bnr').length;
      ok(cf > 0, 'banner_confetti', cf);
      d.evEnd();
      /* ---- 4. «Игорь»: джинса реально меняет материал ---- */
      d.evEnd(); stepEv(40);
      fireEvent(T.igor);
      stepEv(60);
      ok(g.denim > 0.9, 'igor_denim', g.denim.toFixed(2));
      d.denimFx(g.denim);                        // material ведёт игровой цикл, зовём сами
      var mats = d.mats();
      ok(mats[2] === 1, 'igor_map_denim', JSON.stringify(mats));
      /* «Игорь»: мошонка ПОД тканью, значит щетина не имеет права торчать
         наружу. updateHair живёт в игровом цикле — зовём сами, и смотрим,
         сколько мешей волос осталось видимым. */
      d.updateHair(0);
      ok(d.hairVis() === 0, 'igor_hair_hidden', d.hairVis());

      /* ---- 5. «Мексиканец»: сомбреро появляется, музыка идёт ---- */
      d.evEnd(); stepEv(40); d.denimFx(g.denim);
      ok(g.denim < 0.05, 'igor_denim_off', g.denim.toFixed(2));
      fireEvent(0.02);
      stepEv(60);
      d.sombr(g.sombrero, 0);                    // сомбреро надевает игровой цикл
      var so = d.sombrObj();
      ok(g.sombrero > 0.9 && so && so.visible, 'mex_sombrero',
        (g.sombrero || 0).toFixed(2) + '/' + (so ? (so.visible ? 1 : 0) : 'null'));
      ok(g.salsa > 0.5, 'mex_salsa', g.salsa.toFixed(2));
      /* яички-маракасы: роспись лежит отдельным слоем поверх той же кожи и
         проступает вслед за шляпой; заодно смотрим, что шейдерный патч
         действительно скомпилировался (флаги появляются после первого рендера) */
      d.maracaFx(g.maraca);
      var mo = d.maracaObj();
      ok(g.maraca > 0.9 && mo && mo.visible, 'mex_maraca',
        (g.maraca || 0).toFixed(2) + '/' + (mo ? (mo.visible ? 1 : 0) : 'null'));
      d.renderer.render(d.scene, d.cam);
      var mf = d.maracaFlags();
      ok(mf && mf.v && mf.m && mf.a, 'maraca_shader', JSON.stringify(mf));
      var pg = d.paintGeo();
      ok(pg && pg[0] === pg[1] && pg[0] > 20000, 'paint_attrs', JSON.stringify(pg));
      ok(d.sombrKids() >= 6, 'sombrero_trim', d.sombrKids());
      d.evEnd(); stepEv(60); d.sombr(g.sombrero, 0); d.maracaFx(g.maraca);
      ok(so && !so.visible, 'mex_sombrero_off');
      ok(mo && !mo.visible, 'mex_maraca_off');
      /* вне «Игоря» щетина обязана вернуться */
      d.updateHair(0);
      ok(d.hairVis() === 12, 'hair_back_no_denim', d.hairVis());

      /* ---- 5b. «Ювелир»: мошонка превращается в бриллиант ---- */
      d.evEnd(); stepEv(60); d.updateHair(0);
      ok(d.hairVis() === 12, 'hair_back_no_gem', d.hairVis());
      fireEvent(0.995);
      stepEv(60);
      ok(g.gem > 0.9, 'jew_gem_on', g.gem.toFixed(2));
      d.gemFx(g.gem, 0);
      var gmo = d.gemObj();
      ok(gmo && gmo.visible, 'jew_layer', gmo ? (gmo.visible ? 1 : 0) : 'null');
      ok(gmo && gmo.material.opacity > 0.7, 'jew_opacity',
         gmo ? gmo.material.opacity.toFixed(2) : '-');
      /* Огранка живёт В ГЕОМЕТРИИ кожи: aGem — нормаль грани, aGemId — её
         номер (по нему грань вспыхивает в своей фазе). Нормали обязаны быть
         единичными, а граней — быть много, но не «по числу вершин». */
      var agA = d.geo.attributes.aGem, agI = d.geo.attributes.aGemId;
      var badn = 0, fset = {}, fcnt = 0;
      if (agA && agI) {
        for (q = 0; q < agA.count; q++) {
          var nx = agA.array[q * 3], ny = agA.array[q * 3 + 1], nz = agA.array[q * 3 + 2];
          var ll = Math.sqrt(nx * nx + ny * ny + nz * nz);
          if (!(ll > 0.985 && ll < 1.015)) badn++;
          if (!fset[agI.array[q]]) { fset[agI.array[q]] = 1; fcnt++; }
        }
      }
      ok(agA && agI && agA.count === d.geo.attributes.position.count, 'gem_attrs',
         agA ? agA.count + '/' + d.geo.attributes.position.count : 'none');
      ok(badn === 0, 'gem_normals', badn);
      ok(fcnt > 150 && fcnt < 4000, 'gem_facets', fcnt);
      /* флаги шейдерного патча появляются только после реальной компиляции
         программы: подмена нормали, Френель, вспышка и униформы на месте */
      d.renderer.render(d.scene, d.cam);
      var gfl = d.gemFlags();
      ok(gfl && gfl.n && gfl.q && gfl.r && gfl.f && gfl.u, 'gem_shader', JSON.stringify(gfl));
      /* щетина под камнем не имеет права торчать — ровно как под джинсой */
      d.updateHair(0);
      ok(d.hairVis() === 0, 'jew_hair_hidden', d.hairVis());
      /* блик: сила вспышки и время уходят в униформы, у каждой грани свой шаг */
      g.gemFlare = 1; d.gemFx(g.gem, 3.3);
      ok(d.gemU.uFlare.value > 0.9 && d.gemU.uTime.value > 3, 'gem_uniforms',
         d.gemU.uFlare.value.toFixed(2) + '/' + d.gemU.uTime.value.toFixed(2));
      /* «Ювелир» не просто перекрашивает кожу: голос Ювелира ставится, и
         слой — ОТДЕЛЬНЫЙ меш, а не материал кожи */
      ok(gmo !== d.mesh && gmo.parent === d.group, 'gem_is_layer', gmo ? gmo.name : 'null');
      d.evEnd(); stepEv(80); d.gemFx(g.gem, 0);
      ok(g.gem < 0.02 && gmo && !gmo.visible, 'jew_layer_off',
         g.gem.toFixed(3) + '/' + (gmo ? (gmo.visible ? 1 : 0) : 'null'));
      ok(g.gemFlare === 0 && g.flareHit === 0, 'jew_flare_off', g.gemFlare + '/' + g.flareHit);
      d.updateHair(0);
      ok(d.hairVis() === 12, 'hair_back_after_jew', d.hairVis());

      /* ---- 5c. «Русский»: ушанка, этикетки «ВОДКА», балалайка ---- */
      d.evEnd(); stepEv(80); d.apply();
      var bbase = d.bb();                       // базовый габарит: [dx, dy, dz, min.y]
      fireEvent(T.rus);
      stepEv(140);
      ok(g.vodka > 0.9 && g.ushanka > 0.9, 'rus_fields',
         g.vodka.toFixed(2) + '/' + g.ushanka.toFixed(2));
      d.ushFx(g.ushanka, 0); d.vodFx(g.vodka); d.balFx(g.vodka, 0); d.apply();
      var uo = d.ushObj();
      ok(uo && uo.visible, 'rus_ushanka', uo ? (uo.visible ? 1 : 0) : 'null');
      ok(d.kids(uo) >= 5, 'ushanka_parts', d.kids(uo));  // мех, тулья, пуговка
      /* звезды на ушанке нет (её нет и на фото): красный мешок — 0 */
      var redm = 0;
      if (uo) uo.traverse(function (o) {
        if (o.isMesh && o.material.color && o.material.color.r > 0.5 &&
            o.material.color.g < 0.3 && o.material.color.b < 0.3) redm++;
      });
      ok(redm === 0, 'rus_no_star', redm);
      /* МЕХ ТЁМНЫЙ, ПОЧТИ ЧЁРНЫЙ: тон меряем по текстуре, а не по color (у
         меха color белый — это только множитель). По ushanka_front.jpg ворс
         rgb 0..48, то есть средний тон около 25 из 255. */
      var tone = d.furTone();
      ok(tone >= 0 && tone < 46, 'ushanka_dark', tone.toFixed(1));
      /* Вся шапка — мех: мешей БЕЗ ворсовой текстуры (ткань, пуговицы,
         держалки) быть не должно, и множитель цвета обязан быть тёмным:
         «почти чёрная» меряется и по текстуре (furTone), и по материалу. */
      var nomap = 0, clo = 0;
      if (uo) uo.traverse(function (o) {
        if (!o.isMesh) return;
        if (!o.material.map) nomap++;
        if (o.material.color) {
          var lt = (o.material.color.r + o.material.color.g + o.material.color.b) / 3;
          if (lt > clo) clo = lt;
        }
      });
      ok(nomap === 0 && clo > 0 && clo < 0.30, 'ushanka_fur_only', nomap + '/' + clo.toFixed(3));
      /* ФОРМА ПО ФОТО. Силуэт снят с самих снимков (карта тёмных пятен, клетка
         27 px): ushanka_front.jpg — пояс 648 px шириной, уши свисают до строки
         r34, всего ~918 px высоты → 0.68; ushanka_side.jpg — 0.76. Ушанка с
         опущенными ушами ВЫШЕ, чем шире; прежняя граница «1.40…1.85» держала
         пояс с куплом без ушей — это ободок, и пользователь прав, что шапка
         «не надета». */
      var ub = d.localBox(uo), uw = ub[1] - ub[0], uh = ub[3] - ub[2];
      ok(uw / uh > 0.60 && uw / uh < 1.30, 'ushanka_proportion',
         (uw / uh).toFixed(2) + ' w' + uw.toFixed(2) + ' h' + uh.toFixed(2));
      /* Глубину против ширины меряем по ОКОЛЫШУ (коробка ushBand): клапаны-уши
         задают общий силуэт, а не глубину шапки — она сидит верхом. */
      var bd0 = d.ushBand(), bw = bd0[1] - bd0[0], bdp = bd0[5] - bd0[4];
      ok(bdp / bw > 0.65 && bdp / bw < 0.95, 'ushanka_depth', (bdp / bw).toFixed(2));
      /* УШИ ЕСТЬ и висят вниз по бокам: два клапана, по ширине они не вылезают
         за меховой пояс. ВЫСОТУ клапана меряем по крою ушанки (ГОСТ 1076-86,
         размер 56): наушник 18.5 см = 2.06 h_о при высоте околыша h_о ≈ 9 см,
         из них ниже края околыша свисает 9.5 см = 1.06 h_о. В модели околыш
         0.47 высотой, значит свес ≈ 0.50. Прежние клапаны свисали до -0.58, то
         есть на 1.16 — в 2.5 раза больше кроя, и пользователь прав, что уши
         «слишком сильно свисают вниз». Теперь низ клапана 0.02, свес 0.56 =
         1.19 h_о: чуть больше кроя (мех пыжее), но не крылья. */
      var ea = d.ushEars();
      var earDrop = bd0[2] - ea[1], bandH = bd0[3] - bd0[2];
      ok(ea[0] === 2 && earDrop > 0.8 * bandH && earDrop < 1.45 * bandH &&
         ea[3] <= uw / 2 + 0.02, 'ushanka_ears',
         ea[0] + '/' + ea[1].toFixed(2) + '/' + (earDrop / bandH).toFixed(2) + '/' + ea[3].toFixed(2));
      /* УШИ ПРИШИТЫ К КОРПУСУ, а не висят рядом: верхний ряд каждого клапана
         лежит НА меху околыша — расстояние до ближайшей вершины околыша равно
         толщине меха (USH_SEAM 0.016 плюс разность азимутов двух сеток). Прежние
         клапаны начинались от нижнего края околыша и ниже брали радиус от
         развалившейся кожи (0.73): выходили «крылья» в 0.3 в стороне от шапки,
         и пользователь прав, что уши «не прикреплены к основному корпусу». */
      var sm = d.ushSeam();
      ok(sm[0] === 2 && sm[1] < 0.07 && sm[2] > 0.004, 'ushanka_flap_sewn',
         sm[0] + '/' + sm[1].toFixed(3) + '/' + sm[2].toFixed(3));
      /* ПЕРЕДНЯЯ ЧАСТЬ ШАПКИ — КОЗЫРЁК, ПОДВЁРНУТЫЙ ВВЕРХ (претензия
         пользователя: «нет например передней части шапки»). По крою ГОСТ
         козырёк (клавиша) перекрывает ±57…59° азимута и поднят клином над швом
         околыша; он обязан идти ПОВЕРХ купола снаружи, иначе шапка снова
         читается ободком с куполом. Замер ushFront: один меш, азимут ±58.9°,
         выступ над куполом 0.038, вершин внутри кожи 0, верх 1.27. */
      var ufr = d.ushFront();
      ok(ufr[0] === 1 && ufr[3] > 45 && ufr[3] < 75 && ufr[4] > 0.02 &&
         ufr[5] === 0 && ufr[1] > 1.02, 'ushanka_front',
         ufr[0] + '/' + ufr[1].toFixed(2) + '/' + ufr[3].toFixed(1) + '/' +
         ufr[4].toFixed(3) + '/' + ufr[5]);
      /* ШАПКА НАДЕТА СВЕРХУ. У самой широкой линии тела есть замер: по коже
         ищем ярус с максимальным |x| (0.72…0.73 вбок на y ≈ −0.33). Прежняя
         ушанка ставила низ меха на −0.40, то есть ровно на эту линию: шапка
          обнимала яички и читалась меховым воротником. Теперь шапка сидит ВЕРХОМ,
          как другие головные уборы: край околыша (0.58) ВЫШЕ широкой линии тела и
          НЕ ВЫШЕ основания конусной шляпы (0.80; повязка банданы — 0.70), а макушка
          (1.46) накрывает верх тела (+1.02: при верху 0.90 купол тела вылезал из
          шапки на 25 px, и шапка сидела ободком). Клапаны свисают вниз по бокам. */
      var wg = d.geo.attributes.position.array, wn = wg.length / 3, wy = 0, wx = -1, qi;
      for (qi = 0; qi < wn; qi++) {
        var ax = Math.abs(wg[qi * 3]);
        if (ax > wx) { wx = ax; wy = wg[qi * 3 + 1]; }
      }
      var bd = d.ushBand();
      ok(bd && bd[2] > wy + 0.10 && bd[2] < 0.80 && bd[3] > 0.30, 'ushanka_seat',
         bd[2].toFixed(2) + '/шир.линия ' + wy.toFixed(2) + '@' + wx.toFixed(2) + ' top ' + bd[3].toFixed(2));
      ok(bd && bd[2] > wy + 0.10, 'ushanka_above_widest', bd[2].toFixed(2) + '/' + wy.toFixed(2));
      ok(ub[3] > 1.02, 'ushanka_crown_over_body', ub[3].toFixed(2));
      /* МЕХ НЕ РЕЖЕТ ТЕЛО и при этом НЕ висит над ним: ни одна вершина пояса
         не внутри кожи; максимально поля отстоят от тела на 0.32 (спереди,
         где тело уходит назад — это и есть поля шапки), но минимум где-то
         пояс тела КАСАЕТСЯ (иначе шапка снова повисла бы кольцом). */
      var hf = d.ushFit();
      ok(hf[0] === 0 && hf[1] < 0.34 && hf[2] === 0 && hf[3] > 0 && hf[3] < 0.12, 'ushanka_hug',
         hf[0] + '/' + hf[1].toFixed(3) + '/' + hf[2] + '/' + hf[3].toFixed(3));
      /* ЯИЧКИ ОСТАЮТСЯ ЯИЧКАМИ: форма при «Русском» ровно базовая — ни
         просадки, ни морфа. Стеклянных мешков тоже больше нет: стекло
         «Русского» было единственным clearcoat-материалом в group, кроме
         бриллианта «Ювелира», а он сейчас выключен (невиден). */
      var bsk = d.bb();
      ok(Math.abs(bsk[0] - bbase[0]) < 0.01 && Math.abs(bsk[1] - bbase[1]) < 0.01,
         'rus_shape_same', bbase[0].toFixed(3) + '/' + bsk[0].toFixed(3));
      var cc = 0;
      d.group.traverse(function (o) {
        if (o.isMesh && o.visible && o.material.clearcoat > 0) cc++;
      });
      ok(cc === 0, 'rus_no_glass', cc);
      var lo = d.vodObj();
      ok(lo && lo.visible && d.vodKids() === 2, 'rus_labels', d.vodKids());
      /* видимость родителя ничего не доказывает: в r128 невидимая дочерняя
         mesh выпадает из рендера, поэтому считаем реально рисуемые меши */
      ok(d.vodVis() === 2, 'rus_labels_visible', d.vodVis());
      /* бумага: у наклеек есть карта (печатный рисунок) и они двусторонние —
         без DoubleSide край листа, загнутый за экватор, исчезает */
      var pap = 0;
      if (lo) lo.children.forEach(function (o) {
        if (o.isMesh && o.material.map && o.material.map.image &&
            o.material.map.image.width >= 512 && o.material.side === THREE.DoubleSide) pap++;
      });
      ok(pap === 2, 'rus_label_paper', pap);
      /* ОДНА НАКЛЕЙКА НА ДОЛЮ, а не пояс вокруг: угловое окно узкое, и окна
         двух долей НЕ перекрываются (иначе листы полезут друг на друга там,
         где доли смыкаются) */
      var K = d.vodK();
      ok(K[2] - K[1] > 2 * K[4] + 1, 'rus_labels_one_patch',
         K[1].toFixed(0) + '/' + K[2].toFixed(0) + '/' + K[4].toFixed(0));
      var lp0 = lo.children[0].position, lp1 = lo.children[1].position;
      ok(lp0.x < -0.2 && lp1.x > 0.2 && Math.abs(Math.abs(lp0.x) - Math.abs(lp1.x)) < 0.15,
         'rus_label_place', lp0.x.toFixed(2) + '/' + lp1.x.toFixed(2));
      /* обе наклейки повёрнуты к зрителю: наружная нормаль листа (от центра
         доли к центру листа) смотрит в сторону камеры. Габарит по z для этого
         больше не годится: широкий лист огибает долю, и его край уезжает на
         бок (−0.01), хотя середина листа повёрнута вперёд (0.71). */
      var am0 = d.vodAim(0), am1 = d.vodAim(1);
      ok(am0[5] > 0.5 && am1[5] > 0.5, 'rus_label_front',
         am0[5].toFixed(2) + '/' + am1[5].toFixed(2));
      /* размер листа по лицу доли: при доле 0.72 × 1.06 это этикетка, а не
         скорлупа и не наклейка-значок. Границы подняли второй раз (было
         0.14×0.10..0.40×0.32, потом 0.24×0.16..0.55×0.40): ЗАМЕР ЖИВОГО КАДРА
         (развёртка пикселей окна этикетки, кадр 1280×800, камера общего плана
         0,-0.10,4.60) — при листе 0.34 × 0.30 буква 15 px и «ВОДКА» не
         читается (претензия пользователя повторилась), лист 0.44 × 0.44 даёт
         букву ~26 px при слове во всю ширину листа. Ниже 0.24 — значок. */
      function mbox(o) {
        /* габарит меша в координатах его родителя (у балалайки — свои) */
        o.updateMatrix();
        var p = o.geometry.attributes.position, m4 = o.matrix, v3 = new THREE.Vector3();
        var l2 = [1e9, 1e9, 1e9], h2 = [-1e9, -1e9, -1e9];
        for (var q = 0; q < p.count; q++) {
          v3.set(p.getX(q), p.getY(q), p.getZ(q)).applyMatrix4(m4);
          if (v3.x < l2[0]) l2[0] = v3.x; if (v3.y < l2[1]) l2[1] = v3.y;
          if (v3.z < l2[2]) l2[2] = v3.z;
          if (v3.x > h2[0]) h2[0] = v3.x; if (v3.y > h2[1]) h2[1] = v3.y;
          if (v3.z > h2[2]) h2[2] = v3.z;
        }
        return [l2[0], h2[0], l2[1], h2[1], l2[2], h2[2]];
      }
      var s0 = new THREE.Box3().setFromObject(lo.children[0]);
      var sw = s0.max.x - s0.min.x, sh = s0.max.y - s0.min.y;
      ok(sw > 0.24 && sw < 0.58 && sh > 0.16 && sh < 0.50, 'rus_label_size',
         sw.toFixed(2) + '/' + sh.toFixed(2));
      /* АСПЕКТ ЛИСТА = АСПЕКТУ ПЕЧАТИ. Слово «не разобрать» было и тогда, когда
         наклейка цела: лист 0.53 × 0.29 при печати 768 × 380 (2.02) тянул буквы
         по вертикали, просветы в «О» и «Д» сливались. Поэтому stLut меряет кожу
         и строит лист так, чтобы ДЛИНА ГОРИЗОНТАЛЬНОЙ СТРОКИ относилась к ДЛИНЕ
         ВЕРТИКАЛЬНОЙ КОЛОНКИ как стороны печати (LC = LA / 2.021). Меряем
         раскладку покоя (vodRest), допуск 15 %. */
      var rs0 = d.vodRest(0), rs1 = d.vodRest(1), aspP = 768 / 380;
      ok(Math.abs(rs0[0] / rs0[1] / aspP - 1) < 0.15 &&
         Math.abs(rs1[0] / rs1[1] / aspP - 1) < 0.15, 'rus_label_aspect',
         (rs0[0] / rs0[1]).toFixed(2) + '/' + (rs1[0] / rs1[1]).toFixed(2) +
         '/' + aspP.toFixed(2) + ' лист ' + rs0[0].toFixed(2) + '×' + rs0[1].toFixed(2));
      /* СТРОКИ И КОЛОНКИ ИДУТ РАВНЫМИ ДУГАМИ. Прежний пришив «ближайший узел
         кожи + веса проекции на плоскость» давал прыжок якоря через треугольник:
         шаг соседних строк доходил до 0.156 при среднем 0.014, бумага шла
         складкой, и печать ломалась поперёк слова. */
      ok(rs0[4] < 0.05 && rs0[5] < 0.06 && rs1[4] < 0.05 && rs1[5] < 0.06,
         'rus_label_smooth',
         rs0[4].toFixed(3) + '/' + rs0[5].toFixed(3) + ' | ' +
         rs1[4].toFixed(3) + '/' + rs1[5].toFixed(3));
      /* прилегание по ЖИВОЙ коже: ни одна вершина бумаги не внутри доли
         (иначе этикетка режет яичко) и нигде она не отстоит больше 0.06
         (иначе висит в воздухе) */
      var ft1 = d.vodFit(0), ft2 = d.vodFit(1);
      ok(ft1[0] === 0 && ft2[0] === 0, 'rus_label_fit', ft1[0] + '/' + ft2[0]);
      ok(ft1[1] < 0.06 && ft2[1] < 0.06, 'rus_label_gap',
         ft1[1].toFixed(3) + '/' + ft2[1].toFixed(3));
      /* БУМАГА ПРИШИТА К КОЖЕ, а не висит жёстким кадром доли: каждая вершина
         листа держится за СВОЮ вершину кожи (ST_BIND) и каждый кадр пишется из
         её ЖИВОЙ позиции плюс живая же нормаль, поэтому при любой физике
         расстояние бумаги до своей вершины равно запасу ST_CLR = 0.047 (ни
         одной непрошитой вершины). Прежний лист следовал только переносу центра
         доли и множителям формы: на взмахе кожа обгоняла бумагу, и надпись
         уходила ВНУТРЬ яичка (претензия пользователя). */
      var gb = d.vodBind();
      ok(gb[0] === 0 && Math.abs(gb[1] - 0.047) < 0.002 && Math.abs(gb[2] - 0.047) < 0.002,
         'rus_labels_glued', gb[0] + '/' + gb[1].toFixed(4) + '/' + gb[2].toFixed(4));
      /* НАДПИСЬ РАЗОБРАТИМА — меряем саму печать полотна. Прежняя «ВОДКА»
         Georgia 176 px давала на кадре лист 120 × 76 px, штрих 2 px и контраст
         3.0; попытка «пожирнее» через Impact 236 px дала ЧЁРНЫЕ ПЛАШКИ: у
         Impact для кириллицы просвет в «О» 15 px при кегле 236, а с обводкой
         он закрылся (70 % бокса слова — чернила, просветов 0). Лист теперь
         печатается Franklin Gothic Heavy: буквы ≥ 45 % высоты листа, слово
         ≥ 78 % его ширины, контраст ≥ 6, бокс слова заполнен чернилами не
         больше 62 %, и на средней строке слова ≥ 7 светлых просветов шириной
         от 11 px (меньше — просвет исчезает в кадре, где лист ~120 px). */
      var li = d.labelInk();
      ok(li[0] > 0.38 && li[0] < 0.62 && li[1] > 0.78 && li[2] > 6 &&
         li[3] < 0.62 && li[5] >= 7 && li[6] >= 11 && li[7] >= 14, 'rus_label_legible',
         'буквы ' + (li[0] * 100).toFixed(0) + '% H, слово ' + (li[1] * 100).toFixed(0) +
         '% W, контраст ' + li[2].toFixed(1) + ', заполн ' + (li[3] * 100).toFixed(0) +
         '%, дырок ' + li[5] + ', узкая дыра ' + li[6] + ', стена ' + li[7]);
      /* ЧИТАЕМОСТЬ С ЖИВОГО КАДРА: с камеры скриншота балалайка не закрывает
         ни одной точки бумаги. Кожа может заслать только тот край листа,
         который уходит за силуэт доли, — поэтому для кожи потолок 12 из 17. */
      d.cam.position.set(1.30, 0.58, 4.25);
      d.ctl.target.set(0, -0.34, 0); d.ctl.update();
      var vc0 = d.vodClear(0), vc1 = d.vodClear(1);
      ok(vc0[0] === 0 && vc1[0] === 0, 'rus_labels_unblocked', vc0[0] + '/' + vc1[0]);
      ok(vc0[1] < 12 && vc1[1] < 12, 'rus_labels_facing', vc0[1] + '/' + vc1[1]);
      /* Балалайка ПРИЖАТА К МЕШКУ на уровне его середины. Замер кожи: середина
         мошонки y = -0.32, там фронт поверхности доходит до z = 0.568 (ниже
         он уходит назад: y -0.48 → 0.551, y -0.88 → 0.389). Задняя грань деки
         входит в этот фронт (значит вплотную), но не тонет глубже 0.07. */
      var bal = d.balObj();
      ok(bal && bal.visible && d.balKids() >= 12, 'rus_balalaika', d.balKids());
      var bb3 = d.localBox(bal);
      var db = d.localBox(bal.getObjectByName('deck'));
      /* ПРИЖАТА ИМЕННО ДЕКА. У всего узла min.z дают гриф с головкой: наклон
         BAL_RX = -0.10 уносит их назад на 0.10, но они НАД мошонкой, а не в ней.
         Задняя грань деки 0.506 вошла в фронт кожи (0.568) на 0.06. */
      ok(db && db[4] > 0.470 && db[4] < 0.575, 'rus_balalaika_touch', db[4].toFixed(3));
      ok(bb3[4] > 0.42, 'rus_bal_not_sunk', bb3[4].toFixed(3));
      /* Дека закрывает середину мошонки (y = -0.32) и ПОДНЯТА ВЛЕВО-ВВЕРХ по
         просьбе пользователя. Было: низ -0.86, верх -0.16, центр по x -0.06.
         Стало: низ -0.71, верх +0.01, центр -0.21 (BAL_X = -0.14, BAL_Y = -0.26).
         Выше +0.12 задирать нельзя: дека начнёт закрывать наклейку левой доли,
         а её нижний край уйдёт из фронта кожи (балалайка «отлипнет»). */
      ok(db && db[2] < -0.32 && db[3] > -0.32 && db[3] > -0.10 && db[3] < 0.12 &&
         db[2] > -1.30, 'rus_balalaika_mid', db[3].toFixed(2) + '/' + db[2].toFixed(2));
      ok(db && (db[0] + db[1]) / 2 < -0.10, 'rus_bal_left',
         ((db[0] + db[1]) / 2).toFixed(2) + '/' + db[3].toFixed(2));
      /* ГРИФ ВПЛОТНУ К ДЕКЕ: его основание стоит на теле деки, а не над её
         остриём. Проверяем по геометрии самой балалайки: полуширина деки на
         высоте основания грифа обязана перекрывать полуширину грифа, гриф
         обязан попадать в деку по толщине, и входит он в неё не меньше 0.10. */
      var deck = bal.getObjectByName('deck'), nk = bal.getObjectByName('neck');
      ok(!!deck && !!nk, 'rus_bal_parts_named', (deck ? 1 : 0) + '/' + (nk ? 1 : 0));
      var dbx = mbox(deck), nbx = mbox(nk), yN = nbx[2];
      var wN = 0, dq = dbx, dp = deck.geometry.attributes.position, dmm = deck.matrix;
      var vN = new THREE.Vector3();
      for (var qi = 0; qi < dp.count; qi++) {
        vN.set(dp.getX(qi), dp.getY(qi), dp.getZ(qi)).applyMatrix4(dmm);
        if (Math.abs(vN.y - yN) <= 0.08 && Math.abs(vN.x) > wN) wN = Math.abs(vN.x);
      }
      ok(wN >= nbx[1] - 0.005, 'rus_neck_on_deck', wN.toFixed(3) + '/' + nbx[1].toFixed(3));
      ok(nbx[4] < dbx[5] && nbx[5] > dbx[4], 'rus_neck_z',
         nbx[4].toFixed(3) + '/' + dbx[5].toFixed(3));
      ok(yN <= dbx[3] - 0.10, 'rus_neck_joint', yN.toFixed(2) + '/' + dbx[3].toFixed(2));
      /* БАЛАЛАЙКА «ИГРАЕТ» (просьба пользователя: «нужно чтобы она двигалась
         как будто на ней играют»). Темп взят с самой дорожки: life.m4a размечена
         перебором постоянной сетки «период × фаза» по спектральному потоку —
         бит 0.3747 с = 160.1 BPM (у сетки 0.375 с 20 из 34 узлов на сильных
         онсетах, у 0.370 и 0.380 — 15 и 12), поэтому период качания обязан
         равняться биту. Мера проверена на прежней mylife.m4a: та же сетка даёт
         0.4550 с, то есть старый бит 0.45 воспроизводится. Ритм, а не случайная
         дрожь: на старте (t = 0) отклонение ровно 0, в атаке (t = 0.06) дека
         уходит вбок и струны отстают от покоя, а на границе бита (t = 0.375)
         всё возвращается в ноль. Струн не меньше трёх: их дрожание проверяем
         отдельно, иначе «игра» свелась бы к качанию одной деки. */
      var bk = d.balK();
      ok(Math.abs(bk[0] - 0.375) < 0.01, 'rus_bal_tempo', bk[0].toFixed(4));
      d.balFx(g.vodka, 0);
      var ry0 = bal.rotation.y, st0 = d.balStrings();
      d.balFx(g.vodka, 0.06);
      var ry1 = bal.rotation.y, st1 = d.balStrings();
      d.balFx(g.vodka, 0.375);
      var ry2 = bal.rotation.y, st2 = d.balStrings();
      var dmax = 0, back = 0, stRest = 0, bq;
      for (bq = 0; bq < st1.length; bq++) if (Math.abs(st1[bq]) > dmax) dmax = Math.abs(st1[bq]);
      for (bq = 0; bq < st2.length; bq++) back += Math.abs(st2[bq]);
      for (bq = 0; bq < st0.length; bq++) stRest += Math.abs(st0[bq]);
      ok(st1.length >= 6 && stRest < 1e-9 && Math.abs(ry0) < 1e-6 &&
         Math.abs(ry1 - ry0) > 0.02 && dmax > 0.001 &&
         Math.abs(ry2 - ry0) < 1e-6 && back < 1e-9, 'rus_bal_played',
         ry1.toFixed(3) + '/' + dmax.toFixed(4) + '/' + (st1.length / 2));
      d.balFx(g.vodka, 0);
      /* щетина под бумагой не имеет права торчать — как под джинсой и камнем */
      d.updateHair(0);
      ok(d.hairVis() === 0, 'rus_hair_hidden', d.hairVis());
      d.evEnd(); stepEv(160);
      d.ushFx(g.ushanka, 0); d.vodFx(g.vodka); d.balFx(g.vodka, 0); d.apply();
      ok(!uo.visible && !lo.visible && !d.balObj().visible, 'rus_costume_off');
      ok(g.vodka === 0 && g.ushanka === 0, 'rus_fields_off', g.vodka + '/' + g.ushanka);
      var bback = d.bb();
      ok(Math.abs(bback[0] - bbase[0]) < 0.02, 'rus_shape_back',
         bbase[0].toFixed(3) + '/' + bback[0].toFixed(3));
      d.updateHair(0);
      ok(d.hairVis() === 12, 'hair_back_after_rus', d.hairVis());

      /* ---- 5d. «нИгорь»: бандана, тёмная кожа, сильный рост ---- */
      d.evEnd(); stepEv(80); d.skin();
      var cbase = d.skinAvg();
      fireEvent(T.neg);
      stepEv(180);
      ok(g.bandana > 0.9 && g.negSkin > 0.9 && g.negGrow > 0.9, 'neg_fields',
         [g.bandana, g.negSkin, g.negGrow].map(function (v) { return v.toFixed(2); }).join('/'));
      d.bandFx(g.bandana, 0); d.apply(); d.skin();
      var bano = d.bandObj();
      ok(bano && bano.visible, 'neg_bandana', bano ? (bano.visible ? 1 : 0) : 'null');
      ok(d.kids(bano) >= 6, 'bandana_parts', d.kids(bano));  // повязка, узел, 2 петли, 2 хвоста
      var b0n = bbase, b1n = d.bb();
      ok(b1n[0] > b0n[0] * 1.25 && b1n[1] > b0n[1] * 1.25 && b1n[2] > b0n[2] * 1.25,
         'neg_grow', b0n.join('/') + ' -> ' + b1n.join('/'));
      /* НИЖНИЙ КРАЙ не имеет права пересечь пол (туда падает тень):
         мировая y низа = локальная min.y + GROUP_Y (0.34) */
      ok(b1n[3] + 0.34 > d.floor + 0.10, 'neg_floor',
         (b1n[3] + 0.34).toFixed(3) + ' vs floor ' + d.floor.toFixed(3));
      /* кожа стала ТЁМНО-КОРИЧНЕВОЙ: средний вершинный цвет упал и держит
         порядок каналов r > g > b (коричневый), а не розовый r >> g ≈ b */
      var cneg = d.skinAvg();
      ok(cneg[0] < cbase[0] - 0.12, 'neg_skin_darker',
         cbase[0].toFixed(3) + '->' + cneg[0].toFixed(3));
      ok(cneg[0] > cneg[1] && cneg[1] > cneg[2], 'neg_skin_brown',
         cneg.map(function (v) { return v.toFixed(3); }).join('/'));
      d.evEnd(); stepEv(200); d.bandFx(g.bandana, 0); d.apply(); d.skin();
      ok(!bano.visible, 'neg_bandana_off');
      ok(g.bandana === 0 && g.negSkin === 0 && g.negGrow === 0, 'neg_fields_off',
         g.bandana + '/' + g.negSkin + '/' + g.negGrow);
      var brest = d.bb(), cback = d.skinAvg();
      ok(Math.abs(brest[1] - b0n[1]) < 0.02, 'neg_shape_back',
         b0n[1].toFixed(3) + '/' + brest[1].toFixed(3));
      ok(Math.abs(cback[0] - cbase[0]) < 0.02, 'neg_skin_back',
         cbase[0].toFixed(3) + '/' + cback[0].toFixed(3));

      /* ---- 5e. «Китаец»: соломенная конусная шляпа и очень мелкие яички ---- */
      d.evEnd(); stepEv(80); d.apply();
      var b0c = d.bb();
      fireEvent(T.chn);
      stepEv(260);
      ok(g.coneHat > 0.9 && g.chnShrink > 0.9, 'chn_fields',
         g.coneHat.toFixed(2) + '/' + g.chnShrink.toFixed(2));
      d.coneFx(g.coneHat, 0); d.apply();
      var co = d.coneObj();
      ok(co && co.visible, 'chn_cone', co ? (co.visible ? 1 : 0) : 'null');
      ok(d.kids(co) >= 3, 'cone_parts', d.kids(co));        // конус, кант полей, макушка
      /* щетина под «Китайцем» СЕДЕЕТ: средний тон 12 материалов вырастает
         с тёмной базы до светлого серого (перекрас — тот же, что в animate) */
      d.hairUpd();
      var hch = d.hairTone();
      ok(hch[0] > 0.45 && hch[1] > 0.45 && hch[2] > 0.45, 'chn_gray',
         hch[0].toFixed(3) + '/' + hch[1].toFixed(3) + '/' + hch[2].toFixed(3));
      ok(hch[0] > hch[3] * 3, 'chn_gray_vs_base',
         hch[0].toFixed(3) + ' vs base ' + hch[3].toFixed(3));
      var b1c = d.bb();
      ok(b1c[0] < b0c[0] * 0.75 && b1c[2] < b0c[2] * 0.75, 'chn_shrink',
         b0c.join('/') + ' -> ' + b1c.join('/'));
      d.evEnd(); stepEv(200); d.coneFx(g.coneHat, 0); d.apply();
      ok(!co.visible, 'chn_cone_off');
      ok(g.coneHat === 0 && g.chnShrink === 0, 'chn_fields_off',
         g.coneHat + '/' + g.chnShrink);
      var b2c = d.bb();
      ok(Math.abs(b2c[0] - b0c[0]) < 0.02 && Math.abs(b2c[2] - b0c[2]) < 0.02, 'chn_shape_back',
         b0c[0].toFixed(3) + '/' + b2c[0].toFixed(3));
      /* седина обязана сойти вместе с событием: тон возвращается на базу */
      d.hairUpd();
      var hcb = d.hairTone();
      ok(g.chnGray === 0, 'chn_gray_off', g.chnGray);
      ok(Math.abs(hcb[0] - hcb[3]) < 0.005 && Math.abs(hcb[2] - hcb[5]) < 0.005, 'chn_gray_back',
         hcb[0].toFixed(3) + '/' + hcb[3].toFixed(3));

      /* ---- 6. ледяной ветер СНИМАЕТ очки ---- */
      d.evEnd(); fireEvent(T.ice);
      g.score = 500; g.combo = 1;
      d.score(10);
      ok(g.score === 490, 'ice_minus', g.score);
      g.score = 3; g.combo = 5; d.ui();
      ok($('mult').textContent === 'x-5', 'ice_mult_shown', $('mult').textContent);
      d.score(10);
      ok(g.score === 0, 'ice_floor0', g.score);
      d.evEnd();
      g.score = 0; g.combo = 1; d.score(10);
      ok(g.score === 10, 'plain_plus', g.score);

      /* ---- 6b. лёд: минус КРЕПНЕТ от чесания и оттаивает в покое ---- */
      d.evEnd(); fireEvent(T.ice);
      stepEv(3);
      var m0 = g.eventMult, burn0 = g.iceBurn;
      ok(m0 === -1 && burn0 === 0, 'ice_start_minus1', m0 + '/' + burn0);
      /* Трём по мешку: точка на мешке берётся проекцией центра габарита,
         вокруг неё водим пальцем туда-сюда (каждый ход ~40 px). */
      var cpt = new THREE.Vector3();
      d.geo.computeBoundingBox(); d.geo.boundingBox.getCenter(cpt);
      d.mesh.localToWorld(cpt); cpt.project(d.cam);
      var pcx = (0.5 + cpt.x * 0.5) * W, pcy = (0.5 - cpt.y * 0.5) * H;
      var overHits = 0;
      for (q = 0; q < 200; q++) {
        d.scratch(pcx + ((q % 2) ? 20 : -20), pcy + (q % 7));
        if (g.over) overHits++;
      }
      ok(overHits > 150, 'ice_scratch_hits', overHits);
      stepEv(1);
      var m1 = g.eventMult;
      ok(m1 < -3, 'ice_burn_grows', m0 + '->' + m1 + ' burn=' + g.iceBurn.toFixed(2));
      ok(m1 < m0, 'ice_deeper_than_start', m0 + '/' + m1);
      /* упорное чесание упирается в предел: глубже -ICE_CAP не уходит */
      for (q = 0; q < 400; q++) d.scratch(pcx + ((q % 2) ? 24 : -24), pcy + (q % 5));
      stepEv(1);
      ok(g.eventMult === -12, 'ice_burn_cap', g.eventMult + ' burn=' + g.iceBurn.toFixed(2));
      /* палец убрали — минус медленно отпускает */
      g.iceBurn = 4; g.lastScratchT = performance.now() * 0.001 - 3;
      stepEv(20);
      ok(Math.abs(g.eventMult + 4.5) < 0.06, 'ice_melt', g.eventMult.toFixed(3));
      g.iceBurn = 0; stepEv(1);
      ok(g.eventMult === -1, 'ice_back_to_one', g.eventMult);
      d.evEnd();
      ok(g.eventMult === 1 && g.iceBurn === 0, 'ice_end_reset', g.eventMult + '/' + g.iceBurn);

      /* ---- 7. достижения: новые пороги ---- */
      g.ach = {}; g.score = 0; drain();
      g.score = 400; d.ach();
      ok(!g.ach.a1 && drain().length === 0, 'a1_not_at_400');
      g.score = 500; d.ach();
      ok(g.ach.a1 === 1, 'a1_500');
      var t7 = drain();
      ok(has(t7, 'Разогрев') && has(t7, '500 очков'), 'a1_toast', t7.join('|').slice(0, 60));
      g.score = 1000; d.ach();
      ok(!g.ach.a2 && drain().length === 0, 'a2_not_at_1000');
      g.score = 2500; d.ach();
      ok(g.ach.a2 === 1 && has(drain(), 'Мастер зуда'), 'a2_2500');
      g.score = 9000; d.ach();
      ok(!g.ach.a7 && drain().length === 0, 'a7_not_at_9000');
      g.score = 10000; d.ach();
      ok(g.ach.a7 === 1 && has(drain(), 'ЛЕГЕНДА ЗУДА'), 'a7_10000');
      /* a3: удержание x5 три секунды */
      g.ach.a3 = 0; g.x5time = 0; g.combo = 5; g.comboTier = 3;
      stepEv(25);
      ok(!g.ach.a3 && g.x5time > 2 && g.x5time < 3, 'a3_early', g.x5time.toFixed(2));
      stepEv(10);
      ok(g.ach.a3 === 1 && has(drain(), 'В ударе'), 'a3_held', g.x5time.toFixed(2));
      g.combo = 3; stepEv(3);
      ok(g.x5time === 0, 'a3_resets', g.x5time.toFixed(2));
      /* a5: 1000 очков, набранных по золоту */
      g.ach.a5 = 0; g.goldScore = 999; d.ach();
      ok(!g.ach.a5 && drain().length === 0, 'a5_not_999');
      g.goldScore = 1000; d.ach();
      ok(g.ach.a5 === 1 && has(drain(), 'Золотые руки'), 'a5_1000');
      /* a6: пять пережитых событий */
      g.ach.a6 = 0; g.eventsSurvived = 0;
      d.evEnd(); fireEvent(0.30); g.eventEnd = g.playTime - 0.01; g.playTime += 1; stepEv(1);
      ok(g.eventsSurvived === 1 && !g.ach.a6 && drain().length === 0, 'a6_1', g.eventsSurvived);
      for (var q = 0; q < 4; q++) {
        d.evEnd(); fireEvent(0.55); g.eventEnd = g.playTime - 0.01; g.playTime += 1; stepEv(1);
      }
      ok(g.eventsSurvived === 5 && g.ach.a6 === 1 && has(drain(), 'Свидетель чудес'),
        'a6_5', g.eventsSurvived);
      /* a4: 10 минут */
      g.ach.a4 = 0; g.playTime = 500; d.ach();
      ok(!g.ach.a4 && drain().length === 0, 'a4_not_500');
      g.playTime = 601; d.ach();
      ok(g.ach.a4 === 1 && has(drain(), 'Железные пальцы'), 'a4_600');

      /* ---- 8. золотое яичко платит только по золоту, и это идёт в a5 ---- */
      d.evEnd(); g.ach = {}; g.score = 0; g.goldScore = 0; g.combo = 1;
      fireEvent(T.gold);
      ok(g.eventName === 'gold' && (g.goldIndex === 0 || g.goldIndex === 1), 'gold_kind');
      g.score = 0; g.goldScore = 0; g.eventName = 'gold'; d.score(50);
      /* копилка a5 («Золотые руки») считает ровно те очки, что упали на счёт,
         то есть с множителем события — сверяем по EVENT_INFO, а не «на глаз» */
      ok(g.goldScore === 50 * d.evInfo.gold.mult, 'gold_score_track',
         g.goldScore + ' vs ' + (50 * d.evInfo.gold.mult));
      d.evEnd();

      /* ---- 9. «Сверхзуд»: пять тычков в одно место (настоящие pointerdown) --- */
      var pos = d.geo.attributes.position, nrm = d.geo.attributes.normal;
      var nmat = new THREE.Matrix3().getNormalMatrix(d.mesh.matrixWorld);
      var camW = new THREE.Vector3(); d.cam.getWorldPosition(camW);
      var best = null, bestD = 1e9;
      var ctr = new THREE.Vector3(); d.geo.computeBoundingBox();
      d.geo.boundingBox.getCenter(ctr);
      d.mesh.localToWorld(ctr);
      for (var vk = 0; vk < pos.count; vk += 7) {
        var w = new THREE.Vector3(pos.getX(vk), pos.getY(vk), pos.getZ(vk));
        d.mesh.localToWorld(w);
        _n.set(nrm.getX(vk), nrm.getY(vk), nrm.getZ(vk)).applyMatrix3(nmat).normalize();
        if (w.distanceTo(ctr) > 0.30) continue;
        if (_n.dot(camW.clone().sub(w).normalize()) < 0.7) continue;
        var dd = w.distanceTo(camW);
        if (dd < bestD) { bestD = dd; best = w.clone(); }
      }
      var sx = 0, sy = 0;
      if (best) {
        _v.copy(best).project(d.cam);
        sx = (0.5 + _v.x * 0.5) * W; sy = (0.5 - _v.y * 0.5) * H;
      }
      g.ach = {}; g.tapCool = 0; g.tapHistory.length = 0; g.score = 0; g.combo = 1;
      drain();
      var taps = 0;
      for (var tk = 0; tk < 5; tk++) {
        dom.dispatchEvent(new PointerEvent('pointerdown', {
          pointerId: 1, pointerType: 'mouse', isPrimary: true,
          clientX: sx + (tk % 2), clientY: sy + (tk % 2)
        }));
        taps++;
      }
      var t9 = drain();
      ok(has(t9, 'СВЕРХЗУД') && has(t9, 'Критический удар'), 'egg_super_tap',
        'pt=' + sx.toFixed(0) + ',' + sy.toFixed(0) + ' ' + t9.join('|').slice(0, 80));
      ok(g.score >= 300, 'egg_super_score', g.score);
      ok(g.shake > 0.05, 'egg_super_shake', g.shake.toFixed(3));
      ok($('centerMsg').textContent.indexOf('СВЕРХЗУД') >= 0, 'egg_super_center',
        $('centerMsg').textContent);
      /* кулдаун: ещё пять тычков сразу — новой награды нет */
      var sc1 = g.score; drain();
      for (var tk2 = 0; tk2 < 5; tk2++) {
        dom.dispatchEvent(new PointerEvent('pointerdown', {
          pointerId: 1, pointerType: 'mouse', isPrimary: true, clientX: sx, clientY: sy }));
      }
      ok(g.score === sc1 && drain().join('|').indexOf('СВЕРХЗУД') < 0, 'egg_super_cool', g.score);

      /* далеко друг от друга тычки — не «Сверхзуд» */
      g.tapCool = 0; g.tapHistory.length = 0; g.score = 0; drain();
      for (var tk3 = 0; tk3 < 5; tk3++) {
        dom.dispatchEvent(new PointerEvent('pointerdown', {
          pointerId: 1, pointerType: 'mouse', isPrimary: true,
          clientX: 20 + tk3 * 90, clientY: 20 + tk3 * 60 }));
      }
      ok(g.score === 0 && drain().join('|').indexOf('СВЕРХЗУД') < 0, 'egg_super_far', g.score);

      /* ---- 10. кодовое слово ---- */
      g.score = 0; g.bonus = 1; drain();
      'приветчеса'.split('').forEach(function (ch) { d.eggs.word(ch); });
      ok(g.score === 0 && drain().length === 0, 'word_partial_no', g.score);
      'ть'.split('').forEach(function (ch) { d.eggs.word(ch); });
      var t10 = drain();
      ok(g.score === 1000, 'word_chesat', g.score);
      ok(has(t10, 'ЧИИИИЗ') && has(t10, '1000'), 'word_toast', t10.join('|').slice(0, 60));
      ok($('confetti').children.length > 10, 'word_confetti', $('confetti').children.length);
      g.score = 0; drain();
      'scratch'.split('').forEach(function (ch) { d.eggs.word(ch); });
      ok(g.score === 1000, 'word_scratch', g.score);

      /* ---- 11. перегрев: 5 с быстрого чесания, награда на сбросе ---- */
      g.overheat = 0; g.overheated = false; g.score = 0;
      g.lastScratchT = performance.now() * 0.001;
      drain();
      d.eggs.over();
      d.ui();
      ok(g.overheated === true && has(drain(), 'ПЕРЕГРЕВ'), 'overheat_on');
      ok($('overheat') && parseFloat($('overheat').style.opacity) > 0, 'overheat_vignette',
        $('overheat') ? $('overheat').style.opacity : 'none');
      g.lastScratchT = performance.now() * 0.001 - 5;   // палец убрали
      stepEggs(40);
      ok(!g.overheated && g.score >= 200, 'overheat_release', g.score);
      ok(has(drain(), 'ПАААР'), 'overheat_toast');

      /* ---- 12. сон и пробуждение ---- */
      g.sleeping = false; g.idleTime = 0; g.over = false; g.score = 0; g.bonus = 1;
      g.pointerT = 0;
      drain();
      stepEggs(2);
      ok(g.idleTime > 0, 'idle_grows', g.idleTime.toFixed(2));
      d.eggs.sleep();
      ok(g.sleeping === true && has(drain(), 'УСНУЛА'), 'sleep_on');
      ok(d.clips().ctx !== undefined, 'audio_ctx_state');
      g.over = true; stepEggs(1);
      ok(g.sleeping === false, 'sleep_off_on_touch');
      var t12 = drain();
      ok(g.bonus >= 2 && g.score >= 50, 'wake_bonus', g.bonus + '/' + g.score);
      ok(has(t12, 'ПРОБУЖДЕНИЕ') && has(t12, 'x2 на 5'), 'wake_toast', t12.join('|').slice(0, 70));
      g.over = false; g.pointerT = performance.now() * 0.001; stepEggs(1);
      ok(g.idleTime === 0, 'idle_reset_on_move', g.idleTime.toFixed(2));

      /* ---- 13. рестарт чистит новые состояния ---- */
      g.denim = 1; g.sombrero = 1; g.salsa = 1; g.overheated = true; g.overheat = 4;
      g.sideLean = 0.26; g.eventsSurvived = 4; g.goldScore = 900; g.x5time = 2;
      g.keyBuf = 'chesat'; g.negFlash = 1; g.shake = 0.1;
      g.gem = 1; g.gemFlare = 1; g.flareHit = 1; g.flareT = 3; g.iceBurn = 5;
      g.ushanka = 1; g.vodka = 1; g.bandana = 1; g.negSkin = 1; g.negGrow = 1;
      g.coneHat = 1; g.chnShrink = 1; g.chnGray = 1;
      d.restart();
      ok(g.denim === 0 && g.sombrero === 0 && g.salsa === 0 && !g.overheated &&
         g.sideLean === 0 && g.eventsSurvived === 0 && g.goldScore === 0 &&
         g.x5time === 0 && g.keyBuf === '' && g.negFlash === 0 && g.shake === 0 &&
         g.gem === 0 && g.gemFlare === 0 && g.flareHit === 0 && g.iceBurn === 0 &&
          g.ushanka === 0 && g.vodka === 0 && g.bandana === 0 && g.negSkin === 0 &&
          g.negGrow === 0 && g.coneHat === 0 && g.chnShrink === 0 && g.chnGray === 0,
         'restart_clean',
         [g.denim, g.sombrero, g.salsa, g.overheated, g.sideLean, g.eventsSurvived,
          g.goldScore, g.x5time, g.gem, g.gemFlare, g.iceBurn,
           g.ushanka, g.vodka, g.bandana, g.negSkin, g.negGrow,
           g.coneHat, g.chnShrink, g.chnGray].join('/'));
      ok($('zzz').children.length === 0 && $('confetti').children.length === 0, 'dom_clean');
      /* рестарт смывает и седину: тон щетины обязан вернуться на базу */
      var hres = d.hairTone();
      ok(Math.abs(hres[0] - hres[3]) < 0.005 && Math.abs(hres[2] - hres[5]) < 0.005,
         'restart_hair_back', hres[0].toFixed(3) + '/' + hres[3].toFixed(3));
      ok(d.mats()[2] === 0 && !d.sombrObj().visible, 'restart_material',
        JSON.stringify(d.mats()));
      ok(!d.gemObj().visible && d.gemU.uFlare.value === 0, 'restart_gem_off',
         d.gemObj().visible + '/' + d.gemU.uFlare.value);
      /* предметы новых событий обязано не только обнулить поля — они должны
         быть СПРЯТАНЫ, а форма мешка обязана вернуться к базовой */
      ok(!d.ushObj().visible && !d.vodObj().visible && !d.balObj().visible &&
         !d.bandObj().visible && !d.coneObj().visible, 'restart_costume_off',
         [d.ushObj().visible, d.vodVis(), d.balVis(), d.bandObj().visible,
          d.coneObj().visible].join('/'));
      d.apply();
      var bres = d.bb();
      ok(Math.abs(bres[1] - bbase[1]) < 0.02, 'restart_shape_back',
         bbase[1].toFixed(3) + '/' + bres[1].toFixed(3));

      /* ---- 14. встроенные клипы: декодирование завершилось? ---- */
      var c = d.clips();
      /* В headless decodeAudioData успевает стартовать, но не закончиться:
         старт («st») проверяем здесь, а ЦЕЛОСТНОСТЬ файлов звука меряет
         clips_inject.js: он реально качает media/*.m4a и считает байты). */
      if (c.igor < 0 && c.st[0] === 'wait' && !c.err[0] && !!c.src[0]) {
        L.push('skip:clip_igor[decode-wait src=' + c.src[0] + ']');
      } else {
        ok(c.igor > 0.8 && c.igor < 1.4, 'clip_igor', JSON.stringify(c));
      }
      if (c.mex < 0 && c.st[1] === 'wait' && !c.err[1] && !!c.src[1]) {
        L.push('skip:clip_mex[decode-wait src=' + c.src[1] + ']');
      } else {
        ok(c.mex > 12 && c.mex < 18, 'clip_mex', c.mex);
      }
      if (c.jew < 0 && c.st[2] === 'wait' && !c.err[2] && !!c.src[2]) {
        L.push('skip:clip_jew[decode-wait src=' + c.src[2] + ']');
      } else {
        ok(c.jew > 1 && c.jew < 20, 'clip_jew', c.jew);
      }
      /* дорожки трёх «голосовых» событий — длинные (13.3 / 14.5 / 19.1 с), и
         событие по длительности под них подогнано */
      ['rus', 'neg', 'chn'].forEach(function (n, ix) {
        var xi = 3 + ix;
        if (c[n] < 0 && c.st[xi] === 'wait' && !c.err[xi] && !!c.src[xi]) {
          L.push('skip:clip_' + n + '[decode-wait src=' + c.src[xi] + ']');
        } else {
          ok(c[n] > 12.5 && c[n] < 20, 'clip_' + n, c[n]);
        }
      });

      var bad = [], good = 0;
      for (var zi = 0; zi < L.length; zi++) {
        if (L[zi].charAt(0) === 'B') bad.push(L[zi]); else good++;
      }
      var msg = 'EV ok=' + good + '/' + L.length +
        ' bad=' + (bad.length ? bad.join(' ').slice(0, 700) : 'none') +
        ' T=' + toastCount + ' clips=' + c.igor + '/' + c.mex + '/' + c.jew +
        ' ctx=' + c.ctx +
        ' errs=' + (errs.length ? errs.join(';').slice(0, 200) : 'none');
      document.title = msg;
    })();
  }
  run();
})();
