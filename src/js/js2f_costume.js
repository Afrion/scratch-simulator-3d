/* js2f_costume.js — «костюм» трёх новых событий:
     «Русский»  → ушанка + яички-бутылки водки (ushanka/vodka);
     «нИгорь»   → бандана как у 2Pac (bandana);
     «Китаец»   → соломенная конусная шляпа (coneHat).
   Все предметы висят на group (как сомбреро в js2e) и надеваются пружиной:
   set*Look(a, t), где a — 0..1 «насколько надето», t — время для кивка.
   Порядок вызова в animate: после wobApply, вместе с setSombreroLook. */
var ushanka = null, FUR_TEX = null;
var bandana = null, BAND_TEX = null;
var coneHat = null, CONE_TEX = null;
var bottles = null, bottlePair = null, BOTTLE_ENV = null;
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

function buildUshanka() {
  FUR_TEX = furTexture();
  var fur = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.96, metalness: 0.0,
    map: FUR_TEX, bumpMap: FUR_TEX, bumpScale: 0.022
  });
  ushanka = new THREE.Group();
  /* тулья: верхняя половина шара, чуть вытянутая вверх */
  var crown = new THREE.Mesh(
    new THREE.SphereGeometry(0.40, 30, 18, 0, 6.283185, 0, Math.PI * 0.62), fur);
  crown.scale.set(1.0, 1.04, 0.95);
  ushanka.add(crown);
  /* меховой кант по низу — валик, к которому крепятся уши */
  var roll = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.118, 14, 44), fur);
  roll.rotation.x = Math.PI / 2;
  roll.position.y = -0.20;
  ushanka.add(roll);
  /* уши: два скруглённых клапана по бокам, свисают вниз */
  for (var s2 = -1; s2 <= 1; s2 += 2) {
    var flap = new THREE.Mesh(new THREE.SphereGeometry(0.27, 22, 14), fur);
    flap.scale.set(0.80, 1.16, 0.22);
    flap.position.set(s2 * 0.345, -0.31, 0.015);
    flap.rotation.z = s2 * 0.10;
    ushanka.add(flap);
  }
  /* передний клапан поднят вверх и завязан: так ушанка читается силуэтом
     (плоская «лопата» лежит на тулье спереди) */
  var front = new THREE.Mesh(new THREE.SphereGeometry(0.30, 22, 14), fur);
  front.scale.set(1.02, 0.24, 0.36);
  front.position.set(0, 0.14, 0.255);
  front.rotation.x = -0.62;
  ushanka.add(front);
  /* красная звезда на тулье — то, что отличает ушанку от любого другого
     зимнего головного убора */
  var star = new THREE.Shape();
  for (var k = 0; k < 10; k++) {
    var ang = -Math.PI / 2 + k * Math.PI / 5;
    var rr = (k % 2) ? 0.044 : 0.115;
    var sx = Math.cos(ang) * rr, sy = Math.sin(ang) * rr;
    if (k === 0) star.moveTo(sx, sy); else star.lineTo(sx, sy);
  }
  star.closePath();
  var starMesh = new THREE.Mesh(new THREE.ShapeGeometry(star),
    new THREE.MeshStandardMaterial({ color: 0xc0202a, roughness: 0.48, metalness: 0.25,
                                     side: THREE.DoubleSide }));
  /* центр на поверхности тульи (эллипсоид 0.40 x 0.416 x 0.38) и на 0.012
      снаружи, чтобы лучи звезды не тонули в меху: при 0.330 боковые лучи
      проваливались внутрь примерно на 0.02 */
   starMesh.position.set(0, 0.200, 0.352);
  starMesh.rotation.x = -0.34;
  ushanka.add(starMesh);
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

/* ---------------- БУТЫЛКИ ВОДКИ («Русский») ----------------
   Яички становятся бутылками: стекло, внутри — спирт с видимым уровнем,
   сверху пробка и этикетка. Это ОТДЕЛЬНАЯ геометрия на месте доли, потому
   что кожа под ней проседает (BOTTLE_SINK) и прячется внутрь стекла.
   Стекло полупрозрачное с strong clearcoat и отражением окружения:
   без отражений оно выглядит плёнкой, а не стеклом. */
var BOTTLE_PROF = [
  [0.000, -0.660], [0.205, -0.660], [0.232, -0.640], [0.240, -0.606],
  [0.240, 0.020],  [0.234, 0.110],  [0.206, 0.196], [0.146, 0.262],
  [0.100, 0.312],  [0.092, 0.420],  [0.101, 0.462], [0.104, 0.520],
  [0.098, 0.560],  [0.000, 0.566]
];
var BOTTLE_LIQ = [
  [0.000, -0.636], [0.200, -0.636], [0.224, -0.618], [0.228, -0.590],
  [0.228, 0.050],  [0.224, 0.090],  [0.160, 0.116], [0.000, 0.118]
];

function bottleLabelTexture() {
  var LW = 1024, LH = 512;
  var c = document.createElement('canvas'); c.width = LW; c.height = LH;
  var g = c.getContext('2d');
  g.fillStyle = '#f2ece0'; g.fillRect(0, 0, LW, LH);
  /* красные полосы сверху и снизу — «советская» этикетка */
  g.fillStyle = '#b0242c';
  g.fillRect(0, 0, LW, 74); g.fillRect(0, LH - 74, LW, 74);
  g.fillStyle = '#f2ece0';
  g.fillRect(0, 84, LW, 10); g.fillRect(0, LH - 94, LW, 10);
  /* рамка и надпись: крупно, чтобы читалась через стекло на общем плане */
  g.strokeStyle = '#8c242c'; g.lineWidth = 6;
  g.strokeRect(60, 120, LW - 120, LH - 240);
  g.fillStyle = '#8c242c';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 150px Georgia, serif';
  g.fillText('ВОДКА', LW * 0.5, LH * 0.42);
  g.font = 'bold 62px Georgia, serif';
  g.fillText('МОСКВА', LW * 0.5, LH * 0.62);
  g.font = '44px Georgia, serif';
  g.fillText('0,5 л', LW * 0.5, LH * 0.76);
  /* звезда в углу — тот же мотив, что на ушанке */
  g.fillStyle = '#b0242c';
  for (var s2 = 0; s2 < 2; s2++) {
    var cx = s2 ? LW - 130 : 130, cy = LH * 0.5;
    g.beginPath();
    for (var k = 0; k < 10; k++) {
      var ang = -Math.PI / 2 + k * Math.PI / 5;
      var rr = (k % 2) ? 16 : 42;
      var px = cx + Math.cos(ang) * rr, py = cy + Math.sin(ang) * rr;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill();
  }
  return new THREE.CanvasTexture(c);
}

function bottleEnv() {
  /* окружение берём то же, что у бриллианта «Ювелира»: PMREM с
    процедурной карты (GEM_ENV) — стекло обязано ловить те же блики */
  if (BOTTLE_ENV) return BOTTLE_ENV;
  var src = (typeof GEM_ENV !== 'undefined' && GEM_ENV) ? GEM_ENV : null;
  if (!src) return null;
  var env = src;
  try {
    var pm = new THREE.PMREMGenerator(renderer);
    pm.compileEquirectangularShader();
    env = pm.fromEquirectangular(src).texture;
    pm.dispose();
  } catch (e) {
    if (window.console) console.log('vodka: PMREM недоступен, беру equirect напрямую');
  }
  BOTTLE_ENV = env;
  return env;
}

function buildBottles() {
  var pts = [], i;
  for (i = 0; i < BOTTLE_PROF.length; i++) {
    pts.push(new THREE.Vector2(BOTTLE_PROF[i][0], BOTTLE_PROF[i][1]));
  }
  var lq = [];
  for (i = 0; i < BOTTLE_LIQ.length; i++) {
    lq.push(new THREE.Vector2(BOTTLE_LIQ[i][0], BOTTLE_LIQ[i][1]));
  }
  var env = bottleEnv();
  var lblTex = bottleLabelTexture();     // текстура этикетки — одна на обе бутылки
  bottles = new THREE.Group();
  bottlePair = [];
  for (var b = 0; b < 2; b++) {
    var one = new THREE.Group();
    /* спирт: закрытое тело до уровня розлива. Уровень (y ≈ +0.12) — ровно
       та линия, которая и делает «водку видно» сквозь стекло */
    var liq = new THREE.Mesh(new THREE.LatheGeometry(lq, 44),
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0.80, 0.88, 0.92), roughness: 0.06, metalness: 0.0,
        envMap: env, envMapIntensity: 1.10,
        transparent: true, opacity: 0.86, depthWrite: false
      }));
    liq.renderOrder = 5;
    one.add(liq);
    /* стекло: полупрозрачное, strong clearcoat, отражение окружения */
    var glass = new THREE.Mesh(new THREE.LatheGeometry(pts, 44),
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0.86, 0.93, 0.92), roughness: 0.05, metalness: 0.0,
        envMap: env, envMapIntensity: 2.20, clearcoat: 1.0, clearcoatRoughness: 0.04,
        transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide
      }));
    glass.renderOrder = 6;
    one.add(glass);
    /* этикетка на лицевой дуге бутылки */
    var lbl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2455, 0.2455, 0.300, 36, 1, true, -1.05, 2.10),
      new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: 0.72, metalness: 0.0, side: THREE.DoubleSide,
        map: lblTex
      }));
    lbl.position.y = -0.230;
    lbl.renderOrder = 7;
    one.add(lbl);
    /* пробка под фольгой */
    var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.104, 0.110, 24),
      new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.35, metalness: 0.65 }));
    cap.position.y = 0.520;
    one.add(cap);
    one.position.set(LOBE_C[b].x, LOBE_C[b].y, LOBE_C[b].z);
    /* видимость всей пары держит родитель bottles: невидимый Object3D в r128
       вырезает из обхода всё поддерево, поэтому дочерние группы здесь ТРОГАТЬ
       нельзя — иначе setBottleLook включает родителя, а бутылки так и не
       появятся (проверка rus_bottles_visible ловит именно это) */
    one.traverse(function (o) { if (o.isMesh) o.castShadow = !o.material.transparent; });
    bottles.add(one);
    bottlePair.push(one);
  }
  bottles.visible = false;
  group.add(bottles);
}

/* Бутылка сидит НА доле: едет за её центром с теми же весами, что кожа
   (wobApply) и волосы (updateHair), поэтому стекло не отстаёт при качании.
   Формула та же, что в wobApply: общий множитель вокруг SH.piv плюс
   притяжение к центру своей доли. */
function setBottleLook(a, t) {
  if (!bottles) return;
  var on = a > 0.01;
  if (bottles.visible !== on) bottles.visible = on;
  if (!on) return;
  var SH = shapeCalc();
  var s = a < 0.70 ? 1.10 * smoothstep(0, 0.70, a) : lerp(1.10, 1, smoothstep(0.70, 1, a));
  for (var i = 0; i < 2; i++) {
    var one = bottlePair[i], c = LOBE_C[i];
    var x = c.x * SH.gx, y = SH.piv + (c.y - SH.piv) * SH.gy, z = c.z * SH.gz;
    x += (c.x - x) * SH.lobe; y += (c.y - y) * SH.lobe; z += (c.z - z) * SH.lobe;
    var lb = WOB.lobes[i], bd = WOB.body;
    x += lb.x + 0.90 * (bd.x + WOB.trX + WOB.qX);
    y += lb.y + 0.90 * (bd.y + WOB.trY + WOB.qY);
    z += lb.z + 0.90 * (bd.z + WOB.trZ + WOB.qZ);
    one.position.set(x, y, z);
    one.scale.setScalar(Math.max(0.0001, s));
    one.rotation.z = 0.05 * Math.sin(t * 1.9 + i * 2.2) * a + (i ? -0.03 : 0.03);
    one.rotation.x = -0.04 * Math.cos(t * 1.4 + i * 1.7) * a;
  }
}
