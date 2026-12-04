/* js2d_cover.js — слои ПОВЕРХ той же кожи: маракасы (maracaTexture/
   buildMaraca), бриллиант (buildGem/setGemLook/GEM_U), деним (denimMaps/applySkinMat). */
var maracaMesh = null, maracaMat = null, MARACA_TEX = null, MARACA_OFF = 0.0075;

function maracaTexture() {
  var MW = 1024, MH = 512;          // x — азимут, y — «от макушки доли»
  var c = document.createElement('canvas'); c.width = MW; c.height = MH;
  var g = c.getContext('2d');
  /* Полосы сверху вниз: каждая наливается от своей волнистой границы до
     низа картинки, поэтому предыдущая остаётся видна только ВЫШЕ границы. */
  var BANDS = [
    [0.000, '#f3c63c'],   // жёлтая середина — «тыковка» маракаса
    [0.115, '#1e8f4e'],   // зелёная с белым зигзагом
    [0.230, '#cf2f28'],   // красная с жёлтыми ромбами
    [0.355, '#f0e3c2'],   // кремовая с зелёными зубцами
    [0.480, '#1c5fa8'],   // синяя с белыми точками
    [0.615, '#e5791c'],   // оранжевая с тёмным зигзагом
    [0.760, '#7c1d16']    // дальняя сторона доли (её почти всегда нет в маске)
  ];
  function wavyTop(y, amp, ph) {
    g.beginPath();
    g.moveTo(0, y);
    for (var x = 0; x <= MW; x += 12) {
      g.lineTo(x, y + amp * Math.sin(ph + x * 6.283185 * 3 / MW));
    }
    g.lineTo(MW, MH); g.lineTo(0, MH); g.closePath();
  }
  for (var b = 0; b < BANDS.length; b++) {
    g.fillStyle = BANDS[b][1];
    wavyTop(BANDS[b][0] * MH, 4 + b * 1.5, b * 1.7);
    g.fill();
    /* золотая отделка по верхней границе полосы — как ободок на маракасе */
    if (b > 0) {
      g.strokeStyle = 'rgba(240,200,90,0.75)'; g.lineWidth = 3;
      g.beginPath();
      for (var x2 = 0; x2 <= MW; x2 += 12) {
        var yy = BANDS[b][0] * MH + (4 + b * 1.5) * Math.sin(b * 1.7 + x2 * 6.283185 * 3 / MW);
        if (x2 === 0) g.moveTo(x2, yy); else g.lineTo(x2, yy);
      }
      g.stroke();
    }
  }
  /* мотивы полос: всё повторяется целое число раз, чтобы шов азимута
     (u=0 и u=1 — одно и то же место на доли) не был виден */
  function zig(ya, yb, rep, color, lw) {
    g.strokeStyle = color; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath();
    for (var k = 0; k <= rep; k++) {
      var x = k * MW / rep, y = (k % 2) ? yb : ya;
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  function dots(yc, rep, r, color) {
    g.fillStyle = color;
    for (var k = 0; k < rep; k++) {
      g.beginPath(); g.arc((k + 0.5) * MW / rep, yc, r, 0, 6.283185); g.fill();
    }
  }
  function diamonds(yc, h, rep, color) {
    g.fillStyle = color;
    for (var k = 0; k < rep; k++) {
      var x = (k + 0.5) * MW / rep;
      g.beginPath();
      g.moveTo(x, yc - h); g.lineTo(x + MW / rep * 0.32, yc);
      g.lineTo(x, yc + h); g.lineTo(x - MW / rep * 0.32, yc);
      g.closePath(); g.fill();
    }
  }
  zig(0.145 * MH, 0.195 * MH, 32, 'rgba(246,240,224,0.92)', 5);
  diamonds(0.290 * MH, 0.038 * MH, 20, 'rgba(247,206,74,0.95)');
  zig(0.375 * MH, 0.430 * MH, 40, 'rgba(30,143,78,0.9)', 4);
  dots(0.545 * MH, 26, 7, 'rgba(246,240,224,0.92)');
  zig(0.640 * MH, 0.690 * MH, 24, 'rgba(92,32,14,0.85)', 5);
  dots(0.800 * MH, 18, 6, 'rgba(240,200,90,0.8)');
  /* «солнышко» на макушке доли: точка в центре и колечко точек вокруг */
  g.fillStyle = 'rgba(207,47,40,0.95)';
  g.beginPath(); g.arc(MW * 0.25, 0.045 * MH, 9, 0, 6.283185); g.fill();
  dots(0.052 * MH, 12, 5, 'rgba(207,47,40,0.85)');
  /* тыква не бывает идеально гладкой: тёмные крапинки и лёгкие разводы */
  for (var q = 0; q < 2600; q++) {
    var px = hash1(q * 1.31) * MW, py = hash1(q * 2.17) * MH;
    var al = 0.05 + hash1(q * 3.7) * 0.10;
    g.fillStyle = 'rgba(40,24,14,' + al.toFixed(3) + ')';
    g.fillRect(px, py, 1 + (hash1(q * 4.9) > 0.85 ? 1 : 0), 1);
  }
  var t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;        // азимут замкнут
  t.wrapT = THREE.ClampToEdgeWrapping;   // вдоль оси доли повтора нет
  return t;
}

function buildMaraca() {
  if (!sacGeo || !sacGeo.attributes.aPaint) return;
  MARACA_TEX = maracaTexture();
  /* краска по тыкве полуглянцевая: заметно глянцевее кожи, но не лак */
  maracaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.55, metalness: 0.0,
    map: MARACA_TEX,
    bumpMap: BUMP_TEX, bumpScale: 0.032,     // складки кожи проступают под краской
    transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });
  maracaMat.onBeforeCompile = function (sh) {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>',
               '#include <common>\nattribute vec2 aPaint;\nattribute float aPaintM;\n' +
               'varying vec2 vPaintUV;\nvarying float vPaintMask;')
      .replace('#include <begin_vertex>',
               '#include <begin_vertex>\n  transformed += normal * ' + MARACA_OFF.toFixed(4) +
               ';\n  vPaintUV = aPaint;\n  vPaintMask = aPaintM;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPaintUV;\nvarying float vPaintMask;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );',
               'vec4 diffuseColor = vec4( diffuse, opacity * vPaintMask );')
      /* карту снимаем по СВОИМ координатам доли, а не по UV кожи */
      .replace('#include <map_fragment>',
               '#ifdef USE_MAP\n  diffuseColor *= texture2D( map, vPaintUV );\n#endif');
    maracaMat.userData.shaderFlags = {
      v: sh.vertexShader.indexOf('vPaintUV = aPaint') >= 0,
      m: sh.fragmentShader.indexOf('texture2D( map, vPaintUV )') >= 0,
      a: sh.fragmentShader.indexOf('opacity * vPaintMask') >= 0
    };
  };
  maracaMesh = new THREE.Mesh(sacGeo, maracaMat);
  maracaMesh.castShadow = false; maracaMesh.receiveShadow = false;
  maracaMesh.renderOrder = 2;
  maracaMesh.visible = false;
  maracaMesh.name = 'maraca';
  group.add(maracaMesh);
}

/* a: 0..1 — насколько яички уже расписаны */
function setMaracaLook(a) {
  if (!maracaMesh) return;
  var on = a > 0.01;
  if (maracaMesh.visible !== on) maracaMesh.visible = on;
  if (on) maracaMat.opacity = clamp(Math.pow(a, 0.8), 0, 1);
}

/* ---------------- БРИЛЛИАНТ («Ювелир») --------------------------------
    «Ювелир» ПРЕВРАЩАЕТ мошонку в бриллиант, и это не подмена текстуры:
    у бриллианта своего цвета нет — весь рисунок задаёт свет на ГРАНЯХ.
    Поэтому здесь два уровня, а не картинка:
      1) ГРАНЁНАЯ НОРМАЛЬ. Поверхность остаётся той же (тот же sacGeo,
         поэтому камень едет за кожей при качании долей, сжатии от холода
         и вмятине под пальцем), но нормаль каждой вершины КВАНТУЕТСЯ по
         сетке «пояс × долото»: все вершины одной грани получают ровно
         одну и ту же нормаль, и тело становится многогранником с
         плоскими площадками и резкими рёбрами — как настоящая огранка.
         Никакой картинки-«текстуры бриллианта» в этом нет.
      2) ОТКЛИК НА СВЕТ. Камень не металл (metalness 0) и почти зеркало
         (roughness 0.03): тон он берёт из PMREM-карты окружения с узкими
         источниками, а по краю работает Френель — холодная кайма, которой
         у кожи нет вовсе.
    Поверх этого — вспышка: сила живёт в униформе uFlare, у каждой грани
    свой случайный шаг по фазе, поэтому камень «бликует иногда», а не
    светится ровно. Слой лежит над кожей (поднят по нормали на GEM_OFF и
    смещён polygonOffset), волосы под камнем прячутся — см. gate в
    updateHair (js3): щетина из бриллианта торчать не может. */
var gemMesh = null, gemMat = null, GEM_ENV = null, GEM_OFF = 0.0090;
/* Огранка: 16 «поясов» от макушки доли к её краям и до 24 долот по азимуту
   в самом широком поясе. Сетка кладётся по ДОЛЕ, а не по всей мошонке: тогда
   у каждой доли свой «камень», а по борозде идёт естественный рубчик между
   ними. Мельче — грани перестают читаться на размере объекта (≈2 см) и тело
   снова выглядит гладким; крупнее — грани-щиты, это уже надувной мяч. */
var GEM_LAT = 16, GEM_LON = 24;
/* Живые униформы шейдера: сила вспышки блика и время (по нему грани
   вспыхивают вразнобой). Меняются каждый кадр — пересборки программы нет. */
var GEM_U = { uFlare: { value: 0.0 }, uTime: { value: 0.0 } };

/* Окружение камня контрастнее золотого: тёмный горизонт широкий, источники
   узкие и разные по азимуту — тогда при повороте камеры по граням бегут
   отдельные вспышки, а не ровная белая залипуха. Тон холодный: у
   бриллианта нет своего цвета, но холодный отблеск читается как стекло. */
function gemEnvTexture() {
  var EW = 512, EH = 256;
  var c = document.createElement('canvas'); c.width = EW; c.height = EH;
  var g = c.getContext('2d');
  var grd = g.createLinearGradient(0, 0, 0, EH);
  grd.addColorStop(0.00, '#ffffff');   // потолок — главный источник вспышек
  grd.addColorStop(0.16, '#c9d8e8');
  grd.addColorStop(0.33, '#48535f');
  grd.addColorStop(0.46, '#0c0e12');   // тёмный горизонт: даёт глубину блика
  grd.addColorStop(0.62, '#11141a');
  grd.addColorStop(0.78, '#2e3a48');
  grd.addColorStop(1.00, '#4a5a6c');   // прохладный пол вместо тёплого
  g.fillStyle = grd; g.fillRect(0, 0, EW, EH);
  function hard(x, y, w, h, a) {
    var rg = g.createRadialGradient(x, y, 0, x, y, Math.max(w, h));
    rg.addColorStop(0.00, 'rgba(255,255,255,' + a + ')');
    rg.addColorStop(0.30, 'rgba(240,248,255,' + (a * 0.7) + ')');
    rg.addColorStop(1.00, 'rgba(230,242,255,0)');
    g.fillStyle = rg;
    g.save(); g.translate(x, y); g.scale(1, h / w);
    g.beginPath(); g.arc(0, 0, w, 0, Math.PI * 2); g.fill(); g.restore();
  }
  /* Узкие bright-источники: именно они дают «вспышку на грани», а не
     ровное зеркальное поле. Разные азимуты — чтобы при вращении камеры
     камень вспыхивал то с одной, то с другой стороны. */
  hard(EW * 0.12, EH * 0.09, EW * 0.055, EH * 0.055, 1.00);
  hard(EW * 0.38, EH * 0.13, EW * 0.040, EH * 0.045, 0.95);
  hard(EW * 0.63, EH * 0.07, EW * 0.048, EH * 0.050, 1.00);
  hard(EW * 0.86, EH * 0.16, EW * 0.035, EH * 0.042, 0.88);
  hard(EW * 0.03, EH * 0.36, EW * 0.045, EH * 0.075, 0.66);
  hard(EW * 0.50, EH * 0.30, EW * 0.030, EH * 0.060, 0.58);
  hard(EW * 0.74, EH * 0.72, EW * 0.090, EH * 0.060, 0.34);
  hard(EW * 0.22, EH * 0.86, EW * 0.110, EH * 0.055, 0.28);
  var t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

function buildGem() {
  if (!sacGeo) return;
  GEM_ENV = gemEnvTexture();
  var env = GEM_ENV;
  try {
    var pm = new THREE.PMREMGenerator(renderer);
    pm.compileEquirectangularShader();
    env = pm.fromEquirectangular(GEM_ENV).texture;
    pm.dispose();
  } catch (e) {
    if (window.console) console.log('gem: PMREM недоступен, беру equirect напрямую');
  }
  /* Диффуз у камня ТЁМНЫЙ. У бриллианта почти нет своего цвета: всё, что
     видит глаз, — это отражения окружения на гранях плюс Френель по краю.
     Белый диффуз (как у пластика) вместе с сильным эмбиентом сцены (2.56)
     заливал тело молочно-белым, и огранка на этом фоне не читалась вообще. */
  var gparams = {
    color: new THREE.Color(0.07, 0.10, 0.15),
    metalness: 0.0,                  // не металл: диэлектрик, зеркальный отклик
    roughness: 0.02,                 // полированное стекло
    envMap: env, envMapIntensity: 2.70,
    emissive: new THREE.Color(0.012, 0.018, 0.030),
    emissiveIntensity: 1.0,          // чтобы тёмная грань не стала чёрной дырой
    transparent: true, opacity: 0.0, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  };
  gemMat = (THREE.MeshPhysicalMaterial && THREE.MeshPhysicalMaterial.prototype &&
            'clearcoat' in new THREE.MeshPhysicalMaterial())
    ? new THREE.MeshPhysicalMaterial(gparams)
    : new THREE.MeshStandardMaterial(gparams);
  if (gemMat.clearcoat !== undefined) { gemMat.clearcoat = 0.60; gemMat.clearcoatRoughness = 0.02; }
  gemMat.onBeforeCompile = function (sh) {
    /* --- вершинная часть: грань уже посчитана в геометрии ---
       aGem — постоянная нормаль грани, которую buildSac задал по БАЗОВОЙ
       форме доли (без складок), aGemId — номер грани для случайной фазы
       вспышки. Если квантовать по фактической морщинистой нормали, каждая
       складка рвёт сетку на горсть осколков, и камень выглядит обточенным,
       а не огранённым. Нормаль прогоняем через normalMatrix — грани едут
       вместе с кожей при качании и не отстают от силуэта. */
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>',
               '#include <common>\nattribute vec3 aGem;\nattribute float aGemId;\n' +
               'varying vec3 vGemN;\nvarying float vGemId;')
      .replace('#include <begin_vertex>',
               '#include <begin_vertex>\n' +
               '  transformed += normal * ' + GEM_OFF.toFixed(4) + ';\n' +
               '  vGemN = normalize( normalMatrix * aGem );\n' +
               '  vGemId = aGemId;\n');
    /* --- фрагментная часть: грани, Френель и вспышка --- */
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>',
               '#include <common>\nvarying vec3 vGemN;\nvarying float vGemId;\n' +
               'uniform float uFlare;\nuniform float uTime;')
      .replace('#include <normal_fragment_begin>',
               '#include <normal_fragment_begin>\n  normal = normalize( vGemN ) *' +
               ' ( float( gl_FrontFacing ) * 2.0 - 1.0 );');
    /* В r128 сборка финального цвета в meshphysical_frag идёт НЕ чанком, а
       прямо в теле шейдера, поэтому якорь — тонмаппинг: вставляем перед ним
       (то есть уже ПОСЛЕ gl_FragColor = vec4(outgoingLight, …)). */
    var glow = '#include <tonemapping_fragment>';
    if (sh.fragmentShader.indexOf(glow) < 0) glow = '#include <output_fragment>';
    if (sh.fragmentShader.indexOf(glow) < 0) glow = '#include <opaque_fragment>';
    sh.fragmentShader = sh.fragmentShader.replace(glow, '\n' +
      '  float gfr = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 3.2 );\n' +
      '  float gph = fract( sin( vGemId * 12.9898 ) * 43758.5453 );\n' +
      '  float gsp = sin( uTime * 2.7 + gph * 6.28318531 ) - ( 1.0 - 0.52 * clamp( uFlare, 0.0, 1.0 ) );\n' +
      '  gsp = pow( max( gsp, 0.0 ), 4.0 ) * 3.2;\n' +
      '  gl_FragColor.rgb += vec3( 0.82, 0.92, 1.00 ) * ( gsp * 1.60 + gfr * 0.26 );\n' + glow);
    /* Признаки того, что вставки состоялись: если Three сменит текст
       чанка, молча слетит либо гранение, либо блик — ловим это в харнессе. */
    gemMat.userData.shaderFlags = {
      n: sh.vertexShader.indexOf('vGemN = normalize( normalMatrix * aGem )') >= 0,
      q: sh.vertexShader.indexOf('attribute vec3 aGem') >= 0,
      r: sh.fragmentShader.indexOf('normal = normalize( vGemN )') >= 0,
      f: sh.fragmentShader.indexOf('gsp * 1.60') >= 0,
      u: sh.fragmentShader.indexOf('uniform float uFlare') >= 0
    };
    sh.uniforms.uFlare = GEM_U.uFlare;
    sh.uniforms.uTime = GEM_U.uTime;
  };
  gemMesh = new THREE.Mesh(sacGeo, gemMat);
  gemMesh.castShadow = false;   // тень остаётся кожной: слой снаружи на ~1 мм
  gemMesh.receiveShadow = false;
  gemMesh.renderOrder = 4;
  gemMesh.visible = false;
  gemMesh.name = 'gem';
  group.add(gemMesh);
}

/* a: 0..1 — насколько мошонка уже стала бриллиантом; t — время сцены
   (по нему грани вспыхивают вразнобой). */
function setGemLook(a, t) {
  if (!gemMesh) return;
  var on = a > 0.01;
  if (gemMesh.visible !== on) gemMesh.visible = on;
  if (!on) { GEM_U.uFlare.value = 0; return; }
  /* Камень почти непрозрачен, но остаток кожи сквозь него читать можно:
     10% просвета дают глубину в складках, иначе тело выглядит белой
     пластиковой болванкой. */
  gemMat.opacity = clamp(Math.pow(a, 0.7), 0, 0.90);
  GEM_U.uFlare.value = S.gemFlare || 0;
  GEM_U.uTime.value = t || 0;
}

/* Холод меняет не только форму: кожа бледнеет, складки становятся глубже
   и резче, а сама поверхность — влажно-блестящей (сосуды спали, кожа
   «схлопнулась»). bumpScale и roughness — просто униформы, их можно
   менять каждый кадр, пересборки шейдера нет.

   ДЖИНСА (событие «Игорь») правит ТЕ ЖЕ униформы, поэтому материал
   обновляет ОДНА функция на оба состояния: если бы setColdFx и setDenimFx
   писали roughness/bumpScale по отдельности, они бы перетягивали значения
   друг у друга в зависимости от порядка вызовов в кадре. Единственная
   дорогая операция — смена map/bumpMap (пересборка шейдера), её делаем
   только на пороге 0.4, а плавность даёт перекрас вершинных цветов. */
var DENIM_MAP = null, DENIM_BUMP = null;
var SKIN_FX = { cold: 0, denim: 0 };
var DENIM_TINT = new THREE.Color(0.66, 0.72, 0.92);   // вершинный тон под джинсовой картой
var DENIM_WORN = new THREE.Color(0.86, 0.90, 1.00);   // «потёртость» вместо красноты

/* Процедурная деним-ткань: НЕ «полоски», а честное переплетение нитей.
   Основа (вертикальные нити) крашенная индиго, уток (поперечные) — суровая
   небелёная нить. Саржа 3/1: основа перекрывает три утка, на четвёртом
   переходе наружу выходит уток — из этих точек и складывается светлая
   «лесенка» под 45°, та самая ёлочка на джинсах. Каждая нить рисуется
   цилиндром (светлая середина, тёмные края), поэтому ткань читается
   объёмной, а не нарисованной; поверх — крутка нити (косые риски), слубы
   (утолщения нити), ворс и потёртости.

   Шаг нити 128 px при тайле 1024 и повторе 13x10: один тайл по периметру
   тела ≈ 0.74 см, нить ≈ 0.9 мм — как у плотной джинсы (13–14 нитей на
   дюйм). Уменьшить шаг — и ткань превратится в ровное синее месиво.
   Шаг нити: тайл 1024 px делится на 12 нитей (P ≈ 85 px), повтор 13×10.
   При тайле ≈0.5 см по поверхности это даёт ~120 нитей основы на высоту
   тела (5.5 см) — то есть нить ~0.45 мм, как у настоящей джинсы
   (13–14 нитей на дюйм). Крупнее шаг — и вместо денима получается вязаный
   свитер (это ровно то, что давал вариант с P=128); мельче — ткань
   начинает мерцать. NB кратно 4, иначе диагональ саржи не замыкается
   внутри тайла и на стыках тайлов виден ступенчатый шов.
   Та же геометрия, нарисованная в сером, уходит в bumpMap: рубчик саржи
   должен ловить свет, иначе деним станет пластиковым. */
function denimMaps() {
  var N = 1024;                        // размер тайла
  var NB = 12;                         // нитей на тайл (кратно 4 — саржа 3/1)
  var P = N / NB;                      // шаг нити (одинаков для основы и утка)
  var THR = P * 0.92;                  // ширина самой нити, остальное — щель
  var TPICK = 4;                         // саржа 3/1
  var c1 = document.createElement('canvas'); c1.width = c1.height = N;
  var c2 = document.createElement('canvas'); c2.width = c2.height = N;

  function weave(g, bump) {
    var SLIT = bump ? '#1e1e1e' : '#0d1626';        // щель между нитями (тень)
    var WMID = bump ? '#f4f4f4' : '#34527e';        // индиго: середина нити
    var WEDGE = bump ? '#4e4e4e' : '#142339';       // индиго: край нити
    var WDKM = bump ? '#d2d2d2' : '#27406a';        // тёмная нить основы
    var FMID = bump ? '#b8b8b8' : '#8c836c';        // суровая нить утка
    var FEDGE = bump ? '#2e2e2e' : '#413e34';
    /* Суровый уток в дениме — НЕ белая ленточка: он на 3/4 спрятан под
       основой и сам окрашен окуной индиго, поэтому на лице это грязно-
       кремовый штрих примерно в половину яркости основы. Подними уток до
       светлого — и ткань сразу читается вязаной, а не тканой. */

    g.fillStyle = SLIT; g.fillRect(0, 0, N, N);

    /* 1. уток: горизонтальные cylinders по всей ширине тайла */
    for (var r = 0; r < NB; r++) {
      var y0 = r * P + (P - THR) * 0.5;
      var gr = g.createLinearGradient(0, y0, 0, y0 + THR);
      gr.addColorStop(0.00, FEDGE); gr.addColorStop(0.32, FMID);
      gr.addColorStop(0.60, FMID);  gr.addColorStop(1.00, FEDGE);
      g.fillStyle = gr; g.fillRect(0, y0, N, THR);
      /* слубы: суровая нить неровная, местами толще и светлее */
      for (var s = 0; s < 3; s++) {
        var sx = hash1(r * 13.1 + s * 5.7) * N, sw = 40 + hash1(r * 3.3 + s * 1.9) * 110;
        g.fillStyle = bump ? 'rgba(255,255,255,0.10)' : 'rgba(233,227,208,0.13)';
        g.fillRect(sx, y0 + THR * 0.2, sw, THR * 0.6);
      }
    }

    /* 2. основа: вертикальные индиго-cylinders ПОВЕРХ утка — она и есть лицо
       джинсы, её нити чуть светлее и обязательно разной глубины по тону */
    for (var cc = 0; cc < NB; cc++) {
      var x0 = cc * P + (P - THR) * 0.5;
      var mid = hash1(cc * 11.7) > 0.55 ? WDKM : WMID;
      var g2 = g.createLinearGradient(x0, 0, x0 + THR, 0);
      g2.addColorStop(0.00, WEDGE); g2.addColorStop(0.33, mid);
      g2.addColorStop(0.60, mid);   g2.addColorStop(1.00, WEDGE);
      g.fillStyle = g2; g.fillRect(x0, 0, THR, N);
      /* крутка: косые риски поперёк нити — без них нить выглядит лентой */
      for (var t = 0; t < 5; t++) {
        var yy = hash1(cc * 9.1 + t * 2.37) * N;
        var up = hash1(cc * 4.4 + t) > 0.5;
        g.strokeStyle = bump ? (up ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.15)')
                             : (up ? 'rgba(150,176,216,0.16)' : 'rgba(9,17,33,0.20)');
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x0 + 3, yy); g.lineTo(x0 + THR - 3, yy + THR * 0.5);
        g.stroke();
      }
    }

    /* 3. саржа 3/1: в каждой четвёртой клетке уток выходит НАРРУЖУ. Именно
       эти squares, сдвинутые на нить в каждом ряду, и дают диагональ 45° */
    for (var r2 = 0; r2 < NB; r2++) {
      for (var c3 = 0; c3 < NB; c3++) {
        if (((c3 - r2) % TPICK + TPICK) % TPICK !== 0) continue;
        var fx = c3 * P + (P - THR) * 0.5, fy = r2 * P + (P - THR) * 0.5;
        var g3 = g.createLinearGradient(0, fy, 0, fy + THR);
        g3.addColorStop(0.00, FEDGE); g3.addColorStop(0.34, FMID);
        g3.addColorStop(0.64, FMID);  g3.addColorStop(1.00, FEDGE);
        g.fillStyle = g3; g.fillRect(fx, fy, THR, THR);
        /* тень по краям выхода: уток тоньше основы, он сидит чуть ниже */
        g.strokeStyle = bump ? 'rgba(0,0,0,0.35)' : 'rgba(8,14,28,0.30)';
        g.lineWidth = 3; g.strokeRect(fx, fy, THR, THR);
      }
    }

    /* 3b. окунаемый окрас: деним красят куском нитей, и индиго заходит и на
       уток. Без этой лессировки уток остаётся «белым пятном» и ткань
       читается связанной из двух цветов, а не окрашенной тканью. */
    g.fillStyle = bump ? 'rgba(0,0,0,0.05)' : 'rgba(26,46,84,0.17)';
    g.fillRect(0, 0, N, N);

    /* 4. потёртости: мягкие пятна, а не стёжка. Слишком частые и контрастные
       пятна на повторяющейся карте складываются в «одеяло» с ромбами */
    for (var q = 0; q < 5; q++) {
      var px = hash1(q * 7.7) * N, py = hash1(q * 11.3) * N, rr = 120 + hash1(q * 5.1) * 220;
      var rg = g.createRadialGradient(px, py, 0, px, py, rr);
      rg.addColorStop(0, bump ? 'rgba(255,255,255,0.06)' : 'rgba(168,188,220,0.10)');
      rg.addColorStop(1, bump ? 'rgba(255,255,255,0)' : 'rgba(160,182,216,0)');
      g.fillStyle = rg; g.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
    /* 5. ворс: единичные светлые и тёмные точки — ткань не «печатная» */
    for (var i = 0; i < 5200; i++) {
      var nx = hash1(i * 1.31) * N, ny = hash1(i * 2.17) * N, l = hash1(i * 3.11);
      g.fillStyle = l > 0.5
        ? (bump ? 'rgba(255,255,255,0.09)' : 'rgba(206,221,246,' + (0.03 + l * 0.10).toFixed(3) + ')')
        : (bump ? 'rgba(0,0,0,0.09)' : 'rgba(10,16,30,' + (0.03 + (1 - l) * 0.10).toFixed(3) + ')');
      g.fillRect(nx, ny, 1 + (l > 0.9 ? 1 : 0), 1);
    }
  }

  weave(c1.getContext('2d'), false);
  weave(c2.getContext('2d'), true);

  var t1 = new THREE.CanvasTexture(c1), t2 = new THREE.CanvasTexture(c2);
  /* UV кожи развёрнуты по всей поверхности (u — по периметру, v — по высоте),
     поэтому повтор крупный: иначе «ёлочка» размером с орган, а не с нитку. */
  t1.wrapS = t1.wrapT = THREE.RepeatWrapping;
  t2.wrapS = t2.wrapT = THREE.RepeatWrapping;
  t1.repeat.set(13, 10); t2.repeat.set(13, 10);
  /* нить тонкая, а смотрим мы на неё под углом: без анизотропии деним
     начинает мерцать и рассыпается в «телевизор» */
  try {
    var aniso = renderer.capabilities.getMaxAnisotropy();
    t1.anisotropy = aniso; t2.anisotropy = aniso;
  } catch (e) {}
  return { color: t1, bump: t2 };
}

function applySkinMat() {
  if (!sacMesh) return;
  var c = SKIN_FX.cold, a = SKIN_FX.denim, m = sacMesh.material;
  var useDenim = a > 0.40;
  if (useDenim !== (m.map === DENIM_MAP)) {
    m.map = useDenim ? DENIM_MAP : COL_TEX;
    m.bumpMap = useDenim ? DENIM_BUMP : BUMP_TEX;
    m.needsUpdate = true;               // смена карты = пересборка программы шейдера
  }
  var skinBump = 0.070 * (1 + 0.85 * c);
  /* Рельеф денима МЕНЬШИНА кожного: рубчик нити — доли миллиметра, а складки
     кожи — миллиметры. Задрав bumpScale до «кожного» уровня, мы получаем
     вязаный мешок вместо джинсов: тени на каждой нити начинают спорить с
     формою тела. */
  m.bumpScale = lerp(skinBump, 0.034 + 0.010 * c, a);
  m.roughness = lerp(0.99 - 0.24 * c, 0.93, a);
  /* тёплое внутреннее свечение кожи на холоде гаснет, а вместо него
     появляется холодный отблеск; джинса не светится изнутри вовсе */
  var er = lerp(0.082, 0.030, c), eg = lerp(0.039, 0.062, c), eb = lerp(0.023, 0.110, c);
  m.emissive.setRGB(lerp(er, 0.014, a), lerp(eg, 0.018, a), lerp(eb, 0.034, a));
  m.emissiveIntensity = lerp(0.06 + 0.12 * c, 0.10, a);
}
function setColdFx(c) { SKIN_FX.cold = c; applySkinMat(); }
function setDenimFx(a) { SKIN_FX.denim = a; applySkinMat(); }

/* ---------------- СОМБРЕРЕ («Мексиканец») ----------------
   Шляпа из тела вращения: профиль идёт от макушки тульи вниз, наружу и
   вверх по полям — поля подогнуты кверху, как у настоящей сомбреро.
   Сидит на «шее» (верх тела). Поля 1.06 юнита ≈ 2.8 см радиуса, то есть
   ≈5.6 см в поперечнике: вдвое шире самого органа — это БОЛЬШАЯ шляпа,
   её видно сразу, даже когда камера далеко.

   Узоры — не «красная резинка», а то, чем настоящая сомбреро мексиканца
   и отличается от панамо: широкая вышитая лента по тулье, второй пояс
   вышивки по полям у основания тульи, зигзаг-«серо» и ромбы, золотый
   кант по поднятому краю и шнур-кордон вокруг тульи. Всё это лежит на
   ОДНОЙ карте: у LatheGeometry uv.x — azimuth (0..1 вокруг оси), uv.y —
   номер точки профиля (0 макушка → 1 край полей), поэтому полосы узора
   рисуются горизонтальными полосами картинки, а мотивы повторяются
   целое число раз по ширине — шва по окружности не видно. */