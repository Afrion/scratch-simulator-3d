/* Смоук загрузчика: оба обходных пути IIFE и чем они отличаются.
   Заодно — проверка, что тесты гоняют НАСТОЯЩИЙ код из src/, а не стаб. */
'use strict';
const H = require('../tools/test.js');
const { test, assert, eq, near, isNum } = H;

const G = H.loadGame();

test('loader: порядок файлов взят из tools/build.js', () => {
  eq(G.files.join(','), 'js1_core.js,js2a_form.js,js2b_phys.js,js2c_sac_gold.js,js2d_cover.js,js2e_sombrero.js,js2f_costume.js,js3_scene.js,js4_game.js,js5_loop.js,js6_meta.js', 'порядок склейки');
});

test('loader: ПУТЬ 1 (IIFE как есть) исполняется, но наружу ничего не отдаёт', () => {
  const A = H.loadGame({ mode: 'iife' });
  eq(A.mode, 'iife');
  eq(A.chars, G.chars, 'текст для обоих путей один и тот же');
  /* ни одного игрового имени в песочнице: ровно поэтому IIFE пришлось резать */
  eq(A.visible.length, 0, 'после прогона нет-IIFE во внешнем контексте видно: ' + A.visible.join(','));
  eq(typeof A.surface.pickEvent, 'undefined', 'pickEvent недоступен');
});

test('loader: ПУТЬ 2 (IIFE вырезан строкой + эпилог) даёт живой доступ к области видимости', () => {
  eq(G.mode, 'strip');
  assert(G.chars - G.strippedChars >= 14, 'обёртка IIFE реально вырезана из текста: вырезано ' + (G.chars - G.strippedChars) + ' символов');
  eq(typeof G.surface.pickEvent, 'function', 'pickEvent — настоящая функция из js4');
  eq(typeof G.surface.cleanName, 'function', 'cleanName — настоящая функция из js6');
  eq(typeof G.surface.scratchMove, 'function', 'scratchMove — настоящая функция из js4');
  assert(G.visible.length >= 40, 'экспортировано только ' + G.visible.length + ' имён');
});

test('loader: это код игры, а не стаб — pickEvent не знает про стабы и считает по-настоящему', () => {
  /* константы прямо из исходников */
  eq(G.surface.GOLD_TOUCH, 0.5, 'GOLD_TOUCH');
  near(G.surface.CM, 0.375, 0, 'CM');
  eq(G.surface.S.phase, 'start', 'состояние S создано настоящим js1');
  eq(G.surface.EVENT_INFO.jew.mult, 500, 'множитель jew из EVENT_INFO');
});

test('loader: ранний выход js1 (нет WebGL) виден как ошибка, а не как тихий «зелёный»', () => {
  /* проверяем тот же механизм, что и в бою: js1 делает fatal(...) и return,
     эпилог-экспорт до него не доходит — раннер обязан упасть, а не отдать
     пустую поверхность */
  let msg = '';
  try { H.loadGame({ noWebgl: true }); } catch (e) { msg = e.message; }
  assert(/ранний return/.test(msg), 'прогон без WebGL не помечен ошибкой: ' + JSON.stringify(msg));
});

test('loader: конфиг в тест доезжает в той же форме, что и в страницу', () => {
  const s = G.surface;
  eq(s.CFG.meta.title, 'TEST', 'meta из тестового конфига');
  assert(s.CFG.runtime && s.CFG.runtime.player, 'runtime.player есть — форма как у build.js');
  assert(!s.CFG.build, 'build.* в страницу не ездит');
});

test('loader: стабов хватает — игра дошла до хвоста js6 (имя из куки, панель РЕКОРДЫ)', () => {
  /* хвост js6 (loadPlayerName/updateWhoHud/bindMetaUi/lbRenderNote) обязан
     отработать: иначе проверка cleanName гоняла бы мёртвый модуль */
  eq(typeof G.surface.LB, 'object', 'var LB из js6');
  eq(G.surface.lbConfigured(), false, 'тестовый конфиг без url → таблица выключена');
  const note = G.env.doc.getElementById('lbNote').textContent;
  assert(/не задан адрес сервера/.test(note), 'lbRenderNote не отработал: ' + JSON.stringify(note));
});
