/* Арифметика очков (js4_game.js addScore / setBonus / bonusMult /
   checkAchievements). Настоящие функции, только состояние выставлено. */
'use strict';
const H = require('../tools/test.js');
const { test, assert, eq, near, isNum } = H;

const G = H.loadGame();
const s = G.surface;

function reset() {
  s.S.score = 0; s.S.best = 0; s.S.ach = {}; s.S.combo = 1; s.S.comboTier = 0;
  s.S.eventMult = 1; s.S.eventName = null; s.S.goldScore = 0; s.S.bonus = 1;
  s.S.bonusUntil = 0; s.S.negFlash = 0; s.S.newRecordShown = false;
  s.S.goldIndex = -1; s.S.iceBurn = 0; s.S.x5time = 0; s.S.playTime = 0;
  G.env.doc.getElementById('toasts').children.length = 0;
}
function toasts() {
  return G.env.doc.getElementById('toasts').children.map(el => el.innerHTML);
}

test('addScore mode 0: комбо × бонус × множитель события', () => {
  reset();
  s.addScore(10, 0);
  eq(s.S.score, 10, 'база ×1');
  reset();
  s.S.combo = 5;
  s.addScore(10, 0);
  eq(s.S.score, 50, 'комбо x5');
  reset();
  s.S.combo = 3; s.S.eventMult = 15;
  s.addScore(2, 0);
  eq(s.S.score, 90, 'комбо x3 × золото x15');
  reset();
  s.S.combo = 2; s.S.eventMult = 10;
  s.setBonus(2, 5, 'пробуждение');
  s.addScore(4, 0);
  eq(s.S.score, 160, 'комбо × бонус × событие');
});

test('addScore mode 1: награда пасхалки — без множителя СОБЫТИЯ, но с комбо', () => {
  reset();
  s.S.combo = 5; s.S.eventMult = -3;
  s.addScore(300, 1);
  eq(s.S.score, 1500, '300 × комбо 5, минус события не трогает награду');
  reset();
  s.S.combo = 1; s.S.eventMult = 500;
  s.addScore(300, 1);
  eq(s.S.score, 300, 'множитель мексиканца на пасхалку не влияет');
  reset();
  s.S.combo = 2; s.setBonus(2, 5, 'x'); s.S.eventMult = 200;
  s.addScore(50, 1);
  eq(s.S.score, 200, 'бонус в mode 1 работает (50×2×2)');
});

test('addScore mode 2: ровно base, никаких множителей', () => {
  reset();
  s.S.combo = 5; s.S.eventMult = 500; s.setBonus(3, 5, 'x');
  s.addScore(1000, 2);
  eq(s.S.score, 1000, 'кодовое слово = ровно +1000');
  reset();
  s.S.combo = 5; s.S.eventMult = -12;
  s.addScore(200, 2);
  eq(s.S.score, 200, 'mode 2 не уходит в минус даже при льде');
});

test('addScore: отрицательный множитель льда снимает очки и НЕ уводит счёт ниже нуля', () => {
  reset();
  s.S.score = 100; s.S.eventMult = -1; s.S.combo = 1;
  s.addScore(30, 0);
  eq(s.S.score, 70, '100 − 30');
  reset();
  s.S.score = 5; s.S.eventMult = -12; s.S.combo = 5;
  s.addScore(30, 0);
  eq(s.S.score, 0, 'инвариант score >= 0 при −60');
  isNum(s.S.score, 'score обязан остаться числом');
  eq(s.S.negFlash, 1, 'красная вспышка цифр включена');
  /* инвариант на случайном потоке: никакая последовательность не даёт минус */
  reset();
  const rnd = H.rng(7);
  for (let i = 0; i < 4000; i++) {
    s.S.combo = 1 + (i % 5);
    s.S.eventMult = rnd() < 0.5 ? -Math.round(1 + rnd() * 11) : Math.round(1 + rnd() * 500);
    s.addScore(Math.round(rnd() * 50), 0);
    assert(s.S.score >= 0, 'score ушёл в минус на итерации ' + i + ': ' + s.S.score);
    assert(typeof s.S.score === 'number' && isFinite(s.S.score), 'score стал не числом на итерации ' + i + ': ' + s.S.score);
  }
});

test('addScore: чем выше комбо при льде, тем больше теряешь', () => {
  reset();
  s.S.score = 1000; s.S.eventMult = -5; s.S.combo = 1;
  s.addScore(10, 0);
  const lossSlow = 1000 - s.S.score;
  reset();
  s.S.score = 1000; s.S.eventMult = -5; s.S.combo = 5;
  s.addScore(10, 0);
  const lossFast = 1000 - s.S.score;
  eq(lossFast, lossSlow * 5, 'x5 комбо снимает в 5 раз больше');
});

test('setBonus / bonusMult: бонус действует срок и не складывается', () => {
  reset();
  eq(s.bonusMult(), 1, 'без бонуса — 1');
  G.env.clock.t = 10000;
  s.setBonus(2, 5, 'пробуждение');
  eq(s.bonusMult(), 2, 'бонус активен');
  eq(s.S.bonusLabel, 'пробуждение', 'подпись бонуса');
  G.env.clock.t = 10000 + 4000;
  eq(s.bonusMult(), 2, 'срок ещё не вышел');
  G.env.clock.t = 10000 + 6000;
  eq(s.bonusMult(), 1, 'срок вышел — дефолт, хотя S.bonus всё ещё 2');
  eq(s.S.bonus, 2, 'поле не обнуляется — сила именно в bonusMult()');
  s.setBonus(3, 5, 'a'); s.setBonus(2, 5, 'b');
  eq(s.bonusMult(), 2, 'новый бонус ЗАМЕЩАЕТ старый, а не складывается');
  G.env.clock.t = 10000;
});

test('addScore: рекорд и золотые очки', () => {
  reset();
  s.S.best = 100;
  s.addScore(150, 2);
  eq(s.S.best, 150, 'личный рекорд обновлён');
  eq(s.S.score, 150, 'счёт');
  reset();
  s.S.eventName = 'gold';
  s.addScore(400, 0);
  near(s.S.goldScore, 400, 0, 'очки «по золоту» копятся для a5');
  reset();
  s.S.eventName = 'quake';
  s.addScore(400, 0);
  eq(s.S.goldScore, 0, 'вне «золота» золотые очки не растут');
});

test('checkAchievements: семь порогов из ТЗ', () => {
  reset();
  s.addScore(499, 2); s.checkAchievements();
  eq(s.S.ach.a1, undefined, '499 очков — «Разогрев» ещё не дан');
  s.addScore(1, 2);
  eq(s.S.ach.a1, 1, 'a1 на 500');
  eq(s.S.ach.a2, undefined, 'a2 рано');
  s.addScore(2000, 2);
  eq(s.S.ach.a2, 1, 'a2 на 2500');
  s.addScore(7500, 2);
  eq(s.S.ach.a7, 1, 'a7 на 10000');
  reset();
  s.S.goldScore = 1000; s.checkAchievements();
  eq(s.S.ach.a5, 1, 'a5 «Золотые руки»');
  reset();
  s.S.playTime = 600; s.checkAchievements();
  eq(s.S.ach.a4, 1, 'a4 «Железные пальцы»');
  reset();
  s.S.eventsSurvived = 5; s.checkAchievements();
  eq(s.S.ach.a6, 1, 'a6 «Свидетель чудей»');
});

test('toast достижений не содержит undefined и не спамит повторами', () => {
  reset();
  s.addScore(600, 2);
  const t = toasts().join(' | ');
  assert(/Разогрев/.test(t), 'тост a1 не появился: ' + JSON.stringify(t));
  assert(!/undefined/.test(t), 'в тосте лезет undefined: ' + t);
  s.addScore(100, 2); s.checkAchievements();
  eq(toasts().filter(x => /Разогрев/.test(x)).length, 1, 'достижение не повторяется');
});

test('рекорд: тост ОДИН раз за заход и только когда чесание кончилось', () => {
  /* best пришёл из localStorage при загрузке (bestKey из конфига), saveBest не вызывался */
  const g = H.loadGame({ seedStore: { test_best_key: '500' } });
  const s2 = g.surface;
  eq(s2.S.best, 500, 'прежний рекорд прочитан из localStorage под конфиг-ключом');
  s2.S.score = 450; s2.S.ach = {}; s2.S.combo = 1; s2.S.eventMult = 1; s2.S.bonus = 1;
  s2.S.newRecordShown = false; s2.S.recordPending = false; s2.S.recordPrev = 0;
  s2.S.lastScratchT = s2.nowS();          /* палец ходит прямо сейчас */
  const box = g.env.doc.getElementById('toasts');
  const rec = () => box.children.filter(el => /НОВЫЙ РЕКОРД/.test(el.innerHTML));
  box.children.length = 0;
  s2.addScore(100, 0);                    /* 450 + 100 = 550 > 500 → рекорд побит */
  eq(rec().length, 0, 'пока палец ходит, тоста о рекорде нет');
  eq(s2.S.recordPending, true, 'флаг «побито» выставлен');
  eq(s2.S.recordPrev, 500, 'прежняя цифра запомнена до перезаписи');
  eq(s2.S.best, 550, 'best обновляется сразу — счётчик в HUD честный');
  eq(s2.flushRecordToast(false), false, 'раньше времени тост не выходит');
  s2.S.lastScratchT = s2.nowS() - (s2.REC_QUIET + 0.2);   /* палец замолчал */
  eq(s2.flushRecordToast(false), true, 'после паузы тост вышел');
  const t = rec().map(el => el.innerHTML).join(' | ');
  assert(/НОВЫЙ РЕКОРД/.test(t), 'тост о рекорде не появился: ' + JSON.stringify(t));
  assert(/Прежний: 500/.test(t), 'в тосте нет прежней цифры: ' + t);
  assert(/теперь 550/.test(t), 'в тосте нет новой цифры: ' + t);
  assert(!/undefined/.test(t), 'в тост лезет undefined: ' + t);
  /* дальше рекорд можно бить сколько угодно — тоста больше не будет */
  box.children.length = 0;
  s2.addScore(500, 0);
  eq(s2.flushRecordToast(true), false, 'повторного оповещения нет');
  eq(rec().length, 0, 'тост о рекорде не спамит');
  /* новый заход (restart обнуляет флаги) — побитый рекорд снова замечается */
  s2.S.newRecordShown = false; s2.S.recordPending = false; s2.S.recordPrev = 0;
  s2.addScore(100, 0);
  eq(s2.S.recordPending, true, 'в новом заходе флаг снова взводится');
  eq(s2.S.recordPrev, 1050, 'и прежней цифрой теперь последний рекорд');
});

test('addScore: scratchCount растёт только на положительном начислении', () => {
  reset();
  const c0 = s.scratchCount;
  s.addScore(10, 0);
  eq(s.scratchCount, c0 + 1, '+очко засчитано в счётчик чесаний');
  s.S.score = 0; s.S.eventMult = -1;
  s.addScore(10, 0);
  eq(s.scratchCount, c0 + 1, 'штраф не считается «очком»');
});
