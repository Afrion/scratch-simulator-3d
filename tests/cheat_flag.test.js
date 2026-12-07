/* Живой переключатель чит-панели: строка `cheat_enabled` в таблице `settings`
   (supabase/schema.sql), которую игра читает В МОМЕНТ набора c-h-e-a-t
   (cfLoad в js6_meta.js → cheatPress/cheatAllowed в js5_loop.js).

   Смысл ровно один: переменная GitHub Actions до статической страницы не
   доезжает (её видит только раннер в момент сборки), поэтому «текущее значение»
   может жить только в хранилище, доступном браузеру. Значит переключение чита —
   один клик в Supabase Studio, без пересборки и без релиза.

   Здесь проверяются три границы, на которых это ломается:
     * флаг имеет силу ТОЛЬКО на странице, которой панель разрешена (cheat.html);
       включённый флаг не должен открывать панель в index.html;
     * флаг не прочитан (нет строки / база недоступна / мусор в значении) →
       решает то, что зашито в артефакт;
     * у страницы без права на чит сетевых запросов к базе нет вовсе. */
'use strict';
const fs = require('fs');
const path = require('path');
const H = require('../tools/test.js');
const { test, assert, eq } = H;

/* игра с подключенной базой (url+anonKey): имена и границы — как в default.json */
function gameDb() {
  const c = H.testConfig();
  c.runtime.leaderboard = {
    enabled: true, url: 'https://test.supabase.co', anonKey: 'anon-key-longer-than-10-chars',
    rpcTop: 'scores_top', rpcSubmit: 'scores_submit', rpcBest: 'scores_best',
    top: 5, timeoutMs: 10, retryMs: 0, minSubmitMs: 0, bestSyncMs: 0,
    minScore: 5, maxScore: 999999
  };
  return H.loadGame({ config: c });
}

/* fetch-стаб, проигрывающий цепочку промисов СИНХРОННО (как в tests/best.test.js):
   обработчик ответа — это ровно то, что проверяется, а микрозадача в
   синхронном тесте не отрабатывает. */
function sp(v, bad) {
  return {
    then: function (onOk, onErr) {
      try {
        if (bad) return onErr ? sp(onErr(v)) : sp(v, true);
        return onOk ? sp(onOk(v)) : sp(v);
      } catch (e) { return sp(e, true); }
    },
    "catch": function (onErr) {
      try { return (bad && onErr) ? sp(onErr(v)) : sp(v, bad); } catch (e) { return sp(e, true); }
    }
  };
}
function mkFetch(calls, respond) {
  return function (url, init) {
    const rec = { url: String(url), init: init || {} };
    calls.push(rec);
    const r = respond(rec) || {};
    const status = (r.status === undefined) ? 200 : r.status;
    const body = (r.body === undefined) ? [] : r.body;
    return sp({ ok: status === 200, status: status,
                json: function () { return sp(body); },
                text: function () { return sp(JSON.stringify(body)); } });
  };
}

test('cfParse: boolean из PostgREST, строковые true/false и мусор', () => {
  const s = H.loadGame().surface;
  [true, 1, '1', 'true', ' TRUE ', 'yes', 'on'].forEach(v => eq(s.cfParse(v), true, 'cfParse(' + JSON.stringify(v) + ') → true'));
  [false, 0, '0', 'false', ' Off ', 'no', 'off'].forEach(v => eq(s.cfParse(v), false, 'cfParse(' + JSON.stringify(v) + ') → false'));
  [null, undefined, '', 'maybe', 'истина', '2'].forEach(v => eq(s.cfParse(v), null, 'cfParse(' + JSON.stringify(v) + ') → null: решает артефакт'));
});

test('cheatAllowed: право страницы решает, флаг может только запретить', () => {
  const s = H.loadGame().surface;                 /* тестовый конфиг: cheatPanel = true */
  eq(s.cheatAllowed(true), true, 'право есть + флаг on → панель открывается');
  eq(s.cheatAllowed(false), false, 'флаг off закрывает панель даже у cheat.html');
  eq(s.cheatAllowed(null), true, 'флаг не прочитан → решает зашитое значение (как до флага)');
  eq(s.cheatAllowed(undefined), true, 'undefined — то же самое');
  s.CFG.runtime.debug.cheatPanel = false;         /* боевой index.html */
  eq(s.cheatEnabled(), false, 'у страницы нет права на чит');
  eq(s.cheatAllowed(true), false, 'включённый флаг НЕ открывает панель там, где её быть не должно');
  eq(s.cheatAllowed(null), false, 'и без флага тоже');
});

test('без подключенной базы флаг не запрашивается, решение остаётся за артефактом', () => {
  const g = H.loadGame();                         /* runtime.leaderboard.url пустой */
  const s = g.surface;
  const calls = [];
  g.env.win.fetch = mkFetch(calls, () => ({ body: [{ value: true }] }));
  eq(s.cfConfigured(), false, 'адреса нет → cfConfigured false');
  let err = 'колбэк не вызван', val = 'колбэк не вызван';
  eq(s.cfLoad(true, function (e, v) { err = e; val = v; }), false, 'cfLoad без базы возвращает false');
  eq(err, 'база не подключена', 'cfLoad честно называет причину');
  eq(val, null, 'значение null → cheatAllowed опирается на артефакт');
  eq(calls.length, 0, 'ни одного сетевого запроса: игра автономна');
});

test('флаг читается одним GET по строке settings с заголовками Supabase', () => {
  const g = gameDb();
  const s = g.surface;
  const calls = [];
  g.env.win.fetch = mkFetch(calls, () => ({ body: [{ value: true }] }));
  eq(s.cfConfigured(), true, 'адрес и anon-ключ есть → флаг читаем');
  eq(s.cfCfg().table, 'settings', 'таблица берётся из конфига');
  eq(s.cfCfg().id, 'cheat_enabled', 'имя строки берётся из конфига');
  let val = 'нет';
  eq(s.cfLoad(true, function (e, v) { val = v; }), true, 'cfLoad ушёл в запрос');
  eq(val, true, 'значение строки дошло до решения о панели');
  const call = calls[0];
  assert(call, 'запроса в базу нет вовсе');
  eq(call.url, 'https://test.supabase.co/rest/v1/settings?select=value&id=eq.cheat_enabled&limit=1',
     'GET ровно по одной строке флага');
  eq(call.init.method, 'GET', 'флаг только читается, записи из браузера нет');
  eq(call.init.headers.apikey, 'anon-key-longer-than-10-chars', 'apikey на месте');
  eq(call.init.headers.Authorization, 'Bearer anon-key-longer-than-10-chars', 'Bearer на месте');
  eq(s.CF.busy, 0, 'заявка закрыта, CF.busy отпущен');
});

test('короткий кэш: без force в базу не идём, force всегда читает текущее значение', () => {
  const g = gameDb();
  const s = g.surface;
  const calls = [];
  g.env.win.fetch = mkFetch(calls, () => ({ body: [{ value: true }] }));
  let val = 'нет';
  s.cfLoad(true, function (e, v) { val = v; });
  eq(val, true, 'первое чтение дало значение из строки');
  eq(calls.length, 1, 'одна заявка');
  s.cfLoad(false, function (e, v) { val = v; });
  eq(calls.length, 1, 'без force — короткий кэш (cheatSyncMs), новой заявки нет');
  eq(val, true, 'значение взято из кэша');
  s.cfLoad(true, function () {});
  eq(calls.length, 2, 'force=true перечитывает ВСЕГДА: именно так работает набор c-h-e-a-t');
});

test('строки нет (пустой ответ) → флаг null, а не false, и причина названа', () => {
  const g = gameDb();
  const s = g.surface;
  const calls = [];
  g.env.win.fetch = mkFetch(calls, () => ({ body: [] }));
  let err = 'x', val = 'x';
  s.cfLoad(true, function (e, v) { err = e; val = v; });
  eq(val, null, 'пустой ответ — это «не прочитано», а не «выключено»');
  eq(err, null, 'сети никакой ошибки нет');
  assert(/строки cheat_enabled нет/.test(s.CF.err), 'причина названа прямо: ' + s.CF.err);
  eq(s.cheatAllowed(val), true, 'и решает тогда артефакт');
});

test('база недоступна (500) → флаг null, панель решает артефакт', () => {
  const g = gameDb();
  const s = g.surface;
  const calls = [];
  g.env.win.fetch = mkFetch(calls, () => ({ status: 500, body: 'service unavailable' }));
  let err = '', val = 'x';
  s.cfLoad(true, function (e, v) { err = e; val = v; });
  eq(val, null, 'ошибка базы не превращается в «выключено»');
  assert(/ошибка 500/.test(err), 'ошибка названа и её видно в тосте: ' + err);
  eq(s.CF.val, null, 'в состоянии флага тоже null');
});

test('supabase/schema.sql: settings, чтение anon и запрет записи', () => {
  const sql = fs.readFileSync(path.join(H.ROOT, 'supabase', 'schema.sql'), 'utf8');
  assert(/create table if not exists public\.settings/.test(sql), 'в схеме нет таблицы settings');
  assert(/alter table public\.settings enable row level security/.test(sql), 'у settings не включён RLS');
  assert(/create policy "settings read" on public\.settings\s+for select/.test(sql), 'нет политики select для settings');
  assert(/revoke insert, update, delete on public\.settings from anon/.test(sql),
         'anon обязан читать флаг, но не иметь возможности его менять');
  assert(/'cheat_enabled'/.test(sql), 'в схеме нет строки cheat_enabled');
  assert(/on conflict \(id\) do nothing/.test(sql),
         'перезаливка схемы не обязана тайком перезаписывать текущий флаг');
});

test('js5_loop.js: решение по флагу принимается на нажатии, право страницы проверяется раньше', () => {
  const js = fs.readFileSync(path.join(H.ROOT, 'src', 'js', 'js5_loop.js'), 'utf8');
  const i = js.indexOf('function cheatPress(');
  assert(i >= 0, 'в js5 нет cheatPress — панель открывается мимо флага');
  const body = js.slice(i, js.indexOf('function bindCheat', i));
  assert(body.indexOf('if (!cheatEnabled()) return;') >= 0, 'cheatPress не проверяет право страницы');
  assert(body.indexOf('cfLoad(true') >= 0, 'cheatPress не читает текущий флаг (cfLoad(true, …))');
  assert(body.indexOf('if (!cheatEnabled()) return;') < body.indexOf('cfLoad(true'),
         'сначала право страницы, потом запрос флага: у index.html запросов быть не должно');
  assert(/if \(cheatFeed\(e\)\) \{ cheatPress\(\); return; \}/.test(js),
         'обработчик клавиш обязан идти через cheatPress, а не звать cheatShow напрямую');
  assert(js.indexOf('function cheatAllowed(') >= 0, 'нет общей функции решения cheatAllowed');
});

test('config/default.json: адреса флага заданы, панель по-прежнему выключена', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(H.ROOT, 'config', 'default.json'), 'utf8'));
  eq(cfg.runtime.debug.cheatPanel, false, 'боевой конфиг: чит-панель выключена');
  eq(cfg.runtime.debug.cheatTable, 'settings', 'runtime.debug.cheatTable');
  eq(cfg.runtime.debug.cheatFlagId, 'cheat_enabled', 'runtime.debug.cheatFlagId');
  assert(typeof cfg.runtime.debug.cheatSyncMs === 'number' && cfg.runtime.debug.cheatSyncMs > 0,
         'cheatSyncMs — положительное число (короткий кэш, чтобы клавиши не долбили в базу)');
});

test('CF объявлена в js5 до bindInput: иначе bindInput обрывается и клавиатура игры мертва', () => {
  /* bindCheat → cheatState читают CF во время bindInput(), который исполняется в
     js5. Если var CF объявлена в js6 (позже), к этому моменту CF === undefined и
     cheatState падает, обрывая bindInput(): Esc, «m», кодовое слово и сама
     панель перестают работать, причём без единой ошибки в консоли. */
  const js5 = fs.readFileSync(path.join(H.ROOT, 'src', 'js', 'js5_loop.js'), 'utf8');
  const js6 = fs.readFileSync(path.join(H.ROOT, 'src', 'js', 'js6_meta.js'), 'utf8');
  assert(js5.indexOf('var CF =') >= 0, 'var CF объявлена не в js5');
  assert(js6.indexOf('var CF =') < 0, 'var CF объявлена в js6 — bindInput() оборвётся на cheatState');
  assert(js5.indexOf('var CF =') < js5.indexOf('bindInput();'), 'var CF обязана быть ВЫШЕ bindInput();');
  assert(js5.indexOf('function cheatState') > js5.indexOf('var CF ='), 'cheatState читает уже инициализированную CF');
});

test('заявка за флагом — PostgREST-фильтр eq. и только одна колонка', () => {
  const js = fs.readFileSync(path.join(H.ROOT, 'src', 'js', 'js5_loop.js'), 'utf8');
  assert(js.indexOf("'?select=value&id=eq.'") >= 0,
         'фильтр PostgREST обязан быть eq.<id>: без префикса запрос вернул бы 400, а не строку');
});

test('прогон чит-флага стоит в ci.yml и описан в checks.md', () => {
  const ci = fs.readFileSync(path.join(H.ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert(fs.existsSync(path.join(H.ROOT, 'tools', 'checks', 'cheat_flag_inject.js')), 'нет инжекта cheat_flag_inject.js');
  assert(ci.indexOf('cheat_flag_inject.js') >= 0, 'ci.yml не проверяет живой флаг чита');
  assert(/--expect="ok=[0-9]+\/[0-9]+ bad=none"/.test(ci.split('cheat_flag_inject.js')[1].slice(0, 400)),
         'у прогона чит-флага нет фиксированного --expect');
  const docs = fs.readFileSync(path.join(H.ROOT, 'docs', 'agents', 'checks.md'), 'utf8');
  assert(docs.indexOf('cheat_flag_inject.js') >= 0, 'docs/agents/checks.md не описывает прогон чит-флага');
});
