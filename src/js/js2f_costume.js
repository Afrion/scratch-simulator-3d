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
   поэтому её высота и масштаб едут вместе с ростом формы (shapeCalc). */
var USH_Y = 0.88, BAND_Y = 0.70, CONE_Y = 0.80;

/* ---------------- МЕХ ДЛЯ УШАНКИ ----------------
   Мех читается НЕ цветом, а направлением ворса: короткие мазки вниз, каждый
   со своим тоном. Ровная «шуба» из одного тона выглядит крашеной. */
function furTexture() {
  var SW = 1024, SH = 512;
  var c = document.createElement('canvas'); c.width = SW; c.height = SH;
  var g = c.getContext('2d');
  g.fillStyle = '#4e4034'; g.fillRect(0, 0, SW, SH);
  for (var i = 0; i < 24000; i++) {
    var x = hash1(i * 1.7) * SW, y = hash1(i * 2.9) * SH;
    var ln = 5 + hash1(i * 3.3) * 15;
    var t = hash1(i * 4.1);
    g.strokeStyle = 'rgba(' + Math.round(58 + t * 128) + ',' + Math.round(46 + t * 112) +
                    ',' + Math.round(34 + t * 92) + ',' + (0.10 + t * 0.24).toFixed(2) + ')';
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

/* Профиль тульи снят с ushanka.glb меркой, а не на глаз: 8831 вершину модели
   разложили на 16 слоёв по высоте и взяли максимальный горизонтальный радиус
   слоя. Модель НЕ грузим — геометрия своя, похожая. Масштаб 0.64 к нашим
   единицам (в glb шапка 1.33 широкая и 1.99 высокая). Тулья — тело вращения
   по этому профилю: широкая, почти цилиндрическая, с плосковатой макушкой,
   а НЕ куполом. Самое широкое место — y = -0.352, на 25% ниже центра: там
   меховой кант. Ниже канта модель сжимается по z к +0.15..0.20 — значит
   клапан отпущен ВПЕРЁД (не завязан на затылке), и боковые/задний подняты. */
var USH_PROV = [
  [0.397, -0.595], [0.431, -0.512], [0.470, -0.435], [0.488, -0.352],
  [0.487, -0.275], [0.477, -0.198], [0.468, -0.115], [0.461, -0.038],
  [0.444,  0.045], [0.427,  0.122], [0.445,  0.205], [0.443,  0.282],
  [0.445,  0.358], [0.433,  0.442], [0.401,  0.518], [0.369,  0.602],
  [0.260,  0.640], [0.000,  0.648]
];
var USH_UP = 0.125;                 // низ тульи там же, где был у старой шапки

function buildUshanka() {
  FUR_TEX = furTexture();
  var fur = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.96, metalness: 0.0,
    map: FUR_TEX, bumpMap: FUR_TEX, bumpScale: 0.022
  });
  /* лист меха на клапане виден и лицом, и изнанкой — иначе клапан исчезает
     наполовину при повороте головы */
  var pelt = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.96, metalness: 0.0, side: THREE.DoubleSide,
    map: FUR_TEX, bumpMap: FUR_TEX, bumpScale: 0.022
  });
  ushanka = new THREE.Group();
  /* Тулья — тело вращения по замеренному профилю. Радиус сверху вниз растёт
     от 0.37 до 0.49 и только у макушки загибается внутрь. */
  var pts = [];
  for (var i = 0; i < USH_PROV.length; i++) {
    pts.push(new THREE.Vector2(USH_PROV[i][0], USH_PROV[i][1] + USH_UP));
  }
  ushanka.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 48), fur));
  /* Меховой кант — валик в самом широком месте профиля (y = -0.227 после
     сдвига), снаружи 0.515: шапка читается меховой оправой, а не куполом. */
  var roll = new THREE.Mesh(new THREE.TorusGeometry(0.430, 0.085, 16, 48), fur);
  roll.rotation.x = Math.PI / 2;
  roll.position.y = -0.227;
  ushanka.add(roll);
  /* Отпущенный клапан спереди: лист меха вниз от канта, нижней кромкой
     наружу (bend < 0 у curvePlane уводит низ к +z). Держим его снаружи
     шейки мешка (её полуширина у основания шапки ~0.39), иначе клапан
     тонул бы в шейке. */
  var flap = new THREE.Mesh(curvePlane(0.700, 0.420, 10, -0.130), pelt);
  flap.position.set(0, -0.290, 0.352);
  flap.rotation.x = 0.10;
  ushanka.add(flap);
  /* Боковые уши подняты и убираются под кант: в glb они не выходят за
     силуэт тульи (x 0.42 при профиле 0.43), поэтому это валики ПОД профилем,
     а не лопухи наружу. */
  for (var s2 = -1; s2 <= 1; s2 += 2) {
    var ear = new THREE.Mesh(new THREE.SphereGeometry(0.30, 24, 16), fur);
    ear.scale.set(0.26, 0.72, 1.05);
    ear.position.set(s2 * 0.372, 0.030, 0.010);
    ear.rotation.z = s2 * 0.10;
    ushanka.add(ear);
  }
  /* Задний клапан тоже поднят: нижние слои glb по -z почти не выступают. */
  var back = new THREE.Mesh(new THREE.SphereGeometry(0.30, 24, 16), fur);
  back.scale.set(0.92, 0.46, 0.44);
  back.position.set(0, 0.060, -0.330);
  back.rotation.x = -0.16;
  ushanka.add(back);
  /* ЗВЕЗДЫ НЕТ — в glb её тоже нет; узор читается мехом, кантом и клапаном. */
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
   (ни просадки, ни морфа — BOTTLE_SINK = 0 в js2c). Вокруг каждой доли —
   бумажный пояс «ВОДКА». Он повторяет эллипс сечения доли на своей высоте и
   держится на 5.5% наружу кожи, поэтому не режет её при качании, сжатии и
   вмятине под пальцем. Пояс — не полное кольцо, а дуга 300°: разрыв смотрит
   внутрь, туда, где доли смыкаются (полное кольцо прорезало бы соседнюю долю).
   Балалайка — отдельный предмет на group: треугольная дека с розеткой, гриф,
   головка с колками, три струны. Мошонка лежит на деке, как ладонь, и
   балалайка едет за мешком теми же весами, что и одежда.
   Волосы на время события прячутся гейтом denim+gem+vodka: щетина торчала
   бы из-под бумаги. */
var labelPair = null, labelMat = null, LABEL_TEX = null;
var labelMeshes = [null, null];
var balalaika = null, WOOD_TEX = null;
var VOD_F = [{ x: 0, y: 0, z: 0, gx: 1, gz: 1 }, { x: 0, y: 0, z: 0, gx: 1, gz: 1 }];
var LAB_K = 1.055;              // бумага чуть наружу кожи (складки кожи ±0.01)
var LAB_H = 0.300;              // высота пояса
var LAB_UP = 0.100;             // пояс на самой широкой части доли
var LAB_ARC = Math.PI * 5 / 3;  // дуга пояса: 300°, разворот к другой доле
var LAB_NB = 9;                 // слоёв профиля = heightSegments + 1 у пояса
var LAB_LUT = [null, null];
var BAL_SC = 0.72;              // балалайка ~= по размеру мошонке
var BAL_X = -0.55, BAL_Y = -1.28, BAL_Z = 0.86;   // посадка: дека перед мешком
var BAL_RX = 0.18, BAL_RY = 0.00, BAL_RZ = -0.95; // дека к лицу, гриф вправо-вверх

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
    f.gx = SH.gx; f.gz = SH.gz;
  }
}

/* Бумага: три поля на дуге 300° — u = 0.2 (перед), 0.5 (наружная сторона),
   0.8 (зад). Полотно одно на обе доли: дуги закручены зеркально, и у левой
   эти поля просто идут в обратном порядке — «ВОДКА» читается спереди везде. */
function vodkaLabelTexture() {
  var LW = 1536, LH = 320;
  var c = document.createElement('canvas'); c.width = LW; c.height = LH;
  var g = c.getContext('2d');
  g.fillStyle = '#efe7d4'; g.fillRect(0, 0, LW, LH);
  /* бумага не должна быть plastic: по всему полотну зерно и пару разводов */
  for (var i = 0; i < 5200; i++) {
    var x = hash1(i * 1.7) * LW, y = hash1(i * 2.9) * LH, t = hash1(i * 3.7);
    g.fillStyle = 'rgba(' + Math.round(206 + t * 44) + ',' + Math.round(196 + t * 40) +
                  ',' + Math.round(172 + t * 38) + ',' + (0.10 + t * 0.18).toFixed(2) + ')';
    g.fillRect(x, y, 1 + t * 3, 1 + t * 2);
  }
  function panel(cx) {
    var w = 330, h = 246, x0 = cx - w / 2, y0 = (LH - h) / 2;
    g.fillStyle = '#f7f2e6'; g.fillRect(x0, y0, w, h);
    g.strokeStyle = '#8c242c'; g.lineWidth = 5;
    g.strokeRect(x0 + 10, y0 + 10, w - 20, h - 20);
    g.fillStyle = '#b0242c';
    g.fillRect(x0 + 10, y0 + 22, w - 20, 16);
    g.fillRect(x0 + 10, y0 + h - 38, w - 20, 16);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#7d1f26';
    g.font = 'bold 96px Georgia, serif';
    g.fillText('ВОДКА', cx, y0 + 100);
    g.font = 'bold 40px Georgia, serif';
    g.fillText('МОСКВА', cx, y0 + 156);
    g.font = '30px Georgia, serif';
    g.fillStyle = '#5a4a38';
    g.fillText('0,5 л  \u00b7  40%', cx, y0 + 198);
  }
  panel(LW * 0.2); panel(LW * 0.5); panel(LW * 0.8);
  var tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;      // дуга, повтора нет
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

/* Угол дуги пояса: у левой доли старт +120°, у правой −60° (зеркально), так
   что разрыв всегда смотрит на другую долю, а «ВОДКА» читается спереди. */
function labStart(i) { return i === 1 ? -Math.PI / 3 : Math.PI * 2 / 3; }

/* Профиль пояса — ЗАМЕР с базовой кожи, а не формула эллипса. Эллипс
   (rx, ry, rz) только называет долю: её настоящее сечение вокруг LOBE_C
   шире номинала на 10–30 %, и пояс по формуле то отставал от кожи на 0.20, то
   оказывался ВНУТРИ неё на верхнем крае (307 вершин торчали наружу). Здесь по
   слоям высоты ищем самый большой эллиптический радиус вершин своей доли
   (вес > 0.35) в пределах дуги, ряды сглаживаем — край не должен быть ступенькой. */
function labLut(i) {
  if (LAB_LUT[i]) return LAB_LUT[i];
  if (!wobBase || !wobWL) return null;         // пояс строят после buildSac()
  var e = FORM.lobes[i], c = LOBE_C[i], W = i ? wobWR : wobWL, P = wobBase;
  var th0 = labStart(i) * 57.29578, hy = LAB_H * 0.5, mx = [], h, k;
  for (h = 0; h < LAB_NB; h++) mx[h] = 0;
  for (k = 0, h = W.length; k < h; k++) {
    if (W[k] <= 0.35) continue;
    var dy = P[k * 3 + 1] - (c.y + LAB_UP);
    if (dy < -hy || dy > hy) continue;
    var dx = P[k * 3] - c.x, dz = P[k * 3 + 2] - c.z;
    var u = (Math.atan2(dx, dz) * 57.29578 - th0) % 360;
    if (u < 0) u += 360;
    if (u > 312) continue;                     // 300° дуги + запас на края
    var rr = Math.sqrt((dx * dx) / (e.rx * e.rx) + (dz * dz) / (e.rz * e.rz));
    var t = (dy + hy) / LAB_H * (LAB_NB - 1), k0 = t >= LAB_NB ? LAB_NB - 1 : t | 0;
    mx[k0] = Math.max(mx[k0], rr);
  }
  /* верхний/нижний слои иногда пустые (у полюса вершин нет): пустой слой
     берём у соседа, иначе сглаживание утянет соседний ряд внутрь кожи */
  for (h = 0; h < LAB_NB; h++) {
    if (mx[h] <= 0) mx[h] = Math.max(mx[h - 1] || 0, mx[h + 1] || 0);
  }
  for (h = 0; h < LAB_NB; h++) {
    var a = mx[h > 0 ? h - 1 : 0], b = mx[h], c2 = mx[h < LAB_NB - 1 ? h + 1 : h];
    mx[h] = 0.25 * a + 0.5 * b + 0.25 * c2;
  }
  for (h = 0; h < LAB_NB; h++) if (mx[h] < 0.6) mx[h] = 0.6;   // пустой слой
  LAB_LUT[i] = mx;
  return mx;
}

/* Пояс вокруг доли: цилиндр без крышек, дуга LAB_ARC, радиус по высоте —
   замерный профиль доли (labLut) с запасом LAB_K. Ровный цилиндр висел бы над
   кожей юбкой, а слишком узкий прорезал бы её на широком поясе доли. */
function labelGeo(i) {
  var geo = new THREE.CylinderGeometry(1, 1, 1, 72, LAB_NB - 1, true, labStart(i), LAB_ARC);
  var pos = geo.attributes.position, lut = labLut(i), k, hy = LAB_H * 0.5;
  for (k = 0; k < pos.count; k++) {
    var y = pos.getY(k) * LAB_H;                          // реальный край пояса
    var f = 0.9 * LAB_K;
    if (lut) {
      var t = (y + hy) / LAB_H * (LAB_NB - 1), k0 = t | 0, k1 = k0 + 1 < LAB_NB ? k0 + 1 : k0;
      f = LAB_K * (lut[k0] + (lut[k1] - lut[k0]) * (t - k0));
    }
    pos.setX(k, pos.getX(k) * f);
    pos.setZ(k, pos.getZ(k) * f);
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
    var e = FORM.lobes[i];
    var m = new THREE.Mesh(labelGeo(i), labelMat);
    m.position.set(e.cx, e.cy + LAB_UP, e.cz);
    m.scale.set(e.rx, LAB_H, e.rz);
    m.castShadow = true; m.receiveShadow = true;
    m.name = 'label' + i;
    labelPair.add(m);
    labelMeshes[i] = m;
  }
  labelPair.visible = false;
  group.add(labelPair);
}

/* a: 0..1 — насколько этикетка надета. Пояс ведёт за живым центром доли,
   масштаб — по множителям формы, те же, что у кожи. */
function setVodkaLook(a) {
  if (!labelPair) return;
  var on = a > 0.01;
  if (labelPair.visible !== on) labelPair.visible = on;
  if (!on) return;
  vodFrames();
  labelMat.opacity = clamp(Math.pow(a, 0.65), 0, 1);
  for (var i = 0; i < 2; i++) {
    var m = labelMeshes[i], f = VOD_F[i], e = FORM.lobes[i];
    m.position.set(f.x, f.y + LAB_UP, f.z);
    m.scale.set(e.rx * f.gx, LAB_H, e.rz * f.gz);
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
  balalaika.add(body);
  var inner = new THREE.Mesh(new THREE.CircleGeometry(0.150, 28), dark);
  inner.position.set(0, 0.06, -0.030);
  balalaika.add(inner);
  /* гриф, накладка и лады */
  var neck = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.98, 0.050), wood);
  neck.position.set(0, 1.17, 0.028);
  balalaika.add(neck);
  var board = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.96, 0.014), dark);
  board.position.set(0, 1.17, 0.058);
  balalaika.add(board);
  for (var fr = 0; fr < 5; fr++) {
    var fret = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.012, 0.007), metal);
    fret.position.set(0, 0.86 + fr * 0.19, 0.068);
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
