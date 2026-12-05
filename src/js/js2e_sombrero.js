/* js2e_sombrero.js — сомбреро (sombreroTexture/buildSombrero/setSombreroLook)
   и выбор цвета доли (sacSample/updateSacColor). */
var sombrero = null, sombrShown = -1, SOMBR_TEX = null;
/* профиль: 15 точек → uv.y = индекс / 14. Ниже константы зон узора
   отвечают ровно этим индексам, иначе вышивка уедет на поля. */
var SOMBR_BAND1 = [0.429, 0.607];   // idx 6..8.5 — вышитая лента у основания тульи
var SOMBR_BAND2 = [0.643, 0.821];   // idx 9..11 — вышивка по полям у тульи
var SOMBR_BAND3 = [0.857, 0.929];   // idx 12..13 — второй пояс полей
var SOMBR_RIMV = [0.955, 1.000];    // idx 13..14 — поднятый край (золотый кант)

/* Соломенная основа + вышивка. 2048 на 512: по окружности мотива в
   24 раза больше, чем по высоте пояса, иначе узор на полях смажется. */
function sombreroTexture() {
  var SW = 2048, SH = 512;
  var c = document.createElement('canvas'); c.width = SW; c.height = SH;
  var g = c.getContext('2d');
  function V(v) { return v * SH; }

  /* 1. соломка: ряды плетения идут вокруг шляпы, то есть в картинке это
     горизонтальные полосы; тон каждой полосы чуть свой — так пальмовое
     плетение читается даже издалека. Ряд частый и низкоконтрастный:
     редкие жирные полосы дают «деревянное бочко», а не шляпу. */
  g.fillStyle = '#6f4a24'; g.fillRect(0, 0, SW, SH);
  for (var y = 0; y < SH; y += 4) {
    var t = hash1(y * 3.7);
    g.fillStyle = 'rgba(' + Math.round(132 + t * 56) + ',' + Math.round(86 + t * 40) +
                  ',' + Math.round(38 + t * 24) + ',' + (0.18 + t * 0.24).toFixed(2) + ')';
    g.fillRect(0, y, SW, 2);
  }
  for (var f = 0; f < 7000; f++) {
    var fx = hash1(f * 1.7) * SW, fy = hash1(f * 2.9) * SH;
    g.fillStyle = 'rgba(40,24,10,' + (0.04 + hash1(f * 4.3) * 0.12).toFixed(3) + ')';
    g.fillRect(fx, fy, 1 + (hash1(f * 5.5) > 0.9 ? 1 : 0), 1);
  }

  /* общие мотивы: всё повторяется целое число раз по SW */
  function band(v0, v1, col) {
    g.fillStyle = col; g.fillRect(0, V(v0), SW, V(v1) - V(v0));
  }
  function goldline(v, lw) {
    g.fillStyle = 'rgba(238,196,80,0.95)'; g.fillRect(0, V(v) - lw * 0.5, SW, lw);
  }
  function zig(v0, v1, rep, col, lw) {
    g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath();
    for (var k = 0; k <= rep; k++) {
      var x = k * SW / rep, yy = (k % 2) ? V(v1) : V(v0);
      if (k === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
    }
    g.stroke();
  }
  function diamonds(v0, v1, rep, col) {
    var yc = (V(v0) + V(v1)) * 0.5, h = (V(v1) - V(v0)) * 0.5, w = SW / rep * 0.34;
    g.fillStyle = col;
    for (var k = 0; k < rep; k++) {
      var x = (k + 0.5) * SW / rep;
      g.beginPath();
      g.moveTo(x, yc - h); g.lineTo(x + w, yc); g.lineTo(x, yc + h); g.lineTo(x - w, yc);
      g.closePath(); g.fill();
    }
  }
  function scallop(v0, v1, rep, col) {
    /* «чешуя» по краю полей: полукруги, как на вышитом канте чарро */
    g.fillStyle = col;
    var r = (V(v1) - V(v0)) * 0.5, yc = (V(v0) + V(v1)) * 0.5;
    for (var k = 0; k < rep; k++) {
      g.beginPath(); g.arc((k + 0.5) * SW / rep, yc, r, 0, 6.283185); g.fill();
    }
  }

  /* 2. верхушка тульи: тёмное пятно и золотое колечко у основания */
  band(0.000, 0.055, '#6d441f');
  goldline(0.058, 4);

  /* 3. главный пояс вышивки по тулье (SOMBR_BAND1). Порядок как у настоящей
     вышивки чарро: по краям пояса — узкие зигзаги-«зубцы», в середине —
     ряды ромбов. Зигзаг НЕ должен пересекать пояс насквозь: большой
     мотив на полях из-за перспективы складывается в «солнечные лучи». */
  var b1 = SOMBR_BAND1[0], b2 = SOMBR_BAND1[1];
  band(b1, b2, '#8c2317');
  zig(b1 + 0.006, b1 + 0.024, 48, '#f0dca8', 4);
  zig(b2 - 0.024, b2 - 0.006, 48, '#f0dca8', 4);
  diamonds(b1 + 0.032, b1 + 0.076, 24, '#2b6b45');
  diamonds(b1 + 0.084, b1 + 0.128, 24, '#e8bd4a');
  diamonds(b1 + 0.136, b1 + 0.156, 48, '#e9dfc2');
  goldline(b1, 6);
  goldline(b2, 6);

  /* 4. вышивка по полям у основания тульи — то, что видно снизу лучше всего */
  var p1 = SOMBR_BAND2[0], p2 = SOMBR_BAND2[1];
  band(p1, p2, '#7c1f14');
  zig(p1 + 0.005, p1 + 0.020, 64, 'rgba(240,220,168,0.9)', 3);
  zig(p2 - 0.020, p2 - 0.005, 64, 'rgba(240,220,168,0.9)', 3);
  diamonds(p1 + 0.028, p1 + 0.078, 32, '#eab943');
  diamonds(p1 + 0.086, p1 + 0.136, 32, '#2b6b45');
  goldline(p1, 5);
  goldline(p2, 5);

  /* 5. второй пояс: зелёное поле с кремовым зигзагом */
  band(SOMBR_BAND3[0], SOMBR_BAND3[1], '#24693f');
  zig(SOMBR_BAND3[0] + 0.006, SOMBR_BAND3[1] - 0.006, 96, '#f0e2bc', 4);
  goldline(SOMBR_BAND3[0], 4);
  goldline(SOMBR_BAND3[1], 4);

  /* 6. поднятый край полей: золотой кант с красной чешуей — читается
     силуэтом на тёмном фоне и держит форму шляпы */
  band(SOMBR_RIMV[0], SOMBR_RIMV[1], '#d8a83c');
  scallop(SOMBR_RIMV[0] + 0.004, SOMBR_RIMV[1] - 0.004, 64, 'rgba(150,36,24,0.85)');

  var t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;      // вокруг оси шва нет
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function buildSombrero() {
  var pts = [
    new THREE.Vector2(0.004, 0.575), new THREE.Vector2(0.070, 0.570),
    new THREE.Vector2(0.140, 0.545), new THREE.Vector2(0.205, 0.560),
    new THREE.Vector2(0.260, 0.520), new THREE.Vector2(0.292, 0.450),
    new THREE.Vector2(0.305, 0.360), new THREE.Vector2(0.312, 0.260),
    new THREE.Vector2(0.316, 0.150), new THREE.Vector2(0.325, 0.040),
    new THREE.Vector2(0.470, -0.020), new THREE.Vector2(0.640, -0.040),
    new THREE.Vector2(0.810, -0.010), new THREE.Vector2(0.950, 0.060),
    new THREE.Vector2(1.060, 0.170)
  ];
  var geo = new THREE.LatheGeometry(pts, 64);
  SOMBR_TEX = sombreroTexture();
  var straw = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.80, metalness: 0.04, side: THREE.DoubleSide,
    map: SOMBR_TEX, bumpMap: SOMBR_TEX, bumpScale: 0.014
  });
  var hat = new THREE.Mesh(geo, straw);
  /* Шнур-кордон вокруг тульи — витая золотая «верёвка», которой обвязывают
     настоящие сомбреро, и второй, тонкий, у самого стыка полей с тульей.
     Красная «резинка» с прежней версии УБРАНА: она закрывала вышитый пояс
     тульи, и шляпа выглядела раскрашенной, а не расшитой. */
  var cord = new THREE.Mesh(
    new THREE.TorusGeometry(0.332, 0.030, 10, 60),
    new THREE.MeshStandardMaterial({ color: 0xe8bd4a, roughness: 0.42, metalness: 0.55 })
  );
  cord.rotation.x = Math.PI / 2;
  cord.position.y = 0.130;
  var cord2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.398, 0.014, 8, 56),
    new THREE.MeshStandardMaterial({ color: 0xd9a83e, roughness: 0.48, metalness: 0.5 })
  );
  cord2.rotation.x = Math.PI / 2;
  cord2.position.y = 0.012;
  var lace = new THREE.Mesh(
    new THREE.TorusGeometry(0.336, 0.018, 8, 52),
    new THREE.MeshStandardMaterial({ color: 0xf0c04a, roughness: 0.5, metalness: 0.4 })
  );
  lace.rotation.x = Math.PI / 2;
  lace.position.y = 0.455;
  /* золотой кант по краю полей — без него поля на тёмном фоне сливаются */
  var rim = new THREE.Mesh(
    new THREE.TorusGeometry(1.045, 0.020, 8, 72),
    new THREE.MeshStandardMaterial({ color: 0xe8b83c, roughness: 0.45, metalness: 0.5 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.148;
  /* узелок на макушке: у чарро-шляп верхушка собрана в складку */
  var knot = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xc79533, roughness: 0.5, metalness: 0.35 })
  );
  knot.position.y = 0.592;
  sombrero = new THREE.Group();
  sombrero.add(hat); sombrero.add(cord); sombrero.add(cord2);
  sombrero.add(lace); sombrero.add(rim); sombrero.add(knot);
  sombrero.position.set(0, 0.80, 0);
  sombrero.scale.setScalar(0.0001);
  sombrero.visible = false;
  sombrero.traverse(function (o) { if (o.isMesh) { o.castShadow = true; } });
  group.add(sombrero);
}
/* a: 0..1 появление; t: время для «пружинящего» надевания и лёгкого кивка */
function setSombreroLook(a, t) {
  if (!sombrero) return;
  var on = a > 0.01;
  if (sombrero.visible !== on) sombrero.visible = on;
  if (!on) { sombrShown = -1; return; }
  /* пружина: 0 → 1.14 → 1 (шляпа «надевается» с запасом и усаживается) */
  var s = a < 0.75 ? 1.14 * smoothstep(0, 0.75, a) : lerp(1.14, 1, smoothstep(0.75, 1, a));
  sombrero.scale.setScalar(Math.max(0.0001, s * (1 + 0.05 * Math.sin(t * 7.1) * (1 - a))));
  sombrero.rotation.z = 0.10 * Math.sin(t * 2.3) * a;
  sombrero.rotation.x = -0.07 * Math.cos(t * 1.9) * a;
  sombrero.position.y = 0.80 + 0.02 * Math.sin(t * 3.1) * a;
}

/* билинейная выборка точки кожи по ячейке сетки — волосы сидят точно на поверхности */
function sacSample(i, j, fu, fv, out) {
  var nu = GU, nv = GV;
  var i0 = ((i % nu) + nu) % nu, i1 = (i0 + 1) % nu;
  var j0 = clamp(j, 0, nv - 2), j1 = j0 + 1;
  var w00 = (1 - fu) * (1 - fv), w10 = fu * (1 - fv), w01 = (1 - fv) * fv, w11 = fu * fv;
  var a = (j0 * nu + i0) * 3, b = (j0 * nu + i1) * 3, c = (j1 * nu + i0) * 3, d = (j1 * nu + i1) * 3;
  var P = wobBase, N = SACG.nrm;
  out.p[0] = P[a] * w00 + P[b] * w10 + P[c] * w01 + P[d] * w11;
  out.p[1] = P[a + 1] * w00 + P[b + 1] * w10 + P[c + 1] * w01 + P[d + 1] * w11;
  out.p[2] = P[a + 2] * w00 + P[b + 2] * w10 + P[c + 2] * w01 + P[d + 2] * w11;
  out.n[0] = N[a] * w00 + N[b] * w10 + N[c] * w01 + N[d] * w11;
  out.n[1] = N[a + 1] * w00 + N[b + 1] * w10 + N[c + 1] * w01 + N[d + 1] * w11;
  out.n[2] = N[a + 2] * w00 + N[b + 2] * w10 + N[c + 2] * w01 + N[d + 2] * w11;
  var L = Math.sqrt(out.n[0] * out.n[0] + out.n[1] * out.n[1] + out.n[2] * out.n[2]) || 1;
  out.n[0] /= L; out.n[1] /= L; out.n[2] /= L;
  var a2 = j0 * nu + i0, b2 = j0 * nu + i1, c2 = j1 * nu + i0, d2 = j1 * nu + i1;
  out.wl = wobWL[a2] * w00 + wobWL[b2] * w10 + wobWL[c2] * w01 + wobWL[d2] * w11;
  out.wr = wobWR[a2] * w00 + wobWR[b2] * w10 + wobWR[c2] * w01 + wobWR[d2] * w11;
  out.wn = wobWN[a2] * w00 + wobWN[b2] * w10 + wobWN[c2] * w01 + wobWN[d2] * w11;
  out.wb = wobWB[a2] * w00 + wobWB[b2] * w10 + wobWB[c2] * w01 + wobWB[d2] * w11;
  /* та же линейная модель отклика, что и у кожи — волосы не отрываются */
  out.m0 = [0, 0, 0, 0, 0, 0, 0, 0, 0]; out.m1 = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (var t = 0; t < 9; t++) {
    out.m0[t] = wobBL[a2 * 9 + t] * w00 + wobBL[b2 * 9 + t] * w10 + wobBL[c2 * 9 + t] * w01 + wobBL[d2 * 9 + t] * w11;
    out.m1[t] = wobBR[a2 * 9 + t] * w00 + wobBR[b2 * 9 + t] * w10 + wobBR[c2 * 9 + t] * w01 + wobBR[d2 * 9 + t] * w11;
  }
  return out;
}

function updateSacColor() {
  var col = sacGeo.attributes.color, n = col.count;
  var s = S.score;
  var t1 = smoothstep(100, 500, s), t2 = smoothstep(500, 1600, s);
  var br = lerp(lerp(BASE_SKIN.r, SKIN_RED.r, t1 * 0.75), SKIN_CRIMSON.r, t2 * 0.65);
  var bg = lerp(lerp(BASE_SKIN.g, SKIN_RED.g, t1 * 0.75), SKIN_CRIMSON.g, t2 * 0.65);
  var bb = lerp(lerp(BASE_SKIN.b, SKIN_RED.b, t1 * 0.75), SKIN_CRIMSON.b, t2 * 0.65);
  var gold = S.goldAmount, gi = S.goldIndex;
  var cold = S.cold;
  var dn = S.denim || 0;
  var nk = S.negSkin || 0;      // «нИгорь»: тёмно-коричневая кожа
  var vk = S.vodka || 0;       // «Русский»: кожа доли спрятана внутри бутылки
  var anyIrrit = false;
  for (var i = 0; i < n; i++) {
    var r = br, g = bg, b = bb;
    var zl = zoneL[i], zr = zoneR[i], zc = zl > zr ? zl : zr;
    if (zc > 0) {
      var zk = zc * 0.22;
      r = lerp(r, LOBE_TINT.r, zk); g = lerp(g, LOBE_TINT.g, zk); b = lerp(b, LOBE_TINT.b, zk);
      /* Жёлтого подмешивания больше нет: золото — металлический слой
         (goldMesh), у которого цвет даёт отражение, а не диффузия. */
    }
    if (cold > 0.002) {
      /* На холоде сосуды сужены: кожа бледнеет и уходит в серо-голубой.
         На долях кожа тоньше всего и просвечивает меньше всего — там
         перелом цвета сильнее; в складках холод даёт дополнительные тени. */
      var ck = cold * (0.60 + 0.26 * zc);
      r = lerp(r, COLD_SKIN.r, ck); g = lerp(g, COLD_SKIN.g, ck); b = lerp(b, COLD_SKIN.b, ck);
      var fd = 1 - 0.36 * cold * rugD[i];
      r *= fd; g *= fd; b *= fd;
    }
    var ir = irrit[i];
    if (nk > 0.002) {
      /* Тёмная кожа «нИгоря»: тон целиком даёт вершинный цвет (см.
         NEG_TINT), поэтому мешок темнеет ровно во время события и
         светлеет обратно, когда оно кончилось. Розовое подкрашивание
         от чесания и холод поверх тёмной кожи не работают — их гасит
         тот же nk. */
      var nk2 = nk * 0.94;
      r = lerp(r, NEG_TINT.r, nk2); g = lerp(g, NEG_TINT.g, nk2); b = lerp(b, NEG_TINT.b, nk2);
    }
    if (ir > 0.002) {
      anyIrrit = true;
      /* Под джинсой красноты кожи не видно: там чесание оставляет светлую
         потёртость («стёртое колено»), а не багровое пятно. На тёмной
         коже «нИгоря» — тот же принцип, только потёртость коричневая. */
      var irT = dn > 0.02 ? DENIM_WORN : (nk > 0.5 ? NEG_WORN : IRRIT_RED);
      var k2 = Math.min(1, ir) * lerp(0.92, 0.58, dn);
      r = lerp(r, irT.r, k2); g = lerp(g, irT.g, k2 * 0.85); b = lerp(b, irT.b, k2 * 0.85);
    }
    /* ДЖИНСА: сам индиго-узор несёт джинсовая карта (material.map), а
       вершинный цвет обязан уйти к нейтрально-холодному: розовая кожа,
       перемноженная с индиго, дала бы грязно-фиолетовое «болото». */
    if (dn > 0.002) {
      var dk = dn * 0.88;
      r = lerp(r, DENIM_TINT.r, dk); g = lerp(g, DENIM_TINT.g, dk); b = lerp(b, DENIM_TINT.b, dk);
    }
    if (vk > 0.002) {
      /* ПОД БУТЫЛКОЙ: доля просела внутрь стекла (BOTTLE_SINK), и если
         оставить её розовой, сквозь бутылку проглядывает «мясо». Зона доли
         уходит в бледно-спиртовой тон: вершинный цвет умеет только
         притемнять карту, поэтому тон именно обесцвеченный, а не голубой. */
      var vk2 = vk * zc * 0.70;
      r = lerp(r, VODKA_TINT.r, vk2); g = lerp(g, VODKA_TINT.g, vk2); b = lerp(b, VODKA_TINT.b, vk2);
    }
    var sh = shade[i];
    col.setXYZ(i, r * sh, g * sh, b * sh);
  }
  col.needsUpdate = true;
  return anyIrrit;
}
