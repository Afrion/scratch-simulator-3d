/* «Золотое яичко» (js4_game.js scratchMove + js2c_sac_gold.js goldMaskAt):
   засчёт только по маске доли, порог GOLD_TOUCH, «мимо»-пиксели не переносятся.
   scratchMove вызывается НАСТОЯЩЕЙ функцией игры; стабится только окружение
   (камера/луч/мешок), которого в Node нет. */
'use strict';
const H = require('../tools/test.js');
const { test, assert, eq, near } = H;

const G = H.loadGame();
const s = G.surface;
const FORM = s.FORM;

/* окружение: луч всегда возвращает одну точку, которую подставляем сами */
const HIT = { list: [] };
function setHit(x, y, z) { HIT.list = [{ point: { x: x, y: y, z: z }, face: null, object: {}, distance: 1 }]; }
function miss() { HIT.list = []; }
function setEnv() {
  s.raycaster = { setFromCamera() {}, intersectObject() { return HIT.list; } };
  s.camera = { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } };
  s.pointerNDC = { set() { return this; } };
  s.sacMesh = { worldToLocal(v) { return v; }, localToWorld(v) { return v; } };
}
setEnv();

const L0 = FORM.lobes[0];
/* точка на оси доли на «радиусе» q (суперэллипсоид: по оси a === q) */
function onLobe0(q) { return { x: L0.cx + q * L0.rx, y: L0.cy, z: L0.cz }; }
/* верхушка ствола — далеко за пределами обеих долей */
const FAR = { x: 0, y: FORM.y0 + 0.98 * FORM.H, z: 0 };

function resetMove() {
  s.lastX = null; s.lastY = null; s.lastMoveT = 0; s.scratchAccum = 0; s.scratchCount = 0;
  s.S.score = 0; s.S.best = 0; s.S.ach = {}; s.S.combo = 1; s.S.comboTier = 0; s.S.fastTime = 0;
  s.S.eventMult = 1; s.S.bonus = 1; s.S.bonusUntil = 0; s.S.phase = 'play';
  s.S.goldIndex = 0; s.S.goldTouch = -1; s.S.eventName = 'gold';
  s.S.iceBurn = 0; s.S.overheat = 0; s.S.overheated = false; s.S.sideAvg = 0;
  G.env.clock.t = 10000;
}

/* ---------------- маска доли ---------------- */
test('GOLD_TOUCH = 0.5 и маска доли: по телу 1, за краем плёнки 0', () => {
  eq(s.GOLD_TOUCH, 0.5, 'порог засчёта');
  near(s.goldMaskAt(L0.cx, L0.cy, L0.cz, 0), 1, 1e-9, 'центр доли 0');
  near(s.goldMaskAt(FORM.lobes[1].cx, FORM.lobes[1].cy, FORM.lobes[1].cz, 1), 1, 1e-9, 'центр доли 1');
  near(s.goldMaskAt(FAR.x, FAR.y, FAR.z, 0), 0, 1e-9, 'верхушка ствола — не золото');
  near(s.goldMaskAt(L0.cx, L0.cy, L0.cz, 1), 0, 1e-9, 'доли не путаются: центр доли 0 для доли 1 не золото');
});

test('золотая плёнка накрывает яичко ЦЕЛИКОМ: на поверхности q=1 она сплошная', () => {
  const q1 = onLobe0(1.0);
  const m1 = s.goldMaskAt(q1.x, q1.y, q1.z, 0);
  assert(m1 >= s.GOLD_TOUCH, 'на поверхности доли засчёт обязан быть: маска ' + m1);
  assert(m1 > 0.98 && m1 < 1, 'q=1 — почти сплошное золото, но уже в начале мягкой кромки (q0=0.99): ' + m1);
  /* по всему телу доли плёнка непрозрачна */
  for (let q = 0; q <= 1.0; q += 0.05) {
    const p = onLobe0(q);
    assert(s.goldMaskAt(p.x, p.y, p.z, 0) > 0.98, 'на q=' + q.toFixed(2) + ' маска ' + s.goldMaskAt(p.x, p.y, p.z, 0));
  }
  const q0 = onLobe0(s.GOLD_EDGE.q0);
  near(s.goldMaskAt(q0.x, q0.y, q0.z, 0), 1, 1e-9, 'до q0 — ровно 1');
});

test('граница засчёта лежит в мягкой кромке (GOLD_EDGE), а не на глазу', () => {
  const mid = onLobe0(1.055), out = onLobe0(1.10), far = onLobe0(s.GOLD_EDGE.q1 + 0.01);
  assert(s.goldMaskAt(mid.x, mid.y, mid.z, 0) >= s.GOLD_TOUCH, 'середина кромки (~4 мм от доли) должна засчитываться');
  assert(s.goldMaskAt(out.x, out.y, out.z, 0) < s.GOLD_TOUCH, 'уже за кромкой — не золото');
  near(s.goldMaskAt(far.x, far.y, far.z, 0), 0, 1e-9, 'после q1 маски нет вовсе');
  /* монотонность: чем дальше от доли, тем меньше маска */
  let prev = 2;
  for (let q = 0.2; q <= 1.4; q += 0.02) {
    const m = s.goldMaskAt(onLobe0(q).x, onLobe0(q).y, onLobe0(q).z, 0);
    assert(m <= prev + 1e-9, 'маска не убывает при q=' + q.toFixed(2) + ': ' + m + ' > ' + prev);
    prev = m;
  }
});

/* ---------------- правило накопления в scratchMove ---------------- */
test('золотое событие: очки капает ТОЛЬКО движение по золоту', () => {
  resetMove();
  setHit(onLobe0(0.0).x, onLobe0(0.0).y, onLobe0(0.0).z);
  s.scratchMove(100, 100);
  s.scratchMove(100, 110);          /* 10 px по золоту → одно очко */
  eq(s.S.goldTouch, 1, 'подсказка HUD: палец по золоту');
  eq(s.S.score, 1, '10 px по золоту = 1 очко (x1)');
  s.scratchMove(100, 120);          /* ещё 10 px → ещё очко */
  eq(s.S.score, 2, '20 px по золоту = 2 очка');
});

test('золотое событие: 200 px МИМО золота — ноль очков, «мимо»-пиксели не копятся', () => {
  resetMove();
  setHit(FAR.x, FAR.y, FAR.z);
  s.scratchMove(100, 100);
  for (let i = 1; i <= 10; i++) {
    s.scratchMove(100, 100 + 20 * i);
    eq(s.S.goldTouch, 0, 'палец мимо золота, подсказка = 0');
  }
  eq(s.S.score, 0, 'очки мимо золота не начисляются');
  eq(s.scratchAccum, 0, 'копилка хода обнулена, а не копит «недоход»');
  assert(s.S.lastScratchT > 0, 'трение/физика мимо золота продолжают работать (lastScratchT обновлён)');
});

test('правило переноса: 9 px мимо + 6 px по золоту НЕ дают очко', () => {
  resetMove();
  setHit(FAR.x, FAR.y, FAR.z);
  s.scratchMove(100, 100);
  s.scratchMove(100, 109);           /* 9 px мимо */
  eq(s.scratchAccum, 0, 'после хода мимо копилка пуста');
  setHit(onLobe0(0).x, onLobe0(0).y, onLobe0(0).z);
  s.scratchMove(100, 115);           /* 6 px по золоту */
  eq(s.S.score, 0, 'иначе 9 «мимо» + 6 «по золоту» дали бы очко — правило бы обходилось');
  s.scratchMove(100, 124);           /* ещё 9 px по золоту: накопилось 15 */
  eq(s.S.score, 1, 'очко пришло честно, по 10 px золота');
  near(s.scratchAccum, 5, 1e-9, 'остаток копилки — из золота, а не из «мимо»');
});

test('золотое событие: медленный ход (<= 0.6 px) очков не даёт вообще', () => {
  resetMove();
  setHit(onLobe0(0).x, onLobe0(0).y, onLobe0(0).z);
  s.scratchMove(100, 100);
  for (let i = 1; i <= 30; i++) s.scratchMove(100 + i * 0.5, 100);
  eq(s.S.score, 0, 'порог dist > 0.6 из scratchMove');
  eq(s.scratchAccum, 0, 'и копилка пуста');
});

test('золотое событие: кромка маски реально делит ход на «платный» и «бесплатный»', () => {
  resetMove();
  const inside = onLobe0(1.0), outside = onLobe0(1.15);
  setHit(inside.x, inside.y, inside.z);
  s.scratchMove(100, 100);
  s.scratchMove(100, 112);            /* 12 px по сплошному золоту */
  eq(s.S.score, 1, 'inside — очко');
  setHit(outside.x, outside.y, outside.z);
  const before = s.S.score;
  for (let i = 1; i <= 5; i++) s.scratchMove(100, 112 + 20 * i);
  eq(s.S.score, before, 'за кромкой плёнки — ни очка');
});

test('вне «золота» тот же ход платит как обычно, goldTouch = −1', () => {
  resetMove();
  s.S.eventName = 'quake'; s.S.eventMult = 10; s.S.goldIndex = -1;
  setHit(FAR.x, FAR.y, FAR.z);
  s.scratchMove(100, 100);
  for (let i = 1; i <= 10; i++) s.scratchMove(100, 100 + 20 * i);
  eq(s.S.goldTouch, -1, 'подсказка золота спрятана вне события');
  eq(s.S.score, 200, '200 px хода × x10 события = 200 очков');
});

test('луч мимо мешка: золотая подсказка прячется, ход сбрасывается', () => {
  resetMove();
  setHit(onLobe0(0).x, onLobe0(0).y, onLobe0(0).z);
  s.scratchMove(100, 100);
  miss();
  s.scratchMove(100, 200);
  eq(s.S.goldTouch, -1, 'палец вне мешка');
  eq(s.lastX, null, 'последняя точка сброшена — следующий ход не «тянется» через пустоту');
  eq(s.S.score, 0, 'очков нет');
});

test('phase !== play: чесание не работает вообще', () => {
  resetMove();
  s.S.phase = 'pause';
  setHit(onLobe0(0).x, onLobe0(0).y, onLobe0(0).z);
  s.scratchMove(100, 100);
  s.scratchMove(100, 400);
  eq(s.S.score, 0, 'на паузе очков нет');
  eq(s.lastX, null, 'и след хода не запоминается');
});

test('goldMaskAtHit: без грани в попадании маска считается по точке (страховочная ветка)', () => {
  resetMove();
  const h = { point: { x: L0.cx, y: L0.cy, z: L0.cz }, face: null, object: {} };
  near(s.goldMaskAtHit(h), 1, 1e-9, 'центр доли по точке');
  const h2 = { point: { x: FAR.x, y: FAR.y, z: FAR.z }, face: null, object: {} };
  near(s.goldMaskAtHit(h2), 0, 1e-9, 'верхушка ствола по точке');
  /* рабочая ветка: маски по вершинам триангуляции в тесте нет (goldL/goldR
     строит buildSac, ему нужен THREE) — это зафиксировано в отчёте как шов */
  eq(s.goldL, null, 'goldL/goldR не построены: сборка сцены в unit-тесте не работает');
});
