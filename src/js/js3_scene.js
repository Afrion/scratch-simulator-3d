/* ---------------- ВОЛОСЫ ----------------
   Задача: 200..300 волос, которые РАСТУТ из кожи мошонки (в основном там,
   где под кожей лежат доли — яички), разной длины, чёрного цвета.

   Почему раньше волосы «висели в воздухе». Корешок сажали в точку,
   полученную билинейной интерполяцией четырёх вершин сетки (sacSample).
   Но кожа между вершинами идёт дугами складок (амплитуда складки ~1 мм),
   а хорда внутри четырёхугольника лежит глубже/выше этой дуги на 3..8 мм.
   Поэтому у части волос корешок оказывался либо в воздухе над кожей, либо
   внутри неё. Теперь координата корешка считается ТОЙ ЖЕ функцией sacPoint(),
   которой построена сама кожа, — попадание в поверхность точное.

   Что ещё изменено:
     - корешок не вынесен наружу (было +0.006), а УГЛУБЛЁН в кожу на 0.012
       юнита (0.3 мм): видно волос, выходящий из кожи, а не «палочку рядом»;
     - веса переноса (m0/m1, wl/wr/wn/wb) считаются аналитически в самой
       точке корешка (те же формулы, что в buildSac/wobApply), а не по
       интерполяции сетки: волос едет за своей точкой кожи;
     - локальная вмятина под пальцем (DENT) передаётся корешку — иначе при
       нажатии волос оставался висеть над промятой кожей;
     - посадка: только ниже v=0.66 (шейка голая) и там, где под кожей
       лежат доли; близость к доле входит в плотность, поэтому «растут от
       яичек», а не вокруг них;
     - волоски раскладываются с минимальным шагом посадки (отбраковка по
       расстоянию): нет дыр и нет кистей в одном месте;
     - 12 вариантов геометрии: 3 формы дуги x 2 класса длины x 2 класса
       толщины. Внутри варианта — инстансы, поэтому ~265 волос = 12 draw call;
     - цвет почти чёрный: раньше был серо-коричневый 0x5d544d.

   Толщину и максимальную длину подбираю сам: волос 0.22..0.35 мм
   (полуширина ленты 0.0044 / 0.0070 юнита), длина 0.26..1.62 см. */
var HAIR_N = 265;                     // цель по количеству (просимые 200..300)
var HAIR_SP = 0.060;                  // минимальный шаг посадки, юниты (=6 мм)
var HAIR_CLS = [0.22, 0.52];          // опорная длина класса (0.59 и 1.39 см)
var HAIR_TH = [0.0044, 0.0070];       // полуширина ленты: 0.22 мм и 0.35 мм
var HAIR_TONE = [0x24262b, 0x050506]; // тонкий волос чуть светлее, толстый — чёрный
var HAIR_SHAPE = [
  [[0, 0, 0], [0.30, 0.40, 0.05], [0.24, 0.96, 0.10]],    // плавная дуга в одну сторону
  [[0, 0, 0], [0.06, 0.46, 0.08], [0.36, 0.94, 0.05]],    // дуга в другую
  [[0, 0, 0], [-0.24, 0.42, 0.10], [0.30, 0.96, -0.05]]   // S-образный
];

/* Близость к доле (яичку): та же мера, что у поля складок (rugae) — 1 на
   коже доли, 0 у ствола. Именно она держит рост волос на яичках. */
function hairLobeNear(x, y, z) {
  var best = 9;
  for (var i = 0; i < 2; i++) {
    var e = LOB[i], dx = x - e.cx, dy = y - e.cy, dz = z - e.cz;
    var q = Math.pow(Math.abs(dx) / e.rx, FORM.p) +
            Math.pow(Math.abs(dy) / (dy >= 0 ? e.ryu : e.ry), FORM.p) +
            Math.pow(Math.abs(dz) / e.rz, FORM.p);
    if (q < best) best = q;
  }
  return 1 - smoothstep(0.72, 1.58, best);
}

/* Веса переноса кожи в ТОЧКЕ корешка: повтор формул из buildSac(), только
   не по вершинам сетки, а по самой точке. Волос и кожа используют один и тот
   же отклик, поэтому корешок не отстаёт от кожи при качании яичек. */
function hairDeform(x, y, z, out) {
  var wl = lobeWeight(x, y, z, 0), wr = lobeWeight(x, y, z, 1), s = wl + wr;
  if (s > 1) { wl /= s; wr /= s; }
  out.wl = wl; out.wr = wr;
  out.wn = (1 - Math.min(1, s)) * 0.30 * (1 - 0.65 * smoothstep(0.15, 0.70, y));
  var v = clamp((y - FORM.y0) / FORM.H, 0, 1);
  out.wb = clamp((PEND_VP - v) / PEND_VP, 0, 1);
  out.wd = 0.55 + 0.45 * (1 - smoothstep(0.35, 0.85, y));   // вес вмятины под пальцем
  for (var li = 0; li < 2; li++) {
    var e = FORM.lobes[li], ex = x - e.cx, ey = y - e.cy, ez = z - e.cz;
    var q = Math.sqrt(ex * ex / (e.rx * e.rx) + ey * ey / (e.ry * e.ry) + ez * ez / (e.rz * e.rz));
    var w = smoothstep(1.62, 0.62, q) * (1 - 0.45 * smoothstep(0.15, 0.70, y));
    var el = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
    var gx = ex / el, gy = ey / el, gz = ez / el;
    var drag = 0.32, nrm2 = 0.70, e2 = nrm2 - drag, a = li === 0 ? out.m0 : out.m1;
    a[0] = (drag + e2 * gx * gx) * w; a[1] = e2 * gx * gy * w; a[2] = e2 * gx * gz * w;
    a[3] = e2 * gy * gx * w; a[4] = (drag + e2 * gy * gy) * w; a[5] = e2 * gy * gz * w;
    a[6] = e2 * gz * gx * w; a[7] = e2 * gz * gy * w; a[8] = (drag + e2 * gz * gz) * w;
  }
}

function buildHair() {
  var tbBuild = window.performance ? window.performance.now() : 0;
  var s = { p: [0, 0, 0], n: [0, 0, 0], wl: 0, wr: 0, wn: 0, wb: 0, m0: null, m1: null };
  var dp = {
    wl: 0, wr: 0, wn: 0, wb: 0, wd: 0,
    m0: [0, 0, 0, 0, 0, 0, 0, 0, 0], m1: [0, 0, 0, 0, 0, 0, 0, 0, 0]
  };
  var ex3 = [0, 0, 0];
  var recs = [], sx = [], sy = [], sz = [];
  var guard = 0, minD = HAIR_SP, minD2 = minD * minD;
  while (recs.length < HAIR_N && guard++ < 300000) {
    /* если по какой-то причине плотность не вывозит — шаг посадки плавно
       смягчаем, иначе цикл мог бы уйти в лимит и дать меньше волос */
    if (guard % 25000 === 0 && minD > 0.018) { minD *= 0.85; minD2 = minD * minD; }
    var gi = (ihash(guard * 7 + 3) * GU) | 0;
    var gj = (ihash(guard * 13 + 5) * (GV - 1)) | 0;
    var fu = ihash(guard * 17 + 9), fv = ihash(guard * 19 + 11);
    sacSample(gi, gj, fu, fv, s);        // нормаль меша + грубая позиция ячейки
    var bx = s.p[0], by = s.p[1], bz = s.p[2];
    var v = (by - FORM.y0) / FORM.H;
    if (v > 0.74) continue;                                 // шейка голая
    /* Граница роста — МЯГКАЯ: волос редеет снизу вверх постепенно.
       Жёсткий обрезок на v=0.66 давал заметную «линию стрижки» поперёк
       тела: читалась нарисованная граница, а не естественный рост. */
    var dens = smoothstep(0.74, 0.30, v);                   // гуще книзу, к яичкам
    dens *= 0.22 + 0.88 * hairLobeNear(bx, by, bz);         // рост от долей, а не вокруг
    var us = Math.atan2(bz - FORM.tz, bx);
    dens *= 1 - 0.40 * Math.exp(-(1 - Math.sin(us)) / 0.05);// на шве реже, но не лысый
    if (ihash(guard * 23 + 7) > dens) continue;
    var clash = false;
    for (var q0 = 0; q0 < sx.length; q0++) {
      var ax0 = bx - sx[q0], ay0 = by - sy[q0], az0 = bz - sz[q0];
      if (ax0 * ax0 + ay0 * ay0 + az0 * az0 < minD2) { clash = true; break; }
    }
    if (clash) continue;

    /* ТОЧНАЯ точка кожи — та же sacPoint(), которой построена сетка меша
       (долгота u и сферическая широта wv берутся из той же ячейки). */
    var uu = (gi + fu) / GU * Math.PI * 2;
    var wv = (gj + fv) / (GV - 1) * Math.PI;
    var hdep = [0];
    sacPoint(Math.sin(wv) * Math.cos(uu), Math.cos(wv), Math.sin(wv) * Math.sin(uu), ex3, hdep);
    var px = ex3[0], py = ex3[1], pz = ex3[2];
    hairDeform(px, py, pz, dp);
    sx.push(px); sy.push(py); sz.push(pz);

    var nx = s.n[0], ny = s.n[1], nz = s.n[2];
    /* базис касательной плоскости */
    var hx = Math.abs(ny) < 0.9 ? 0 : 1, hy = Math.abs(ny) < 0.9 ? 1 : 0, hz = 0;
    var t1x = hy * nz - hz * ny, t1y = hz * nx - hx * nz, t1z = hx * ny - hy * nx;
    var L1 = Math.sqrt(t1x * t1x + t1y * t1y + t1z * t1z) || 1;
    t1x /= L1; t1y /= L1; t1z /= L1;
    var t2x = ny * t1z - nz * t1y, t2y = nz * t1x - nx * t1z, t2z = nx * t1y - ny * t1x;

    var ri = recs.length;
    var r1 = ihash(ri * 31 + 5), r2 = ihash(ri * 37 + 11);
    var r3 = ihash(ri * 41 + 13), r4 = ihash(ri * 43 + 17);
    var cls = r1 < 0.52 ? 0 : 1;                        // класс длины
    var th = r4 > 0.62 ? 1 : 0;                         // класс толщины
    var dl = Math.sqrt(px * px + py * py + pz * pz) || 1;
    /* НАКЛОН КОРЕШКА. Волоски не торчат радиально: они выходят под 35..70°
       к нормали и почти все — вниз-наружу (гравитация). Берём вектор
       (низ*0.72 + радиус*0.55), проектируем его в касательную плоскость и
       вокруг него разбрасываем направление корешка. */
    var dtx = nx * ny, dty = ny * ny - 1, dtz = nz * ny;   // (0,-1,0) без нормальной части
    var ddx = px / dl, ddy = py / dl, ddz = pz / dl;
    dtx = dtx * 0.72 + ddx * 0.55; dty = dty * 0.72 + ddy * 0.55; dtz = dtz * 0.72 + ddz * 0.55;
    var dotn = dtx * nx + dty * ny + dtz * nz;
    dtx -= nx * dotn; dty -= ny * dotn; dtz -= nz * dotn;
    var ang = Math.atan2(dtx * t2x + dty * t2y + dtz * t2z, dtx * t1x + dty * t1y + dtz * t1z) +
              (r3 - 0.5) * 1.6;
    /* Короткий волос стоит более отвесно, длинный лежит: иначе короткие
       волоски читаются как чёрные «штрихи», приклеенные к коже. */
    var lean = (cls ? 0.95 + 1.05 * r2 : 0.60 + 0.62 * r2);
    var rec = {
      px: px, py: py, pz: pz, nx: nx, ny: ny, nz: nz,
      /* насколько корешок сидит в складке — на холоде складки глубже, и
         основание волоса должно провалиться вместе с ними */
      rd: clamp(-hdep[0] / 0.115, 0, 1),
      /* попадает ли волосок под «золотое яичко»: тот же анатомический
         край, что и у плёнки на коже (goldMaskAt) — волосины на
         позолоченной доле не должны оставаться чёрными, и граница
         позолоты на волосах совпадает с границей на коже */
      gml: goldMaskAt(px, py, pz, 0),
      gmr: goldMaskAt(px, py, pz, 1),
      t1x: t1x, t1y: t1y, t1z: t1z, t2x: t2x, t2y: t2y, t2z: t2z,
      /* разброс длины намеренно широкий: 0.26..0.70 см у коротких и
         0.72..1.62 см у длинных; максимум 1.6 см при органе 5.5 см */
      len: cls ? CM * (0.72 + 0.90 * Math.pow(r3, 0.85)) : CM * (0.26 + 0.44 * r2),
      tiltA: 0, tiltB: 0,
      phase: ihash(ri * 47 + 19) * 6.283,
      spd: 0.5 + ihash(ri * 53 + 23) * 1.1,
      twist: ihash(ri * 59 + 29) * 6.283,
      vi: (((ihash(ri * 61 + 31) * 3) | 0) * 4) + cls * 2 + th,
      wl: dp.wl, wr: dp.wr, wn: dp.wn, wb: dp.wb, wd: dp.wd,
      m0: dp.m0.slice(), m1: dp.m1.slice()
    };
    rec.tiltA = lean * Math.cos(ang);
    rec.tiltB = lean * Math.sin(ang);
    recs.push(rec);
  }

  var n = recs.length;
  hairData = {
    count: n,
    px: new Float32Array(n), py: new Float32Array(n), pz: new Float32Array(n),
    nx: new Float32Array(n), ny: new Float32Array(n), nz: new Float32Array(n),
    t1x: new Float32Array(n), t1y: new Float32Array(n), t1z: new Float32Array(n),
    t2x: new Float32Array(n), t2y: new Float32Array(n), t2z: new Float32Array(n),
    m0: new Float32Array(n * 9), m1: new Float32Array(n * 9),
    phase: new Float32Array(n), tiltA: new Float32Array(n), tiltB: new Float32Array(n),
    twist: new Float32Array(n), spd: new Float32Array(n),
    len: new Float32Array(n),
    rd: new Float32Array(n),
    gml: new Float32Array(n), gmr: new Float32Array(n),
    slot: new Int16Array(n), ii: new Int16Array(n),
    wl: new Float32Array(n), wr: new Float32Array(n), wn: new Float32Array(n),
    wb: new Float32Array(n), wd: new Float32Array(n),
    vi: new Uint8Array(n)
  };
  var counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (var i = 0; i < n; i++) {
    var r = recs[i];
    hairData.px[i] = r.px; hairData.py[i] = r.py; hairData.pz[i] = r.pz;
    hairData.nx[i] = r.nx; hairData.ny[i] = r.ny; hairData.nz[i] = r.nz;
    hairData.t1x[i] = r.t1x; hairData.t1y[i] = r.t1y; hairData.t1z[i] = r.t1z;
    hairData.t2x[i] = r.t2x; hairData.t2y[i] = r.t2y; hairData.t2z[i] = r.t2z;
    for (var q = 0; q < 9; q++) { hairData.m0[i * 9 + q] = r.m0[q]; hairData.m1[i * 9 + q] = r.m1[q]; }
    hairData.phase[i] = r.phase; hairData.tiltA[i] = r.tiltA; hairData.tiltB[i] = r.tiltB;
    hairData.twist[i] = r.twist; hairData.spd[i] = r.spd;
    hairData.len[i] = r.len;
    hairData.rd[i] = r.rd;
    hairData.gml[i] = r.gml; hairData.gmr[i] = r.gmr;
    hairData.wl[i] = r.wl; hairData.wr[i] = r.wr; hairData.wn[i] = r.wn;
    hairData.wb[i] = r.wb; hairData.wd[i] = r.wd;
    hairData.vi[i] = r.vi;
    counts[r.vi]++;
  }
  if (window.console && window.performance) {
    window.__HAIRMS = (window.performance.now() - tbBuild) | 0;
    console.log('hair: ' + n + ' roots from ' + guard + ' tries in ' +
                window.__HAIRMS + ' ms, step=' + minD.toFixed(3));
  }

  /* Волос — НЕ трубка, а плоская лента-билборд: трубка толщиной 0.2 мм
     рендерилась пунктиром (треугольники тоньше пикселя, MSAA даёт
     чередующиеся покрытия). Лента всегда развёрнута широкой стороной к
     камере, поэтому линия сплошная и ровно заданной толщины. Материал не
     освещается: чёрный волос на фото — плоская тёмная нить без бликов,
     тени от неё не падают. Тон варианта чуть отличается, чтобы густая
     щетина не сливалась в одно чёрное пятно. */
  hairMeshes = [];
  _slotOf = [-1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1];
  var shapeTone = [1.00, 1.30, 0.68];
  for (var vi = 0; vi < 12; vi++) {
    if (!counts[vi]) continue;
    _slotOf[vi] = hairMeshes.length;
    var geo = hairRibbon(HAIR_SHAPE[vi >> 2], HAIR_CLS[(vi >> 1) & 1], HAIR_TH[vi & 1]);
    var col = new THREE.Color(HAIR_TONE[vi & 1]);
    col.multiplyScalar(shapeTone[vi >> 2]);
    var mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({
      color: col, side: THREE.DoubleSide
    }), counts[vi]);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.name = 'hair' + vi;
    group.add(mesh);
    hairMeshes.push({ mesh: mesh, next: 0, base: col.clone() });
  }
  /* номер экземпляра внутри своего мешка — по нему потом красим волоски
    выборочно (instanceColor), не перестраивая геометрию */
  var nidx = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (var i2 = 0; i2 < n; i2++) {
    var sl = _slotOf[hairData.vi[i2]];
    hairData.slot[i2] = sl;
    if (sl >= 0) hairData.ii[i2] = nidx[sl]++;
  }
  updateHair(0);
}

/* Иней и позолота на волосках.
   Иней — общий: мокрый холодный волос светлеет, сдвиг к морозной
   серо-голубой точке меняется только вместе с холодом, поэтому он лежит в
   цвете материала (мешков всего 12).
   Позолота — по каждому волоску: у нас InstancedMesh, а instanceColor в
   r128 перемножается с цветом материала. Множитель поэтому считается ОТ
   текущего цвета материала: тонкий волос (0x24262b) и толстый (0x050506)
   получают разный множитель и выглядят одинаково золотыми.
   Перекрас дорогой (~2000 экземпляров), так что он квантован: пока
   холод/золото не перескочили следующий шаг, функция выходит сразу. */
var FROST_HAIR = new THREE.Color(0x59677a);
/* Волосок под слоем золота: тон задаётся КАКОЙ он становится, а не каким
   множителем его покрасить — волосок под позолотой светлее кожи, он ловит
   блик тонкой золотой проволочки. Слишком тёмный множитель (0.6, 0.45,
   0.2) лишь затемнял волос, и позолоченная доля оставалась в чёрной щетине. */
var GOLD_HAIR = new THREE.Color(0.92, 0.70, 0.30);
/* Волосок под джинсой (событие «Игорь»): мошонка ОДЕТА в ткань, щетина
   оказывается ПОД тканью, поэтому волосок на переходе лишь темнеет до
   цвета индиго, а дальше уходит под ткань целиком — см. updateHair: с
   ростом S.denim лента съеживается к корню, и на полном дениме мешы
   волос вообще скрываются. Торчать наружу сквозь ткань они не имеют
   права: это сор поверх джинсов, а не щетина под тканью. */
var DENIM_HAIR = new THREE.Color(0x3d5c8c);
var _hairCol = new THREE.Color();
var hairFxStep = -1, hairTinted = false, hairHidden = false;

function applyHairFx(cold, goldAmt, gi, denim) {
  if (!hairMeshes || !hairData) return;
  var dn = denim || 0;
  var step = (Math.round(cold * 14) * 256 + Math.round(dn * 14) * 16 +
              Math.round(goldAmt * 14)) * 2 + (gi === 1 ? 1 : 0);
  if (step === hairFxStep) return;
  hairFxStep = step;

  var k;
  for (k = 0; k < hairMeshes.length; k++) {
    var hm0 = hairMeshes[k];
    if (hm0.base) hm0.mesh.material.color.copy(hm0.base).lerp(FROST_HAIR, 0.52 * cold).lerp(DENIM_HAIR, 0.78 * dn);
  }
  var useGold = goldAmt > 0.015 && (gi === 0 || gi === 1);
  if (!useGold && !hairTinted) return;    // золотой перекрас и не включался
  hairTinted = useGold;

  var mask = gi === 1 ? hairData.gmr : hairData.gml;
  var n = hairData.count;
  for (k = 0; k < n; k++) {
    var hm = hairMeshes[hairData.slot[k]];
    if (!hm) continue;
    var m = useGold ? clamp(mask[k] * goldAmt, 0, 1) : 0;
    if (m <= 0.003) {
      _hairCol.setRGB(1, 1, 1);
    } else {
      var bc = hm.mesh.material.color;
      var tone = 0.70 + 0.55 * (hairData.twist[k] / 6.283);   // разброс блеска
      _hairCol.setRGB(
        1 + m * (GOLD_HAIR.r * tone / Math.max(bc.r, 1e-3) - 1),
        1 + m * (GOLD_HAIR.g * tone / Math.max(bc.g, 1e-3) - 1),
        1 + m * (GOLD_HAIR.b * tone / Math.max(bc.b, 1e-3) - 1));
    }
    hm.mesh.setColorAt(hairData.ii[k], _hairCol);
  }
  for (k = 0; k < hairMeshes.length; k++) {
    if (hairMeshes[k].mesh.instanceColor) hairMeshes[k].mesh.instanceColor.needsUpdate = true;
  }
}

/* Лента волоса: дуга Безье, сечением служит отрезок шириной 2*R по
   локальному X; к кончику сужается до 45%. Дуга умножается на опорную длину
   класса CL — у короткого волоска и изгиб меньше. */
function hairRibbon(c, CL, R) {
  var ax = c[1][0] * CL, ay = c[1][1] * CL, az = c[1][2] * CL;
  var bx = c[2][0] * CL, by = c[2][1] * CL, bz = c[2][2] * CL;
  var N = 7, pos = [], idx = [];
  for (var s = 0; s <= N; s++) {
    var t = s / N, it = 1 - t;
    var px = 2 * it * t * ax + t * t * bx;
    var py = 2 * it * t * ay + t * t * by;
    var pz = 2 * it * t * az + t * t * bz;
    var w = R * (1 - 0.55 * t);
    pos.push(px - w, py, pz, px + w, py, pz);
  }
  for (s = 0; s < N; s++) {
    var a = s * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  var geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

function updateHair(t) {
  if (!hairMeshes) return;
  /* «Игорь»: мешок ОДЕТ в джинсовую ткань, и щетина оказывается ПОД
     тканью. Волоски поэтому не торчат сквозь джинсу, а съеживаются к
     корню по мере того, как ткань наползает; на полном дениме мешы
     волос скрываются совсем — иначе последние матрицы инстансов
     остались бы висеть в воздухе, ведь setMatrixAt в этом кадре уже
     не вызывается.
     То же право у «Ювелира»: щетина не торчит и из бриллианта, поэтому
     hdk гасится и по S.gem — волосы съеживаются к корню следом за камнем.
      И то же право у «Русского»: яички стали бутылками, кожа просела под
      стекло, и щетина не имеет права расти сквозь бутылку — её гасит
      S.vodka. */
  var hdk = 1 - clamp(S.denim + (S.gem || 0) + (S.vodka || 0), 0, 1);
  if (hdk < 0.02) {
    if (!hairHidden) {
      for (var hv = 0; hv < hairMeshes.length; hv++) hairMeshes[hv].mesh.visible = false;
      hairHidden = true;
    }
    return;
  }
  if (hairHidden) {
    for (hv = 0; hv < hairMeshes.length; hv++) hairMeshes[hv].mesh.visible = true;
    hairHidden = false;
  }
  var d = hairData, l0 = WOB.lobes[0], l1 = WOB.lobes[1], nt = WOB.net, bd = WOB.body;
  var ice = S.iceStand;
  /* холод: волосы сидят В КОЖЕ, поэтому обязаны ехать за её сжатием.
     Иначе на «сдувшемся» мешке осталась бы щетина, висящая в воздухе. */
  var coldK = S.cold;
  var ckx = 1 - COLD.kx * coldK, cky = 1 - COLD.ky * coldK, ckz = 1 - COLD.kz * coldK;
  var cwink = COLD.wrinkle * coldK;
  var doCold = coldK > 0.0005;
  /* ФОРМА СОБЫТИЯ («нИгорь» растит мешок, «Китаец» сжимает яички,
     «Русский» ведёт доли по профилю бутылки). Те же коэффициенты, что
     считает wobApply для кожи: волос сидит В коже и обязан ехать за ней,
     иначе при росте щетина повиснет внутри мешка, а при сжатии — торчит
     в воздухе. */
  var SH = shapeCalc(), evOn = SH.on;
  var evGx = SH.gx, evGy = SH.gy, evGz = SH.gz, evPiv = SH.piv, evL = SH.lobe;
  /* «Русский»: кожа доли морфится в профиль бутылки (bottleMorph, js2f) —
     корни волос идут по тому же морфу, иначе на кадрах превращения щетина
     торчит из стекла (при a > 0.98 её и так прячет гейт denim+gem+vodka) */
  var hbotA = S.vodka || 0;
  if (hbotA > 0.0005) bottleFrames(hbotA);
  /* вмятина под пальцем — та же, что в wobApply, иначе при нажатии кожа
     проминается, а основания волос остаются висеть над ней */
  var dd = DENT.t > 0 ? DENT.a * DENT.t * DENT.t : 0;
  var dox = DENT.x, doy = DENT.y, doz = DENT.z, dnx = DENT.nx, dny = DENT.ny, dnz = DENT.nz;
  /* камера в локальных координатах группы (группа не повёрнута:
     только сдвиг и равномерный масштаб — поэтому обратный переход простой) */
  var gs = group.scale.x || 1;
  _lcam.set((camera.position.x - group.position.x) / gs,
            (camera.position.y - group.position.y) / gs,
            (camera.position.z - group.position.z) / gs);
  for (var v = 0; v < hairMeshes.length; v++) hairMeshes[v].next = 0;
  for (var i = 0; i < d.count; i++) {
    /* основание волоса едет за кожей (та же линейная модель, что у мешка) */
    var o = i * 9;
    var ux = l0.x, uy = l0.y, uz = l0.z, vx2 = l1.x, vy2 = l1.y, vz2 = l1.z;
    var mx = d.m0[o] * ux + d.m0[o + 1] * uy + d.m0[o + 2] * uz +
             d.m1[o] * vx2 + d.m1[o + 1] * vy2 + d.m1[o + 2] * vz2 +
             d.wl[i] * ux + d.wr[i] * vx2 + d.wn[i] * nt.x;
    var my = d.m0[o + 3] * ux + d.m0[o + 4] * uy + d.m0[o + 5] * uz +
             d.m1[o + 3] * vx2 + d.m1[o + 4] * vy2 + d.m1[o + 5] * vz2 +
             d.wl[i] * uy + d.wr[i] * vy2 + d.wn[i] * nt.y;
    var mz = d.m0[o + 6] * ux + d.m0[o + 7] * uy + d.m0[o + 8] * uz +
             d.m1[o + 6] * vx2 + d.m1[o + 7] * vy2 + d.m1[o + 8] * vz2 +
             d.wl[i] * uz + d.wr[i] * vz2 + d.wn[i] * nt.z;
    /* ТОТ ЖЕ мягкий потолок деформации, что в wobApply: волос сидит в коже,
       и если кожа насытилась, волос не имеет права лететь дальше неё.
       Жёсткий маятник всего органа (wb) добавляем уже после потолка. */
    var hm2 = mx * mx + my * my + mz * mz;
    if (hm2 > 1e-9) {
      var hsc = SKIN_SOFT2 / Math.sqrt(SKIN_SOFT2 + hm2);
      mx *= hsc; my *= hsc; mz *= hsc;
    }
    var hwb = d.wb[i];
    mx += hwb * bd.x; my += hwb * bd.y; mz += hwb * bd.z;
    var px = d.px[i] + mx, py = d.py[i] + my, pz = d.pz[i] + mz;
    if (dd > 0) {
      var ex = px - dox, ey = py - doy, ez = pz - doz;
      var q2 = ex * ex + ey * ey + ez * ez;
      if (q2 < 0.036) {
        var ft = 1 - q2 / 0.036;
        var f = dd * ft * ft * d.wd[i];
        px -= dnx * f; py -= dny * f; pz -= dnz * f;
      }
    }
    if (doCold) {
      /* та же жёсткая дрожь, что у кожи, тот же провал основания в
         углубившуюся складку и то же сжатие к шейке */
      px += hwb * WOB.trX; py += hwb * WOB.trY; pz += hwb * WOB.trZ;
      var hwd = cwink * d.rd[i];
      px -= d.nx[i] * hwd; py -= d.ny[i] * hwd; pz -= d.nz[i] * hwd;
      px *= ckx; py = COLD.piv + (py - COLD.piv) * cky; pz *= ckz;
    }
    /* та же форма события, что в wobApply: общий множитель вокруг evPiv
       плюс своя порция сжатия для каждой доли (её вес привязки) */
    if (evOn) {
      px *= evGx; py = evPiv + (py - evPiv) * evGy; pz *= evGz;
      var hf0 = evL * d.wl[i], hf1 = evL * d.wr[i];
      if (hf0 > 0.0002) {
        px += (LOBE_C[0].x - px) * hf0; py += (LOBE_C[0].y - py) * hf0; pz += (LOBE_C[0].z - pz) * hf0;
      }
      if (hf1 > 0.0002) {
        px += (LOBE_C[1].x - px) * hf1; py += (LOBE_C[1].y - py) * hf1; pz += (LOBE_C[1].z - pz) * hf1;
      }
    }
    /* морф доли в бутылку — ОНА же формула, что в wobApply (пункт 7):
       волос сидит в коже, поэтому уходит на профиль бутылки вместе с ней */
    if (hbotA > 0.0005) {
      var hsel = d.wl[i], hii = 0;
      if (d.wr[i] > hsel) { hsel = d.wr[i]; hii = 1; }
      var hm = hbotA * smoothstep(0.34, 0.52, hsel);
      if (hm > 0.0004) {
        bottleMorph(px, py, pz, hii, hm, wobBot);
        px = wobBot[0]; py = wobBot[1]; pz = wobBot[2];
      }
    }

    /* направление: нормальная составляющая 0.72 — корешок выходит под углом,
       а дуга ленты дальше отводит волос наружу, поэтому кончик торчит над
       кожей, как на фото, и не тонет в складках */
    var sw = Math.sin(t * d.spd[i] + d.phase[i]) * 0.10;
    var aA = d.tiltA[i] + sw, aB = d.tiltB[i] + Math.cos(t * d.spd[i] * 0.8 + d.phase[i]) * 0.10;
    var nx = d.nx[i], ny = d.ny[i], nz = d.nz[i];
    var kw = 1 - 0.60 * ice;
    var vx = nx * 0.72 + (d.t1x[i] * aA + d.t2x[i] * aB) * kw;
    var vy = ny * 0.72 + (d.t1y[i] * aA + d.t2y[i] * aB) * kw;
    var vz = nz * 0.72 + (d.t1z[i] * aA + d.t2z[i] * aB) * kw;
    var L = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
    vx /= L; vy /= L; vz /= L;
    /* длинный волос провисает вниз; на холоде — дыбом */
    var droop = (0.34 * Math.pow(d.len[i] / (1.2 * CM), 2) + 0.10) * (1 - ice);
    vy -= droop;
    /* инерция кончика: кожа дёрнулась — кончик отстаёт */
    var lag = 0.075 * d.len[i];
    var svx = d.wl[i] * l0.vx + d.wr[i] * l1.vx + d.wn[i] * nt.vx + d.wb[i] * bd.vx;
    var svy = d.wl[i] * l0.vy + d.wr[i] * l1.vy + d.wn[i] * nt.vy + d.wb[i] * bd.vy;
    var svz = d.wl[i] * l0.vz + d.wr[i] * l1.vz + d.wn[i] * nt.vz + d.wb[i] * bd.vz;
    vx -= svx * lag; vy -= svy * lag; vz -= svz * lag;
    L = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
    vx /= L; vy /= L; vz /= L;
    /* ось волоса уходит в то же сжатие, что и кожа: по высоте вектор
       сплюсывается, и щетина ложится вдоль уменьшившейся доли */
    if (doCold || evOn) {
      vx *= (doCold ? ckx : 1) * evGx;
      vy *= (doCold ? cky : 1) * evGy;
      vz *= (doCold ? ckz : 1) * evGz;
      L = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
      vx /= L; vy /= L; vz /= L;
    }

    /* базис: Y — вдоль волоса, X — перпендикулярно оси волоса И лучу к
       камере (билборд вокруг оси): лента повёрнута к зрителю широкой
       стороной, поэтому толщина линии одинакова по всей длине */
    var cpx = _lcam.x - px, cpy = _lcam.y - py, cpz = _lcam.z - pz;
    var ox = vy * cpz - vz * cpy;
    var oy = vz * cpx - vx * cpz;
    var oz = vx * cpy - vy * cpx;
    var o2 = Math.sqrt(ox * ox + oy * oy + oz * oz);
    if (o2 < 1e-5) { ox = nx; oy = ny; oz = nz; } else { ox /= o2; oy /= o2; oz /= o2; }
    /* половина волосков изогнута в другую сторону — иначе все дуги
       смотрят в одну сторону и читается «расчёска» */
    if (d.twist[i] > 3.1416) { ox = -ox; oy = -oy; oz = -oz; }
    _ax.set(ox, oy, oz);
    _dirv.set(vx, vy, vz);
    _az.set(_ax.y * vz - _ax.z * vy, _ax.z * vx - _ax.x * vz, _ax.x * vy - _ax.y * vx);
    _m4.makeBasis(_ax, _dirv, _az);
    _dummy.quaternion.setFromRotationMatrix(_m4);
    /* ОТРИЦАТЕЛЬНЫЙ отступ: основание на 0.3 мм УГЛУБЛЕНО в кожу, поэтому
       волос начинается в коже, а не в воздухе над ней. На холоде (дыбом)
       кожа натянута, и основание, наоборот, чуть приподнимаем. */
    var off = -0.012 + 0.032 * ice;
    _dummy.position.set(px + vx * off, py + vy * off, pz + vz * off);
    /* hdk: чем сильнее джинса, тем короче волосок — он уходит ПО ткань */
    _dummy.scale.set(1, d.len[i] / HAIR_CLS[(d.vi[i] >> 1) & 1] * (1 + 0.30 * ice) * hdk, 1);
    _dummy.updateMatrix();
    var slot = hairMeshes[_slotOf[d.vi[i]]];
    if (slot) slot.mesh.setMatrixAt(slot.next++, _dummy.matrix);
  }
  for (v = 0; v < hairMeshes.length; v++) hairMeshes[v].mesh.instanceMatrix.needsUpdate = true;
}
var _dummy = new THREE.Object3D(), _dirv = new THREE.Vector3();
var _ax = new THREE.Vector3(), _az = new THREE.Vector3(), _m4 = new THREE.Matrix4();
var _lcam = new THREE.Vector3();
var _slotOf = [-1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1];

/* ---------------- PARTICLES ---------------- */
var P_MAX = 100;
function buildParticles() {
  var geo = new THREE.BufferGeometry();
  var arr = new Float32Array(P_MAX * 3);
  for (var i = 0; i < P_MAX; i++) { arr[i * 3] = 0; arr[i * 3 + 1] = -1000; arr[i * 3 + 2] = 0; }
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  var mat = new THREE.PointsMaterial({
    size: 0.09, map: dotTexture(), transparent: true, depthWrite: false,
    color: 0xffe4b5, opacity: 0.85, sizeAttenuation: true
  });
  particles = new THREE.Points(geo, mat);
  particles.frustumCulled = false;
  scene.add(particles);
  partData = {
    arr: arr, cur: 0,
    vx: new Float32Array(P_MAX), vy: new Float32Array(P_MAX), vz: new Float32Array(P_MAX),
    life: new Float32Array(P_MAX)
  };
}
function spawnParticles(p, count) {
  if (!particles) return;
  var pd = partData;
  for (var i = 0; i < count; i++) {
    var k = pd.cur; pd.cur = (pd.cur + 1) % P_MAX;   // ring buffer = старые сами удаляются
    pd.arr[k * 3] = p.x; pd.arr[k * 3 + 1] = p.y; pd.arr[k * 3 + 2] = p.z;
    pd.vx[k] = rand(-1.1, 1.1); pd.vy[k] = rand(0.4, 1.9); pd.vz[k] = rand(-1.1, 1.1);
    pd.life[k] = rand(0.5, 1.0);
  }
}
function updateParticles(dt) {
  var pd = partData, arr = pd.arr;
  for (var i = 0; i < P_MAX; i++) {
    if (pd.life[i] <= 0) continue;
    pd.life[i] -= dt;
    if (pd.life[i] <= 0) { arr[i * 3 + 1] = -1000; continue; }
    pd.vy[i] -= 3.6 * dt;
    arr[i * 3] += pd.vx[i] * dt;
    arr[i * 3 + 1] += pd.vy[i] * dt;
    arr[i * 3 + 2] += pd.vz[i] * dt;
  }
  particles.geometry.attributes.position.needsUpdate = true;
}

/* ---------------- ХОЛОДНЫЙ ТУМАН ----------------
   От ледяного ветра над кожей стелется сизая дымка: холодный воздух тяжелее
   тёплого и стекает вниз, поэтому туман идёт НЕ вверх, как пар от чашки, а
   книзу и в стороны. Смешивание «на сложение»: чёрный цвет частицы = пусто,
   яркий = плотный пар, так что затухание делается цветом, а не opacity
   (у PointsMaterial opacity один на всю систему). */
var M_MAX = 72;
var mist = null, mistData = null;

function puffTexture() {
  var c = document.createElement('canvas'); c.width = c.height = 64;
  var g = c.getContext('2d');
  var rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0.00, 'rgba(255,255,255,0.55)');
  rg.addColorStop(0.35, 'rgba(255,255,255,0.30)');
  rg.addColorStop(0.70, 'rgba(255,255,255,0.09)');
  rg.addColorStop(1.00, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function buildMist() {
  var geo = new THREE.BufferGeometry();
  var arr = new Float32Array(M_MAX * 3), col = new Float32Array(M_MAX * 3);
  for (var i = 0; i < M_MAX; i++) { arr[i * 3 + 1] = -1000; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; }
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  mist = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.34, map: puffTexture(), transparent: true, depthWrite: false,
    vertexColors: true, blending: THREE.AdditiveBlending,
    sizeAttenuation: true, opacity: 1.0
  }));
  mist.frustumCulled = false;
  mist.name = 'mist';
  scene.add(mist);
  mistData = {
    arr: arr, col: col, cur: 0, spawn: 0,
    vx: new Float32Array(M_MAX), vy: new Float32Array(M_MAX), vz: new Float32Array(M_MAX),
    life: new Float32Array(M_MAX), max: new Float32Array(M_MAX)
  };
}

/* Туман рождается прямо над кожей: берём случайную вершину меша (она уже
   с учётом сжатия и качания) и выносим её чуть наружу. */
var _mp = new THREE.Vector3();
function spawnMist(cold, dt) {
  if (!mist || !sacGeo) return;
  var md = mistData;
  md.spawn += dt * (2.0 + 9.0 * cold);
  var pos = sacGeo.attributes.position.array, nv = sacGeo.attributes.position.count;
  while (md.spawn >= 1) {
    md.spawn -= 1;
    var k = md.cur; md.cur = (md.cur + 1) % M_MAX;
    var vi = ((Math.random() * nv) | 0) * 3;
    _mp.set(pos[vi], pos[vi + 1], pos[vi + 2]);
    var dl = Math.sqrt(_mp.x * _mp.x + _mp.y * _mp.y + _mp.z * _mp.z) || 1;
    var off = 0.05 + Math.random() * 0.10;
    _mp.multiplyScalar(1 + off / dl);
    /* группа не повёрнута: перевод в мир = масштаб + сдвиг */
    var gs = group.scale.x || 1;
    md.arr[k * 3] = _mp.x * gs + group.position.x;
    md.arr[k * 3 + 1] = _mp.y * gs + group.position.y;
    md.arr[k * 3 + 2] = _mp.z * gs + group.position.z;
    md.vx[k] = rand(-0.10, 0.10);
    md.vy[k] = rand(-0.30, -0.05);
    md.vz[k] = rand(-0.10, 0.10);
    md.max[k] = md.life[k] = rand(1.1, 2.6);
  }
}

function updateMist(dt, cold) {
  if (!mist) return;
  var md = mistData, arr = md.arr, col = md.col;
  for (var i = 0; i < M_MAX; i++) {
    if (md.life[i] <= 0) { col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
    md.life[i] -= dt;
    if (md.life[i] <= 0) { arr[i * 3 + 1] = -1000; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
    md.vy[i] -= 0.20 * dt;                 // холодный воздух опускается
    md.vx[i] += (Math.random() - 0.5) * 0.30 * dt;
    md.vz[i] += (Math.random() - 0.5) * 0.30 * dt;
    arr[i * 3] += md.vx[i] * dt;
    arr[i * 3 + 1] += md.vy[i] * dt;
    arr[i * 3 + 2] += md.vz[i] * dt;
    var e = md.life[i] / md.max[i];
    /* огибающая: дымка нарастает и расходится; яркость привязана к холоду */
    var env = Math.sin(Math.PI * (1 - e)) * cold * 0.55;
    col[i * 3] = env * 0.60; col[i * 3 + 1] = env * 0.78; col[i * 3 + 2] = env * 1.00;
  }
  mist.geometry.attributes.position.needsUpdate = true;
  mist.geometry.attributes.color.needsUpdate = true;
}

/* ---------------- SCENE SETUP ---------------- */
function initScene() {
  scene = new THREE.Scene();
  scene.background = gradientTexture();

  camera = new THREE.PerspectiveCamera(52, W / H, 0.1, 200);
  camera.position.set(1.30, 0.58, 4.25);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.insertBefore(renderer.domElement, document.body.firstChild);

  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.08, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.85;
  controls.minDistance = 2;
  controls.maxDistance = 10;
  controls.minPolarAngle = 0.30;
  controls.maxPolarAngle = Math.PI - 0.25;
  controls.rotateSpeed = 0.85;
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };

  /* свет подобран по замерам: медиана тела на фото #a3725e (lum 127),
     диапазон ЯРКОСТИ узкий: p10 = 99, p90 = 152. Раньше почти весь свет
     был ambient (2.22 против 0.30) — из-за этого складки на теле были
     почти не видны: ambient не даёт тени в углублениях. Теперь основной
     свет направленный, ambient только поднимает общий уровень. */
  scene.add(new THREE.AmbientLight(0x9e9ea6, 2.56));

  var dir = new THREE.DirectionalLight(0xfff8f4, 0.10);
  dir.position.set(2.2, 4.2, 4.4);
  dir.castShadow = true;
  dir.shadow.mapSize.set(2048, 2048);
  dir.shadow.camera.near = 0.5;
  dir.shadow.camera.far = 22;
  dir.shadow.camera.left = -4; dir.shadow.camera.right = 4;
  dir.shadow.camera.top = 4; dir.shadow.camera.bottom = -4;
  dir.shadow.bias = -0.0006;
  dir.shadow.radius = 3;
  scene.add(dir);

  var warm = new THREE.PointLight(0xffc8a0, 0.03, 14, 2);
  warm.position.set(0.4, 0.2, 3.6);
  scene.add(warm);

  var rim = new THREE.PointLight(0x7f86a8, 0.10, 16, 2);
  rim.position.set(-2.2, -1.0, -2.8);
  scene.add(rim);

  /* Холодный свет «ветра»: выключен, пока не пришли морозы. Он и делает
   сцену холодной — кожа при этом ещё и бледнеет (updateSacColor). */
  coldLight = new THREE.PointLight(0x9ed6ff, 0.0, 18, 2);
  coldLight.position.set(-1.9, 1.3, 2.9);
  scene.add(coldLight);

  floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial({ opacity: 0.30 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -4.6 * CM;      // пол заметно ниже: мошонка висит, а не лежит
  floor.receiveShadow = true;
  scene.add(floor);

  group = new THREE.Group();
  group.position.set(0, GROUP_Y, 0);
  scene.add(group);
  /* джинсовая карта готовится сразу: событие «Игорь» может начаться через
     30 секунд, и строить текстуру в его момент — это рывок на кадр */
  var dnm = denimMaps(); DENIM_MAP = dnm.color; DENIM_BUMP = dnm.bump;
  buildSac();          // кожа = объединение ствола и двух долей, доли двигают яички
  buildGold();         // золотой слой поверх той же кожи (металл, не жёлтая краска)
  buildMaraca();       // роспись яичек «маракасы» для события «Мексиканец»
  buildSombrero();     // шляпа «мексиканца»: висит на шее, видна только во время события
  buildGem();          // бриллиантовый слой события «Ювелир» (грани — из нормалей)
  /* Костюм трёх новых событий (js2f). ПОСЛЕ buildGem: бутылкам нужно то же
     отражение окружения (GEM_ENV + PMREM), что и бриллианту. */
  buildUshanka();        // ушанка «Русского»
  buildBandana();        // бандана «нИгоря»
  buildConeHat();        // соломенная конусная шляпа «Китайца»
  buildBottles();        // яички-бутылки водки (сначала GEM_ENV из buildGem)
  buildHair();
  buildParticles();
  buildMist();
  updateSacColor();

  raycaster = new THREE.Raycaster();
  pointerNDC = new THREE.Vector2();
}
