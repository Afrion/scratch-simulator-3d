/* js2f_costume.js — «костюм» трёх новых событий:
     «Русский»  → ушанка + этикетка «ВОДКА» вокруг каждой доли + балалайка;
     «нИгорь»   → бандана как у 2Pac (bandana);
     «Китаец»   → соломенная конусная шляпа (coneHat).
   Все предметы висят на group (как сомбреро в js2e) и надеваются пружиной:
   set*Look(a, t), где a — 0..1 «насколько надето», t — время для кивка.
   Порядок вызова в animate: после wobApply, вместе с setSombreroLook. */
var ushanka = null, FUR_TEX = null;
var bandana = null, BAND_TEX = null;
var coneHat = null, CONE_TEX = null;
/* Посадка по высоте (локальные координаты group): ушанка и конусная шляпа
   сидят на «шейке», как сомбреро (0.80); бандана обнимает шейку мешка,
   поэтому её высота и масштаб едут вместе с ростом формы (shapeCalc).
   Ушанка по фото низкая (0.54 при ширине 0.88), поэтому её центр — 0.71:
   нижний край всё так же на 0.41, где шейка мешка входит в шапку. */
var BAND_Y = 0.70, CONE_Y = 0.80;   // ушанка не сдвигается: её пояс построен ПО высоте тела

/* ---------------- МЕХ ДЛЯ УШАНКИ ----------------
   Мех читается НЕ цветом, а направлением ворса: короткие мазки вниз, каждый
   со своим тоном. Ровная «шуба» из одного тона выглядит крашеной. Тона
   ТЁМНО-КОРИЧНЕВЫЕ, почти чёрные: по ushanka_front.jpg шапка в средних
   тонах rgb 20..48, светлее неё только блики по ворсу. */
function furTexture() {
  var SW = 1024, SH = 512;
  var c = document.createElement('canvas'); c.width = SW; c.height = SH;
  var g = c.getContext('2d');
  g.fillStyle = '#1d1510'; g.fillRect(0, 0, SW, SH);
  for (var i = 0; i < 24000; i++) {
    var x = hash1(i * 1.7) * SW, y = hash1(i * 2.9) * SH;
    var ln = 5 + hash1(i * 3.3) * 15;
    var t = hash1(i * 4.1);
    g.strokeStyle = 'rgba(' + Math.round(26 + t * 62) + ',' + Math.round(19 + t * 48) +
                    ',' + Math.round(13 + t * 34) + ',' + (0.10 + t * 0.24).toFixed(2) + ')';
    g.lineWidth = 1 + hash1(i * 5.7) * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (hash1(i * 6.1) - 0.5) * 3.2, y + ln);
    g.stroke();
  }
  var tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

/* Ушанка. Пропорции сняты меркой с ushanka_front.jpg и ushanka_side.jpg
   (3D-модель не грузим): самое широкое место 632 px против 394 px высоты —
   широкая низкая шапка с толстым меховым поясом; максимум радиуса на трети
   высоты снизу, выше суконная тулья сходит куполом (0.94 → 0.78 → 0.53).

   КАК ИМЕННО ОНА НАДЕТА. Прежний вариант брал радиус пояса ТОЛЬКО с кожи и
   ставил низ меха на y = −0.40, то есть ровно на самую широкую линию тела
   (замер живого силуэта: 0.72…0.73 вбок на y = −0.33…−0.49). Шапка обнимала
   яички и читалась меховым воротником, а не шляпой сверху. Теперь у шапки есть
   СОБСТВЕННЫЙ силуэт (USH_SIDE / USH_FB × USH_PROF), а замер кожи только не
   даёт ей провалиться внутрь: r = max(свой профиль, кожа + запас). Низ пояса
   поднят на y = −0.10 — ВЫШЕ широкой линии (−0.33), поэтому яички видны
   целиком, а купол стоит над ними и сужается к шее. Передний край пояса
   приподнят, зад опущен (USH_DIP × cos азимута) — так шапка сидит на теле, а
   не висит ровным цилиндром. */
var USH_Y0 = -0.10;               // низ меха: выше самой широкой линии тела (−0.33)
var USH_Y1 = 0.34;                // верх меха, от него вверх идёт суконный купол
var USH_TOP = 1.12;               // верх купла: ЗАМЕР ПО ПИКСЕЛЯМ (кадр-маркер: мех
                                  // пурпуром, кожа голубым) показал, что при 0.90 купол
                                  // тела (его верх +1.02) вылезал из шапки на 25 px —
                                  // шапка сидела ободком, а не была надета сверху
var USH_SIDE = 0.80;              // полуширина шапки вбок: по фото шапка шире тела
var USH_FB = 0.66;                // полуось вперёд/назад: ушанка глубже, чем «юбка»
var USH_K = 1.06;                 // мех лежит ПОВЕРХ кожи: 6% + USH_PAD
var USH_PAD = 0.068;              // и ещё запас: кожа под шапкой живая — при тряске и провисании
                                  // провисании мошонка выдаётся назад на 4 см дальше базовой меры
var USH_NA = 48;                  // азимутов пояса
var USH_NR = 6;                   // рядов пояса по высоте
var USH_PROF = [0.95, 1.00, 1.03, 1.01, 0.96, 0.88, 0.79];  // профиль высоты: максимум на трети снизу
var USH_WAVE = 0.045;             // сборки меха: четыре складки по кругу
var USH_DIP = 0.05;               // край пояса: перед выше, зад опущен (× cos азимута)
var USH_TAPER = 0.34;             // сужение тульи от верха меха к макушке
var USH_TILT = 0.02;              // люфт: пояс обнимает тело, большой люфт врезается в кожу

/* УШИ — то, что делает шапку ушанкой. Карта силуэта ushanka_front.jpg (клетка
   27 px): меховой пояс — 12 рядов при 24 клетках (648 px) ширины, а клапана
   свисают до строки r34: всего ~918 px высоты на 648 ширины, т. е. ушанка с
   опущенными ушами ВЫШЕ, чем шире (0.68; на ushanka_side.jpg 0.76). До этого у
   нас были пояс + купол, силуэт 1.30 — это ободок, а не ушанка. */
var USH_FA = 0.50;                // полуширина уха по азимуту (29°)
var USH_FY = -0.55;               // низ уха: ниже широкой линии тела (−0.44), но
                                  // выше верхнего края наклейки — иначе ухо закрывает «ВОДКА»
var USH_FROUND = 0.10;            // закругление низа: края клапана выше середины
var USH_FN = 10, USH_FAZ = 14;    // сетка уха: рядов × азимутов

/* Таблица кожи: максимум радиуса от вертикальной оси по азимуту × ярус высоты
   (шаг 0.05), снятый с базовой кожи (wobBase). Нужна, потому что радиус пояса
   теперь спрашивается на РАЗНЫХ высотах для разных азимутов: низ пояса наклонён. */
var USH_TAB = null;
var USH_YB0 = -0.95, USH_DY = 0.05, USH_NYB = 45;   // ярусы −0.95…+1.25: вниз до низа ушей
function ushSkinTab() {
  if (USH_TAB) return USH_TAB;
  if (!wobBase) return null;
  var P = wobBase, n = P.length / 3, g = [], i, k, j, q;
  for (j = 0; j < USH_NYB; j++) {
    var row0 = [];
    for (k = 0; k < USH_NA; k++) row0.push(-1);
    g.push(row0);
  }
  for (i = 0; i < n; i++) {
    var x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    var b = Math.floor((y - USH_YB0) / USH_DY);
    if (b < 0 || b >= USH_NYB) continue;
    var a = Math.atan2(x, z);
    if (a < 0) a += 2 * Math.PI;
    k = Math.floor(a / (2 * Math.PI) * USH_NA); if (k >= USH_NA) k = USH_NA - 1;
    var r = Math.sqrt(x * x + z * z);
    if (r > g[b][k]) g[b][k] = r;
  }
  /* Пустые клетки (напротив впадины между долей кожа этой высоты не проходит)
     заполняют соседи, иначе в поясе будут дырки. */
  for (q = 0; q < 4; q++) {
    var moved = 0;
    for (j = 0; j < USH_NYB; j++) {
      for (k = 0; k < USH_NA; k++) {
        if (g[j][k] >= 0) continue;
        var sum = 0, cnt = 0, dl, dk;
        for (dl = -1; dl <= 1; dl++) {
          var rw = g[j + dl];
          if (!rw) continue;
          for (dk = -1; dk <= 1; dk++) {
            var v0 = rw[(k + dk + USH_NA) % USH_NA];
            if (v0 >= 0) { sum += v0; cnt++; }
          }
        }
        if (cnt) { g[j][k] = sum / cnt; moved++; }
      }
    }
    if (!moved) break;
  }
  for (j = 0; j < USH_NYB; j++) for (k = 0; k < USH_NA; k++) if (g[j][k] < 0.18) g[j][k] = 0.18;
  USH_TAB = g;
  return g;
}

/* Радиус кожи на азимуте a и высоте y: максимум по трём азимутам и по трём
   ярусам вокруг — ряд пояса обязан перекрывать выпуклость соседнего среза. */
function ushSkinAt(y, a) {
  var g = ushSkinTab();
  if (!g) return -1;
  var b = Math.round((y - USH_YB0) / USH_DY);
  /* азимут приводим к 0…2π: левое ухо ходит по отрицательным азимутам, и без
     этого оно меряло бы кожу спереди (k < 0 → 0) и врезалось в тело */
  a = a - Math.floor(a / (2 * Math.PI)) * 2 * Math.PI;
  var k = Math.floor(a / (2 * Math.PI) * USH_NA);
  if (k < 0) k = 0;
  if (k >= USH_NA) k = USH_NA - 1;
  var m = -1, db, dk;
  for (db = -1; db <= 1; db++) {
    var row = g[b + db];
    if (!row) continue;
    for (dk = -1; dk <= 1; dk++) {
      var v = row[(k + dk + USH_NA) % USH_NA];
      if (v > m) m = v;
    }
  }
  return m;
}

/* Поверхность вращения по готовым рядам радиусов и высот: сетка az × row,
   ряды высот дают поясу наклонный край (спереди выше, сзади ниже), UV штатные
   (u — азимут, v — высота), нормали после сборки. */
function ushSweep(rings, ygrid) {
  var cols = USH_NA + 1, rows = rings.length;
  var pos = [], uvs = [], idx = [], i, j;
  for (j = 0; j < rows; j++) {
    for (i = 0; i <= USH_NA; i++) {
      var a = i / USH_NA * 2 * Math.PI;
      var r = rings[j][i % USH_NA];
      pos.push(r * Math.sin(a), ygrid[j][i % USH_NA], r * Math.cos(a));
      uvs.push(i / USH_NA, j / (rows - 1));
    }
  }
  for (j = 0; j < rows - 1; j++) {
    for (i = 0; i < USH_NA; i++) {
      var A = j * cols + i, B = A + 1, C = A + cols, D = C + 1;
      idx.push(A, C, B, B, C, D);
    }
  }
  var geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* Ухо: полоса меха от нижнего края пояса вниз по коже. Ряды идут сверху вниз,
   поэтому порядок обхода обратный ushSweep; знак нормалей всё равно проверяем
   по радиусу и разворачиваем, если смотрят внутрь. */
function ushFlapGeo(sgn) {
  var a0 = sgn * Math.PI * 0.5;
  var pos = [], uvs = [], idx = [], cols = USH_FAZ + 1, i, j;
  for (j = 0; j <= USH_FN; j++) {
    var t = j / USH_FN, hw = USH_FA * (1 - 0.14 * t);
    for (i = 0; i <= USH_FAZ; i++) {
      var a = a0 - hw + 2 * hw * i / USH_FAZ;
      var yTop = USH_Y0 + USH_DIP * Math.cos(a);
      var d = Math.abs(a - a0) / USH_FA;
      var yBot = USH_FY + USH_FROUND * d * d;
      var y = yTop + (yBot - yTop) * t;
      var sk = ushSkinAt(y, a), r = 0.34;
      if (sk >= 0 && sk * USH_K + USH_PAD > r) r = sk * USH_K + USH_PAD;
      r *= 1 + USH_WAVE * (0.5 + 0.5 * Math.cos(4 * a));
      pos.push(r * Math.sin(a), y, r * Math.cos(a));
      uvs.push(i / USH_FAZ, t);
    }
  }
  for (j = 0; j < USH_FN; j++) {
    for (i = 0; i < USH_FAZ; i++) {
      var A = j * cols + i, B = A + 1, C = A + cols, D = C + 1;
      idx.push(A, B, C, B, D, C);
    }
  }
  var geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  var nr = geo.attributes.normal, pr = geo.attributes.position, s2 = 0;
  for (i = 0; i < nr.count; i++) s2 += nr.getX(i) * pr.getX(i) + nr.getZ(i) * pr.getZ(i);
  if (s2 < 0) {
    for (i = 0; i < nr.count; i++) {
      nr.setX(i, -nr.getX(i)); nr.setY(i, -nr.getY(i)); nr.setZ(i, -nr.getZ(i));
    }
  }
  return geo;
}

function buildUshanka() {
  FUR_TEX = furTexture();
  /* Мех тёмно-коричневый, почти чёрный: тон несёт текстура (29..88), color —
     множитель. С белым color сцена поднимала ворс до rgb 120…210 (замер кадра
     r5_gen: 150,103,88 и 210,144,124) — шапка выглядела рыжевато-бежевой, а не
     чёрной. color 0x6b5c50 держит ворс в 45…95, как на ushanka_front.jpg. */
  var fur = new THREE.MeshStandardMaterial({
    color: 0x6b5c50, roughness: 0.97, metalness: 0.0,
    map: FUR_TEX, bumpMap: FUR_TEX, bumpScale: 0.030
  });
  /* Тулья — сукно, не мех: тот же тон, но без ворсовых мазков, иначе вся
     шапка читается одним пушистым комом и форма не читается вовсе. */
  var cloth = new THREE.MeshStandardMaterial({
    color: 0x241a13, roughness: 0.86, metalness: 0.0,
    bumpMap: FUR_TEX, bumpScale: 0.010
  });
  ushanka = new THREE.Group();
  /* Меховой пояс: СВОЙ профиль (овал USH_SIDE/USH_FB × USH_PROF), но не внутри
     кожи — где тело выпирает, радиус поднимаем до замера + запас. Гофр cos 4θ
     заводим в сами ряды, чтобы складки попали и в нормали, а не только в
     позиции. */
  var rings = [], ygrid = [], i, j, a, sa, ca;
  for (j = 0; j <= USH_NR; j++) {
    var t = j / USH_NR, yb = USH_Y0 + (USH_Y1 - USH_Y0) * t;
    var R = [], YS = [];
    for (i = 0; i < USH_NA; i++) {
      a = i / USH_NA * 2 * Math.PI;
      sa = Math.sin(a); ca = Math.cos(a);
      var y = yb + USH_DIP * ca;                 // передний край выше, задний опущен
      var own = Math.sqrt(USH_SIDE * USH_SIDE * sa * sa + USH_FB * USH_FB * ca * ca) * USH_PROF[j];
      var sk = ushSkinAt(y, a), r = own;
      if (sk >= 0 && sk * USH_K + USH_PAD > r) r = sk * USH_K + USH_PAD;
      /* сборки ТОЛЬКО наружу (0..wave): косинус туда-сюда врезал бы складкой
         в кожу и прорезал её на пару миллиметров. */
      R[i] = r * (1 + USH_WAVE * (0.5 + 0.5 * Math.cos(4 * a)));
      YS[i] = y;
    }
    rings.push(R);
    ygrid.push(YS);
  }
  var band = new THREE.Mesh(ushSweep(rings, ygrid), fur);
  band.name = 'fur';
  ushanka.add(band);
  /* Суконная тулья — купол над мехом, основание ровно по верхнему ряду меха:
     свой овал тут дал бы щель во всю ширину шапки между мехом и куполом.
     Купол сужается к макушке (USH_TAPER), но НЕ влезает в тело: ниже замера
     кожи +3% он не опускается, иначе шея мошонки прорезала бы ткань. Наклон
     края меха к верху купла гаснет (fall): там шапка и так обнимает шею. */
  var cr = [], cy = [], bt = rings[USH_NR], M = 8;
  for (j = 0; j <= M; j++) {
    var t2 = j / M, yb2 = USH_Y1 + (USH_TOP - USH_Y1) * t2;
    var fall = 1 - t2, clos = (j === M) ? 0.62 : (j === M - 1 ? 0.86 : 1);
    var R2 = [], Y2 = [];
    for (i = 0; i < USH_NA; i++) {
      a = i / USH_NA * 2 * Math.PI;
      var y2 = yb2 + USH_DIP * fall * Math.cos(a);
      var r2 = bt[i] * (1 - USH_TAPER * t2) * clos;
      var sk2 = ushSkinAt(y2, a);
      if (sk2 >= 0) { var mn = sk2 * 1.03 + 0.02; if (r2 < mn) r2 = mn; }
      R2[i] = r2;
      Y2[i] = y2;
    }
    cr.push(R2);
    cy.push(Y2);
  }
  var crown = new THREE.Mesh(ushSweep(cr, cy), cloth);
  crown.name = 'crown';
  ushanka.add(crown);
  /* Уши: меха с обеих сторон (клапан — пластина, её внутреннюю сторону видно
     из-под пояса), вбок по азимуту ±90°, как на фото. */
  var fmat = fur.clone();
  fmat.side = THREE.DoubleSide;
  var fL = new THREE.Mesh(ushFlapGeo(-1), fmat); fL.name = 'flap';
  var fR = new THREE.Mesh(ushFlapGeo(1), fmat); fR.name = 'flap';
  ushanka.add(fL); ushanka.add(fR);
  /* Пуговка на макушке: на front.jpg над куполом торчит штырёк 22 px против
     632 px ширины шапки; без него купол кажется срезанным. */
  var knob = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.036, 0.050, 16), cloth);
  knob.position.y = USH_TOP + 0.024;
  ushanka.add(knob);
  /* Держалки клапанов по бокам меха: на front.jpg это две точки на меху на
     трети высоты; без них пояс читается просто юбкой, а не ушанкой. */
  var kx = USH_NA >> 2, row2 = USH_NR - 1, rb = rings[row2], yb3 = ygrid[row2];
  for (i = 0; i < 2; i++) {
    var k = i ? kx : USH_NA - kx;
    var btn = new THREE.Mesh(new THREE.SphereGeometry(0.030, 12, 8), cloth);
    btn.position.set(rb[k] * Math.sin(i ? Math.PI * 0.5 : Math.PI * 1.5), yb3[k], 0);
    ushanka.add(btn);
  }
  /* Лопухов и звёзд НЕТ: по фото уши убраны вверх и спрятаны в меховой пояс,
     силуэт шапки — пояс + купол, не больше. */
  ushanka.position.set(0, 0, 0);
  ushanka.scale.setScalar(0.0001);
  ushanka.visible = false;
  ushanka.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  group.add(ushanka);
}

/* a: 0..1 появление; t: время для пружины надевания */
function setUshankaLook(a, t) {
  if (!ushanka) return;
  var on = a > 0.01;
  if (ushanka.visible !== on) ushanka.visible = on;
  if (!on) return;
  var s = a < 0.75 ? 1.10 * smoothstep(0, 0.75, a) : lerp(1.10, 1, smoothstep(0.75, 1, a));
  ushanka.scale.setScalar(Math.max(0.0001, s * (1 + 0.03 * Math.sin(t * 6.4) * (1 - a))));
  /* Люфт маленький: пояс обнимает тело, при 0.07 одна сторона врезалась бы
     в кожу, а с другой стороны открывалась бы щель. */
  ushanka.rotation.z = USH_TILT * Math.sin(t * 2.1) * a;
  ushanka.rotation.x = -USH_TILT * 0.7 * Math.cos(t * 1.7) * a;
  ushanka.position.y = 0.015 * Math.sin(t * 3.0) * a;
}

/* ---------------- БАНДАНА («нИгорь») ----------------
   Классическая бандана: чёрная ткань с белым пейсли. Капли рисуются
   целое число раз по окружности, чтобы шов азимута не был виден. */
function bandanaTexture() {
  var SW = 1024, SH = 512;
  var c = document.createElement('canvas'); c.width = SW; c.height = SH;
  var g = c.getContext('2d');
  g.fillStyle = '#17171b'; g.fillRect(0, 0, SW, SH);
  function drop(cx, cy, r, rot) {
    g.save();
    g.translate(cx, cy); g.rotate(rot);
    g.fillStyle = 'rgba(238,236,228,0.92)';
    g.beginPath();
    g.moveTo(0, -r);
    g.bezierCurveTo(r * 0.95, -r * 0.55, r * 0.85, r * 0.75, 0, r);
    g.bezierCurveTo(-r * 0.7, r * 0.6, -r * 0.75, -r * 0.45, 0, -r);
    g.fill();
    /* внутренний изгиб — «зёрнышко» пейсли */
    g.fillStyle = 'rgba(23,23,27,0.85)';
    g.beginPath();
    g.arc(r * 0.08, r * 0.12, r * 0.34, 0, 6.283185);
    g.fill();
    g.strokeStyle = 'rgba(238,236,228,0.75)'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, r * 1.22, 0.5, 2.6); g.stroke();
    g.restore();
  }
  for (var row = 0; row < 3; row++) {
    var cy = (row + 0.5) * SH / 3;
    for (var k = 0; k < 12; k++) {
      var x = (k + 0.5) * SW / 12;
      drop(x, cy, 44 + 10 * hash1(row * 7 + k), hash1(row * 13 + k * 3) * 6.283185);
      drop(x + SW / 24, cy + SH / 9, 22, hash1(k * 5 + row) * 6.283185);
    }
  }
  /* тёмная рамка по кралям полосы: на цилиндре это верхний и нижний край */
  g.fillStyle = 'rgba(210,206,196,0.30)';
  g.fillRect(0, 0, SW, 8); g.fillRect(0, SH - 8, SW, 8);
  var tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/* изогнутая плоскость: хвост банданы не плоский лист, а ткань, которая
   огибает мешок (bend — насколько край уходит вглубь) */
function curvePlane(w, h, seg, bend) {
  var geo = new THREE.PlaneGeometry(w, h, seg, seg);
  var p = geo.attributes.position;
  for (var i = 0; i < p.count; i++) {
    var yy = p.getY(i), zz = p.getZ(i);
    var t = clamp((h * 0.5 - yy) / h, 0, 1);
    p.setZ(i, zz - bend * t * t);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildBandana() {
  BAND_TEX = bandanaTexture();
  var cloth = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide,
    map: BAND_TEX, bumpMap: BAND_TEX, bumpScale: 0.008
  });
  bandana = new THREE.Group();
  /* повязка вокруг шейки мешка: эллиптический цилиндр без крышек — мешок
     шире в стороны (x), чем вперёд-назад (z) */
  var band = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.372, 0.30, 44, 1, true), cloth);
  band.scale.z = 0.88;
  bandana.add(band);
  /* узел спереди: шарик и две петли-«ушки», как завязанная бандана 2Pac */
  var knot = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 12), cloth);
  knot.position.set(0, -0.10, 0.335);
  knot.scale.set(1.1, 0.85, 0.7);
  bandana.add(knot);
  for (var s2 = -1; s2 <= 1; s2 += 2) {
    var loop = new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.024, 10, 24), cloth);
    loop.position.set(s2 * 0.075, -0.085, 0.315);
    loop.rotation.set(0.5, 0, s2 * 0.7);
    bandana.add(loop);
  }
  /* два хвоста свисают вниз-вперёд */
  for (var k = 0; k < 2; k++) {
    var tail = new THREE.Mesh(curvePlane(0.17, 0.46, 6, 0.14), cloth);
    tail.position.set((k ? 1 : -1) * 0.10, -0.32, 0.30);
    tail.rotation.set(-0.26, (k ? 1 : -1) * 0.14, (k ? 1 : -1) * 0.10);
    bandana.add(tail);
  }
  bandana.position.set(0, BAND_Y, 0);
  bandana.scale.setScalar(0.0001);
  bandana.visible = false;
  bandana.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  group.add(bandana);
}

/* Бандана обнимает ткань мешка, поэтому растёт ВМЕСТЕ с ней: и высота, и
   размер повязки берутся из тех же коэффициентов формы, что и кожа. */
function setBandanaLook(a, t) {
  if (!bandana) return;
  var on = a > 0.01;
  if (bandana.visible !== on) bandana.visible = on;
  if (!on) return;
  var SH = shapeCalc();
  var s = a < 0.75 ? 1.12 * smoothstep(0, 0.75, a) : lerp(1.12, 1, smoothstep(0.75, 1, a));
  bandana.scale.set(Math.max(0.0001, s * SH.gx), Math.max(0.0001, s * SH.gy),
                    Math.max(0.0001, s * SH.gz));
  bandana.position.y = SH.piv + (BAND_Y - SH.piv) * SH.gy + 0.012 * Math.sin(t * 3.4) * a;
  bandana.rotation.z = 0.05 * Math.sin(t * 2.6) * a;
}

/* ---------------- СОЛОМЕННАЯ КОНУСНАЯ ШЛЯПА («Китаец») ----------------
   Плетение читается рядами вокруг конуса (это uv.y профиля) плюс редкие
   радиальные «прутики». Ровный жёлтый конус = поделка из бумаги. */
function coneTexture() {
  var SW = 1024, SH = 512;
  var c = document.createElement('canvas'); c.width = SW; c.height = SH;
  var g = c.getContext('2d');
  g.fillStyle = '#c2a468'; g.fillRect(0, 0, SW, SH);
  for (var y = 0; y < SH; y += 6) {
    var t = hash1(y * 2.3);
    g.fillStyle = 'rgba(' + Math.round(150 + t * 70) + ',' + Math.round(122 + t * 60) +
                  ',' + Math.round(66 + t * 40) + ',' + (0.16 + t * 0.20).toFixed(2) + ')';
    g.fillRect(0, y, SW, 3);
  }
  for (var k = 0; k < 96; k++) {
    var x = k * SW / 96;
    g.strokeStyle = 'rgba(96,74,38,' + (0.10 + hash1(k * 3.1) * 0.16).toFixed(2) + ')';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, SH); g.stroke();
  }
  for (var f = 0; f < 5000; f++) {
    g.fillStyle = 'rgba(70,54,26,' + (0.04 + hash1(f * 7.7) * 0.10).toFixed(3) + ')';
    g.fillRect(hash1(f * 1.9) * SW, hash1(f * 4.3) * SH, 2, 1);
  }
  var tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

function buildConeHat() {
  CONE_TEX = coneTexture();
  var straw = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.86, metalness: 0.03, side: THREE.DoubleSide,
    map: CONE_TEX, bumpMap: CONE_TEX, bumpScale: 0.010
  });
  coneHat = new THREE.Group();
  var cone = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.42, 48, 1, true), straw);
  cone.position.y = 0.21;            // основание в нуле группы, макушка выше
  coneHat.add(cone);
  /* бамбуковый кант по краю полей и пуговка на макушке: без них конус
     сливается с фоном на тёмном кадре */
  var rim = new THREE.Mesh(new THREE.TorusGeometry(0.915, 0.022, 8, 64),
    new THREE.MeshStandardMaterial({ color: 0x8d6a34, roughness: 0.6, metalness: 0.15 }));
  rim.rotation.x = Math.PI / 2;
  coneHat.add(rim);
  var tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x9c7a3e, roughness: 0.55, metalness: 0.2 }));
  tip.position.y = 0.44;
  coneHat.add(tip);
  coneHat.position.set(0, CONE_Y, 0);
  coneHat.scale.setScalar(0.0001);
  coneHat.visible = false;
  coneHat.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  group.add(coneHat);
}

function setConeLook(a, t) {
  if (!coneHat) return;
  var on = a > 0.01;
  if (coneHat.visible !== on) coneHat.visible = on;
  if (!on) return;
  var SH = shapeCalc();
  var s = a < 0.75 ? 1.14 * smoothstep(0, 0.75, a) : lerp(1.14, 1, smoothstep(0.75, 1, a));
  coneHat.scale.setScalar(Math.max(0.0001, s * (1 + 0.05 * Math.sin(t * 7.0) * (1 - a))));
  /* шляпа НЕ уменьшается вместе с яичками — она своя, а вот сидеть
     обязана на сдувшемся мешке, поэтому только высота */
  coneHat.position.y = SH.piv + (CONE_Y - SH.piv) * SH.gy + 0.02 * Math.sin(t * 3.1) * a;
  coneHat.rotation.z = 0.09 * Math.sin(t * 2.4) * a;
  coneHat.rotation.x = -0.06 * Math.cos(t * 1.8) * a;
}

/* ---------------- ЭТИКЕТКА «ВОДКА» И БАЛАЛАЙКА («Русский») ----------------
   Яички при «Русском» остаются ЯИЧКАМИ: форма ровно та же, что без события
   (ни просадки, ни морфа — BOTTLE_SINK = 0 в js2c). На КАЖДУЮ долю — по одной
   бумажной этикетке «ВОДКА»: это лист, положенный на замер живой поверхности
   доли (stLut) с запасом 4.5%, поэтому он не режет кожу при качании, сжатии и
   вмятине под пальцем и не висит над ней. Ни поясов, ни колец: одна наклейка
   на долю, повёрнутая к зрителю.
   Балалайка — отдельный предмет на group: треугольная дека с розеткой, гриф,
   головка с колками, три струны. Мошонка лежит на деке, как ладонь, и
   балалайка едет за мешком теми же весами, что и одежда.
   Волосы на время события прячутся гейтом denim+gem+vodka: щетина торчала
   бы из-под бумаги. */
var labelPair = null, labelMat = null, LABEL_TEX = null, LABEL_M = null;
var labelMeshes = [null, null];
var balalaika = null, WOOD_TEX = null;
var VOD_F = [{ x: 0, y: 0, z: 0, gx: 1, gy: 1, gz: 1 },
             { x: 0, y: 0, z: 0, gx: 1, gy: 1, gz: 1 }];
/* Этикетка — ОДНА бумажная наклейка на каждую долю, а не пояс вокруг неё:
   лист раскладывают по замеру кожи (stLut), потом каждую вершину приводят
   к ближайшей точке кожи (skinSnap). */
var ST_K = 1.045;               // запас полярной раскладки, до приводки
var ST_CLR = 0.050;             // запас листа от кожи ПО НОРМАЛИ: кожа под бумагой живая — рябь
                                // при сильной тряске выдаёт её наружу на 0.04–0.05, и с меньшим
                                // запасом бумага тонула в яичко (vodFit: сотни «прорезов»)
var ST_AZ = [-0.78, 0.78];      // центр наклейки: ±45°
var ST_EL = -0.26;              // ниже экватора доли: верх листа на −0.63, и ухо ушанки
                                // (его низ −0.55) висит НАД наклейкой, а не поперёк слова
/* Полуширина листа по азимуту и полувысота по углу места. ЗАМЕРЫ КАДРА:
   — кадр вплотную (лист 245 px): ASCII-развёртка окна читается «В О Д К А»,
     просветы открыты → печать, UV и гарнитура правильные;
   — общий план (лист 60–100 px): буква 12–18 px, просвет 1.3–1.5 px — лист
     на месте, а слово «не разобрать» (претензия пользователя).
   Ширина на экране растёт медленнее окна азимутов: край, уехавший за ±60°,
   виден с торца. При окне 66° вышло 76 px, поэтому окно 86°, а центр сдвинут
   на ±45° — иначе окна двух долей наезжают друг на друга спереди. Лист
   перекрывает почти весь видимый диск доли: ~110 px, буква ~26 px. */
var ST_W = 0.75;
var ST_H = 0.36;
var ST_NA = 30, ST_NE = 18;     // геометрия листа: 30 × 18, к коже её приводит skinSnap
var ST_LUT = [null, null];
var ST_XW = 1.30;   // замер шире листа на 30%: у самого края листа клетки иначе пустые
var ST_LA = 120, ST_EA = 72;    // сетка ЗАМЕРА вчетверо чаще геометрии наклейки:
                                // проверка меряет кожу конусом ~2.5°, клетка 0.5° её накрывает
/* Посадка балалайки: дека ПРИЖАТА к мешку на уровне его середины. Замер:
   середина мошонки y = -0.32, там же фронт поверхности доходит до z = 0.568,
   ниже он уходит назад (y -0.88 → z 0.389). Нижним краём дека стоит под
   мешком, верхним — у середины. */
var BAL_SC = 0.64;              // дека чуть меньше: не закрывает наклейки на долях
var BAL_X = 0.10, BAL_Y = -0.42, BAL_Z = 0.56;   // поднята к середине мошонки; X 0.10 — правее
var BAL_RX = -0.10, BAL_RY = 0.00, BAL_RZ = -0.88;  // верх деки завален к мешку

/* Живой кадр доли: те же слагаемые, что у кожи в wobApply и у корней волос в
   updateHair; множители формы даёт только shapeCalc. Без них этикетка
   отстаёт от кожи на кадрах «Китайца» и «нИгоря», если события наложатся. */
function vodFrames() {
  var SH = shapeCalc();
  for (var i = 0; i < 2; i++) {
    var c = LOBE_C[i], f = VOD_F[i], lb = WOB.lobes[i], bd = WOB.body;
    var x = c.x * SH.gx, y = SH.piv + (c.y - SH.piv) * SH.gy, z = c.z * SH.gz;
    x += (c.x - x) * SH.lobe; y += (c.y - y) * SH.lobe; z += (c.z - z) * SH.lobe;
    /* Кожа в wobApply получает жёсткий сдвиг как wb·(tr+q), а на доле wb ≈ 1.
       При 0.90 бумага отставала от кожи на 10% взмаха — на сильной тряске
       лист тонул в яичко (vodFit давал сотни «прорезов»). */
    f.x = x + lb.x + (bd.x + WOB.trX + WOB.qX);
    f.y = y + lb.y + (bd.y + WOB.trY + WOB.qY);
    f.z = z + lb.z + (bd.z + WOB.trZ + WOB.qZ);
    f.gx = SH.gx; f.gy = SH.gy; f.gz = SH.gz;
  }
}

/* Бумага: ОДНА этикетка на полотно — она печатается целиком на долю.
   Раньше на полотне были двойная рамка, две красные полосы и две строки, а
   «ВОДКА» — Georgia bold 176 px. На кадре это рассыпалось в кашу: замер
   r5_lbl.png дал лист 120 × 76 px, штрих буквы 2 px и контраст чернил к бумаге
   3.0 (чернила 78, бумага 236). Поэтому: кегль подбирается ПОД ШИРИНУ листа
   (слово занимает 88 % полотна), шрифт узкий и жирный, штрихи дополнительно
   утолщены обводкой, чернила почти чёрные, бумага почти белая, и ничего кроме
   слова и рамки нет. Мелкие строки («МОСКВА», «0,5 л · 40 %») убраны — в 70 px
   листа они только шумели. */
function vodkaLabelTexture() {
  var LW = 768, LH = 366;                       // пропорция листа = пропорция наклейки (0.84 × 0.40 рад)
  var c = document.createElement('canvas'); c.width = LW; c.height = LH;
  var g = c.getContext('2d');
  var PAPER = '#f9f5ea', INK = '#2a0e11';       // контраст ~10:1 вместо 4:1 у '#efe7d4' / '#7d1f26'
  g.fillStyle = PAPER; g.fillRect(0, 0, LW, LH);
  /* бумага не должна быть plastic: по всему полотну зерно. Тона СВЕТЛЫЕ
     (226..252): тёмное зерно прежней бумаги само было «чернилами» и съедало
     контраст букв на маленьком листе. */
  for (var i = 0; i < 3000; i++) {
    var x = hash1(i * 1.7) * LW, y = hash1(i * 2.9) * LH, t = hash1(i * 3.7);
    g.fillStyle = 'rgba(' + Math.round(226 + t * 26) + ',' + Math.round(218 + t * 28) +
                  ',' + Math.round(196 + t * 30) + ',' + (0.10 + t * 0.16).toFixed(2) + ')';
    g.fillRect(x, y, 1 + t * 3, 1 + t * 2);
  }
  g.strokeStyle = INK;
  g.lineWidth = 7; g.strokeRect(16, 14, LW - 32, LH - 28);
  g.lineWidth = 2; g.strokeRect(30, 27, LW - 60, LH - 54);
  var W = 'ВОДКА';
  /* ШРИФТ РЕШАЕТ ВСЁ. Лист в общем кадре — 76 px ширины, полотно 768 px,
     значит печать ужимается в 10 раз и выживает только то, что крупно в
     кегле. Замеры canvas по гарнитурам (кириллица «ВОДКА», ширина слова / кегль,
     высота букв / кегль, самый узкий светлый просвет в букве):
       Impact                2.79  0.97  просвет 15 px  — у Impact для кириллицы
                                       просвет закрывается обводкой, буквы =
                                       чёрные плашки (70 % бокса — чернила);
       Franklin Gothic Heavy 3.06  0.50  просвет 14 px  → на экране 1.4 px;
       Arial Black           3.96  0.41  просвет 15 px;
       Bahnschrift           3.27  0.49  просвет 21 px, стена 31 px
                                       → на экране 2.1 px и 3.1 px.
     Поэтому первая Bahnschrift (есть в Windows 10), за ней Franklin Gothic
     Heavy и Arial Black — все с открытыми просвежами; Arial в конце только
     как страховка. Обводка 1.8 % кегля: она толще штрихи, но не закрывает
     просветы. */
  var FA = 'Bahnschrift, "Franklin Gothic Heavy", "Arial Black", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  var size = 200;
  g.font = 'bold ' + size + 'px ' + FA;
  var w0 = g.measureText(W).width;
  size = Math.floor(size * (LW * 0.92) / (w0 + size * 0.036));
  if (size > LH * 0.62) size = Math.floor(LH * 0.62);
  if (size < 60) size = 60;
  g.font = 'bold ' + size + 'px ' + FA;
  var lw = Math.max(1, Math.round(size * 0.018));
  g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = lw; g.lineJoin = 'round';
  /* обводка ПЕРЕД заливкой: штрихи толще на lw — на листе в 120 px буквы
     держатся 4 px вместо 3 px, а просветы остаются открытыми */
  g.strokeText(W, LW / 2, LH * 0.50);
  g.fillText(W, LW / 2, LH * 0.50);
  LABEL_M = { size: size, w0: Math.round(w0), lw: lw, LW: LW, LH: LH };
  var tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;      // наклейка, повтора нет
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;                           // лист на доле под углом: без анизотропии буквы смазывает
  return tex;
}

/* Замер поверхности доли вокруг наклейки: для каждой клетки сетки
   (азимут × угол места) — радиус БЛИЖНЕЙ кожи по этому направлению. Формула
   эллипса (rx, ry, rz) долю только называет: настоящее сечение вокруг LOBE_C
   шире номинала на 10–30 %, и лист по формуле то висел над кожей, то тонул в
   ней на верхнем крае. По направлению берём минимум, а не максимум: за
   ближней стенкой вдоль того же луча идут шейка и вторая доля, их радиус
   больше — по максимуму бумага встала бы снаружи всего тела. */
function stLut(i) {
  if (ST_LUT[i]) return ST_LUT[i];
  if (!wobBase || !LOBE_C) return null;          // наклейку строят после buildSac()
  var c = LOBE_C[i], P = wobBase;
  var cols = ST_LA, rows = ST_EA, n = cols * rows;
  var mx = [], has = [], k, j;
  for (j = 0; j < n; j++) { mx[j] = 0; has[j] = 0; }
  var nv = P.length / 3;
  for (k = 0; k < nv; k++) {
    var dx = P[k * 3] - c.x, dy = P[k * 3 + 1] - c.y, dz = P[k * 3 + 2] - c.z;
    var L = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (L < 0.15) continue;                      // у самого центра — шейка, не бока
    var az = Math.atan2(dx, dz);
    var el = Math.asin(clamp(dy / L, -1, 1));
    var u = (az - ST_AZ[i] + ST_W * ST_XW) / (2 * ST_W * ST_XW);
    var v = (el - ST_EL + ST_H * ST_XW) / (2 * ST_H * ST_XW);
    if (u < 0 || u > 1 || v < 0 || v > 1) continue;
    u = clamp(u, 0, 1) * (cols - 1); v = clamp(v, 0, 1) * (rows - 1);
    var ci = u >= cols - 1 ? cols - 1 : u | 0, ri = v >= rows - 1 ? rows - 1 : v | 0;
    var id = ri * cols + ci;
    if (!has[id] || L < mx[id]) { mx[id] = L; has[id] = 1; }
  }
  for (j = 0; j < n; j++) if (!has[j]) mx[j] = 0;
  /* Дырки в замере (клетки, куда не попала ни одна вершина кожи) заполняем
     соседями СРЕДНИМ: максимум соседей на сходе доли (край листа) задирал бумагу
     наружу на 0.10 — лист висел в воздухе. Прорези проверяет vodFit честно,
     по нормали кожи, так что занижать замер опаснее, чем завышать. */
  for (var ps = 0; ps < 4; ps++) {
    var moved = 0;
    for (var rr = 0; rr < rows; rr++) {
      for (var cc = 0; cc < cols; cc++) {
        if (mx[rr * cols + cc] > 0) continue;
        var sum = 0, cnt = 0;
        for (var dr = -1; dr <= 1; dr++) {
          for (var dc = -1; dc <= 1; dc++) {
            var a2 = rr + dr, b2 = cc + dc;
            if (a2 < 0 || b2 < 0 || a2 >= rows || b2 >= cols) continue;
            if (mx[a2 * cols + b2] > 0) { sum += mx[a2 * cols + b2]; cnt++; }
          }
        }
        if (cnt > 0) { mx[rr * cols + cc] = sum / cnt; moved++; }
      }
    }
    if (!moved) break;
  }
  ST_LUT[i] = mx;
  return mx;
}

/* Быстрая приводка к коже: сетка покоящейся кожи (координаты группы), ячейка
   0.06. Нужна потому, что полярная сетка вокруг LOBE_C даёт только ФОРМУ листа:
   на выпуклом боку она задирает бумагу дугой, у шейки топит её внутрь. */
var SKG = null;
function skinIdx() {
  if (SKG) return SKG;
  if (!wobBase) return null;
  var P = wobBase, nv = P.length / 3, CS = 0.06, map = {}, k;
  for (k = 0; k < nv; k++) {
    var key = (Math.floor(P[k * 3] / CS) + 32) + ',' + (Math.floor(P[k * 3 + 1] / CS) + 32) + ',' +
      (Math.floor(P[k * 3 + 2] / CS) + 32);
    if (!map[key]) map[key] = [];
    map[key].push(k);
  }
  SKG = { CS: CS, map: map };
  return SKG;
}

/* Ближайшая вершина кожи вокруг точки и её нормаль: лист ставим на кожу плюс
   запас ST_CLR вдоль нормали. Поиск — по сетке в ±2 клетки (0.12), поэтому
   приводка локальная и через весь лист не перескакивает. */
function skinSnap(x, y, z, clr) {
  var g = skinIdx();
  if (!g || !wobNrm) return null;
  var P = wobBase, N = wobNrm, CS = g.CS, best = 1e9, bi = -1;
  var ix = Math.floor(x / CS), iy = Math.floor(y / CS), iz = Math.floor(z / CS);
  for (var a = -2; a <= 2; a++) {
    for (var b = -2; b <= 2; b++) {
      for (var c2 = -2; c2 <= 2; c2++) {
        var arr = g.map[(ix + a + 32) + ',' + (iy + b + 32) + ',' + (iz + c2 + 32)];
        if (!arr) continue;
        for (var t = 0, m = arr.length; t < m; t++) {
          var kk = arr[t], dx = P[kk * 3] - x, dy = P[kk * 3 + 1] - y, dz = P[kk * 3 + 2] - z;
          var q = dx * dx + dy * dy + dz * dz;
          if (q < best) { best = q; bi = kk; }
        }
      }
    }
  }
  if (bi < 0) return null;
  return { x: P[bi * 3] + N[bi * 3] * clr, y: P[bi * 3 + 1] + N[bi * 3 + 1] * clr,
    z: P[bi * 3 + 2] + N[bi * 3 + 2] * clr };
}

/* Наклейка: сначала лист раскладывается полярной сеткой вокруг центра доли
   (замер stLut держит его примерно на коже), потом каждая вершина приводится
   к ближайшей коже с запасом ST_CLR наружу. Порядок обхода даёт нормаль
   НАРУЖУ. */
function stickerGeo(i) {
  var lut = stLut(i), cols = ST_LA, rows = ST_EA;
  var geo = new THREE.PlaneGeometry(1, 1, ST_NA, ST_NE);
  var pos = geo.attributes.position, uvA = geo.attributes.uv, k;
  for (k = 0; k < pos.count; k++) {
    var u = uvA.getX(k), v = uvA.getY(k);
    var az = ST_AZ[i] + (u - 0.5) * 2 * ST_W;
    var el = ST_EL + (v - 0.5) * 2 * ST_H;
    var r = 0.42;                                  // фолбэк, если замера нет
    if (lut) {
      /* клетка сетки замера — 0.4°; окно ±1 клетка. Шире нельзя: на наружном
         боку доли радиус кожи падает по азимуту круто, и максимум по широкому
         окну задрал бы бумагу дугой над телом (зазор выходил за 0.12) */
      var ue = (az - ST_AZ[i] + ST_W * ST_XW) / (2 * ST_W * ST_XW);
      var ve = (el - ST_EL + ST_H * ST_XW) / (2 * ST_H * ST_XW);
      var c0 = (ue * (cols - 1)) | 0, r0 = (ve * (rows - 1)) | 0;
      var ci0 = c0 > 1 ? c0 - 1 : 0, ci1 = c0 + 1 < cols ? c0 + 1 : cols - 1;
      var ri0 = r0 > 1 ? r0 - 1 : 0, ri1 = r0 + 1 < rows ? r0 + 1 : rows - 1;
      for (var rr = ri0; rr <= ri1; rr++) {
        for (var cc = ci0; cc <= ci1; cc++) {
          if (lut[rr * cols + cc] > r) r = lut[rr * cols + cc];
        }
      }
      r *= ST_K;
    }
    var ce = Math.cos(el), se = Math.sin(el);
    var px = r * ce * Math.sin(az), py = r * se, pz = r * ce * Math.cos(az);
    var cl = LOBE_C[i], sn = skinSnap(cl.x + px, cl.y + py, cl.z + pz, ST_CLR);
    if (sn) pos.setXYZ(k, sn.x - cl.x, sn.y - cl.y, sn.z - cl.z);
    else pos.setXYZ(k, px, py, pz);                 // кожи рядом нет — оставляем полярную точку
  }
  geo.computeVertexNormals();
  return geo;
}

function buildVodkaLabels() {
  LABEL_TEX = vodkaLabelTexture();
  /* emissiveMap = та же печать: бумага светится сама, чернила — нет. Без этого
     половина листа, повёрнутая от света, тонула в тень (замер r5_lbl: правая
     половина бумаги lum < 85) и слово терялось. 0.34 хватило, когда лист висел
     на середине доли; когда лист опустили (низ доли, тень от ушей ушанки) медиана
     по окну упала до 136 против 201 — буквы стали грязными, поэтому 0.50. */
  labelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.74, metalness: 0.0,
    map: LABEL_TEX, bumpMap: LABEL_TEX, bumpScale: 0.002,
    emissive: 0xffffff, emissiveMap: LABEL_TEX, emissiveIntensity: 0.50,
    side: THREE.DoubleSide, transparent: true
  });
  labelPair = new THREE.Group();
  for (var i = 0; i < 2; i++) {
    var c = LOBE_C[i];
    var m = new THREE.Mesh(stickerGeo(i), labelMat);
    m.position.set(c.x, c.y, c.z);
    m.castShadow = true; m.receiveShadow = true;
    m.name = 'label' + i;
    labelPair.add(m);
    labelMeshes[i] = m;
  }
  labelPair.visible = false;
  group.add(labelPair);
}

/* a: 0..1 — насколько наклейка наклеена. Лист ведёт за живым центром доли,
   масштаб — множители формы, те же, что у кожи. */
function setVodkaLook(a) {
  if (!labelPair) return;
  var on = a > 0.01;
  if (labelPair.visible !== on) labelPair.visible = on;
  if (!on) return;
  vodFrames();
  labelMat.opacity = clamp(Math.pow(a, 0.65), 0, 1);
  for (var i = 0; i < 2; i++) {
    var m = labelMeshes[i], f = VOD_F[i];
    m.position.set(f.x, f.y, f.z);
    m.scale.set(f.gx, f.gy, f.gz);
  }
}

/* ---------------- БАЛАЛАЙКА («Русский») ----------------
   Дека — ОДНА Shape + Extrude со скруглёнными углами и розеткой-отверстием,
   а не три коробки: от коробок инструмент выглядит поделкой из картона. */
function woodTexture() {
  var W = 512, H = 512;
  var c = document.createElement('canvas'); c.width = W; c.height = H;
  var g = c.getContext('2d');
  g.fillStyle = '#8a5729'; g.fillRect(0, 0, W, H);
  for (var i = 0; i < 300; i++) {
    var y = hash1(i * 1.7) * H, t = hash1(i * 2.3);
    g.strokeStyle = 'rgba(' + Math.round(96 + t * 110) + ',' + Math.round(58 + t * 78) +
                    ',' + Math.round(24 + t * 50) + ',' + (0.10 + t * 0.22).toFixed(2) + ')';
    g.lineWidth = 0.8 + hash1(i * 3.1) * 2.6;
    g.beginPath();
    for (var x = 0; x <= W; x += 16) {
      var yy = y + Math.sin(x * 0.011 + i * 0.7) * 8 * (0.35 + t);
      if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
    }
    g.stroke();
  }
  var tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildBalalaika() {
  WOOD_TEX = woodTexture();
  var wood = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: WOOD_TEX, bumpMap: WOOD_TEX, bumpScale: 0.008,
    roughness: 0.36, metalness: 0.04
  });
  var dark = new THREE.MeshStandardMaterial({ color: 0x2c1b0e, roughness: 0.72 });
  var metal = new THREE.MeshStandardMaterial({ color: 0xcfd3da, roughness: 0.26, metalness: 0.85 });
  balalaika = new THREE.Group();

  function mx(p, q, k) { return new THREE.Vector2(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k); }
  var V0 = new THREE.Vector2(0, 0.70), V1 = new THREE.Vector2(-0.60, -0.50),
      V2 = new THREE.Vector2(0.60, -0.50);
  var sh = new THREE.Shape();
  sh.moveTo(mx(V0, V1, 0.18).x, mx(V0, V1, 0.18).y);
  sh.lineTo(mx(V0, V1, 0.82).x, mx(V0, V1, 0.82).y);
  sh.quadraticCurveTo(V1.x, V1.y, mx(V1, V2, 0.18).x, mx(V1, V2, 0.18).y);
  sh.lineTo(mx(V1, V2, 0.82).x, mx(V1, V2, 0.82).y);
  sh.quadraticCurveTo(V2.x, V2.y, mx(V2, V0, 0.18).x, mx(V2, V0, 0.18).y);
  sh.lineTo(mx(V2, V0, 0.82).x, mx(V2, V0, 0.82).y);
  sh.quadraticCurveTo(V0.x, V0.y, mx(V0, V1, 0.18).x, mx(V0, V1, 0.18).y);
  /* розетка сквозная: без тёмного дна за ней было бы видно фон сцены */
  sh.holes.push(new THREE.Path().absarc(0, 0.06, 0.150, 0, 6.283185, true));
  var body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {
    depth: 0.075, bevelEnabled: true, bevelThickness: 0.018,
    bevelSize: 0.022, bevelSegments: 3, curveSegments: 16
  }), wood);
  body.position.z = -0.0375;
  body.name = 'deck';                    // имя нужно проверке стыка грифа с декой
  balalaika.add(body);
  var inner = new THREE.Mesh(new THREE.CircleGeometry(0.150, 28), dark);
  inner.position.set(0, 0.06, -0.030);
  balalaika.add(inner);
  /* Гриф ВРЕЗАН в деку, а не приставлен к её острию: у треугольной деки верх
     узкий (полуширина 0.10 на y = 0.50), и старый гриф с низом на y = 0.68
     висел над мыском. Новый низ — y = 0.50: гриф входит в деку на 0.20 и
     держится за неё по всей своей ширине. */
  var neck = new THREE.Mesh(new THREE.BoxGeometry(0.105, 1.16, 0.056), wood);
  neck.position.set(0, 1.08, 0.000);
  neck.name = 'neck';
  balalaika.add(neck);
  var board = new THREE.Mesh(new THREE.BoxGeometry(0.116, 1.14, 0.014), dark);
  board.position.set(0, 1.08, 0.035);
  balalaika.add(board);
  for (var fr = 0; fr < 5; fr++) {
    var fret = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.012, 0.007), metal);
    fret.position.set(0, 0.86 + fr * 0.19, 0.046);
    balalaika.add(fret);
  }
  /* головка и три колка */
  var head = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.26, 0.044), wood);
  head.position.set(0, 1.79, 0.022);
  balalaika.add(head);
  for (var pg = 0; pg < 3; pg++) {
    var peg = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.016, 0.150, 12), dark);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(pg === 1 ? -0.10 : 0.10, 1.71 + pg * 0.075, 0.022);
    balalaika.add(peg);
  }
  /* струны: от подставки на деке до колков; три — как у настоящей балалайки */
  for (var st = 0; st < 3; st++) {
    var str = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 1.90, 6), metal);
    str.position.set((st - 1) * 0.032, 0.80, 0.075);
    balalaika.add(str);
  }
  var bridge = new THREE.Mesh(new THREE.BoxGeometry(0.170, 0.035, 0.020), dark);
  bridge.position.set(0, -0.14, 0.048);
  balalaika.add(bridge);
  var tail = new THREE.Mesh(new THREE.BoxGeometry(0.140, 0.170, 0.020), dark);
  tail.position.set(0, -0.34, 0.046);
  balalaika.add(tail);

  balalaika.position.set(BAL_X, BAL_Y, BAL_Z);
  balalaika.rotation.set(BAL_RX, BAL_RY, BAL_RZ);
  balalaika.scale.setScalar(0.0001);
  balalaika.visible = false;
  balalaika.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  group.add(balalaika);
}

/* Дека идёт за мешком теми же весами, что одежда (0.55 — инструмент держат,
   он не привязан к коже); лёгкий перебор струн — кивок по времени события. */
function setBalalaikaLook(a, t) {
  if (!balalaika) return;
  var on = a > 0.01;
  if (balalaika.visible !== on) balalaika.visible = on;
  if (!on) return;
  var s = a < 0.70 ? 1.10 * smoothstep(0, 0.70, a) : lerp(1.10, 1, smoothstep(0.70, 1, a));
  balalaika.scale.setScalar(Math.max(0.0001, BAL_SC * s));
  var bd = WOB.body;
  balalaika.position.set(
    BAL_X + 0.55 * (bd.x + WOB.trX + WOB.qX),
    BAL_Y + 0.55 * (bd.y + WOB.trY + WOB.qY),
    BAL_Z + 0.55 * (bd.z + WOB.trZ + WOB.qZ));
  balalaika.rotation.set(BAL_RX + 0.04 * Math.sin(t * 2.4) * a, BAL_RY,
                         BAL_RZ + 0.05 * Math.sin(t * 3.1) * a);
}
