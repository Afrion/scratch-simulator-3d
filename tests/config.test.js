/* cfgGet (js1_core.js): пустая строка = «не задано», 0/false не подменяются,
   обход не-объектов, спуск по собственным полям, и главное — доезжает ли
   вообще config/default.json (пути считаются от runtime-ветки). Отдельно —
   гейт чит-панели (js5_loop.js:cheatEnabled) и границы из боевого конфига. */
'use strict';
const fs = require('fs');
const path = require('path');
const H = require('../tools/test.js');
const { test, assert, eq } = H;

/* конфиг теста намеренно ОТЛИЧАЕТСЯ от дефолтов в коде: иначе проверка
   «конфиг читается» была бы пустой */
const G = H.loadGame();
const s = G.surface;

test('cfgGet: читает то, что реально лежит в CFG (runtime.*)', () => {
  eq(s.cfgGet('runtime.player.maxLen', 0), 12, 'runtime.player.maxLen из конфига');
  eq(s.cfgGet('runtime.bestKey', 'x'), 'test_best_key', 'runtime.bestKey из конфига');
  eq(s.cfgGet('meta.version', 'x'), '0.0-test', 'meta.* читается');
});

test('cfgGet: пустая строка трактуется как «не задано»', () => {
  eq(s.cfgGet('runtime.leaderboard.url', 'http://def'), 'http://def', 'url="" → дефолт');
  eq(s.cfgGet('runtime.leaderboard.anonKey', 'KEY'), 'KEY', 'anonKey="" → дефолт');
});

test('cfgGet: 0, false и пустое-в-числе НЕ подменяются дефолтом', () => {
  const cfg = H.testConfig();
  cfg.runtime.probe = { zero: 0, no: false, neg: -5, str0: '0', nil: null, emptyArr: [], nan: 0 };
  const g = H.loadGame({ config: cfg });
  eq(g.surface.CFG.runtime.probe.zero, 0, 'конфиг дошёл');
  eq(g.surface.cfgGet('runtime.probe.zero', 42), 0, '0 — это значение, а не «не задано»');
  eq(g.surface.cfgGet('runtime.probe.no', true), false, 'false — это значение');
  eq(g.surface.cfgGet('runtime.probe.neg', 7), -5, 'отрицательное — это значение');
  eq(g.surface.cfgGet('runtime.probe.str0', 7), '0', 'строка "0" — это значение');
  eq(g.surface.cfgGet('runtime.probe.nil', 'D'), 'D', 'null = не задано');
  eq(g.surface.cfgGet('runtime.probe.emptyArr', 'D').length, 0, 'пустой массив — значение');
});

test('cfgGet: обход не-объектов и недостающих веток возвращает дефолт', () => {
  eq(s.cfgGet('runtime.leaderboard.url.deep', 'D'), 'D', 'ушли в строку — дефолт');
  eq(s.cfgGet('meta.title.a.b.c', 'D'), 'D', 'глубина в строке');
  eq(s.cfgGet('нет.такого.вовсе', 'D'), 'D', 'нет ветки');
  eq(s.cfgGet('', 'D'), 'D', 'пустой путь');
  eq(s.cfgGet('runtime.leaderboard', 'D').top, 5, 'сам объект отдаётся');
  eq(s.cfgGet(undefined, 'D'), 'D', 'путь undefined');
});

test('контраст: lbCfg читает runtime.leaderboard напрямую и конфиг ВИДИТ', () => {
  /* lbCfg (js6) читает CFG.runtime.leaderboard НАПРЯМУЮ и потому видит конфиг:
     это контрастный пример того, как должен работать cfgGet */
  eq(s.lbCfg().timeoutMs, 10, 'timeoutMs из runtime.leaderboard');
  eq(s.lbCfg().minScore, 5, 'minScore из runtime.leaderboard');
  eq(s.lbConfigured(), false, 'url пуст → таблица выключена');
});

test('cfgGet: не-`meta`/не-`runtime` пути считаются от runtime-ветки', () => {
  /* как описано в AGENTS.md: cfgGet('player.minLen') = runtime.player.minLen */
  eq(s.cfgGet('player.maxLen', 20), 12, 'player.maxLen → runtime.player.maxLen=12 из конфига');
  eq(s.cfgGet('player.minLen', 2), 3, 'player.minLen=3 из конфига');
  eq(s.cfgGet('player.cookie', 'x'), 'test_name', 'player.cookie из конфига');
  eq(s.cfgGet('bestKey', 'x'), 'test_best_key', 'bestKey из конфига');
  eq(s.cfgGet('leaderboard.top', 0), 5, 'leaderboard.top из конфига');
  eq(s.cfgGet('debug.cheatPanel', null), true, 'debug.cheatPanel из конфига');
  /* явный runtime.* и meta.* — по-прежнему от корня */
  eq(s.cfgGet('runtime.bestKey', 'x'), s.cfgGet('bestKey', 'x'), 'runtime.bestKey == bestKey');
  eq(s.cfgGet('runtime.player.minLen', 2), s.cfgGet('player.minLen', 2), 'runtime.player.minLen == player.minLen');
  eq(s.cfgGet('meta.title', 'x'), 'TEST', 'meta.* читается от корня');
  /* сборочная ветка в страницу не едет — её в CFG нет, и путь от runtime даёт дефолт */
  eq(s.cfgGet('build.cdn', 'D'), 'D', 'build.* в runtime-ветке нет → дефолт');
});

test('cfgGet: спуск только по собственным полям (hasOwnProperty), а не по прототипу', () => {
  /* до правки `parts[i] in o` отдавал нативные функции Object вместо дефолта */
  eq(s.cfgGet('meta.toString', 'D'), 'D', 'meta.toString в конфиге нет → дефолт, а не Function');
  eq(s.cfgGet('player.toString', 'D'), 'D', 'player.toString → дефолт');
  eq(s.cfgGet('player.constructor', 'D'), 'D', 'player.constructor → дефолт');
  eq(s.cfgGet('leaderboard.hasOwnProperty', 'D'), 'D', 'hasOwnProperty → дефолт');
  eq(s.cfgGet('valueOf', 'D'), 'D', 'голый valueOf в runtime-ветке → дефолт');
  eq(s.cfgGet('meta.__proto__', 'D'), 'D', 'prototype-путь не открывается');
  /* собственное поле того же уровня при этом читается нормально */
  eq(s.cfgGet('meta.title', 'D'), 'TEST', 'собственное поле читается');
});

test('bestKey из конфига работает: рекорд читается и пишется по конфиг-ключу', () => {
  const g = H.loadGame({ seedStore: { test_best_key: '777', scratch3d_best: '111' } });
  eq(g.surface.S.best, 777, 'при загрузке best берётся из runtime.bestKey, а не из имени по умолчанию');
  g.surface.S.best = 900;
  g.surface.saveBest();
  eq(g.env.store.test_best_key, '900', 'saveBest пишет в конфиг-ключ');
  eq(g.env.store.scratch3d_best, '111', 'ключ по умолчанию не тронут, когда конфиг задал свой');
  /* если bestKey в конфиге не задан — работает дефолт кода scratch3d_best */
  const c2 = H.testConfig();
  delete c2.runtime.bestKey;
  const g2 = H.loadGame({ config: c2, seedStore: { scratch3d_best: '55' } });
  eq(g2.surface.S.best, 55, 'без bestKey в конфиге best читается из ключа по умолчанию');
  g2.surface.S.best = 60;
  g2.surface.saveBest();
  eq(g2.env.store.scratch3d_best, '60', 'и пишется туда же');
});

test('loadPlayerName: имя ищется в куке под КОНФИГУРОВАННЫМ именем', () => {
  /* config runtime.player.cookie = "test_name" — код обязан читать его, а не "s3d_name" */
  const g = H.loadGame({ seedCookie: { test_name: 'МАРИЯ' } });
  eq(g.surface.loadPlayerName(), 'МАРИЯ', 'кука test_name из конфига найдена');
  eq(g.surface.cookieGet('test_name'), 'МАРИЯ', 'имя куки тоже из конфига');
  eq(g.surface.cookieGet('s3d_name'), '', 'под захардкоженным именем куки нет');
});

test('чит-панель загорается только если конфиг разрешил (runtime.debug.cheatPanel)', () => {
  const on = H.loadGame();                       /* конфиг теста: cheatPanel = true */
  const cOff = H.testConfig();
  cOff.runtime.debug.cheatPanel = false;         /* как в config/default.json */
  const off = H.loadGame({ config: cOff });
  eq(on.surface.cheatEnabled(), true, 'cheatPanel=true → панель доступна');
  eq(off.surface.cheatEnabled(), false, 'cheatPanel=false → панель выключена');
  eq(off.surface.cheatShow(true), false, 'cheatShow не открывает панель и не запускает игру');
  eq(off.surface.cheatFeed({ code: 'KeyC' }), false, 'первая клавиша секрета не принимается');
  eq(off.env.els.cheat, undefined,
     'на выключенной панели код до DOM не доходит: элемент #cheat даже не запрошен');
  /* на включённой панели та же последовательность складывается */
  const seq = on.surface.CH_SEQ;
  eq(seq.length, 5, 'секрет — 5 клавиш');
  let last = false;
  seq.forEach(code => { last = on.surface.cheatFeed({ code: code }); });
  eq(last, true, 'c-h-e-a-t на включённой панели срабатывает');
});

test('гейт чит-панели перечитывается на каждой клавише (значение в момент ввода c-h-e-a-t)', () => {
  /* ровно то же поле конфигa ставит в true/false переменная CHEAT_ENABLED,
     поэтому «текущее значение» означает: флип конфигa виден СРАЗУ, без перезагрузки */
  const g = H.loadGame();                        /* конфиг теста: cheatPanel = true */
  const s = g.surface;
  eq(s.cheatEnabled(), true, 'cheatPanel=true → панель доступна');
  s.CFG.runtime.debug.cheatPanel = false;        /* выключили «на ходу» */
  eq(s.cheatEnabled(), false, 'cheatPanel=false → панель выключена');
  eq(s.cheatFeed({ code: 'KeyC' }), false, 'первая клавиша секрета не принимается');
  eq(s.cheatShow(true), false, 'панель не открывается и игра не стартует');
  s.CFG.runtime.debug.cheatPanel = true;         /* включили обратно */
  let last = false;
  s.CH_SEQ.forEach(code => { last = s.cheatFeed({ code: code }); });
  eq(last, true, 'после включения панели c-h-e-a-t снова срабатывает');
});

test('config/default.json: чит-панель выключена, границы имени и bestKey заданы', () => {
  /* проверяем НЕ только тестовый конфиг: боевой конфиг тоже часть контракта */
  const cfg = JSON.parse(fs.readFileSync(path.join(H.ROOT, 'config', 'default.json'), 'utf8'));
  eq(cfg.runtime.debug.cheatPanel, false, 'в боевом конфиге чит-панель выключена (её включает CHEAT_ENABLED или build --debug)');
  eq(typeof cfg.runtime.bestKey, 'string', 'runtime.bestKey задан');
  assert(cfg.runtime.bestKey.length > 0, 'runtime.bestKey пустой');
  eq(cfg.runtime.player.minLen, 2, 'minLen боевого конфига = нижней границе базы (schema.sql)');
  eq(cfg.runtime.player.maxLen, 20, 'maxLen боевого конфига = верхней границе базы');
  assert(!('build' in (cfg.runtime || {})), 'сборочная ветка build.* не должна ехать в runtime');
});
