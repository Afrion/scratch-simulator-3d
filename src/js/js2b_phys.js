/* js2b_phys.js — ФИЗИКА: WOB и TEST (тела долек, НЕ тесты), канатик,
   волна оболочки, маятник, wobStep/wobApply, пределы T_LIM/NET_LIM/BODY_LIM. */
/* =====================================================================
   ФИЗИКА: два ЯИЧКА внутри мешка + ВСЯ МОШОНКА как маятник.
    Каждое яичко — твёрдое тело (центр + скорость), подвешенное на
    «семенном канатике» (пружина к точке крепления сверху), с гравитацией,
    демпфированием, ограничением длины канатика и столкновением между
    собой. Кожоная оболочка имеет свою волну (net), а ВЕСЬ орган слегка
    раскачивается как единое целое (body) — вес вершины зависит от
    расстояния до точки крепления, то есть это настоящий маятник:
    низ гуляет на всю амплитуду, шейка почти стоит.
    Кожа не «качается сама по себе»: она следует за яичками через
    запечённые веса (translate + bulge), поэтому доля реально едет за
    яичком, а при нажатии пальцем кожа вминается локально.
    Смещение яичка u = c - c0 записывается в WOB.lobes[i] — им же
    пользуются волосы и тонировка. */
var WOB = {
  lobes: [{ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }],
  net: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 },
  body: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 },
  trX: 0, trY: 0, trZ: 0,          // дрожь от холода (жёсткий сдвиг всего мешка)
  qX: 0, qY: 0, qZ: 0,            // тряска всего мешка при землетрясении (тоже жёсткая)
  amp: 0, norm: true
};
var TEST = [
  { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, cx0: 0, cy0: 0, cz0: 0,
    ax: 0, ay: 0, az: 0, cord: 1, rx: 0.3, ry: 0.43, rz: 0.37 },
  { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, cx0: 0, cy0: 0, cz0: 0,
    ax: 0, ay: 0, az: 0, cord: 1, rx: 0.3, ry: 0.43, rz: 0.37 }
];
/* WOB.lobes[i] — это ТЕ ЖЕ самые объекты TEST[i]: x,y,z у них СМЕЩЕНИЕ
   яичка от покоя (не абсолютная координата). Кожа, волосы и тонировка
   берут смещение отсюда, поэтому расхождений нигде нет. */
function testInit() {
  for (var i = 0; i < 2; i++) {
    var b = FORM.lobes[i], t = TEST[i], s = FORM.skin;
    t.cx0 = b.cx; t.cy0 = b.cy; t.cz0 = b.cz;
    t.x = t.y = t.z = 0; t.vx = t.vy = t.vz = 0;
    t.rx = b.rx - s; t.ry = b.ry - s; t.rz = b.rz - s;
    /* точка крепления канатика — вверху и ближе к средней линии */
    t.ax = b.cx * 0.52; t.ay = 0.62; t.az = b.cz * 0.5;
    t.cord = Math.sqrt(Math.pow(t.ax - t.cx0, 2) + Math.pow(t.ay - t.cy0, 2) + Math.pow(t.az - t.cz0, 2));
    WOB.lobes[i] = t;
  }
}
testInit();

var T_K = 58, T_Z = 0.34;              // жёсткость канатика (~1.2 Hz) и демпфирование
var NET_K = 30, NET_Z = 0.30;          // собственная волна оболочки
var T_LIM = 0.15;                      // предел смещения яичка ВНУТРИ мешка (~4 мм)
var V_LIM = 2.0;
var NET_LIM = 0.09 * CM;               // волна оболочки: не больше ~2.4 мм
/* весь орган — маятник на шейке: период ~1.5 с, амплитуда внизу ~3.5 мм.
   Без него мошонка выглядит приклеенной: доли дёргаются, а тело стоит.
   Это ещё и САМЫЙ естественный отклик: целый орган качнулся — форма
   осталась своей, потому что ход жёсткий, а не за счёт растяжения кожи.
   Поэтому маятник оставляем щедрым, а локальную деформацию кожи жмём. */
var BODY_K = 17.5, BODY_Z = 0.32, BODY_LIM = 0.14;
/* Демпфирование маятника большое: ткань и канатик гасят качание за один-два
   взмаха. При слабом оно попадало в резонанс (~0.66 Гц маятника против ~1 Гц
   ритмичного чесания), и орган раскачивался до упора и стоял там. */
var PEND_VP = 0.80;                    // относительная высота подвеса (semen cord ay=0.62)
/* КОЖА тянется за яичками, но не до бесконечности. SKIN_SOFT — мягкий
   предел ОТНОСИТЕЛЬНОЙ деформации кожи (общий маятник в него не входит):
   выше него отклик плавно насыщается (d/sqrt(1+(d/S)^2)), а не обрывается.
   До этого предела мошонка на сильном пинке уезжала кожей на 2 см — почти
   треть высоты органа; теперь потолок ~3.5 мм, и форма остаётся своей. */
var SKIN_SOFT = 0.13;                  // ~3.5 мм относительной деформации кожи
var SKIN_SOFT2 = SKIN_SOFT * SKIN_SOFT;
/* До предела хода ткань ведёт себя как обычная пружина, а ближе к пределу
   натягивается всё круче (жёсткость растёт квадратично, вплоть до
   TENSION-раз). Именно этого не хватало: масса долетала до ограничителя,
   подпирала его и стояла там — выглядело как «резина дошла до натяга»,
   а не как орган, который упруго держат связки. */
var SOFTLIM = 0.60, TENSION = 7;
/* Сила пальца — это сила, а не «импульс на событие». Браузер присылает
   pointermove то 60, то 180 раз в секунду, а на слабом железе ещё и кадров
   меньше: раньше каждый вызов добавлял одинаковую скорость, и орган
   получал толчка втрое-вчетверо больше ровно тогда, когда событий больше
   (или когда FPS просел). Теперь у силы есть «бюджет времени»: физика
   за каждый кадр откладывает dt, а каждое касание тратит сколько есть.
   Итог: сколько ни маши мышью, сила за секунду одна и та же. */
var KICK_MIN_DT = 1 / 180, KICK_PAUSE = 0.15;
var CREDIT = 0;

function clampVel(m) {
  var s2 = m.vx * m.vx + m.vy * m.vy + m.vz * m.vz;
  if (s2 > V_LIM * V_LIM) { var k = V_LIM / Math.sqrt(s2); m.vx *= k; m.vy *= k; m.vz *= k; }
}
function testPush(t, ax, ay, az) { t.vx += ax; t.vy += ay; t.vz += az; clampVel(t); }
function netPush(m, ax, ay, az) { m.vx += ax; m.vy += ay; m.vz += az; clampVel(m); }

/* импульс от пальца: касательное трение + вдавливание внутрь */
function wobKick(px, py, pz, fx, fy, fz) {
  var L = Math.sqrt(px * px + py * py + pz * pz) || 1;
  var nx = px / L, ny = py / L, nz = pz / L;
  var dn = fx * nx + fy * ny + fz * nz;   // <0 — палец ДАВИТ вглубь кожи
  var tx = fx - nx * dn, ty = fy - ny * dn, tz = fz - nz * dn;
  var tm = Math.sqrt(tx * tx + ty * ty + tz * tz);
  var press = Math.max(0, -dn);           // сила прямого давления на кожу
  /* Внутрь орган толкает не только трение: если палец ЖМЁТ кожу, он
     отодвигает и яичко, и весь мешок. Раньше внутренняя составляющая
     зависела только от касательного движения (tm), поэтому прямое
     нажатие не делала ничего — ни вмятины, ни хода органа. */
  var pushin = tm * 0.22 + press * 0.34;
  var ix = -nx * pushin, iy = -ny * pushin, iz = -nz * pushin;
  /* сколько симуляционного времени «не истрачено» с прошлых касаний — ровно
     столько и действует эта сила. Множитель rate приводит толчок к силе за
     секунду: 180 событий в секунду дают столько же хода, сколько 60. */
  var dtk = CREDIT > KICK_PAUSE ? KICK_PAUSE : CREDIT;
  CREDIT -= dtk;
  var rate = clamp(60 * Math.max(dtk, KICK_MIN_DT), 1 / 3, 3);
  var best = -1, bw = -1;
  for (var l = 0; l < 2; l++) {
    var e = LOB[l], ex = px - e.cx, ey = py - e.cy, ez = pz - e.cz;
    var q = Math.sqrt(ex * ex / (e.rx * e.rx) + ey * ey / (e.ry * e.ry) + ez * ez / (e.rz * e.rz));
    /* зона влияния — не только внутри яичка: точка на КОЖЕ спереди/сбоку
       лежит вне эллипсоида (q до ~2), поэтому порог широкий, иначе от
       чесания кожа водит пальцем, а яички стоят на месте */
    var w = smoothstep(2.30, 0.75, q);
    if (w > bw) { bw = w; best = l; }
    if (w < 0.02) continue;
    var t = TEST[l];
    var lx = (px - e.cx) * 0.9, ly = (py - e.cy) * 0.9;
    /* Толчок не в центр яичка -> появляется и вращательное качание.
       Яичко весит грамм 4 и сидит в плотном мешке: обычное чесание
       сдвигает его примерно на миллиметр, и только сильный тычок
       доводит ход до предела. Коэффициент раньше был 1.8 — при нём
       доли ВСЁ ВРЕМЯ стояли у упора (4 мм), и орган выглядел рыхлым:
       кожа ездила вверх-вниз вместе с яичками без остановки. */
    testPush(t, (tx + ix) * w * 0.36 * rate + ly * 0.03 * rate,
                (ty + iy) * w * 0.36 * rate - lx * 0.03 * rate,
                (tz + iz) * w * 0.36 * rate);
  }
  var nw = bw * 0.16 * rate;
  netPush(WOB.net, (tx + ix) * nw, (ty + iy) * nw, (tz + iz) * nw);
  /* весь орган получает тот же импульс: мошонка висит на шейке и
     раскачивается целиком (вес 1 внизу, 0 у шейки — см. wobWB). Это
     главный «живой» отклик: целый орган качнулся — и форма осталась
     своей, потому что это жёсткое движение, а не растяжение кожи.
     При обычном чесании маятник должен отходить на 1.5-2 мм, а не
     всё время висеть на ограничителе BODY_LIM. */
  var bw2 = (0.09 + 0.12 * Math.max(0, bw)) * rate;
  /* наружу (вдавливание) передаётся органу слабее, чем трение: палец,
     который ЖМЁТ мошонку, в первую очередь делает местную вмятину, а уже
     во вторую — сдвигает весь мешок. Иначе прямой нажатие гоняет орган до
     упора, хотя яичко почти не сдвинулось. */
  netPush(WOB.body, (tx + ix * 0.45) * bw2, (ty + iy * 0.45) * bw2, (tz + iz * 0.45) * bw2);
  /* локальная вмятина кожи под пальцем: пятнышко с палец (~0.5 см),
     глубина до ~1 мм — то, что глаз читает как «кожа податливая».
     Раз общий ход органа мы уменьшили, тактильный отклик переезжает
     сюда: маленькая местная вмятина вместо ходящей всей мошонки. */
  DENT.x = px; DENT.y = py; DENT.z = pz;
  DENT.nx = nx; DENT.ny = ny; DENT.nz = nz;
  DENT.a = Math.min(0.045, tm * 0.045 + press * 0.075 + 0.004);
  DENT.t = 1;
}

function wobInt(m, k, z, fx, fy, fz, h, lim) {
  /* мягкая зона + растущий натяг: см. SOFTLIM / TENSION выше */
  var soft = lim * SOFTLIM, kk = k;
  var l0 = Math.sqrt(m.x * m.x + m.y * m.y + m.z * m.z);
  if (l0 > soft) {
    var ov = (l0 - soft) / (lim - soft);       // 0 на мягкой границе, 1 на пределе
    kk = k * (1 + TENSION * ov * ov);
  }
  var dz = 2 * z * Math.sqrt(k);
  m.vx += (-kk * m.x - dz * m.vx + fx) * h;
  m.vy += (-kk * m.y - dz * m.vy + fy) * h;
  m.vz += (-kk * m.z - dz * m.vz + fz) * h;
  m.x += m.vx * h; m.y += m.vy * h; m.z += m.vz * h;
  var l = Math.sqrt(m.x * m.x + m.y * m.y + m.z * m.z);
  if (l > lim) {
    /* упор: не только обрезаем позицию, но и снимаем скорость НАРУЖУ.
       Иначе масса продолжает подпирать предел, стоит на нём и дёргается
       — выглядит как «резина дошла до натяга». Снятая составляющая ровно
       та, что упирается; касательная остаётся. */
    var ux = m.x / l, uy = m.y / l, uz = m.z / l, s = lim / l;
    m.x *= s; m.y *= s; m.z *= s;
    var vn = m.vx * ux + m.vy * uy + m.vz * uz;
    if (vn > 0) { m.vx -= ux * vn; m.vy -= uy * vn; m.vz -= uz * vn; }
  }
}

/* столкновение яичек друг о друга (они реально стукаются внутри мешка) */
function testCollide() {
  var a = TEST[0], b = TEST[1];
  var gap = (b.cx0 + b.x) - (a.cx0 + a.x) - (a.rx + b.rx);
  if (gap >= 0) return;
  var k = -gap * 0.5;
  a.x -= k; b.x += k;
  var vr = b.vx - a.vx;
  if (vr < 0) { var j = -vr * 0.55; a.vx -= j; b.vx += j; }
}

/* вмятина кожи от пальца */
var DENT = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, a: 0, t: 0 };

function wobStep(dt, t) {
  /* бюджет силы пальца: кадр «дал» dt времени действия — его и тратят
     касания, пришедшие между кадрами (см. CREDIT выше) */
  CREDIT = CREDIT + dt > KICK_PAUSE ? KICK_PAUSE : CREDIT + dt;
  var ice = S.iceStand;
  var steps = dt > 0.022 ? 3 : 1, h = dt / steps;
  for (var s = 0; s < steps; s++) {
    /* дыхание покоя: мошонка чуть ходит, если её не трогать */
    var br = 0.55 * Math.sin(t * 1.35) + 0.30 * Math.sin(t * 0.57 + 2.1);
    for (var l = 0; l < 2; l++) {
      var T = TEST[l], f = FORM.lobes[l];
      /* холодовой рефлекс (cremaster): яичко подтягивается вверх и внутрь,
         связка при этом натягивается жёстче. Сила такая, чтобы подъём был
         ~2-3 мм, а не «яички уехали в пах». */
      var pull = ice * 0.62;
      var stiff = T_K * (1 + ice * 0.9);
      /* доли дышат не синхронно: без сдвига фаз орган выглядит цельным
         куском, а не двумя отдельными долями */
      var brl = br + 0.18 * Math.sin(t * 0.83 + l * 2.2);
      var fx = -f.cx * pull * stiff * 0.16, fy = -pull * stiff * 0.22 + brl * 0.55, fz = 0;
      /* ЗЕМЛЕТРЯСЕНИЕ. Раньше доли получали простой белый шум (rand ±q) —
         на глаз это выглядело как мелкая дрожь ВСЕЙ ткани, а не как яйца,
         которые бросает в разные стороны. Теперь у каждой доли СВОИ фазы и
         свои частоты, и все они ВЫШЕ собственной частоты доли (~1.2 Гц):
         при 4.6–8.3 Гц отклик ровный и предсказуемый (q = 46 даёт ход доли
         около 3 мм), а доли расходятся, сталкиваются и догоняют друг друга.
         Предел хода при тряске чуть отпускается (связки всё ещё натянуты),
         но именно этого запаса не хватало, чтобы движение стало крупным. */
      var qk = S.quake;
      if (qk > 0.01) {
        var q = qk * 46, ph = l * 2.7;
        fx += q * (Math.sin(t * 29.3 + ph) * 0.9 + Math.sin(t * 47.1 + ph * 1.7) * 0.45);
        fy += q * (Math.sin(t * 34.7 + ph + 1.1) * 0.7 + Math.sin(t * 41.9 + ph) * 0.5);
        fz += q * (Math.sin(t * 31.1 + ph * 0.6) * 1.0 + Math.sin(t * 52.3 + ph * 2.1) * 0.35);
      }
      wobInt(T, stiff, T_Z * (1 - ice * 0.4), fx, fy, fz, h, T_LIM * (1 + 1.5 * qk));
      /* семенной канатик длиннее длины не растянуть */
      var ddx = T.cx0 + T.x - T.ax, ddy = T.cy0 + T.y - T.ay, ddz = T.cz0 + T.z - T.az;
      var dd = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);
      var maxc = T.cord * 1.06;
      if (dd > maxc) {
        var s2 = maxc / dd;
        T.x = T.ax + ddx * s2 - T.cx0; T.y = T.ay + ddy * s2 - T.cy0; T.z = T.az + ddz * s2 - T.cz0;
        var vn = (T.vx * ddx + T.vy * ddy + T.vz * ddz) / dd;
        if (vn > 0) { T.vx -= ddx / dd * vn; T.vy -= ddy / dd * vn; T.vz -= ddz / dd * vn; }
      }
    }
    testCollide();
    wobInt(WOB.net, NET_K, NET_Z, br * 0.22, br * 0.12, 0, h, NET_LIM * (1 + 2.4 * qk));
    /* маятник всего органа: тот же «дыхательный» ход плюс подтягивание
       на холоде (cremaster тянет вверх весь мешок, ~1.5 мм). При
       землетрясении орган бросает целиком — это главный читаемый ход:
       доли расходятся внутри, а весь мешок ходит наружу. */
    wobInt(WOB.body, BODY_K * (1 + ice * 0.5), BODY_Z * (1 - ice * 0.35),
           br * 0.42 + qk * 26 * Math.sin(t * 15.3 + 0.4),
           br * 0.22 - ice * BODY_K * 0.10 + qk * 17 * Math.sin(t * 21.7 + 0.8),
           qk * 22 * Math.sin(t * 18.1 + 2.2), h, BODY_LIM * (1 + 1.8 * qk));
    if (DENT.t > 0) DENT.t = Math.max(0, DENT.t - dt * 3.2);
  }
  var amp = 0;
  for (l = 0; l < 2; l++) {
    var T2 = TEST[l], fb = FORM.lobes[l], L = LOB[l];
    L.cx = fb.cx + T2.x; L.cy = fb.cy + T2.y; L.cz = fb.cz + T2.z;
    amp += Math.abs(T2.x) + Math.abs(T2.y) + Math.abs(T2.z) +
           0.06 * (Math.abs(T2.vx) + Math.abs(T2.vy) + Math.abs(T2.vz));
  }
  amp += Math.abs(WOB.body.x) + Math.abs(WOB.body.y) + Math.abs(WOB.body.z);
  /* Дрожь от холода. Два несвязанных по частоте синуса дают рваный тремор,
     а не гладкий маятник: частота ~20 Гц, амплитуда доли миллиметра.
     Дрожь ЖЁСТКАЯ (как маятник всего органа), поэтому идёт в wobApply
     через вес wb и не растягивает кожу. */
  if (S.cold > 0.002) {
    var trA = COLD.trem * S.cold;
    WOB.trX = trA * (Math.sin(t * COLD.tremF) * 0.72 + Math.sin(t * COLD.tremF * 2.41 + 1.7) * 0.28);
    WOB.trY = trA * (Math.sin(t * COLD.tremF * 0.87 + 2.4) * 0.62 + Math.sin(t * COLD.tremF * 1.93) * 0.38);
    WOB.trZ = trA * Math.sin(t * COLD.tremF * 1.13 + 0.6) * 0.55;
    amp += 0.4;                      // дрожь держит пересчёт нормалей включённым
  } else if (WOB.trX !== 0 || WOB.trY !== 0 || WOB.trZ !== 0) {
    WOB.trX = WOB.trY = WOB.trZ = 0;
  }
  /* Жёсткая тряска всего мешка при землетрясении: в отличие от переноса
     долей это движение ВСЕЙ оболочки (оно идёт через тот же вес wb, что и
     дрожь от холода), поэтому мешок заметно бросает в разные стороны, а не
     только «водит яичками внутри». Амплитуда ~0.8 мм на частотах
     26–47 Гц: кожа такое тянет, а глаз читает как тряску. */
  if (S.quake > 0.01) {
    var qa = 0.022 * S.quake;
    WOB.qX = qa * (Math.sin(t * 47.3) * 0.62 + Math.sin(t * 25.9 + 1.3) * 0.38);
    WOB.qY = qa * (Math.sin(t * 39.7 + 0.6) * 0.75 + Math.sin(t * 31.3) * 0.25);
    WOB.qZ = qa * (Math.sin(t * 33.9 + 2.1) * 0.9);
    amp += 0.6;                      // тряска держит пересчёт нормалей включённым
  } else if (WOB.qX !== 0 || WOB.qY !== 0 || WOB.qZ !== 0) {
    WOB.qX = WOB.qY = WOB.qZ = 0;
  }
  WOB.amp = amp;
}

/* --- привязка кожи к яичкам -------------------------------------------------
   Для каждой вершины при построении считаем:
     wl/wr — вес переноса (доля смещения соответствующего яичка),
     wn    — вес общей волны оболочки,
     bl/br — 3-вектор «выпирания»: насколько вершина выдавится наружу,
             если яичко сдвинуть (линеаризация вокруг покоевого состояния).
   См. wobApply(). */
var wobBase = null, wobWL = null, wobWR = null, wobWN = null, wobWB = null;
var wobBL = null, wobBR = null, wobDent = null, wobNrm = null;
/* морф доли в бутылку (js2f): черновик точки и память о прошлом кадре —
   чтобы на кадре после конца события нормали вернулись к базовым */
var wobBot = [0, 0, 0, 0, 0, 0], botPrev = 0, botTouched = 0;

function lobeWeight(x, y, z, i) {
  var e = FORM.lobes[i];
  var a = (x - e.cx) / e.rx, b = (y - e.cy) / e.ry, c = (z - e.cz) / e.rz;
  var q = Math.sqrt(a * a + b * b + c * c);
  /* вес: 1 на поверхности доли, затухает к шейке и к чужой стороне */
  var w = smoothstep(1.62, 0.72, q);
  w *= 1 - 0.55 * smoothstep(0.30, 0.75, y);
  return w;
}
function wobWeights(x, y, z, WL, WR, WN, i) {
  var wl = lobeWeight(x, y, z, 0), wr = lobeWeight(x, y, z, 1);
  var s = wl + wr;
  if (s > 1) { wl /= s; wr /= s; }
  WL[i] = wl; WR[i] = wr;
  /* собственная волна оболочки — это «желе» между яичком и кожей: оно
     слегка догоняет и покачивается. Раньше её вес был 0.55 и амплитуда
     3.4 мм — кожа ходила сама по себе, без яичек, и мошонка выглядела
     рыхлой. Держим вклад заметно меньше переноса за яичком. */
  WN[i] = (1 - Math.min(1, s)) * 0.30 * (1 - 0.65 * smoothstep(0.15, 0.70, y));
  /* маятник: доля общего смещения = расстояние ВНИЗУ точки крепления.
     Профиль линейный, как у груза на подвеске: жёсткий ход органа тогда
     размазан по высоте ровным слоем. Со степенью 0.8 производная у шейки
     уходила в бесконечность — весь ход собирался в складку под шейкой,
     и кожа там растягивалась сильнее всего (на этом месте мошонка
     выглядела «отрезанной» при качании). */
  var v = clamp((y - FORM.y0) / FORM.H, 0, 1);
  wobWB[i] = clamp((PEND_VP - v) / PEND_VP, 0, 1);
}

function wobApply() {
  if (!wobBase) return;
  var a = sacGeo.attributes.position.array, b = wobBase;
  var l0 = WOB.lobes[0], l1 = WOB.lobes[1], nt = WOB.net, bd = WOB.body;
  var dd = DENT.t > 0 ? DENT.a * DENT.t * DENT.t : 0;
  var l0x = l0.x, l0y = l0.y, l0z = l0.z, l1x = l1.x, l1y = l1.y, l1z = l1.z;
  var ntx = nt.x, nty = nt.y, ntz = nt.z;
  var bbx = bd.x, bby = bd.y, bbz = bd.z;
  var ddx0 = DENT.x, ddy0 = DENT.y, ddz0 = DENT.z, dnX = DENT.nx, dnY = DENT.ny, dnZ = DENT.nz;
  var S2 = SKIN_SOFT * SKIN_SOFT;
  var coldK = S.cold;
  var ckx = 1 - COLD.kx * coldK, cky = 1 - COLD.ky * coldK, ckz = 1 - COLD.kz * coldK;
  var cwink = COLD.wrinkle * coldK;
  /* форма событий этого кадра («нИгорь» растит мешок, «Китаец» сжимает
     яички, «Русский» просаживает доли под бутылки) — та же формула, что
     видит updateHair, поэтому кожа и волосины едут вместе */
  var SH = shapeCalc(), evOn = SH.on;
  var evGx = SH.gx, evGy = SH.gy, evGz = SH.gz, evPiv = SH.piv, evL = SH.lobe;
  /* «Русский»: кожа доли становится бутылкой. Кадр бутылки считаем ЗДЕСЬ,
     чтобы морф и стекло (setBottleLook) шли по одним числам за кадр */
  var botA = S.vodka || 0, botOn = botA > 0.0005 || botPrev > 0.0005;
  var botN = sacGeo.attributes.normal.array;
  if (botA > 0.0005) bottleFrames(botA);
  for (var i = 0, k = 0; i < a.length; i += 3, k++) {
    var wl = wobWL[k], wr = wobWR[k], wn = wobWN[k], wb = wobWB[k];
    /* 1) ДЕФОРМАЦИЯ кожи: перенос за яичком (wl/wr), выпирание там, куда
          яичко давит (BL/BR), и собственная волна оболочки (wn). */
    var o = k * 9;
    var dx = wl * l0x + wr * l1x + wn * ntx +
             wobBL[o] * l0x + wobBL[o + 1] * l0y + wobBL[o + 2] * l0z +
             wobBR[o] * l1x + wobBR[o + 1] * l1y + wobBR[o + 2] * l1z;
    var dy = wl * l0y + wr * l1y + wn * nty +
             wobBL[o + 3] * l0x + wobBL[o + 4] * l0y + wobBL[o + 5] * l0z +
             wobBR[o + 3] * l1x + wobBR[o + 4] * l1y + wobBR[o + 5] * l1z;
    var dz = wl * l0z + wr * l1z + wn * ntz +
             wobBL[o + 6] * l0x + wobBL[o + 7] * l0y + wobBL[o + 8] * l0z +
             wobBR[o + 6] * l1x + wobBR[o + 7] * l1y + wobBR[o + 8] * l1z;
    /* 2) мягкий потолок деформации. Кожа — не плёнка из мыльного раствора:
          она тянется примерно на 20-30% и всё. Пока смещение скромное,
          множитель почти ровно 1 (линейный отклик), а дальше плавно
          гасится: d -> d / sqrt(1 + (d/SOFT)^2), то есть никогда не
          больше SKIN_SOFT. Именно это раньше и отсутствовало — на сильном
          пинке вершины кожи уезжали на 2 см (треть высоты органа), и
          мошонка выворачивалось наизнанку вместо того чтобы качнуться. */
    var m2 = dx * dx + dy * dy + dz * dz;
    if (m2 > 1e-9) {
      var sc = S2 / Math.sqrt(S2 + m2);
      dx *= sc; dy *= sc; dz *= sc;
    }
    /* 3) маятник всего органа — ЖЁСТКИЙ сдвиг (вес wb растёт вниз от
          шейки), он кожу не растягивает и под потолок деформации не
          попадает. Туда же ложится мелкая дрожь от холода и тряска при
          землетрясении: обе тоже жёсткие. */
    var px = b[i] + dx + wb * (bbx + WOB.trX + WOB.qX);
    var py = b[i + 1] + dy + wb * (bby + WOB.trY + WOB.qY);
    var pz = b[i + 2] + dz + wb * (bbz + WOB.trZ + WOB.qZ);
    /* 4) локальная вмятина под пальцем — она своя, маленькая и мелкая,
          поэтому добавляется уже после общего потолка */
    if (dd > 0) {
      var ex = px - ddx0, ey = py - ddy0, ez = pz - ddz0;
      var q2 = ex * ex + ey * ey + ez * ez;
      if (q2 < 0.036) {
        var t2 = 1 - q2 / 0.036;
        var f = dd * t2 * t2 * wobDent[k];
        px -= dnX * f; py -= dnY * f; pz -= dnZ * f;
      }
    }
    /* 5) холод: dartos укорачивает кожу — мешок сжимается к шейке
          (piv), низ уходит вверх сильнее всего. Коэффициенты по осям
          разные, поэтому доля не «уменьшается вообще», а собирается:
          становится короче и уже, яички поднимаются.
          Кожа, которой некуда деться, проваливается в складки глубже —
          это отдельный сдвиг вдоль статической нормали на величину,
          пропорциональную тому, насколько вершина уже в складке. */
    if (coldK > 0.0005) {
      px *= ckx;
      py = COLD.piv + (py - COLD.piv) * cky;
      pz *= ckz;
      if (cwink > 0) {
        var wd2 = cwink * rugD[k];
        if (wd2 > 0) {
                  var n3 = k * 3, NN = wobNrm;   /* базовая копия: атрибут нормалей морфом перезаписывается */
          px -= NN[n3] * wd2; py -= NN[n3 + 1] * wd2; pz -= NN[n3 + 2] * wd2;
        }
      }
    }
    /* 6) ФОРМА СОБЫТИЯ. Общий множитель работает вокруг высоты evPiv
         (середина мешка): при росте «нИгоря» низ опускается примерно на
         0.7 юнита, но до пола (y = −4.6·CM) остаётся запас ~0.3 юнита даже
         на качании — мешок не садится на то место, куда падает его тень.
         Доли дополнительно тянутся к своим центрам LOBE_C своим весом
         привязки (wl/wr), поэтому «Китаец» и «Русский» правят яички, а не
         весь мешок. */
    if (evOn) {
      px *= evGx;
      py = evPiv + (py - evPiv) * evGy;
      pz *= evGz;
      if (evL > 0.0005) {
        var f0 = evL * wl, f1 = evL * wr;
        if (f0 > 0.0002) {
          px += (LOBE_C[0].x - px) * f0; py += (LOBE_C[0].y - py) * f0; pz += (LOBE_C[0].z - pz) * f0;
        }
        if (f1 > 0.0002) {
          px += (LOBE_C[1].x - px) * f1; py += (LOBE_C[1].y - py) * f1; pz += (LOBE_C[1].z - pz) * f1;
        }
      }
    }
    /* 7) МОРФ В БУТЫЛКУ («Русский»): доля не прячется под стекло, а сама
         становится бутылкой — по тому же bottleFrames, что и стекло. Нормаль
         уходит к нормали тела вращения; при m = 0 она строго базовая,
         поэтому после конца события кожа возвращается ровно как была. */
    if (botOn) {
      var bsel = wl, bii = 0;
      if (wr > bsel) { bsel = wr; bii = 1; }
      if (bsel > 0.0004) {
        /* вес морфа СВОЙ и ЖЁСТКИЙ: физический вес привязки (wl/wr) на
           поверхности доли всего ~0.6, и при m = w кожа не дотягивалась до
           профиля, а переходная зона на 0.2..0.6 прорезала стекло из стороны
           в сторону. Гладкий шаг по 0.34..0.52: почти вся доля уходит на
           профиль целиком, а кожа шейки герметично обнимает бутылку */
        var bm = botA * smoothstep(0.34, 0.52, bsel);
        if (bm > 0.0004) {
          bottleMorph(px, py, pz, bii, bm, wobBot);
          px = wobBot[0]; py = wobBot[1]; pz = wobBot[2];
        } else {
          wobBot[3] = 0; wobBot[4] = 1; wobBot[5] = 0; bm = 0;
        }
        var q3 = k * 3;
        var anx = wobNrm[q3] + (wobBot[3] - wobNrm[q3]) * bm;
        var any = wobNrm[q3 + 1] + (wobBot[4] - wobNrm[q3 + 1]) * bm;
        var anz = wobNrm[q3 + 2] + (wobBot[5] - wobNrm[q3 + 2]) * bm;
        var al = Math.sqrt(anx * anx + any * any + anz * anz) || 1;
        botN[q3] = anx / al; botN[q3 + 1] = any / al; botN[q3 + 2] = anz / al;
        botTouched = 1;
      }
    }
    a[i] = px; a[i + 1] = py; a[i + 2] = pz;
  }
  sacGeo.attributes.position.needsUpdate = true;
  if (botTouched) sacGeo.attributes.normal.needsUpdate = true;
  botTouched = 0; botPrev = botA;
}

function lobePos(i, out) {
  var t = TEST[i];
  out.set(t.cx0 + t.x, t.cy0 + t.y, t.cz0 + t.z);
  return out;
}

function wobSqueeze(power) {
  /* пасхалка: мошонка «подмигивает». Сжатие в основном ЖЁСТКОЕ (его делает
     group.scale в js5), а тут — лишь то, что доли чуть тянутся к середине. */
  for (var l = 0; l < 2; l++) {
    var f = FORM.lobes[l], T = TEST[l];
    testPush(T, -f.cx * power * 1.0, -power * 0.45, -f.cz * power * 0.6);
  }
  netPush(WOB.net, 0, -power * 0.35, 0);
  netPush(WOB.body, 0, -power * 0.26, 0);
}

function wobReset() {
  testInit();
  for (var l = 0; l < 2; l++) { var m = WOB.lobes[l]; m.x = m.y = m.z = m.vx = m.vy = m.vz = 0; }
  var n = WOB.net; n.x = n.y = n.z = n.vx = n.vy = n.vz = 0;
  var q = WOB.body; q.x = q.y = q.z = q.vx = q.vy = q.vz = 0;
  WOB.trX = WOB.trY = WOB.trZ = 0;
  WOB.qX = WOB.qY = WOB.qZ = 0;
  DENT.t = 0; DENT.a = 0;
  CREDIT = 0;
  WOB.amp = 0; WOB.norm = true;
  lobeReset();
  wobApply();
}

/* направление экранного движения пальца в 3D (группа не повёрнута, мир = локально) */
function screenDir3(sx, sy, out) {
  var e = camera.matrixWorld.elements;
  out.set(0, 0, 0)
    .addScaledVector(_camR.set(e[0], e[1], e[2]), sx)
    .addScaledVector(_camU.set(e[4], e[5], e[6]), -sy);
  var L = out.length();
  if (L > 1e-6) out.multiplyScalar(1 / L);
  return out;
}
var _camR = new THREE.Vector3(), _camU = new THREE.Vector3(), _fdir = new THREE.Vector3();
