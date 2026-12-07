/* События (js4_game.js): границы pickEvent, частоты на 20000 бросков,
   таблица EVENT_INFO, запуск/конец события и «крепнущий» минус льда.
   Всё — настоящими pickEvent / startEvent / updateEvents / endEvent. */
'use strict';
const H = require('../tools/test.js');
const { test, assert, eq, near, rng } = H;

const G = H.loadGame();
const s = G.surface;

function reset() {
  s.S.score = 0; s.S.best = 0; s.S.ach = {}; s.S.eventName = null; s.S.eventMult = 1;
  s.S.eventEnd = 0; s.S.iceBurn = 0; s.S.iceTarget = 0; s.S.iceStand = 0;
  s.S.goldIndex = -1; s.S.goldTouch = -1; s.S.playTime = 0; s.S.nextEventAt = 1e9;
  s.S.combo = 1; s.S.comboTier = 0; s.S.fastTime = 0; s.S.x5time = 0;
  s.S.eventsSurvived = 0; s.S.goldScore = 0; s.S.bonus = 1; s.S.bonusUntil = 0;
  s.S.lastScratchT = -10;
  /* костюм и форма новых событий: без сброса «надетое» пережило бы тест */
  s.S.ushanka = 0; s.S.vodka = 0; s.S.bandana = 0; s.S.negSkin = 0; s.S.negGrow = 0;
  s.S.coneHat = 0; s.S.chnShrink = 0; s.S.chnGray = 0;
  G.env.doc.getElementById('toasts').children.length = 0;
  G.env.doc.getElementById('eventBanner').innerHTML = '';
  G.env.doc.getElementById('eventBanner').className = 'hud';
}

/* ---------------- границы шансов ---------------- */
const BOUNDS = [
  [0, 'mex'], [0.05, 'mex'], [0.099, 'mex'], [0.0999999, 'mex'],
  [0.10, 'rus'], [0.15, 'rus'], [0.199, 'rus'], [0.1999999, 'rus'],
  [0.20, 'neg'], [0.25, 'neg'], [0.299, 'neg'], [0.2999999, 'neg'],
  [0.30, 'chn'], [0.35, 'chn'], [0.399, 'chn'], [0.3999999, 'chn'],
  [0.40, 'igor'], [0.42, 'igor'], [0.449, 'igor'], [0.4499999, 'igor'],
  [0.45, 'gold'], [0.60, 'gold'], [0.689, 'gold'], [0.6899999, 'gold'],
  [0.69, 'ice'], [0.75, 'ice'], [0.839, 'ice'], [0.8399999, 'ice'],
  [0.84, 'quake'], [0.90, 'quake'], [0.989, 'quake'], [0.9899999, 'quake'],
  [0.99, 'jew'], [0.995, 'jew'], [0.9999999, 'jew']
];
test('pickEvent: границы шансов на пограничных r (mex/rus/neg/chn/igor/gold/ice/quake/jew)', () => {
  BOUNDS.forEach(pair => { eq(s.pickEvent(pair[0]), pair[1], 'pickEvent(' + pair[0] + ')'); });
});

/* Четыре «одевающих» события (мексиканец, «Русский», «нИгорь», «Китаец»)
   выпадают с ОДИНАКОВЫМ шансом — это условие ТЗ, а не случайность. */
const WANT = { mex: 0.10, rus: 0.10, neg: 0.10, chn: 0.10, igor: 0.05,
               gold: 0.24, ice: 0.15, quake: 0.15, jew: 0.01 };

test('pickEvent: сумма долей ровно 100 % и границы стоят на своих местах', () => {
  const N = 100000;
  const got = {};
  for (let i = 0; i < N; i++) { const k = s.pickEvent((i + 0.5) / N); got[k] = (got[k] || 0) + 1; }
  let sum = 0;
  Object.keys(WANT).forEach(k => {
    sum += WANT[k];
    near(got[k] / N, WANT[k], 1 / N, 'доля ' + k);
  });
  near(sum, 1, 1e-12, 'сумма шансов');
  Object.keys(WANT).forEach(k => assert(got[k] > 0, 'ни одного выпадания ' + k));
});

test('pickEvent: 20000 бросков детерминированным ГПСЧ, допуск 4 сигма', () => {
  const N = 20000;
  const rnd = rng(20261203);
  const got = {};
  for (let i = 0; i < N; i++) { const k = s.pickEvent(rnd()); got[k] = (got[k] || 0) + 1; }
  Object.keys(WANT).forEach(k => {
    const p = WANT[k], exp = N * p, sig = Math.sqrt(N * p * (1 - p));
    const c = got[k] || 0;
    assert(Math.abs(c - exp) <= 4 * sig,
      k + ': выпало ' + c + ', ожидалось ' + exp + ' ±' + (4 * sig).toFixed(1) + ' (4σ)');
  });
});

/* ---------------- таблица событий ---------------- */
/* Длительности «голосовых» событий подогнаны под длину дорожки: Игорь,
   «Русский», «нИгорь» и «Китаец» играют целой записью один раз. */
const DUR = {
  mex: [10, 12], igor: [10, 12], gold: [10, 12], ice: [10, 12], quake: [10, 12], jew: [10, 12],
  rus: [13.20, 13.35], neg: [14.40, 14.65], chn: [19.10, 19.25]
};
test('EVENT_INFO: девять событий, множители и длительности из ТЗ', () => {
  const want = { mex: 50, rus: 50, neg: 50, chn: 50, igor: 200, gold: 15, ice: -1, quake: 10, jew: 500 };
  eq(Object.keys(s.EVENT_INFO).sort().join(','),
     'chn,gold,ice,igor,jew,mex,neg,quake,rus', 'набор событий');
  Object.keys(want).forEach(k => {
    eq(s.EVENT_INFO[k].mult, want[k], 'множитель ' + k);
    const d = s.EVENT_INFO[k].dur, lim = DUR[k];
    assert(d >= lim[0] && d <= lim[1], 'длительность ' + k + ' = ' + d + ', ожидалось ' + lim.join('..'));
    assert(s.EVENT_INFO[k].rar >= 1 && s.EVENT_INFO[k].rar <= 4, 'rar ' + k);
  });
  eq(s.EVENT_INFO.jew.rar, 4, 'jew — легендарное');
  assert(s.EVENT_INFO.ice.mult < 0, 'у льда множитель отрицательный');
});

test('EVENT_INFO: четыре «одевающих» события равны по шансу, множителю и редкости', () => {
  ['mex', 'rus', 'neg', 'chn'].forEach(k => {
    eq(s.EVENT_INFO[k].mult, 50, 'множитель ' + k + ' как у мексиканца');
    eq(s.EVENT_INFO[k].rar, 2, 'редкость ' + k + ' как у мексиканца');
    near(WANT[k], 0.10, 1e-12, 'шанс ' + k);
    eq(s.pickEvent(0.10 * ['mex', 'rus', 'neg', 'chn'].indexOf(k) + 0.05), k,
       k + ' занимает свой десяток');
  });
});

test('EVENT_INFO: баннер 2..5 слов, без множителя в тексте', () => {
  Object.keys(s.EVENT_INFO).forEach(k => {
    const t = String(s.EVENT_INFO[k].text).trim();
    const words = t.split(/\s+/).filter(w => /\S/.test(w));
    assert(words.length >= 2 && words.length <= 5, k + ': в баннере ' + words.length + ' слов — ' + JSON.stringify(t));
    assert(!/x\d/.test(t), k + ': в баннер пролез множитель — ' + t);
  });
});

/* ---------------- запуск и конец события ---------------- */
const ALL_KINDS = ['mex', 'rus', 'neg', 'chn', 'igor', 'gold', 'ice', 'quake', 'jew'];

test('startEvent: ставит множитель/таймер и ТОЛЬКО баннер (тост событию запрещён)', () => {
  ALL_KINDS.forEach(kind => {
    reset();
    s.startEvent(kind);
    eq(s.S.eventName, kind, 'eventName');
    eq(s.S.eventMult, s.EVENT_INFO[kind].mult, 'eventMult для ' + kind);
    eq(s.S.eventEnd, s.EVENT_INFO[kind].dur, 'eventEnd = dur при playTime = 0');
    const b = G.env.doc.getElementById('eventBanner');
    eq(b.innerHTML, s.EVENT_INFO[kind].text, 'баннер ' + kind);
    eq(b.className, 'hud rar' + s.EVENT_INFO[kind].rar, 'класс редкости для ' + kind);
    eq(G.env.doc.getElementById('toasts').children.length, 0, 'тоста у события быть не должно: ' + kind);
    s.endEvent();
  });
});

test('startEvent: побочные эффекты по виду события не роняют игру', () => {
  ALL_KINDS.forEach(kind => {
    reset();
    s.startEvent(kind);
    if (kind === 'igor') eq(G.env.doc.getElementById('centerMsg').innerHTML, 'Игорь, чеши лучше!', 'реплика Игоря');
    if (kind === 'ice') eq(s.S.iceTarget, 1, 'лёд включён');
    if (kind === 'quake') eq(s.S.quake, 1, 'землетрясение включено');
    if (kind === 'gold') assert(s.S.goldIndex === 0 || s.S.goldIndex === 1, 'золотая доля выбрана: ' + s.S.goldIndex);
    if (kind === 'jew') assert(s.S.flareT > 0, 'блик камня заведён');
    /* новые события заводят свой костюм ненулем, а не единицей: пружина
       надевания считается по этому полю, и щелчка «сверху надели» быть не должно */
    if (kind === 'rus') { eq(s.S.vodka, 0.001, 'бутылки заведены'); eq(s.S.ushanka, 0.001, 'ушанка заведена'); }
    if (kind === 'neg') eq(s.S.bandana, 0.001, 'бандана заведена');
    if (kind === 'chn') eq(s.S.coneHat, 0.001, 'конусная шляпа заведена');
    s.endEvent();
  });
});

/* Поля костюма и формы ОБЯЗАНЫ доезжать ровно до 0: на нулях держатся
   видимость предметов (visible), гейт волос и «нет события — нет формы». */
const FIELDS = { rus: ['vodka', 'ushanka'], neg: ['bandana', 'negSkin', 'negGrow'],
                 chn: ['coneHat', 'chnShrink', 'chnGray'] };
const NEW_FIELDS = ['vodka', 'ushanka', 'bandana', 'negSkin', 'negGrow', 'coneHat', 'chnShrink', 'chnGray'];

test('updateEvents: костюм доезжает до 1 во время события и строго до 0 после', () => {
  Object.keys(FIELDS).forEach(kind => {
    reset();
    s.startEvent(kind);
    for (let i = 0; i < 400; i++) s.updateEvents(0.1);      // 40 с: хватает даже «Китайцу»
    FIELDS[kind].forEach(f => eq(s.S[f], 1, kind + ': поле ' + f + ' полностью надето'));
    NEW_FIELDS.filter(f => FIELDS[kind].indexOf(f) < 0)
      .forEach(f => eq(s.S[f], 0, kind + ': чужое поле ' + f + ' осталось нулём'));
    s.endEvent();
    for (let i = 0; i < 600; i++) s.updateEvents(0.1);
    NEW_FIELDS.forEach(f => eq(s.S[f], 0, kind + ': после конца ' + f + ' = 0'));
  });
});

test('shapeCalc: рост «нИгоря», сдувание «Китайца» и проседание под бутылку', () => {
  reset();
  let q = s.shapeCalc();
  eq(q.on, false, 'без события формы нет');
  eq([q.gx, q.gy, q.gz, q.lobe].join(','), '1,1,1,0', 'нейтральный множитель');
  s.S.negGrow = 1;
  q = s.shapeCalc();
  near(q.gx, 1 + s.GROW.kx, 1e-9, 'рост в стороны');
  near(q.gy, 1 + s.GROW.ky, 1e-9, 'рост в высоту');
  near(q.piv, s.GROW.piv, 1e-9, 'рост вокруг середины мешка, а не от шейки');
  assert(q.piv < 1.0, 'pivot роста ниже шейки: низ не уходит за спину');
  s.S.negGrow = 0; s.S.chnShrink = 1;
  q = s.shapeCalc();
  near(q.lobe, s.SHRINK.lobe, 1e-9, 'доли тянутся к своим центрам');
  near(q.gx, 1 - s.SHRINK.all, 1e-9, 'и весь мешок чуть подтянут');
  assert(q.gx < 1 && q.gy < 1 && q.gz < 1, '«Китаец» уменьшает, а не увеличивает');
  s.S.chnShrink = 0; s.S.vodka = 1;
  q = s.shapeCalc();
  near(q.lobe, s.BOTTLE_SINK, 1e-9, 'доля проседает внутрь бутылки');
  near(q.gx, 1, 1e-9, 'под бутылками остальной мешок не меняется');
  s.S.vodka = 0;
});

test('endEvent: сбрасывает множитель, лёд и подсказку золота', () => {
  reset();
  s.startEvent('ice');
  s.S.iceBurn = 5;
  s.endEvent();
  eq(s.S.eventName, null, 'событие снято');
  eq(s.S.eventMult, 1, 'множитель вернулся к 1');
  eq(s.S.iceTarget, 0, 'iceTarget обнулён');
  eq(s.S.iceBurn, 0, 'iceBurn обнулён');
  eq(s.S.goldTouch, -1, 'подсказка золота спрятана');
  eq(G.env.doc.getElementById('eventBanner').style.opacity, '0', 'баннер погашен');
});

test('updateEvents: минус льда крепнет от чесания, упирается в ICE_CAP и тает в покое', () => {
  reset();
  s.startEvent('ice');
  eq(s.S.eventMult, -1, 'старт льда = −1');
  s.S.iceBurn = 2.5;
  s.S.lastScratchT = G.env.clock.t * 0.001;   /* «почесали прямо сейчас» */
  s.updateEvents(0.1);
  near(s.S.eventMult, -3.5, 1e-9, 'после чесания −3.5');
  s.S.iceBurn = 999;
  s.updateEvents(0.1);
  eq(s.S.eventMult, -s.ICE_CAP, 'потолок минуса = −ICE_CAP');
  /* в покое (больше 1.2 с без чесания) минус отпускает по 0.25/с */
  s.S.iceBurn = 5;
  G.env.clock.t += 5000;
  s.updateEvents(1);
  near(s.S.iceBurn, 4.75, 1e-9, 'iceBurn растаял за 1 с покоя');
  near(s.S.eventMult, -5.75, 1e-9, 'минус стал мягче');
  s.endEvent();
  s.updateEvents(0.1);
  eq(s.S.eventMult, 1, 'после конца события множитель 1');
});

test('updateEvents: событие дожило до конца — +1 к eventsSurvived (ачивка a6)', () => {
  reset();
  s.startEvent('gold');
  s.S.playTime = s.EVENT_INFO.gold.dur + 0.001;
  s.updateEvents(0.1);
  eq(s.S.eventsSurvived, 1, 'счётчик пережитых событий');
  eq(s.S.eventName, null, 'событие закрылось само');
});

test('updateEvents: a3 «В ударе» копится только пока комбо x5', () => {
  reset();
  s.S.combo = 5;
  for (let i = 0; i < 20; i++) s.updateEvents(0.1);
  near(s.S.x5time, 2, 1e-9, '2 секунды на x5');
  eq(s.S.ach.a3, undefined, 'раньше 3 с достижения нет');
  s.updateEvents(1);
  eq(s.S.ach.a3, 1, 'a3 на 3-й секунде');
  s.S.combo = 1;
  s.updateEvents(0.5);
  eq(s.S.x5time, 0, 'комбо упало — таймер обнулён');
});

test('startEvent без рода: выбор идёт через pickEvent по Math.random', () => {
  reset();
  const seen = {};
  for (let i = 0; i < 400; i++) { s.startEvent(); seen[s.S.eventName] = 1; s.endEvent(); }
  ['gold', 'ice', 'quake', 'rus', 'neg', 'chn'].forEach(k => assert(seen[k], 'из 400 естественных выбросов не выпало ' + k));
  reset();
});
