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
var USH_Y = 0.71, BAND_Y = 0.70, CONE_Y = 0.80;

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

/* Ушанка снята меркой с ushanka_front.jpg и ushanka_side.jpg (3D-модель не
   грузим). Силуэт по front.jpg: самое широкое место 632 px, вся шапка 394 px
   высотой — то есть она в 1.6 раза ШИРЕ, чем высокая: это широкая низкая шапка
   с толстым меховым поясом, а не колпак и не ушанка с болтающимися лопухами.
   Максимум радиуса — на 31% высоты от низа (туда убраны уши), выше тулья
   сходит куполом: 0.94 → 0.78 → 0.53 от максимума. По side.jpg глубина
   739 px против 632 по ширине — сечение эллипс 1 : 1.17, голова глубже, чем
   широкая. Низ слегка подогнут (0.395 против 0.440), чтобы шапка обнимала
   шейку мешка. */
var USH_PROV = [   // [радиус, y] — нижний, меховой пояс
  [0.395, -0.300], [0.415, -0.249], [0.432, -0.197], [0.440, -0.146],
  [0.437, -0.094], [0.428, -0.043], [0.414,  0.002]
];
var USH_CROWN = [  // [радиус, y] — тканевая тулья; уходит ВНУТРЬ мехового пояса
  [0.398, -0.210], [0.404, -0.030], [0.400,  0.020], [0.380,  0.060],
  [0.335,  0.112], [0.275,  0.159], [0.200,  0.198], [0.100,  0.228],
  [0.000,  0.240]
];
var USH_Z = 1.17;                 // глубина по side.jpg
var USH_WAVE = 0.045;             // сборки меха: четыре складки по кругу

/* Тулья по профилю, с присборенным краем: ровная юбка выглядит пластмассовой,
   дают объём. θ = 0 смотрит вперёд (+z), сборки по ±x и ±z. */
function ushLathe(prov, seg, wave) {
  var pts = [], i;
  for (i = 0; i < prov.length; i++) pts.push(new THREE.Vector2(prov[i][0], prov[i][1]));
  var geo = new THREE.LatheGeometry(pts, seg);
  if (wave > 0) {
    var p = geo.attributes.position;
    for (i = 0; i < p.count; i++) {
      var x = p.getX(i), z = p.getZ(i);
      if (Math.sqrt(x * x + z * z) < 1e-5) continue;
      var k = 1 + wave * Math.cos(4 * Math.atan2(x, z));
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    geo.computeVertexNormals();
  }
  return geo;
}

function buildUshanka() {
  FUR_TEX = furTexture();
  /* Мех тёмно-коричневый, почти чёрный: тон несёт сама текстура (29..88),
     color белый — иначе шапка светлеет до рыжевато-серой, как было раньше. */
  var fur = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.97, metalness: 0.0,
    map: FUR_TEX, bumpMap: FUR_TEX, bumpScale: 0.030
  });
  /* Тулья — сукно, не мех: тот же тон, но без ворсовых мазков, иначе вся
     шапка читается одним пушистым комом и форма не читается вовсе. */
  var cloth = new THREE.MeshStandardMaterial({
    color: 0x2b1e16, roughness: 0.86, metalness: 0.0,
    bumpMap: FUR_TEX, bumpScale: 0.010
  });
  ushanka = new THREE.Group();
  var band = new THREE.Mesh(ushLathe(USH_PROV, 56, USH_WAVE), fur);
  band.scale.z = USH_Z;
  ushanka.add(band);
  var crown = new THREE.Mesh(ushLathe(USH_CROWN, 56, 0), cloth);
  crown.scale.z = USH_Z;
  ushanka.add(crown);
  /* Пуговка на макушке: на front.jpg над куполом торчит штырёк 22 px против
     632 px ширины шапки; без него купол кажется срезанным. */
  var knob = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.036, 0.050, 16), cloth);
  knob.position.y = 0.262;
  ushanka.add(knob);
  /* Лопухов и звёзд НЕТ: по фото уши убраны вверх и спрятаны в меховой пояс,
     силуэт шапки — пояс + купол, не больше. */
  ushanka.position.set(0, USH_Y, 0);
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
  var s = a < 0.75 ? 1.14 * smoothstep(0, 0.75, a) : lerp(1.14, 1, smoothstep(0.75, 1, a));
  ushanka.scale.setScalar(Math.max(0.0001, s * (1 + 0.04 * Math.sin(t * 6.4) * (1 - a))));
  ushanka.rotation.z = 0.07 * Math.sin(t * 2.1) * a;
  ushanka.rotation.x = -0.05 * Math.cos(t * 1.7) * a;
  ushanka.position.y = USH_Y + 0.02 * Math.sin(t * 3.0) * a;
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
var labelPair = null, labelMat = null, LABEL_TEX = null;
var labelMeshes = [null, null];
var balalaika = null, WOOD_TEX = null;
var VOD_F = [{ x: 0, y: 0, z: 0, gx: 1, gy: 1, gz: 1 },
             { x: 0, y: 0, z: 0, gx: 1, gy: 1, gz: 1 }];
/* Этикетка — ОДНА бумажная наклейка на каждую долю, а не пояс вокруг неё:
   лист, положенный на замер живой поверхности (stLut) с запасом ST_K. */
var ST_K = 1.045;               // бумага чуть наружу кожи (складки кожи ±0.01)
var ST_AZ = [-0.50, 0.50];      // центр наклейки: ±29° от «вперёд», зеркально
var ST_EL = 0.14;               // чуть выше экватора доли
var ST_W = 0.36;                // полуширина по азимуту (окно 41°)
var ST_H = 0.19;                // полувысота по углу места
var ST_NA = 22, ST_NE = 14;     // сетка геометрии: столбцы × ряды
var ST_LUT = [null, null];
/* Посадка балалайки: дека ПРИЖАТА к мешку на уровне его середины. Замер:
   середина мошонки y = -0.32, там же фронт поверхности доходит до z = 0.568,
   ниже он уходит назад (y -0.88 → z 0.389). Нижним краём дека стоит под
   мешком, верхним — у середины. */
var BAL_SC = 0.70;              // дека 1.2 широкая ~= мошонке
var BAL_X = 0.08, BAL_Y = -0.62, BAL_Z = 0.60;
var BAL_RX = -0.06, BAL_RY = 0.00, BAL_RZ = -0.95;  // верх деки завален к мешку

/* Живой кадр доли: те же слагаемые, что у кожи в wobApply и у корней волос в
   updateHair; множители формы даёт только shapeCalc. Без них этикетка
   отстаёт от кожи на кадрах «Китайца» и «нИгоря», если события наложатся. */
function vodFrames() {
  var SH = shapeCalc();
  for (var i = 0; i < 2; i++) {
    var c = LOBE_C[i], f = VOD_F[i], lb = WOB.lobes[i], bd = WOB.body;
    var x = c.x * SH.gx, y = SH.piv + (c.y - SH.piv) * SH.gy, z = c.z * SH.gz;
    x += (c.x - x) * SH.lobe; y += (c.y - y) * SH.lobe; z += (c.z - z) * SH.lobe;
    f.x = x + lb.x + 0.90 * (bd.x + WOB.trX + WOB.qX);
    f.y = y + lb.y + 0.90 * (bd.y + WOB.trY + WOB.qY);
    f.z = z + lb.z + 0.90 * (bd.z + WOB.trZ + WOB.qZ);
    f.gx = SH.gx; f.gy = SH.gy; f.gz = SH.gz;
  }
}

/* Бумага: ОДНА этикетка на полотно — она печатается целиком на долю. Двойная
   красная рамка, две красные полосы и три строки, как на водочной этикетке. */
function vodkaLabelTexture() {
  var LW = 768, LH = 480;                       // пропорция листа = пропорция наклейки
  var c = document.createElement('canvas'); c.width = LW; c.height = LH;
  var g = c.getContext('2d');
  g.fillStyle = '#efe7d4'; g.fillRect(0, 0, LW, LH);
  /* бумага не должна быть plastic: по всему полотну зерно и пару разводов */
  for (var i = 0; i < 4200; i++) {
    var x = hash1(i * 1.7) * LW, y = hash1(i * 2.9) * LH, t = hash1(i * 3.7);
    g.fillStyle = 'rgba(' + Math.round(206 + t * 44) + ',' + Math.round(196 + t * 40) +
                  ',' + Math.round(172 + t * 38) + ',' + (0.10 + t * 0.18).toFixed(2) + ')';
    g.fillRect(x, y, 1 + t * 3, 1 + t * 2);
  }
  function frame(inx, iny, lw, col) {
    g.strokeStyle = col; g.lineWidth = lw;
    g.strokeRect(inx, iny, LW - 2 * inx, LH - 2 * iny);
    return iny;
  }
  frame(26, 20, 7, '#8c242c');
  var y1 = frame(52, 44, 3, '#9c3038');
  var bw = LW - 104;
  g.fillStyle = '#b0242c';
  g.fillRect(52, y1 + 18, bw, 15);
  g.fillRect(52, LH - y1 - 33, bw, 15);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#7d1f26';
  g.font = 'bold 150px Georgia, serif';
  g.fillText('ВОДКА', LW / 2, LH * 0.42);
  g.font = 'bold 58px Georgia, serif';
  g.fillText('МОСКВА', LW / 2, LH * 0.605);
  g.font = '40px Georgia, serif';
  g.fillStyle = '#5a4a38';
  g.fillText('0,5 л  \u00b7  40%', LW / 2, LH * 0.775);
  var tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;      // наклейка, повтора нет
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

/* Замер поверхности доли вокруг наклейки: для каждой клетки сетки
   (азимут × угол места) — самый большой радиус живой кожи в этой клетке.
   Формула эллипса (rx, ry, rz) долю только называет: настоящее сечение вокруг
   LOBE_C шире номинала на 10–30 %, и лист по формуле то висел над кожей, то
   тонул в ней на верхнем крае. */
function stLut(i) {
  if (ST_LUT[i]) return ST_LUT[i];
  if (!wobBase || !wobWL) return null;          // Наклейку строят после buildSac()
  var c = LOBE_C[i], W = i ? wobWR : wobWL, P = wobBase;
  var cols = ST_NA + 1, rows = ST_NE + 1, n = cols * rows;
  var mx = [], k, j;
  for (j = 0; j < n; j++) mx[j] = 0;
  for (k = 0, j = W.length; k < j; k++) {
    if (W[k] <= 0.45) continue;                 // только своя доля
    var dx = P[k * 3] - c.x, dy = P[k * 3 + 1] - c.y, dz = P[k * 3 + 2] - c.z;
    var L = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (L < 1e-4) continue;
    var az = Math.atan2(dx, dz);
    var el = Math.asin(clamp(dy / L, -1, 1));
    var u = (az - ST_AZ[i] + ST_W) / (2 * ST_W);
    var v = (el - ST_EL + ST_H) / (2 * ST_H);
    if (u < -0.04 || u > 1.04 || v < -0.04 || v > 1.04) continue;
    u = clamp(u, 0, 1) * (cols - 1); v = clamp(v, 0, 1) * (rows - 1);
    var ci = u >= cols - 1 ? cols - 1 : u | 0, ri = v >= rows - 1 ? rows - 1 : v | 0;
    if (L > mx[ri * cols + ci]) mx[ri * cols + ci] = L;
  }
  /* Дырки в замере (между вершинами кожи клетки нет) заполняем соседями:
     иначе в дырку встанет фолбэк и бумага провиснет внутрь доли. */
  for (var ps = 0; ps < 4; ps++) {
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
        if (cnt > 0) mx[rr * cols + cc] = sum / cnt;
      }
    }
  }
  ST_LUT[i] = mx;
  return mx;
}

/* Наклейка: лист, положенный на замер поверхности. По каждой клетке берём
   максимум по соседним клеткам, поэтому бумага нигде не режет кожу, а ST_K
   даёт запас на складки холода. Порядок обхода даёт нормаль НАРУЖУ. */
function stickerGeo(i) {
  var lut = stLut(i), cols = ST_NA + 1, rows = ST_NE + 1;
  var geo = new THREE.PlaneGeometry(1, 1, ST_NA, ST_NE);
  var pos = geo.attributes.position, uvA = geo.attributes.uv, k;
  for (k = 0; k < pos.count; k++) {
    var u = uvA.getX(k), v = uvA.getY(k);
    var az = ST_AZ[i] + (u - 0.5) * 2 * ST_W;
    var el = ST_EL + (v - 0.5) * 2 * ST_H;
    var r = 0.42;                                  // фолбэк, если замера нет
    if (lut) {
      var c0 = (u * (cols - 1)) | 0, r0 = (v * (rows - 1)) | 0;
      var ci0 = c0 > 0 ? c0 - 1 : 0, ci1 = c0 + 1 < cols ? c0 + 1 : cols - 1;
      var ri0 = r0 > 0 ? r0 - 1 : 0, ri1 = r0 + 1 < rows ? r0 + 1 : rows - 1;
      for (var rr = ri0; rr <= ri1; rr++) {
        for (var cc = ci0; cc <= ci1; cc++) {
          if (lut[rr * cols + cc] > r) r = lut[rr * cols + cc];
        }
      }
      r *= ST_K;
    }
    var ce = Math.cos(el), se = Math.sin(el);
    pos.setXYZ(k, r * ce * Math.sin(az), r * se, r * ce * Math.cos(az));
  }
  geo.computeVertexNormals();
  return geo;
}

function buildVodkaLabels() {
  LABEL_TEX = vodkaLabelTexture();
  labelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.74, metalness: 0.0,
    map: LABEL_TEX, bumpMap: LABEL_TEX, bumpScale: 0.006,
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
