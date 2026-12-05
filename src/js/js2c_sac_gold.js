/* js2c_sac_gold.js — цвета кожи и холод; сетка доли buildSac() (GU/GV и
   атрибуты aGold/aPaint/aPaintM/aGem/aGemId — их терять нельзя); золотой слой:
   goldMaskAt / buildGold / updateGoldMask / setGoldLook. */
var irrit, zoneL, zoneR, shade, BUMP_TEX = null, COL_TEX = null;
var rugD = null, goldL = null, goldR = null;   // глубина складки и маски золота на вершину
var BASE_SKIN = new THREE.Color(0xffffff);   // весь тон несёт колор-карта (#a3735e)
var SKIN_RED = new THREE.Color(0xd99a8c);
var SKIN_CRIMSON = new THREE.Color(0xc97d70);
var LOBE_TINT = new THREE.Color(0xf3e2d8);
var IRRIT_RED = new THREE.Color(0xcf6a58);
var COLD_SKIN = new THREE.Color(0x4d648f);   // спавшаяся кожа: серо-голубой
/* ---------------- КОЖА «нИГОРЯ» ----------------
   Тон кожи в игре несёт колор-карта (её медиана #a3735e), а вершинный цвет
   может её только ПРИТЕМНИТЬ — brighter не получится. Поэтому NEG_TINT —
   это не «цвет кожи», а желаемый результат, поделённый на медиану карты:
   вид #4a2e1e (0.29, 0.18, 0.118) делим на (0.639, 0.451, 0.369) и получаем
   (0.454, 0.399, 0.320). NEG_WORN — то же для потёртости от чесания: на
   тёмной коже чесание оставляет более светлый участок, а не багровое пятно
   (по тому же принципу, что и потёртость под джинсой). */
var NEG_TINT = new THREE.Color(0.454, 0.399, 0.320);
var NEG_WORN = new THREE.Color(0.748, 0.643, 0.515);
/* Кожа доли под бутылкой водки: доля просела ВНУТРЬ стекла, и розовая
   кожа просвечивала бы сквозь спирт. Вершинный цвет только перемножает
   карту, поэтому «спиртовой» тон — это обесцвеченная сине-серая кожа
   (0.62, 0.78, 1.0 по каналу), а не голубой: голубым он стал бы только
   при цветности больше 1, чего вершинный цвет дать не может. */
var VODKA_TINT = new THREE.Color(0.62, 0.78, 1.0);

/* ---------------- ХОЛОД -------------------------------------------------
   От холода мошонка уменьшается ВДВОЕ по объёму: cremaster тянет яички
   вверх, а dartos — гладкая мускулатура стенки мешка — укорачивает саму
   кожу. Линейно это ~16% по высоте и ~12% в ширину, то есть как раз
   ~0.42 объёма. Сжатие идёт к шейке (месту подвеса), поэтому низ уходит
   вверх сильнее всего, а шейка стоит.
   Коже, которой некуда деться, приходится собираться в складки — поэтому
   вместе с уменьшением rugae становятся глубже (rugD — насколько вершина
   сидит в складке, считано один раз при построении кожи). Плюс мелкая
   дрожь: ткань ходит туда-сюда на ~20 Гц с амплитудой в сотые доли мм. */
var COLD = {
  ky: 0.185, kx: 0.148, kz: 0.130,
  piv: 1.00,               // юнит: высота точки подвеса (шейка)
  wrinkle: 0.028,          // насколько глубже становятся складки
  trem: 0.0032, tremF: 20.5
};

/* ---------------- ФОРМА СОБЫТИЙ: «нИгорь», «Китаец», «Русский» ---------
   Три формы поверх обычной кожи, считаются ОДИН раз за кадр и уходят и в
   кожу (wobApply), и в корни волос (updateHair) — иначе волосины отстают от
   мешка: при росте они повисают внутри кожи, при сжатии торчат в воздухе.
     negGrow — «нИгорь»: весь мешок сильно больше. Рост НЕ от шейки
       (иначе низ ушёл бы к полу и мешок сел бы на тень), а от середины
       высоты GROW.piv: низ опускается на ~0.7 юнита, верх поднимается
       невелико. С запасом до пола (floor y = −4.6·CM) остаётся ~0.3
       юнита даже при качании, то есть коллизии с местом, куда падает
       тень, нет.
     chnShrink — «Китаец»: яички уменьшаются сильно. Доля тянется к своему
       центру весом той же привязки (wobWL/wobWR), что и перенос кожи за
       яичком, поэтому сжимается именно доля, а не весь мешок; плюс чуть-
       чуть подтягивается весь мешок, иначе «очень маленькие яички» внутри
       обычного мешка читаются просто как вмятины.
     vodka — «Русский»: множители здесь единицы: доля не проседает под
       стекло, а целиком уходит на профиль бутылки (bottleMorph, js2f). */
var GROW = { kx: 0.42, ky: 0.45, kz: 0.40, piv: 0.55 };   // рост «нИгоря»
var SHRINK = { lobe: 0.62, all: 0.18 };                   // сжатие «китайца»
var BOTTLE_SINK = 0.0;   // просадка не нужна: доля морфится в форму бутылки (js2f)

/* Коэффициенты формы на кадр — ОДНА формула для кожи (wobApply) и для
   корней волос (updateHair): hair и кожа обязаны ехать вместе. Доли при
   сжатии тянутся к своим центрам LOBE_C (js2a). */
var SHP = { on: false, gx: 1, gy: 1, gz: 1, piv: GROW.piv, lobe: 0 };
function shapeCalc() {
  var a = S.negGrow || 0, b = S.chnShrink || 0, c = S.vodka || 0;
  SHP.on = (a > 0.0005) || (b > 0.0005) || (c > 0.0005);
  var all = -SHRINK.all * b;
  SHP.gx = 1 + GROW.kx * a + all;
  SHP.gy = 1 + GROW.ky * a + all;
  SHP.gz = 1 + GROW.kz * a + all;
  SHP.lobe = SHRINK.lobe * b + BOTTLE_SINK * c;
  return SHP;
}

/* ---------------- ЗОЛОТОЕ ЯИЧКО -----------------------------------------
   Раньше «золото» было просто подмешиванием жёлтого в цвет вершин
   (0xffd96a). Жёлтая краска — это не золото. У золота нет
   диффузной составляющей: весь его цвет даёт зеркальный блеск, то есть
   ОТРАЖЕНИЕ окружения. Без отражений металл выглядит тёмным, а с одной
   лишь подкраской — жёлтым пластилином.
   Поэтому золото здесь — отдельный слой поверх той же кожи:
     - окружение рисуется процедурно (светлый потолок, ТЁМНЫЙ горизонт,
       узкие яркие источники): контраст светлых бликов и тёмных отражений
       и есть то, что читается как золотое покрытие; ровное светлое
       окружение заливает металл одним жёлтым тоном;
     - металл: metalness 1, roughness ~0.30 (гуляет по складкам), сверху
       тонкий лак clearcoat, эмиссия почти нулевая; цвет — реальный
       спектр золота (1.00, 0.77, 0.34);
     - bump слабее кожного, поэтому блеск ложится ПО складкам, как
       натянутая золотая плёнка, а не как плоская жёлтая клякса;
     - маска по вершинам (атрибут aGold) повторяет контур самой доли
       (goldMaskAt): плёнка закрывает яичко ЦЕЛИКОМ и сама заканчивается
       по борозде, у шейки и там, где доля уходит под второе яичко.
       Непрозрачность слоя = маска * opacity, поэтому включение
       события выглядит как нарастающее позолочивание. */
var goldMesh = null, goldMat = null, goldMask = null, GOLD_ENV = null, goldShownIdx = -1;
var GOLD_COL = new THREE.Color(1.00, 0.766, 0.336);
var GOLD_OFF = 0.0060;                       // подъём слоя над кожей, юниты
/* Край плёнки задаёт НЕ высота и не средняя плоскость, а сама доля: q —
   superellipse-радиус яичка (q=1 ровно по поверхности яичка, той же
   функцией, что строит форму). Плёнка ложится на кожу там, где под ней
   лежит доля, и гаснет, как только доля под кожей заканчивается — по
   борозде, к шейке и туда, где доля уходит под вторую. Поэтому «золотое
   яичко» накрывает яичко ЦЕЛИКОМ, а не срезается горизонтальной линией.
   q0 держим чуть меньше единицы: кожа над яичком — ЭТО и есть поверхность
   яичка (тело строится как объединение ствола и долей), то есть q на ней
   ровно 1.0. Если поставить q0 выше единицы, пол-доли окажется в мягкой
   зоне, плёнка станет полупрозрачной, и сквозь неё проступит розовая кожа
   — золото выцветает в бледно-жёлтое. Мягкая зона поэтому только снаружи
   доли: 1.00 → 1.12 это около 4..5 мм по поверхности. */
var GOLD_EDGE = { q0: 0.990, q1: 1.120 };
/* Сила отражения: [база, добавка за долю позолоты]. Держим числами, а не
   литералом в формуле, чтобы крутить яркость золота в харнессе без
   пересборки (debug-хук genvi). */
var GOLD_ENVI = [1.95, 0.55];
/* q считается по коже БЕЗ складок: иначе рельеф (±1 мм) шумит на краю
   плёнки, и граница золота выходит зубчатой. sdepth — та же глубина
   складки, что и при построении точки, поэтому pos - dir*sdepth и есть
   точка базовой (гладкой) формы. */
function goldMaskAt(x, y, z, i) {
  var e = FORM.lobes[i];
  var ry = y >= e.cy ? e.ryu : e.ry;
  var a = Math.abs(x - e.cx) / e.rx, b = Math.abs(y - e.cy) / ry, c = Math.abs(z - e.cz) / e.rz;
  var p = FORM.p;
  var q = Math.pow(Math.pow(a, p) + Math.pow(b, p) + Math.pow(c, p), 1 / p);
  return smoothstep(GOLD_EDGE.q1, GOLD_EDGE.q0, q);
}

/* ---------------- КОЖА: замкнутая поверхность-объединение ----------------
   Сетка в сферических координатах; нормали — центральными разностями. */
var GU = 200, GV = 104;
var SACG = { nu: GU, nv: GV, nrm: null };

function buildSac() {
  var nu = GU, nv = GV, n = nu * nv, i, j, k;
  var pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uvs = new Float32Array(n * 2);
  var sdepth = new Float32Array(n);          // глубина складки в точке (юниты, обычно < 0)
  var p = [0, 0, 0], pdep = [0];

  for (j = 0; j < nv; j++) {
    var vv = j / (nv - 1) * Math.PI, sv = Math.sin(vv), cv = Math.cos(vv);
    if (j === 0) sv = 0;
    if (j === nv - 1) sv = 0;
    for (i = 0; i < nu; i++) {
      var u = i / nu * Math.PI * 2;
      sacPoint(sv * Math.cos(u), cv, sv * Math.sin(u), p, pdep);
      sdepth[k = j * nu + i] = pdep[0];
      k = (j * nu + i) * 3;
      pos[k] = p[0]; pos[k + 1] = p[1]; pos[k + 2] = p[2];
      k = j * nu + i;
      uvs[k * 2] = i / nu; uvs[k * 2 + 1] = 1 - j / (nv - 1);
    }
  }

  /* Страховка: на полюсах сетки луч может не пересечь тело, и тогда в сетке
     остаются NaN/Infinity — соседние треугольники либо исчезают, либо чернеют
     (у них ломается нормаль). Такие точки берём у соседней долготы. */
  var fixedP = 0;
  for (k = 0; k < n; k++) {
    var m = k * 3;
    if (isFinite(pos[m]) && isFinite(pos[m + 1]) && isFinite(pos[m + 2])) continue;
    var s3 = (k > 0) ? m - 3 : m + 3;
    pos[m] = pos[s3]; pos[m + 1] = pos[s3 + 1]; pos[m + 2] = pos[s3 + 2];
    fixedP++;
  }
  if (fixedP) console.log('skin: ' + fixedP + ' bad grid points repaired');

  var q1 = [0, 0, 0], q2 = [0, 0, 0], q3 = [0, 0, 0], q4 = [0, 0, 0];
  function gp(ii, jj, o) {
    var a = (clamp(jj, 0, nv - 1) * nu + ((ii % nu) + nu) % nu) * 3;
    o[0] = pos[a]; o[1] = pos[a + 1]; o[2] = pos[a + 2];
  }
  for (j = 0; j < nv; j++) {
    for (i = 0; i < nu; i++) {
      gp(i + 1, j, q1); gp(i - 1, j, q2); gp(i, j + 1, q3); gp(i, j - 1, q4);
      var ux = q1[0] - q2[0], uy = q1[1] - q2[1], uz = q1[2] - q2[2];
      var vx = q3[0] - q4[0], vy = q3[1] - q4[1], vz = q3[2] - q4[2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      var L = Math.sqrt(nx * nx + ny * ny + nz * nz);
      k = (j * nu + i) * 3;
      if (L > 1e-9) {
        if (nx * pos[k] + ny * pos[k + 1] + nz * pos[k + 2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
        nrm[k] = nx / L; nrm[k + 1] = ny / L; nrm[k + 2] = nz / L;
      } else { nrm[k] = 0; nrm[k + 1] = 0; nrm[k + 2] = 0; }
    }
  }
  for (j = 0; j < nv; j++) {
    for (i = 0; i < nu; i++) {
      k = (j * nu + i) * 3;
      if (nrm[k] !== 0 || nrm[k + 1] !== 0 || nrm[k + 2] !== 0) continue;
      var jj = j === 0 ? 1 : nv - 2, ax = 0, ay = 0, az = 0;
      for (var di = -2; di <= 2; di++) {
        var b = (jj * nu + (((i + di) % nu) + nu) % nu) * 3;
        ax += nrm[b]; ay += nrm[b + 1]; az += nrm[b + 2];
      }
      var LL = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
      nrm[k] = ax / LL; nrm[k + 1] = ay / LL; nrm[k + 2] = az / LL;
    }
  }
  SACG.nrm = nrm;
  wobNrm = new Float32Array(nrm);

  /* фактические центры и направления долей — по готовой коже */
  var acc = [{ x: 0, y: 0, z: 0, n: 0 }, { x: 0, y: 0, z: 0, n: 0 }];
  for (k = 0; k < n; k++) {
    if (pos[k * 3 + 1] > -0.34) continue;
    var t = pos[k * 3] < 0 ? 0 : 1, A = acc[t];
    A.x += pos[k * 3]; A.y += pos[k * 3 + 1]; A.z += pos[k * 3 + 2]; A.n++;
  }
  for (t = 0; t < 2; t++) {
    var Ac = acc[t];
    if (!Ac.n) continue;
    LOBE_C[t].x = Ac.x / Ac.n; LOBE_C[t].y = Ac.y / Ac.n; LOBE_C[t].z = Ac.z / Ac.n;
    LOBE[t] = nrm3(LOBE_C[t].x, LOBE_C[t].y, LOBE_C[t].z);
  }

  var colors = new Float32Array(n * 3);
  irrit = new Float32Array(n);
  zoneL = new Float32Array(n);
  zoneR = new Float32Array(n);
  rugD = new Float32Array(n);
  goldL = new Float32Array(n);
  goldR = new Float32Array(n);
  /* Роспись «маракасы» (событие «Мексиканец»): у каждой доли СВОЙ узор,
     поэтому узор живёт в собственных координатах доли, а не в UV кожи (UV
     кожи перетекает через всю поверхность, и узор разъехался бы по борозде):
       aPaint.x — азимут вокруг наружной оси доли, 0..1;
       aPaint.y — «от макушки доли»: 0 на наружном полюсе доли, 1 на дальней стороне;
       aPaintM  — маска доли: роспись обрывается там же, где золотая плёнка
                  (по борозде, по шейке, у соседней доли). */
  var aPaint = new Float32Array(n * 2);
  var aPaintM = new Float32Array(n);
  /* Огранка события «Ювелир»: aGem — нормаль ГРАНИ, aGemId — её номер.
     Считаются один раз здесь, по БАЗОВОЙ форме доли (см. ниже), и больше
     не меняются: грань живёт в геометрии, а не в шейдере. */
  var aGem = new Float32Array(n * 3);
  var aGemId = new Float32Array(n);
  /* собственные реперы долей: ось — наружное направление доли, t1/t2 —
     два касательных, от них считается азимут */
  var PF = [{}, {}];
  for (var pf = 0; pf < 2; pf++) {
    var av = LOBE[pf];
    PF[pf].ax = av;
    PF[pf].t1 = nrm3(-av.z, 0, av.x);
    if (Math.abs(PF[pf].t1.x) + Math.abs(PF[pf].t1.z) < 1e-4) PF[pf].t1 = nrm3(0, 0, 1);
    PF[pf].t2 = nrm3(av.y * PF[pf].t1.z - av.z * PF[pf].t1.y,
                      av.z * PF[pf].t1.x - av.x * PF[pf].t1.z,
                      av.x * PF[pf].t1.y - av.y * PF[pf].t1.x);
  }
  shade = new Float32Array(n);
  wobWL = new Float32Array(n);
  wobWR = new Float32Array(n);
  wobWN = new Float32Array(n);
  wobWB = new Float32Array(n);
  wobBL = new Float32Array(n * 9);          // 3x3 матрица на вершину: 9 чисел, шаг 9
  wobBR = new Float32Array(n * 9);
  wobDent = new Float32Array(n);

  for (k = 0; k < n; k++) {
    var px = pos[k * 3], py = pos[k * 3 + 1], pz = pos[k * 3 + 2];
    var dl = Math.sqrt(px * px + py * py + pz * pz) || 1;
    var dir = { x: px / dl, y: py / dl, z: pz / dl };
    zoneL[k] = smoothstep(0.20, 0.86, dotLobe(dir, 0));
    zoneR[k] = smoothstep(0.20, 0.86, dotLobe(dir, 1));
    /* Насколько вершина сидит в складке: rugae даёт смещение вдоль луча,
       впадины — со знаком минус. Нужно для холода (складки становятся глубже). */
    rugD[k] = clamp(-sdepth[k] / 0.115, 0, 1);
    /* Маска золотого слоя — по самой доле (см. goldMaskAt): плёнка там, где
       под кожей лежит яичко, и нигде больше. Граница идёт по борозде, по
       шейке и там, где доля уходит под вторую — то есть яичко закрыто
       целиком, без горизонтального «обрезка» по высоте. */
    var bpx = px - dir.x * sdepth[k], bpy = py - dir.y * sdepth[k], bpz = pz - dir.z * sdepth[k];
    goldL[k] = goldMaskAt(bpx, bpy, bpz, 0);
    goldR[k] = goldMaskAt(bpx, bpy, bpz, 1);
    /* Роспись «маракасы»: берём долю, к которой вершина относится сильнее, и
       кладём её собственные координаты: азимут вокруг наружной оси доли и
       «полюсное расстояние». Обе компоненты в 0..1, поэтому одна и та же
       карта краски ложится на КАЖДУЮ долю отдельно, без шва по борозде. */
    var pl = goldL[k] >= goldR[k] ? 0 : 1;
    var pm = pl === 0 ? goldL[k] : goldR[k];
    aPaintM[k] = pm;
    /* Огранка события «Ювелир». Сетку граней кладём по КОРНЕВОЙ форме доли
       (bpx… — это поверхность БЕЗ складок) и по реперу той доли, к которой
       вершина ближе. Если считать её по фактической морщинистой нормали,
       каждая складка рвёт сетку на горсть осколков и вместо огранённого
       камня выходит обточенный. Ячейка: пояс по полярному углу от «макушки»
       доли и долото по азимуту; число долот в поясе пропорционально ширине
       пояса, поэтому грани близки к равносторонним, а у полюса их не меньше
       трёх. Все вершины одной грани получают ОДИН вектор нормали →
       площадка плоская, ребро читается как грань, а не как блик кожи. */
    var gfl = dotLobe(dir, 0) >= dotLobe(dir, 1) ? 0 : 1;
    var gFP = PF[gfl], gLC = LOBE_C[gfl];
    var gqx = bpx - gLC.x, gqy = bpy - gLC.y, gqz = bpz - gLC.z;
    var gqd = Math.sqrt(gqx * gqx + gqy * gqy + gqz * gqz) || 1;
    gqx /= gqd; gqy /= gqd; gqz /= gqd;
    var gpd = gqx * gFP.ax.x + gqy * gFP.ax.y + gqz * gFP.ax.z;
    var gp1 = gqx * gFP.t1.x + gqy * gFP.t1.y + gqz * gFP.t1.z;
    var gp2 = gqx * gFP.t2.x + gqy * gFP.t2.y + gqz * gFP.t2.z;
    var gpo = Math.acos(clamp(gpd, -1, 1));
    var gband = Math.min(GEM_LAT - 1, Math.floor(gpo * GEM_LAT / Math.PI));
    var gfw = Math.sin((gband + 0.5) * Math.PI / GEM_LAT);
    var gnc = Math.max(3, Math.floor(GEM_LON * gfw));
    var gst = 2 * Math.PI / gnc;
    var gcell = Math.floor(Math.atan2(gp2, gp1) / gst);
    var gaz = (gcell + 0.5) * gst;
    var gpq = (gband + 0.5) * Math.PI / GEM_LAT;
    var gca = Math.cos(gpq), gsa = Math.sin(gpq);
    var gcaz = Math.cos(gaz), gsaz = Math.sin(gaz);
    aGem[k * 3] = gFP.ax.x * gca + (gFP.t1.x * gcaz + gFP.t2.x * gsaz) * gsa;
    aGem[k * 3 + 1] = gFP.ax.y * gca + (gFP.t1.y * gcaz + gFP.t2.y * gsaz) * gsa;
    aGem[k * 3 + 2] = gFP.ax.z * gca + (gFP.t1.z * gcaz + gFP.t2.z * gsaz) * gsa;
    /* номер грани — только источник случайной фазы вспышки; доли разные,
       чтобы на левой и правой доле одна и та же грань не вспыхивала в такт */
    aGemId[k] = gfl * 131 + gband * 17 + gcell;
    if (pm > 0) {
      var FP = PF[pl], LC = LOBE_C[pl];
      var qx = bpx - LC.x, qy = bpy - LC.y, qz = bpz - LC.z;
      var ql = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1;
      qx /= ql; qy /= ql; qz /= ql;
      var pd = qx * FP.ax.x + qy * FP.ax.y + qz * FP.ax.z;        // косинус от оси доли
      var p1 = qx * FP.t1.x + qy * FP.t1.y + qz * FP.t1.z;
      var p2 = qx * FP.t2.x + qy * FP.t2.y + qz * FP.t2.z;
      aPaint[k * 2] = Math.atan2(p2, p1) * 0.1591549 + 0.5;       // 0..1 вокруг оси
      aPaint[k * 2 + 1] = (1 - pd) * 0.5;                         // 0 на полюсе доли
    }
    wobWeights(px, py, pz, wobWL, wobWR, wobWN, k);
    /* линейный отклик кожи на сдвиг яичка: 3x3 матрица на вершину.
       Смещение доли складывается из переноса (drag) и выдавливания наружу
       (norm) вдоль направления «от центра яичка к вершине». */
    var o = k * 9;
    for (var li = 0; li < 2; li++) {
      var e = FORM.lobes[li], ex = px - e.cx, ey = py - e.cy, ez = pz - e.cz;
      var q = Math.sqrt(ex * ex / (e.rx * e.rx) + ey * ey / (e.ry * e.ry) + ez * ez / (e.rz * e.rz));
      var w = smoothstep(1.62, 0.62, q) * (1 - 0.45 * smoothstep(0.15, 0.70, py));
      var el = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
      var gx = ex / el, gy = ey / el, gz = ez / el;
      var arr = li === 0 ? wobBL : wobBR;
      /* Выпирание держим СОПоставимым с переносом, а не втрое больше него:
         раньше drag=0.60, nrm2=1.20, и вместе с переносом (wl~1) вершина
         на «полюсе» доли уезжала на 2.2 смещения яичка. Кожа над яичком
         едет за ним примерно на 1.3 смещения — этого хватает, чтобы доля
         читалась живой, и не растягивается в блин. */
      var drag = 0.32, nrm2 = 0.70, e2 = nrm2 - drag;
      arr[o] = (drag + e2 * gx * gx) * w;
      arr[o + 1] = e2 * gx * gy * w;
      arr[o + 2] = e2 * gx * gz * w;
      arr[o + 3] = e2 * gy * gx * w;
      arr[o + 4] = (drag + e2 * gy * gy) * w;
      arr[o + 5] = e2 * gy * gz * w;
      arr[o + 6] = e2 * gz * gx * w;
      arr[o + 7] = e2 * gz * gy * w;
      arr[o + 8] = (drag + e2 * gz * gz) * w;
    }
    /* вес локальной вмятины: кожа проминается везде, кроме жёсткой шейки */
    wobDent[k] = 0.55 + 0.45 * (1 - smoothstep(0.35, 0.85, py));
    /* статичная «запечатлённая» подсветка */
    var x2 = dir.x * dir.x, sh = 1;
    sh -= 0.24 * Math.exp(-x2 / 0.026) * smoothstep(0.22, -0.34, dir.y);
    sh -= 0.30 * smoothstep(0.40, 0.80, dir.y);
    sh -= 0.12 * smoothstep(0.02, -0.95, dir.y);
    shade[k] = clamp(sh, 0.66, 1);
  }

  /* те же грабли для нормалей и для весов skins-привязки: NaN в весе
     отравил бы всю геометрию в wobApply (NaN * 0 = NaN) */
  var fixedN = 0;
  for (k = 0; k < n; k++) {
    var m4 = k * 3;
    if (isFinite(nrm[m4]) && isFinite(nrm[m4 + 1]) && isFinite(nrm[m4 + 2])) continue;
    var s4 = (k > 0) ? m4 - 3 : m4 + 3;
    nrm[m4] = nrm[s4]; nrm[m4 + 1] = nrm[s4 + 1]; nrm[m4 + 2] = nrm[s4 + 2];
    fixedN++;
  }
  var warrays = [wobWL, wobWR, wobWN, wobWB, wobDent, wobBL, wobBR, rugD, goldL, goldR, aPaint, aPaintM], fixedW = 0;
  for (var wq = 0; wq < warrays.length; wq++) {
    var A = warrays[wq];
    for (var qq = 0; qq < A.length; qq++) if (!isFinite(A[qq])) { A[qq] = 0; fixedW++; }
  }
  if (fixedN || fixedW) console.log('skin: ' + fixedN + ' bad normals, ' + fixedW + ' bad weights repaired');

  var idx = [];
  for (j = 0; j < nv - 1; j++) {
    for (i = 0; i < nu; i++) {
      var i1 = (i + 1) % nu;
      var A = j * nu + i, B = j * nu + i1, C = (j + 1) * nu + i, D = (j + 1) * nu + i1;
      idx.push(A, B, C, B, D, C);
    }
  }

  sacGeo = new THREE.BufferGeometry();
  sacGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sacGeo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  sacGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  sacGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  sacGeo.setAttribute('aGold', new THREE.BufferAttribute(new Float32Array(n), 1));
  sacGeo.setAttribute('aPaint', new THREE.BufferAttribute(aPaint, 2));
  sacGeo.setAttribute('aPaintM', new THREE.BufferAttribute(aPaintM, 1));
  /* Огранка: те же атрибуты, что и у кожи — слой «Ювелира» сидит на НЕЙ ЖЕ
     геометрии, поэтому и нормали граней лежат в этой же геометрии */
  sacGeo.setAttribute('aGem', new THREE.BufferAttribute(aGem, 3));
  sacGeo.setAttribute('aGemId', new THREE.BufferAttribute(aGemId, 1));
  sacGeo.setIndex(idx);
  wobBase = new Float32Array(pos);
  sacGeo.computeBoundingSphere();
  sacGeo.boundingSphere.radius += 0.5;

  var maps = skinMaps();
  COL_TEX = maps.color; BUMP_TEX = maps.bump;
  sacMesh = new THREE.Mesh(sacGeo, new THREE.MeshStandardMaterial({
    color: BASE_SKIN, vertexColors: true,
    map: COL_TEX,
    roughness: 0.99, metalness: 0.0,
    bumpMap: BUMP_TEX, bumpScale: 0.070,
    emissive: new THREE.Color(0x150a06), emissiveIntensity: 0.06
  }));
  sacMesh.castShadow = true; sacMesh.receiveShadow = true;
  sacMesh.name = 'sac';
  group.add(sacMesh);
}

/* ---------------- ЗОЛОТО: окружение и металлический слой ----------------
   Отраженческое окружение рисую сам, а не тащу HDR: нужен КОНТРАСТ —
   светлый потолок, ТЁМНАЯ полоса по горизонту и несколько ярких узких
   источников. Именно чередование ярких бликов и тёмных отражений читается
   как полированное покрытие; если окружение ровное и светлое, металл
   заливается одним тоном и выглядит жёлтой краской (это и была главная
   претензия к прежнему золоту). Проекция равнопромежуточная (1:2),
   верх картинки = +Y. */
function goldEnvTexture() {
  var EW = 512, EH = 256;
  var c = document.createElement('canvas'); c.width = EW; c.height = EH;
  var g = c.getContext('2d');
  var grd = g.createLinearGradient(0, 0, 0, EH);
  grd.addColorStop(0.00, '#f4f1ea');   // потолок: главный источник бликов
  grd.addColorStop(0.18, '#b0b2b6');
  grd.addColorStop(0.34, '#5d6675');
  grd.addColorStop(0.47, '#15171d');   // тёмный горизонт: он даёт глубину
  grd.addColorStop(0.58, '#191c22');   //   блику, но не должен съедать низ
  grd.addColorStop(0.72, '#5c4832');   // тёплый отсвет от пола
  grd.addColorStop(0.88, '#9c7850');   // пол под сценой светлый и тёплый:
  grd.addColorStop(1.00, '#7d5f3f');   //   иначе золото внизу коричневое
  g.fillStyle = grd; g.fillRect(0, 0, EW, EH);
  function soft(x, y, w, h, a, warm) {
    var rg = g.createRadialGradient(x, y, 0, x, y, Math.max(w, h));
    var cc = warm ? '255,232,198' : '253,254,255';
    rg.addColorStop(0.00, 'rgba(' + cc + ',' + a + ')');
    rg.addColorStop(0.45, 'rgba(' + cc + ',' + (a * 0.62) + ')');
    rg.addColorStop(1.00, 'rgba(' + cc + ',0)');
    g.fillStyle = rg;
    g.save(); g.translate(x, y); g.scale(1, h / w);
    g.beginPath(); g.arc(0, 0, w, 0, Math.PI * 2); g.fill(); g.restore();
  }
  /* Источники узкие и разные по азимуту: при вращении камеры блики бегут
     по поверхности отдельными полосами — так золото «живёт». Широкие
     пятна наоборот дают плоское жёлтое поле. */
  soft(EW * 0.22, EH * 0.11, EW * 0.11, EH * 0.10, 0.82, true);    // софтбокс сверху-слева
  soft(EW * 0.72, EH * 0.15, EW * 0.08, EH * 0.09, 0.78, false);   // узкий справа
  soft(EW * 0.05, EH * 0.34, EW * 0.07, EH * 0.12, 0.62, false);   // левый боковой
  soft(EW * 0.45, EH * 0.30, EW * 0.06, EH * 0.10, 0.55, false);   // задний
  soft(EW * 0.31, EH * 0.66, EW * 0.16, EH * 0.09, 0.40, true);    // тёплый снизу-спереди
  soft(EW * 0.80, EH * 0.82, EW * 0.20, EH * 0.12, 0.45, true);    // тёплый пол справа
  soft(EW * 0.55, EH * 0.92, EW * 0.22, EH * 0.10, 0.35, true);    // тёплый пол по центру
  var t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

function buildGold() {
  if (!sacGeo || !sacGeo.attributes.aGold) return;
  goldMask = sacGeo.attributes.aGold.array;   // тот же буфер, что в геометрии кожи
  GOLD_ENV = goldEnvTexture();
  var env = GOLD_ENV;
  try {
    /* PMREM превращает картинку окружения в пирамиду с учётом шероховатости:
       только так отражение размывается ровно настолько, насколько матовое
       золото. Без PMREM Three берёт окружение как «зеркальное», и золото
       выглядит хромом, а не золотом. */
    var pm = new THREE.PMREMGenerator(renderer);
    pm.compileEquirectangularShader();
    env = pm.fromEquirectangular(GOLD_ENV).texture;
    pm.dispose();
  } catch (e) {
    if (window.console) console.log('gold: PMREM недоступен, беру equirect напрямую');
  }
  /* Металл. Металл — это не «жёлтый + блик»: у него весь цвет даёт
     отражение, поэтому (а) тёмные места должны остаться ТЁМНЫМИ, иначе
     поверхность заливается плоским жёлтым, (б) эмиссия почти нулевая,
     (в) шероховатость слегка гуляет по складкам — золото полируют руками,
     идеально ровной плёнки не бывает. bump у золота слабее, чем у кожи:
     плёнка натянута поверх складок и сглаживает мелкое зерно, иначе
     поверхность рассыпается в мишуру, а не выглядит литой.
     clearcoat — тонкий лак поверх металла: тот самый «стеклянный»
     отблеск по краю, который отличает покрытие от куска металла. */
  var gparams = {
    color: GOLD_COL,
    metalness: 1.0,
    roughness: 0.22,
    roughnessMap: BUMP_TEX,                 // 0.22 * яркость карты = 0.13..0.22
    envMap: env,
    envMapIntensity: 1.5,
    emissive: new THREE.Color(0.052, 0.030, 0.006),   // совсем чуть-чуть,
    emissiveIntensity: 1.0,                          // чтобы тень не стала чёрной дырой
    bumpMap: BUMP_TEX, bumpScale: 0.030,
    transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
  };
  goldMat = (THREE.MeshPhysicalMaterial && THREE.MeshPhysicalMaterial.prototype &&
             'clearcoat' in new THREE.MeshPhysicalMaterial())
    ? new THREE.MeshPhysicalMaterial(gparams)
    : new THREE.MeshStandardMaterial(gparams);
  if (goldMat.clearcoat !== undefined) { goldMat.clearcoat = 0.15; goldMat.clearcoatRoughness = 0.22; }
  /* Непрозрачность слоя = маска вершины * opacity материала, а сам слой
     поднят вдоль нормали на 0.16 мм — иначе он совпадает с кожей и мигает
     из-за z-fighting. Атрибут aGold живёт в геометрии кожи, поэтому слой
     едет за кожей при качании яичек автоматически. */
  goldMat.onBeforeCompile = function (sh) {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGold;\nvarying float vGoldMask;')
      .replace('#include <begin_vertex>',
               '#include <begin_vertex>\n  transformed += normal * ' + GOLD_OFF.toFixed(4) +
               ';\n  vGoldMask = aGold;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGoldMask;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );',
               'vec4 diffuseColor = vec4( diffuse, opacity * vGoldMask );');
    /* Признаки того, что вставка состоялась: если Three когда-нибудь сменит
       текст чанка, молча «слетит» только прозрачность, и золото накроет
       весь мешок. Проверяем это прогоном tools/checks/gc_inject.js. */
    goldMat.userData.shaderFlags = {
      v: sh.vertexShader.indexOf('vGoldMask = aGold') >= 0,
      f: sh.fragmentShader.indexOf('opacity * vGoldMask') >= 0
    };
  };
  goldMesh = new THREE.Mesh(sacGeo, goldMat);
  goldMesh.castShadow = false;     // тень и так даёт кожа: слой снаружи на 0.16 мм
  goldMesh.receiveShadow = false;
  goldMesh.renderOrder = 3;
  goldMesh.visible = false;
  goldMesh.name = 'gold';
  group.add(goldMesh);
  updateGoldMask(0);
}

function updateGoldMask(gi) {
  if (!goldMask || !goldL) return;
  var src = gi === 0 ? goldL : goldR;
  for (var i = 0; i < goldMask.length; i++) goldMask[i] = src[i];
  sacGeo.attributes.aGold.needsUpdate = true;
}

/* Прозрачность золотого слоя: 0 — слоя нет, 1 — яичко полностью золотое.
   Степень 0.85 нужна, чтобы последние проценты «доходящего» покрытия не
   терялись: при линейном opacity край маски долго остаётся полупрозрачным. */
function setGoldLook(a, gi) {
  if (!goldMesh) return;
  if (gi !== goldShownIdx) {          // сменили долю — перекладываем маску
    goldShownIdx = gi;
    if (gi >= 0) updateGoldMask(gi);
  }
  var on = a > 0.004 && gi >= 0;
  if (goldMesh.visible !== on) goldMesh.visible = on;
  if (on) {
    var o = clamp(Math.pow(a, 0.85), 0, 1);
    goldMat.opacity = o;
    goldMat.envMapIntensity = GOLD_ENVI[0] + GOLD_ENVI[1] * a;
  }
}

/* ---------------- МАРАКАСЫ («Мексиканец») -------------------------------
    Яички во время «мексиканца» расписаны как маракасы: тот же приём,
    что и у золота — отдельная плёнка поверх КОЖИ, а не подмешивание цвета в
    вершины. Отличие в том, что узор свой у каждой доли: геометрия несёт
    атрибуты aPaint (азимут + полюсное расстояние внутри доли) и aPaintM
    (маска доли), поэтому rings краски ложатся концентрическими кругами на
    каждое яичко и обрываются ровно по борозде и шейке, а не текут через
    весь мешок по UV кожи.
    Краска — расписанная тыква: полосы идут вокруг оси доли, границы полос
    волнистые (роспись рукой), в полосах зигзаги, ромбы и точки — тот же
    набор, что на настоящем мексиканском маракасе. */