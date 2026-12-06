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
         зазор бумаги над кожей]. Для каждой вершины бумаги ищем ближайшую
         вершину кожи и считаем ОТСТОЯНИЕ ПО НОРМАЛИ кожи: она наружу, поэтому
         число положительное — бумага снаружи, отрицательное — лист утонул.
         Лучом от центра доли мерить нельзя: мошонка не звёздообразная
         (шейка и вторая доля дают попадание ближе, чем настоящая поверхность). */
      var m = labelMeshes[i];
      if (!m || !m.geometry || !sacMesh) return [-1, 0];
      m.updateMatrixWorld(true); sacMesh.updateMatrixWorld(true);
      var inv = new THREE.Matrix4().copy(sacMesh.matrixWorld).invert();
      var sp = sacMesh.geometry.attributes.position.array;
      var sn = sacMesh.geometry.attributes.normal.array;
      var pos = m.geometry.attributes.position, bad = 0, gap = 0;
      var v = new THREE.Vector3();
      for (var k = 0; k < pos.count; k++) {
        v.set(pos.getX(k), pos.getY(k), pos.getZ(k)).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        var px = v.x, py = v.y, pz = v.z, best = 1e9, bi = -1;
        for (var j = 0, nn = pos.count ? sp.length / 3 : 0; j < nn; j++) {
          var dx = sp[j * 3] - px, dy = sp[j * 3 + 1] - py, dz = sp[j * 3 + 2] - pz;
          var q = dx * dx + dy * dy + dz * dz;
          if (q < best) { best = q; bi = j; }
        }
        if (bi < 0) continue;
        var nx = sn[bi * 3], ny = sn[bi * 3 + 1], nz = sn[bi * 3 + 2];
        var d = (px - sp[bi * 3]) * nx + (py - sp[bi * 3 + 1]) * ny + (pz - sp[bi * 3 + 2]) * nz;
        if (d < -0.004) bad++;
        if (d > gap) gap = d;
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
    ushFit: function () {
      /* посадка ушанки по ЖИВОЙ коже: для каждой вершины мехового пояса ищем
         самый большой радиус кожи на том же азимуте и высоте. Мех обязан быть
         СНАРУЖИ кожи (иначе прорежет её). Дальше ОТ КОЖИ теперь меряют два
         числа: max — насколько брид отстоит от тела (у настоящей шапки он
         отстоит: это поля, а не обтяжка), и min — где пояс тела КАСАЕТСЯ, ведь
         именно касание держит шапку «надетой», а не висящим кольцом.
         → [прорезанных вершин, макс. зазор, макс. глубина прореза, мин. зазор] */
      var parts = [];
      if (ushanka) ushanka.traverse(function (o) {
        if (o.isMesh && (o.name === 'fur' || o.name === 'flap')) parts.push(o);
      });
      if (!parts.length || !sacMesh) return [-1, 0, 0, 0];
      var NA = 48, DY = 0.05, g = [], i, k, j, q;
      /* ряды сканируем по всему меху — и по поясу, и по ушам: пояс ходит вместе
         с посадкой шапки, а уши свешиваются сильно ниже его нижнего края */
      var Y0 = 1e9, Y1 = -1e9, bandY0 = 1e9;
      for (q = 0; q < parts.length; q++) {
        parts[q].geometry.computeBoundingBox();
        var bb1 = parts[q].geometry.boundingBox;
        if (bb1.min.y < Y0) Y0 = bb1.min.y;
        if (bb1.max.y > Y1) Y1 = bb1.max.y;
        if (parts[q].name === 'fur' && bb1.min.y < bandY0) bandY0 = bb1.min.y;
      }
      var NR = Math.ceil((Y1 - Y0) / DY) + 1;
      for (k = 0; k < NA * NR; k++) g[k] = -1;
      var sp = sacMesh.geometry.attributes.position, P = sp.array, n = sp.count;
      for (i = 0; i < n; i++) {
        var sx = P[i * 3], sy = P[i * 3 + 1], sz = P[i * 3 + 2];
        var r0 = Math.sqrt(sx * sx + sz * sz);
        if (r0 < 0.05 || sy < Y0 || sy > Y0 + NR * DY) continue;
        var a0 = Math.atan2(sx, sz); if (a0 < 0) a0 += 2 * Math.PI;
        k = Math.floor(a0 / (2 * Math.PI) * NA); if (k >= NA) k = NA - 1;
        j = Math.floor((sy - Y0) / DY); if (j >= NR) j = NR - 1;
        if (r0 > g[j * NA + k]) g[j * NA + k] = r0;
      }
      function near(j, k) {           // максимум по соседним АЗИМУТАМ того же ряда:
        var m = -1, dk;              // пояс на высоте y обязан быть снаружи кожи на y
        for (dk = -1; dk <= 1; dk++) {
          var kk = (k + dk + NA) % NA;
          if (g[j * NA + kk] > m) m = g[j * NA + kk];
        }
        return m;
      }
      /* Зазор и «касание» меряем у НИЖНЕГО КРАЯ околыша: шапка сидит ВЕРХОМ —
         как бандана (повязка 0.70) и конусная шляпа (основание 0.80) — и
         обнимать тело обязан именно её нижний край. Выше околыш имеет свою
         форму, и зазор там нормален. */
      var rimY = bandY0 > 1e8 ? Y0 : bandY0;
      var p, v, bad = 0, gap = 0, deep = 0, nearG = 9;
      for (q = 0; q < parts.length; q++) {
        var band = parts[q];
        /* Зазор и «касание» меряем только по околышу ('fur'): клапаны-уши
          по своей природе свешиваются ниже тела и висят в воздухе — это не
          отрыв шапки. Прорези и глубину считает по всем деталям. */
        var isBand = band.name === 'fur';
        p = band.geometry.attributes.position;
        v = new THREE.Vector3();
        band.updateMatrixWorld(true);
        var inv = new THREE.Matrix4().copy(group.matrixWorld).invert().multiply(band.matrixWorld);
        for (i = 0; i < p.count; i++) {
          v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(inv);
          var r = Math.sqrt(v.x * v.x + v.z * v.z);
          var a = Math.atan2(v.x, v.z); if (a < 0) a += 2 * Math.PI;
          k = Math.floor(a / (2 * Math.PI) * NA); if (k >= NA) k = NA - 1;
          j = Math.floor((v.y - Y0) / DY);
          if (j < 0 || j >= NR) continue;      // выше кожи: там купол, не пояс
          var mx = near(j, k);
          if (mx < 0) continue;
          if (r < mx) { bad++; if (mx - r > deep) deep = mx - r; }
          else if (isBand && v.y <= rimY + 0.30) {
            if (r - mx > gap) gap = r - mx;
            if (r - mx < nearG) nearG = r - mx;
          }
        }
      }
      return [bad, gap, deep, nearG > 8 ? -1 : nearG];
    },
    ushBand: function () {
      /* габарит МЕХОВОГО ПОЯСА (без ушей и купла) в координатах группы:
         «низ пояса выше самой широкой линии тела» меряется по поясу, уши же
         заведомо свисают ниже — по фото */
      var band = null;
      if (ushanka) ushanka.traverse(function (o) { if (o.isMesh && o.name === 'fur') band = o; });
      if (!band) return null;
      band.updateMatrixWorld(true);
      var b = new THREE.Box3().setFromObject(band);
      var ginv = new THREE.Matrix4().copy(group.matrixWorld).invert();
      b.applyMatrix4(ginv);
      return [b.min.x, b.max.x, b.min.y, b.max.y, b.min.z, b.max.z];
    },
    ushEars: function () {
      /* уши: сколько их и до какой высоты свисают (в координатах группы)
         → [число, низ, верх, макс. |x|] */
      var n = 0, y0 = 9, y1 = -9, ax = 0;
      if (ushanka) ushanka.traverse(function (o) {
        if (!o.isMesh || o.name !== 'flap') return;
        o.geometry.computeBoundingBox();
        var b = o.geometry.boundingBox;
        n++;
        if (b.min.y < y0) y0 = b.min.y;
        if (b.max.y > y1) y1 = b.max.y;
        if (Math.abs(b.min.x) > ax) ax = Math.abs(b.min.x);
        if (Math.abs(b.max.x) > ax) ax = Math.abs(b.max.x);
      });
      return [n, y0 > 8 ? -99 : y0, y1, ax];
    },
    vodPx: function (i) {
      /* ЭКРАННОЕ ОКНО этикетки в пикселях канваса: проецируем ВЕРШИНЫ листа
         текущей камерой (не бокс: лист кривой, бокс был бы больше самого
         листа). Нужен, чтобы замер читабельности на скриншоте делался ровно
         по бумаге, а не «на глаз» по всему кадру.
         → [x0, y0, x1, y1, сколько вершин попало в кадр] */
      var m = labelMeshes[i];
      if (!m || !labelPair || !labelPair.visible || !camera) return [-1, -1, -1, -1, 0];
      m.updateMatrixWorld(true);
      var p = m.geometry.attributes.position, v = new THREE.Vector3();
      var r = renderer.domElement.getBoundingClientRect();
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, vis = 0;
      for (var k = 0; k < p.count; k++) {
        v.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld).project(camera);
        if (v.z > 1 || v.z < -1) continue;
        /* пиксели CSS, а не буфера: скриншот снимает вьюпорт, а канвас может
           быть меньше вьюпорта и иметь другой pixelRatio */
        var px = r.left + (v.x * 0.5 + 0.5) * r.width;
        var py = r.top + (1 - (v.y * 0.5 + 0.5)) * r.height;
        if (px < x0) x0 = px;
        if (px > x1) x1 = px;
        if (py < y0) y0 = py;
        if (py > y1) y1 = py;
        vis++;
      }
      return [Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), vis];
    },
    vodAim: function (i) {
      /* куда смотреть, чтобы этикетка i заполнила кадр: центр листа в мире и
         наружное направление (от центра доли к центру листа) */
      var m = labelMeshes[i];
      if (!m) return [0, 0, 0, 0, 0, 1];
      m.updateMatrixWorld(true);
      var p = m.geometry.attributes.position, v = new THREE.Vector3();
      var cx = 0, cy = 0, cz = 0;
      for (var k = 0; k < p.count; k++) {
        v.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld);
        cx += v.x; cy += v.y; cz += v.z;
      }
      cx /= p.count; cy /= p.count; cz /= p.count;
      var c = LOBE_C[i];
      var ox = cx - (c.x + group.position.x), oy = cy - (c.y + group.position.y), oz = cz - (c.z + group.position.z);
      var l = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1;
      return [cx, cy, cz, ox / l, oy / l, oz / l];
    },
    vodCover: function (i) {
      /* Насколько этикетка реально ВИДНА в кадре: бросаем лучи из камеры по
         сетке 5×5 внутри её экранного окна и смотрим, какой меш ближе всех.
         Скриншот тут ни при чём — это тот же raycast, что и рендер, поэтому
         ответ не зависит от sizes и от того, сняли кадр или нет.
         → [сколько лучей попало в саму этикетку, всего лучей, доля, кто мешает] */
      var w = this.vodPx(i);
      if (!labelPair || !labelPair.visible || w[4] === 0) return [-1, -1, 0, 'hidden'];
      var rc = new THREE.Raycaster();
      var r = renderer.domElement.getBoundingClientRect();
      var names = {}, hit = 0, tot = 0;
      for (var a = 0; a <= 4; a++) {
        for (var b = 0; b <= 4; b++) {
          var px = w[0] + (w[2] - w[0]) * a / 4;
          var py = w[1] + (w[3] - w[1]) * b / 4;
          rc.setFromCamera({
            x: ((px - r.left) / r.width) * 2 - 1,
            y: -(((py - r.top) / r.height) * 2 - 1)
          }, camera);
          var list = rc.intersectObjects([group], true);
          var f = 'none';
          for (var k = 0; k < list.length; k++) {
            var o = list[k].object;
            if (!o.visible) continue;
            f = o.name || o.type; break;
          }
          if (f === 'label' + i) hit++;
          names[f] = (names[f] || 0) + 1;
          tot++;
        }
      }
      var ks = [];
      for (var q in names) ks.push(q + ':' + names[q]);
      return [hit, tot, hit / tot, ks.join(' ')];
    },
    labelMet: function () {
      /* кегль и лист, подобранные vodkaLabelTexture: [kegel, ширина слова при
         кегле 200, толщина обводки, ширина листа, высота листа] */
      if (!LABEL_M) return [-1, -1, -1, -1, -1];
      return [LABEL_M.size, LABEL_M.w0, LABEL_M.lw, LABEL_M.LW, LABEL_M.LH];
    },
    labelInk: function () {
      /* ЧИТАБЕЛЬНОСТЬ надписи меряем по ПЕЧАТИ, а не по кеглю в коде. Из
         полотна этикетки берём маску чернил (lum < 110) ВНУТРИ рамки (край в
         44 px отрезан, иначе рамка сама станет «словом»), обводим ею бокс
         слова и считаем: доли листа, которые занимают буквы, контраст чернил
         к бумаге, заполненность бокса, а ГЛАВНОЕ — сколько на средней строке
         слова светлых ПРОСВЕТОВ (дырки в «О», «Д», «А») и какой они ширины.
         Просвет меньше ~14 px на полотне в 768 px исчезает в кадре (лист там
         ~120 px): буквы слипаются в плашки, и «ВОДКА» не разобрать.
         → [высота букв / высота листа, ширина слова / ширина листа, контраст,
            чернила / бокс слова, высота букв в px, число просветов,
            самый узкий просвет, самая тонкая стена] */
      if (!LABEL_TEX || !LABEL_TEX.image || !LABEL_TEX.image.getContext) return [-1, -1, -1, -1, -1, -1, -1, -1];
      var im = LABEL_TEX.image, g2 = im.getContext('2d');
      var W = im.width, H = im.height;
      var d2 = g2.getImageData(0, 0, W, H).data;
      function L(x, y) {
        var k = (y * W + x) * 4;
        return 0.2126 * d2[k] + 0.7152 * d2[k + 1] + 0.0722 * d2[k + 2];
      }
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, ink = 0, il = 0, pl = 0, pc = 0;
      for (var y = 44; y < H - 44; y++) {
        for (var x = 44; x < W - 44; x++) {
          var v = L(x, y);
          if (v < 110) {
            ink++; il += v;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          } else { pl += v; pc++; }
        }
      }
      if (!ink || !pc) return [-1, -1, -1, -1, -1, -1, -1, -1];
      var ym = (y0 + y1) >> 1, holes = 0, thin = 9999, wall = 9999, st = 1, run = 0, x2;
      for (x2 = x0; x2 <= x1; x2++) {
        var dark = L(x2, ym) < 110 ? 1 : 0;
        if (dark === st) { run++; continue; }
        if (st === 0) { holes++; if (run < thin) thin = run; } else if (run < wall) wall = run;
        st = dark; run = 1;
      }
      if (st === 0 && run < thin) thin = run;
      if (st === 1 && run < wall) wall = run;
      var bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      return [bh / H, bw / W, (pl / pc) / (il / ink), ink / (bw * bh), bh, holes, thin, wall];
    },
    vodClear: function (i) {
      /* читается ли этикетка спереди: из камеры целимся в точки бумаги и считаем
         попадания по балалайке (и по самой коже — вдруг наклейка с тыла).
         Меряем СРЕДИНУ листа (uv 0.22..0.78 × 0.25..0.75): там слово «ВОДКА»,
         а углы листа вправе прятаться за балалайку.
         → [закрыто балалайкой, закрыто кожей, всего точек] */
      var m = labelPair ? labelPair.children[i] : null;
      if (!m || !m.geometry) return [-1, -1, 0];
      m.updateMatrixWorld(true); camera.updateMatrixWorld(true);
      var rc = new THREE.Raycaster(), p = m.geometry.attributes.position, uv = m.geometry.attributes.uv;
      var pts = [], k, q;
      if (uv) {
        for (k = 0; k < p.count; k++) {
          if (uv.getX(k) > 0.22 && uv.getX(k) < 0.78 && uv.getY(k) > 0.25 && uv.getY(k) < 0.75) pts.push(k);
        }
      }
      if (!pts.length) {
        var st = Math.max(1, Math.floor(p.count / 16));
        for (k = 0; k < p.count; k += st) pts.push(k);
      }
      var wp = new THREE.Vector3(), dir = new THREE.Vector3(), bb = 0, ss = 0, tot = 0;
      var st2 = Math.max(1, Math.floor(pts.length / 17));
      for (q = 0; q < pts.length; q += st2) {
        k = pts[q];
        wp.set(p.getX(k), p.getY(k), p.getZ(k)).applyMatrix4(m.matrixWorld);
        dir.copy(wp).sub(camera.position);
        var L = dir.length(); if (L < 1e-4) continue;
        dir.multiplyScalar(1 / L);
        rc.set(camera.position, dir); rc.far = L - 0.01;
        tot++;
        if (balalaika && balalaika.visible && rc.intersectObject(balalaika, true).length) bb++;
        rc.far = L - 0.05;   // кожа под бумагой — не заслон: считаем только яму глубиной в 5 см
        if (rc.intersectObject(sacMesh, false).length) ss++;
      }
      return [bb, ss, tot];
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
