/* Константы и профиль формы (js2a_form.js): CM, FORM.H, formHalf / formDep.
   THREE в unit-тесте — стаб, но эти функции THREE не зовут: считаем честно. */
'use strict';
const H = require('../tools/test.js');
const { test, assert, eq, near } = H;

const G = H.loadGame();
const s = G.surface;
const FORM = s.FORM, CM = s.CM;

test('константа формы: CM = 0.375 и FORM.H = 5.5 * CM', () => {
  eq(CM, 0.375, 'CM — 1 см объекта в юнитах сцены');
  eq(FORM.H, 5.5 * CM, 'высота тела');
  near(FORM.H, 2.0625, 1e-12, 'FORM.H в юнитах');
  eq(FORM.y0, -2.75 * CM, 'нижняя точка — центр по высоте');
  near(FORM.a, 1.955 * CM, 1e-12, 'полуширина в самом широком месте');
});

test('formHalf: вне ствола — ноль, внутри — положительная полуширина без NaN', () => {
  const TV0 = FORM.trunk[0];
  eq(s.formHalf(-1), 0, 'под низом ствола');
  eq(s.formHalf(TV0), 0, 'ровно нижняя граница');
  eq(s.formHalf(1), 0, 'верхушка');
  eq(s.formHalf(1.5), 0, 'выше тела');
  for (let v = 0; v <= 1.0001; v += 0.005) {
    const h = s.formHalf(v);
    assert(!isNaN(h), 'NaN в formHalf(' + v.toFixed(3) + ')');
    assert(h >= 0, 'formHalf(' + v.toFixed(3) + ') дал ' + h);
  }
  const peak = s.formHalf(0.34);
  assert(peak > 0.92 && peak < 0.94, 'самое широкое место профиля (v=0.34) = ' + peak + ', ожидалось ~0.93');
  assert(s.formHalf(0.68) < peak && s.formHalf(0.97) < s.formHalf(0.68), 'профиль сужается к шейке');
  assert(s.formHalf(0.235) > 0.4 && s.formHalf(0.235) < 0.7, 'низ ствола скруглён: formHalf(0.235) = ' + s.formHalf(0.235));
});

test('formDep: толщина ствола без NaN и вразумительных пределах', () => {
  let min = Infinity, max = -Infinity;
  for (let v = 0; v <= 1; v += 0.005) {
    const d = s.formDep(v);
    assert(!isNaN(d), 'NaN в formDep(' + v.toFixed(3) + ')');
    if (d < min) min = d;
    if (d > max) max = d;
  }
  assert(min > 0, ' formDep не должна быть нулевой/отрицательной: ' + min);
  near(max, FORM.dep, 1e-9, 'максимум толщины = FORM.dep');
});

test('formHalf / formDep непрерывны на сетке профиля (ступенек нет)', () => {
  for (let v = 0.21; v < 0.999; v += 0.007) {
    const a = s.formHalf(v), b = s.formHalf(v + 1e-4);
    assert(Math.abs(a - b) < 0.02, 'ступенька formHalf на v=' + v.toFixed(4) + ': ' + a + ' → ' + b);
    const c = s.formDep(v), d = s.formDep(v + 1e-4);
    assert(Math.abs(c - d) < 0.02, 'ступенька formDep на v=' + v.toFixed(4) + ': ' + c + ' → ' + d);
  }
});

test('профиль даёт корректную толщину и на середине, и у краёв (числа из example.png)', () => {
  /* в зоне долей ствол тоньше долей (FORM.depT), габарит вперёд/назад держат доли */
  const dMid = s.formDep(0.34);
  assert(dMid < 0.9, 'в зоне долей ствол обязан быть тоньше: formDep(0.34) = ' + dMid);
  assert(s.formHalf(0.38) > 0.9, 'в зоне долей ствол широкий по X: ' + s.formHalf(0.38));
  assert(s.formHalf(0.30) > 0.4 && s.formHalf(0.30) < 0.9, 'низ ствола скруглён, а не обрывается стеной: ' + s.formHalf(0.30));
});

test('доли: две, правая висит ниже левой, размеры положительны', () => {
  eq(FORM.lobes.length, 2, 'число долей');
  const a = FORM.lobes[0], b = FORM.lobes[1];
  ['rx', 'ry', 'ryu', 'rz'].forEach(k => assert(FORM.lobes[0][k] > 0 && FORM.lobes[1][k] > 0, k + ' положительна'));
  assert(a.cx < 0 && b.cx > 0, 'доли по разные стороны от середины');
  assert(b.cy < a.cy, 'правая по виду доля ниже левой (как на фото)');
  assert(Math.abs(a.cy - b.cy) < 0.2, 'разница высот долей умеренная: ' + Math.abs(a.cy - b.cy));
});

test('комбинация профиля formHalf*FORM.a*formDep без NaN на всём стволе', () => {
  const TV0 = FORM.trunk[0];
  for (let v = TV0 + 1e-4; v < 1; v += 0.0031) {
    const t = s.formHalf(v) * FORM.a * s.formDep(v);
    assert(!isNaN(t), 'NaN в габарите ствола при v=' + v.toFixed(4));
    assert(t >= 0 && t < FORM.a * FORM.dep * 1.01, 'габарит вышел за пределы: ' + t);
  }
});

test('formDep тотальна, как formHalf: вне профиля числа, а не NaN', () => {
  eq(s.formHalf(1.05), 0, 'formHalf за пределами — 0');
  /* верх профиля: последняя пара FORM.depT = (1.000, 1.000) → FORM.dep */
  near(s.formDep(1), FORM.dep, 1e-12, 'formDep ровно на v=1');
  near(s.formDep(1.05), FORM.dep, 1e-12, 'formDep(1.05) — верхнее значение профиля, а не NaN');
  eq(s.formDep(1.7), s.formDep(1.05), 'далеко за v=1 — то же значение, интерполяции за концом массива нет');
  near(s.formDep(0.9999), s.formDep(1), 1e-3, 'на стыке v=1 нет скачка');
  /* низ: DEPT0 = FORM.depT[0], ниже — нижняя пара */
  near(s.formDep(FORM.depT[0]), FORM.dep * FORM.depT[1], 1e-12, 'ровно нижняя граница');
  near(s.formDep(-0.5), FORM.dep * FORM.depT[1], 1e-12, 'под низом — нижнее значение профиля');
  /* габарит ствола не рассыпается и за пределами (TV0,1) */
  [FORM.trunk[0] - 0.2, 1.0, 1.05, 1.7, 9].forEach(v => {
    const t = s.formHalf(v) * FORM.a * s.formDep(v);
    assert(!isNaN(t), 'NaN в габарите при v=' + v);
    assert(t >= 0, 'габарит отрицательный при v=' + v + ': ' + t);
  });
});
