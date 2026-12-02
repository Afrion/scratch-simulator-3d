/* Проверка ЗВУКА чесания. Звук не виден на скриншоте, поэтому его меряем
   офлайн-рендером: тот же самый код голоса трения (pinkBuf/rubVoice/rubApply)
   строим в OfflineAudioContext, «ведём палец» по скрипту скорости и разбираем
   оцифрованный сигнал. Для сравнения рендерим и СТАРЫЙ рецепт — короткий burst
   белого шума на каждое событие мыши.
   В headless Chrome офлайн-рендер идёт в реальном времени, поэтому прогон
   через audrun.ps1 (у него большой --timeout), а не через chkrun.ps1.
   Мерила:
     idle — уровень до начала чесания (должен быть нулём: голос молчит, пока
            палец не ведёт);
     slow_rms / fast_rms — медленное и быстрое ведение, быстрее = громче;
     zcr — частота пересечения нуля, оценка светлоты тембра: у трения растёт со
            скоростью (медленно — шуршание, быстро — скрип);
     mod — глубина провалов огибающей внутри удержания. Само по себе мерило не
            различает «щелчки» и трение: провалы есть и там и там. Различает
            grain (ниже) — важнее не глубина, а ровность промежутков.
     low — доля энергии ниже 300 Гц: кожа не гудит, много низа = «фен»;
     bal — энергии полос 0..300 / 300..600 / 600..1200 / 1200..2400 /
            2400..4800 / 4800..9000 / 9000+ относительно максимума (цифры 0..9),
            медленно > быстро;
     cen — светлота (взвешенная середина спектра), у трения растёт со скоростью;
     grain — зёрна: сколько всплесков огибающей в секунду / насколько ровные
            промежутки (irr) / частота главной модуляции по автокорреляции, Гц.
            Живое трение 15..30/с при irr 0.3..0.7 и модуляции 12..30 Гц, которая
            растёт со скоростью пальца; синусное тремоло даёт irr ~0.05 (машина),
            старый burst — щелчки каждые 75 мс (irr = 0).
     rel — что осталось через 0.2 с после того, как палец отстал;
     pk  — пик (не должно клипповать), dc — постоянная составляющая.
   Результат — в document.title. */
(function () {
  var errs = [];
  window.addEventListener('error', function (e) { errs.push(String(e.message || e.error)); });
  window.addEventListener('unhandledrejection', function (e) {
    errs.push('rej:' + String((e.reason && e.reason.message) || e.reason));
  });
  var SR = 44100, DUR = 1.2;
  var stage = 'init';

  function report(txt) {
    document.title = 'AUD ' + txt + ' || stage=' + stage +
      ' || errs=' + (errs.length ? errs.join(' | ').slice(0, 160) : 'none');
  }
  function ctxNew() {
    var OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    return OC ? new OC(1, Math.floor(SR * DUR), SR) : null;
  }
  function render(ctx, done) {
    /* ловушки по таймеру тут нет: таймеры в headless идут по виртуальному
       времени, а офлайн-рендер — по реальному, так что «ждать» приходится
       процессу (--timeout в audrun.ps1) */
    ctx.startRendering().then(function (r) { done(r.getChannelData(0)); },
      function (e) { errs.push('render-rej:' + String((e && e.message) || e)); done(null); });
  }
  function stat(ch, a, b) {
    var i0 = Math.floor(a * SR), i1 = Math.min(ch.length, Math.floor(b * SR));
    var s = 0, pk = 0, zc = 0, prev = 0, dc = 0, n = 0;
    for (var i = i0; i < i1; i++) {
      var v = ch[i];
      s += v * v; dc += v; n++;
      var av = v < 0 ? -v : v; if (av > pk) pk = av;
      if (i > i0 && (v >= 0) !== (prev >= 0)) zc++;
      prev = v;
    }
    if (!n) return { rms: 0, pk: 0, zcr: 0, dc: 0 };
    return { rms: Math.sqrt(s / n), pk: pk, zcr: zc / (n / SR), dc: dc / n };
  }
  /* огибающая окнами по 20 мс: минимум/максимум = глубина модуляции, плюс
     ASCII-слепок для глаза */
  function env(ch, a, b) {
    var w = Math.floor(0.02 * SR), lo = 1e9, hi = 0, bars = '';
    for (var i0 = Math.floor(a * SR); i0 + w <= Math.floor(b * SR); i0 += w) {
      var s = 0;
      for (var i = i0; i < i0 + w; i++) s += ch[i] * ch[i];
      var r = Math.sqrt(s / w);
      if (r < lo) lo = r;
      if (r > hi) hi = r;
    }
    for (var c = 0; c < 26; c++) {
      var t0 = a + (b - a) * c / 26;
      var r2 = stat(ch, t0, t0 + (b - a) / 26).rms;
      var lvl = hi > 0 ? Math.round(clamp01(r2 / hi) * 9) : 0;
      bars += String(lvl);
    }
    return { lo: lo, hi: hi, mod: hi > 0 ? (hi - lo) / hi : 0, bars: bars };
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function fmt(x, digits) { var k = Math.pow(10, digits); return (Math.round(x * k)) / k; }

  /* скрипт «ведения пальца»: 0.10–0.50 с медленно, 0.55–0.95 с быстро,
     потом палец отстал: apply больше не вызывается, голос гаснет как в rubFrame */
  function profile(apply) {
    var t;
    for (t = 0.10; t <= 0.50; t += 1 / 60) apply(600 + 260 * Math.sin(t * 6.3), t);
    for (t = 0.55; t <= 0.95; t += 1 / 60) apply(1700 + 500 * Math.sin(t * 8.1), t);
  }

  function renderNew(done, tag, st) {
    var d = window.__DBG;
    stage = tag || 'new';
    /* состояние кожи/перегрева читает сам rubApply (S.denim, S.overheated),
       поэтому режим «джинсы» — это то же профилирование, но с флагом */
    var S = window.__GS;
    if (S) { S.denim = (st === 'denim') ? 1 : 0; S.overheated = (st === 'hot'); }
    var ctx = ctxNew();
    if (!ctx) { errs.push('no-offline-ctx'); done(null); return; }
    try {
      var m = ctx.createGain(); m.gain.value = 0.55; m.connect(ctx.destination);
      var v = d.rubVoice(ctx, m, d.pinkBuf(ctx, 2.4));
      profile(function (spd, t) { d.rubApply(v, spd, t); });
      v.g.gain.setTargetAtTime(0.0001, 1.0, 0.06);      /* как rubFrame: палец отстал */
      render(ctx, done);
    } catch (e) { errs.push('new:' + e.message); done(null); }
  }
  function renderOld(done) {
    stage = 'old';
    var ctx = ctxNew();
    if (!ctx) { done(null); return; }
    try {
      var m = ctx.createGain(); m.gain.value = 0.55; m.connect(ctx.destination);
      var len = Math.floor(SR * 0.4);
      var buf = ctx.createBuffer(1, len, SR), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var t;
      for (t = 0.10; t <= 0.95; t += 0.075) {          /* старый гейт: не чаще 75 мс */
        var spd = t < 0.5 ? 600 : 1700;
        var src = ctx.createBufferSource(); src.buffer = buf;
        var bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
        bp.frequency.value = Math.max(600, Math.min(3600, 700 + spd * 1.1)); bp.Q.value = 1.1;
        var g = ctx.createGain();
        var amp = Math.max(0.04, Math.min(0.22, 0.05 + spd / 2400));
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(amp, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        src.connect(bp); bp.connect(g); g.connect(m);
        src.start(t); src.stop(t + 0.13);
      }
      render(ctx, done);
    } catch (e) { errs.push('old:' + e.message); done(null); }
  }

  function peakOf(ch) {
    var pk = 0;
    for (var i = 0; i < ch.length; i++) { var v = ch[i] < 0 ? -ch[i] : ch[i]; if (v > pk) pk = v; }
    return pk;
  }
  /* Баланс полос и доля низа — без БПФ: каскад двух однополюсных ФНЧ даёт
     энергию НИЖЕ каждой границы, разность соседних — энергия полосы. Пороги
     300/600/1200/2400/4800/9000 Гц. low — доля ниже 300 Гц: у кожи её почти нет,
     гул внизу = «стиральная машина», а не трение. cen — оценка светлоты. */
  function lowE(ch, a, b, fc) {
    var i0 = Math.floor(a * SR), i1 = Math.min(ch.length, Math.floor(b * SR));
    var k = Math.exp(-2 * Math.PI * fc / SR), y1 = 0, y2 = 0, s = 0, n = 0;
    for (var i = i0; i < i1; i++) {
      y1 = k * y1 + (1 - k) * ch[i];
      y2 = k * y2 + (1 - k) * y1;
      s += y2 * y2; n++;
    }
    return n ? s / n : 0;
  }
  function bands(ch, a, b) {
    var cut = [300, 600, 1200, 2400, 4800, 9000];
    var mid = [150, 450, 900, 1800, 3600, 7000, 11000];
    var cum = [], i, tot = stat(ch, a, b).rms;
    for (i = 0; i < cut.length; i++) cum.push(lowE(ch, a, b, cut[i]));
    tot = tot * tot;
    var e = [], prev = 0;
    for (i = 0; i < cum.length; i++) { e.push(cum[i] - prev); prev = cum[i]; }
    e.push(Math.max(0, tot - prev));
    var mx = 0, sum = 0, wsum = 0;
    for (i = 0; i < e.length; i++) {
      if (e[i] < 0) e[i] = 0;
      if (e[i] > mx) mx = e[i];
      sum += e[i]; wsum += e[i] * mid[i];
    }
    var d = '';
    for (i = 0; i < e.length; i++) d += String(Math.round(mx > 0 ? clamp01(e[i] / mx) * 9 : 0));
    return { low: tot > 0 ? cum[0] / tot : 0, cen: sum > 0 ? wsum / sum : 0, bal: d };
  }
  /* Зёрна трения: всплески огибающей (окно 4 мс) выше среднего. rate — срывов в
     секунду, irr — разброс промежутков: у синусоидного тремоло irr ~0.05 (это
     машина, «бр-р-р»), у живого трения 0.3..0.7. Старый рецепт давал ровные
     щелчки каждые 75 мс — тот же признак машины, только с нулевой глубиной. */
  function grain(ch, a, b) {
    var hop = Math.floor(0.003 * SR);
    var i0 = Math.floor(a * SR), i1 = Math.floor(b * SR), en = [], i, j, x;
    for (i = i0; i + hop <= i1; i += hop) {
      var s = 0;
      for (j = i; j < i + hop; j++) { x = ch[j]; s += x * x; }
      en.push(Math.sqrt(s / hop));
    }
    var n = en.length, sm = [];
    for (i = 1; i < n - 1; i++) sm.push((en[i - 1] + 2 * en[i] + en[i + 1]) / 4);
    var avg = 0, mx = 0;
    for (i = 0; i < sm.length; i++) { avg += sm[i]; if (sm[i] > mx) mx = sm[i]; }
    avg /= Math.max(1, sm.length);
    /* порог НЕ относительно среднего впроцентах: при глубокой модуляции
       средний высокий, и «avg*1.3» не пробивается даже с большими зёрнами.
       Берём 30% динамического диапазона выше среднего. */
    var thr = avg + 0.35 * (mx - avg);
    /* зёрна считаем СПЛЕСКАМИ порога, а не локальными максимумами: поток
       коротких срывов даёт узкие всплески, и «локальный максимум» на них
       работает плохо (половина срывов теряется, промежутки кажутся ровными).
       Порог высокий и минимальный зазор всего 9 мс: иначе счётчик упирается
       в зазор, а промежутки становятся одинаковыми сами по себе. */
    var gaps = [], last = -999, above = false, i2;
    for (i2 = 0; i2 < sm.length; i2++) {
      var hot = sm[i2] > thr;
      if (hot && !above && i2 - last >= 3) {
        if (last > -99) gaps.push(i2 - last);
        last = i2;
      }
      above = hot;
    }
    var rate = gaps.length ? (gaps.length + 1) / (b - a) : 0;
    var mean = 0, v = 0;
    for (i = 0; i < gaps.length; i++) mean += gaps[i];
    mean /= Math.max(1, gaps.length);
    for (i = 0; i < gaps.length; i++) v += (gaps[i] - mean) * (gaps[i] - mean);
    /* доминирующая частота модуляции огибающей (автокорреляция, лаги 8..250 мс):
       она обязана РАСТИ со скоростью пальца — это и есть «зёрна за пальцем» */
    var m2 = 0;
    for (i = 0; i < en.length; i++) m2 += en[i];
    m2 /= Math.max(1, en.length);
    for (i = 0; i < en.length; i++) en[i] -= m2;
    /* главная частота модуляции — автокорреляция огибающей. Берём ПЕРВЫЙ
       локальный максимум: у потока коротких всплесков автокорреляция больше
       всего на самых малых лагах (ширина всплеска), и глобальный максимум
       там же — он ничего не говорит о частоте срывов. Лаги 22..100 мс,
       это 10..45 срывов в секунду. */
    var lag0 = Math.max(2, Math.round(0.022 * SR / hop));
    var lag1 = Math.min(en.length - 1, Math.round(0.1 * SR / hop));
    var cc = [], lag, c;
    for (lag = lag0; lag <= lag1; lag++) {
      c = 0;
      for (i = 0; i + lag < en.length; i++) c += en[i] * en[i + lag];
      cc.push(c);
    }
    var bestLag = 0, best = 0, kk;
    for (kk = 1; kk + 1 < cc.length; kk++) {
      if (cc[kk] >= cc[kk - 1] && cc[kk] > cc[kk + 1]) { bestLag = lag0 + kk; break; }
    }
    if (!bestLag) {
      for (kk = 0; kk < cc.length; kk++) if (cc[kk] > best) { best = cc[kk]; bestLag = lag0 + kk; }
    }
    return {
      rate: rate,
      irr: gaps.length > 1 ? Math.sqrt(v / gaps.length) / mean : 0,
      hz: bestLag ? Math.round(1 / (bestLag * hop / SR)) : 0
    };
  }

  /* общий набор метрик по записанному сигналу */
  function metrics(ch, tag) {
    var idle = stat(ch, 0.0, 0.08);
    var slow = stat(ch, 0.20, 0.48), fast = stat(ch, 0.65, 0.93);
    var after = stat(ch, 1.05, 1.18);
    var e = env(ch, 0.20, 0.93);
    var bs = bands(ch, 0.20, 0.48), bf = bands(ch, 0.65, 0.93);
    var gs = grain(ch, 0.12, 0.50), gf = grain(ch, 0.57, 0.95);
    return tag + ' idle=' + fmt(idle.rms, 5) +
      ' rms=' + fmt(slow.rms, 4) + '->' + fmt(fast.rms, 4) +
      ' zcr=' + (slow.zcr | 0) + '->' + (fast.zcr | 0) +
      ' mod=' + fmt(e.mod, 2) +
      ' low=' + fmt(bs.low, 3) + '/' + fmt(bf.low, 3) +
      ' bal=' + bs.bal + '>' + bf.bal +
      ' cen=' + (bs.cen | 0) + '->' + (bf.cen | 0) +
      ' grain=' + (gs.rate | 0) + '/' + fmt(gs.irr, 2) + '/' + gs.hz +
      '->' + (gf.rate | 0) + '/' + fmt(gf.irr, 2) + '/' + gf.hz +
      ' rel=' + fmt(fast.rms > 0 ? after.rms / fast.rms : 0, 3) +
      ' win=' + fmt(e.hi, 4) + ' pk=' + fmt(peakOf(ch), 3) + ' dc=' + fmt(slow.dc, 4) +
      ' [' + e.bars + ']';
  }

  /* Живая проверка: голос трения должен появляться, когда водим пальцем по
      коже, и закрываться, когда перестаём. Оффлайн-рендер этого не доказывает. */
  function live() {
    var d = window.__DBG, S = window.__GS;
    var cv = document.querySelector('canvas');
    if (!cv) { report('LIVE no-canvas'); return; }
    report('LIVE start gs=' + (S ? 1 : 0) + ' au=' + (d.au ? 1 : 0));
    var b = document.getElementById('startBtn');
    if (b) b.click();
    var W = window.innerWidth, H = window.innerHeight, pt = null;
    /* ищем точку, попадание по которой даёт голос: сетка вокруг центра кадра */
    var xs = [0.50, 0.46, 0.54, 0.50, 0.50, 0.42, 0.58];
    var ys = [0.50, 0.46, 0.50, 0.42, 0.58, 0.54, 0.46];
    function fire(x, y, type) {
      cv.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerType: 'mouse', bubbles: true }));
    }
    function sweep(i) {
      document.title = 'LIVE sweep ' + i + ' rub=' + (d.au.rub ? 1 : 0);
      if (i >= xs.length) { report('LIVE no-hit score=' + S.score); return; }
      var x = Math.round(W * xs[i]), y = Math.round(H * ys[i]);
      fire(x, y, 'pointerdown');
      for (var k = 0; k < 8; k++) fire(x + k * 9, y + k * 5, 'pointermove');
      if (d.au.rub) { pt = [x, y]; onHit(); return; }
      setTimeout(function () { sweep(i + 1); }, 30);
    }
    function onHit() {
      var gOn = d.au.rub ? d.au.rub.g.gain.value : 0;
      var state = d.au.ctx ? d.au.ctx.state : 'none';
      /* палец замирает:rubFrame должен погасить и закрыть граф */
      var t0 = performance.now();
      var poll = setInterval(function () {
        if (d.au.rub) return;
        clearInterval(poll);
        report('LIVE hit=' + pt.join(',') + ' ctx=' + state + ' gain_on=' + (Math.round(gOn * 1000) / 1000) +
          ' closed_after_ms=' + Math.round(performance.now() - t0) + ' score=' + S.score);
      }, 40);
    }
    sweep(0);
  }

  var tries = 0;
  var mode = (location.search || '').indexOf('old') >= 0 ? 'old'
    : ((location.search || '').indexOf('live') >= 0 ? 'live' : 'new');
  function run() {
    var d = window.__DBG;
    if (!d) {
      if (++tries < 300) { setTimeout(run, 30); return; }
      report('NO-DEBUG-BUILD');
      return;
    }
    if (mode === 'live') { live(); return; }
    if (!window.OfflineAudioContext && !window.webkitOfflineAudioContext) { report('NO-OFFLINE-AUDIO'); return; }
    if (mode === 'old') {
      renderOld(function (o) { report(o ? metrics(o, 'OLD') : 'NO-RENDER-OLD'); });
    } else if ((location.search || '').indexOf('denim=1') >= 0) {
      /* «Игорь»: тот же ход пальца по той же модели, но мешок в джинсе.
         Ждём сдвига тембра вверх: скрип ниток, меньше мякоти. */
      renderNew(function (a) {
        renderNew(function (b) {
          report((a ? metrics(a, 'SKIN') : 'NO-SKIN') + ' ||| ' + (b ? metrics(b, 'DENIM') : 'NO-DENIM'));
        }, 'denim', 'denim');
      }, 'skin');
    } else if ((location.search || '').indexOf('hot=1') >= 0) {
      renderNew(function (h) { report(h ? metrics(h, 'HOT') : 'NO-RENDER-HOT'); }, 'hot', 'hot');
    } else {
      renderNew(function (n) { report(n ? metrics(n, 'NEW') : 'NO-RENDER-NEW'); });
    }
  }
  run();
})();
