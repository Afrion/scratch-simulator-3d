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
  G.env.doc.getElementById('toasts').children.length = 0;
  G.env.doc.getElementById('eventBanner').innerHTML = '';
  G.env.doc.getElementById('eventBanner').className = 'hud';
}

/* ---------------- границы шансов ---------------- */
const BOUNDS = [
  [0, 'mex'], [0.05, 'mex'], [0.099, 'mex'], [0.0999999, 'mex'],
  [0.10, 'igor'], [0.12, 'igor'], [0.149, 'igor'], [0.1499999, 'igor'],
  [0.15, 'gold'], [0.30, 'gold'], [0.499, 'gold'], [0.4999999, 'gold'],
  [0.50, 'ice'], [0.60, 'ice'], [0.699, 'ice'], [0.6999999, 'ice'],
  [0.70, 'quake'], [0.90, 'quake'], [0.989, 'quake'], [0.9899999, 'quake'],
  [0.99, 'jew'], [0.995, 'jew'], [0.9999999, 'jew']
];
test('pickEvent: границы шансов на пограничных r (mex/igor/gold/ice/quake/jew)', () => {
  BOUNDS.forEach(pair => { eq(s.pickEvent(pair[0]), pair[1], 'pickEvent(' + pair[0] + ')'); });
});

test('pickEvent: сумма долей ровно 100 % и границы стоят на своих местах', () => {
  const want = { mex: 0.10, igor: 0.05, gold: 0.35, ice: 0.20, quake: 0.29, jew: 0.01 };
  const N = 100000;
  const got = {};
  for (let i = 0; i < N; i++) { const k = s.pickEvent((i + 0.5) / N); got[k] = (got[k] || 0) + 1; }
  let sum = 0;
  Object.keys(want).forEach(k => {
    sum += want[k];
    near(got[k] / N, want[k], 1 / N, 'доля ' + k);
  });
  near(sum, 1, 1e-12, 'сумма шансов');
  Object.keys(want).forEach(k => assert(got[k] > 0, 'ни одного выпадания ' + k));
});

test('pickEvent: 20000 бросков детерминированным ГПСЧ, допуск 4 сигма', () => {
  const N = 20000;
  const want = { mex: 0.10, igor: 0.05, gold: 0.35, ice: 0.20, quake: 0.29, jew: 0.01 };
  const rnd = rng(20261203);
  const got = {};
  for (let i = 0; i < N; i++) { const k = s.pickEvent(rnd()); got[k] = (got[k] || 0) + 1; }
  Object.keys(want).forEach(k => {
    const p = want[k], exp = N * p, sig = Math.sqrt(N * p * (1 - p));
    const c = got[k] || 0;
    assert(Math.abs(c - exp) <= 4 * sig,
      k + ': выпало ' + c + ', ожидалось ' + exp + ' ±' + (4 * sig).toFixed(1) + ' (4σ)');
  });
});

/* ---------------- таблица событий ---------------- */
test('EVENT_INFO: шесть событий, множители и длительности из ТЗ', () => {
  const want = { mex: 50, igor: 200, gold: 15, ice: -1, quake: 10, jew: 500 };
  eq(Object.keys(s.EVENT_INFO).sort().join(','), 'gold,ice,igor,jew,mex,quake', 'набор событий');
  Object.keys(want).forEach(k => {
    eq(s.EVENT_INFO[k].mult, want[k], 'множитель ' + k);
    assert(s.EVENT_INFO[k].dur >= 10 && s.EVENT_INFO[k].dur <= 12, 'длительность ' + k + ' = ' + s.EVENT_INFO[k].dur);
    assert(s.EVENT_INFO[k].rar >= 1 && s.EVENT_INFO[k].rar <= 4, 'rar ' + k);
  });
  eq(s.EVENT_INFO.jew.rar, 4, 'jew — легендарное');
  assert(s.EVENT_INFO.ice.mult < 0, 'у льда множитель отрицательный');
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
test('startEvent: ставит множитель/таймер и ТОЛЬКО баннер (тост событию запрещён)', () => {
  ['mex', 'igor', 'gold', 'ice', 'quake', 'jew'].forEach(kind => {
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
  ['mex', 'igor', 'gold', 'ice', 'quake', 'jew'].forEach(kind => {
    reset();
    s.startEvent(kind);
    if (kind === 'igor') eq(G.env.doc.getElementById('centerMsg').innerHTML, 'Игорь, чеши лучше!', 'реплика Игоря');
    if (kind === 'ice') eq(s.S.iceTarget, 1, 'лёд включён');
    if (kind === 'quake') eq(s.S.quake, 1, 'землетрясение включено');
    if (kind === 'gold') assert(s.S.goldIndex === 0 || s.S.goldIndex === 1, 'золотая доля выбрана: ' + s.S.goldIndex);
    if (kind === 'jew') assert(s.S.flareT > 0, 'блик камня заведён');
    s.endEvent();
  });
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
  ['gold', 'ice', 'quake'].forEach(k => assert(seen[k], 'из 400 естественных выбросов не выпало ' + k));
  reset();
});
