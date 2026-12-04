/* Личный рекорд: локальный кэш, база и оповещение о нём.
   Правила, которые здесь защищаются:
     - игра СПРАШИВАЕТ у базы её личный рекорд и подтягивает кэш к этому
       значению (localStorage), а не наоборот: пришёл с телефона, где кэш
       пустой, — рекорд с компьютера всё равно учитывается;
     - сравнение «новый рекорд или нет» идёт с тем, что знает база, поэтому
       первая же сотня очков на новом устройстве не объявляется рекордом;
     - в базу не шлётся то, что там уже лежит;
     - если RPC scores_best в базе не перезалита, читается строка напрямую
       через PostgREST (select открыт политикой RLS);
     - оповещение «НОВЫЙ РЕКОРД» — одно на заход и только когда чесание
       закончилось (см. tests/score.test.js). */
'use strict';
const H = require('../tools/test.js');
const { test, assert, eq } = H;

/* fetch-стаб, который проигрывает ЦЕПОЧКУ промисов синхронно. Обычный
   Promise.resolve не годится: обработчик ответа — это ровно то, что мы
   проверяем, а микрозадача в синхронном тесте не отрабатывает. При этом
   fetch обязан резолвиться и на HTTP-ошибке (ответ приходит, просто ok:false),
   иначе ветка «RPC нет в базе» проверялась бы неверно. */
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

/* игра с подключённой таблицей: имена RPC и границы — как в default.json,
   пауза между заявками выключена, чтобы тест не ждал */
function game(over) {
  const c = H.testConfig();
  c.runtime.leaderboard = {
    enabled: true, url: 'https://test.supabase.co', anonKey: 'eyJhbGciOi1234567890-anon',
    rpcTop: 'scores_top', rpcSubmit: 'scores_submit', rpcBest: 'scores_best',
    top: 5, timeoutMs: 10, retryMs: 0, minSubmitMs: 0, bestSyncMs: 0,
    minScore: 5, maxScore: 999999
  };
  return H.loadGame(Object.assign({ config: c }, over || {}));
}
const ROW = [{ player: 'ИВАН', score: 9000, play_seconds: 400, rank: 3 }];
const bestUrl = (u) => /\/rest\/v1\/rpc\/scores_best$/.test(u);

test('личный рекорд: игра зовёт scores_best с именем игрока', () => {
  const calls = [];
  const g = game({ seedCookie: { test_name: 'ИВАН' } });
  const s = g.surface;
  g.env.win.fetch = mkFetch(calls, () => ({ body: ROW }));
  s.LB.best = -1; s.LB.bestTry = 0;
  eq(s.lbMineBest(), true, 'запрос запущен');
  assert(bestUrl(calls[0].url), 'url не тот: ' + calls[0].url);
  eq(JSON.parse(calls[0].init.body).p_player, 'ИВАН', 'в теле — имя игрока');
  eq(calls[0].init.headers.apikey, 'eyJhbGciOi1234567890-anon', 'apikey в заголовке');
  eq(s.LB.best, 9000, 'база ответила 9000');
});

test('кэш подтягивается к базе: best, localStorage и шлюз отправки', () => {
  const calls = [];
  const g = game({ seedCookie: { test_name: 'ИВАН' } });
  const s = g.surface;
  g.env.win.fetch = mkFetch(calls, () => ({ body: ROW }));
  s.LB.best = -1; s.LB.bestTry = 0;
  eq(s.S.best, 0, 'до запроса локальный кэш пуст (чистый браузер)');
  s.lbMineBest();
  eq(s.S.best, 9000, 'кэш подтянут к базе');
  eq(g.env.store['test_best_key'], '9000', 'записано в localStorage — следующий заход стартует с правды');
  eq(s.LB.sent, 9000, 'то, что уже в базе, повторно не шлётся');
  eq(s.lbRecord(), false, 'шлюз держит: равное базе не отправляем');
  s.S.best = 9001;
  eq(s.lbRecord(), true, 'выше базы — уходит');
});

test('рекорд с телефона: 500 очков при рекорде 9000 в базе — не новый рекорд', () => {
  const calls = [];
  const g = game({ seedCookie: { test_name: 'ИВАН' } });   // localStorage пустой
  const s = g.surface;
  g.env.win.fetch = mkFetch(calls, (rec) => bestUrl(rec.url) ? { body: ROW } : { body: {} });
  s.LB.best = -1; s.LB.bestTry = 0;
  s.lbMineBest();
  eq(s.S.best, 9000, 'до первого очка точка сравнения уже взята из базы');
  s.S.score = 0; s.S.combo = 1; s.S.bonus = 1; s.S.eventMult = 1; s.S.ach = {};
  s.S.newRecordShown = false; s.S.recordPending = false; s.S.recordPrev = 0;
  const n0 = calls.length;
  s.addScore(500, 2);
  eq(s.S.score, 500, 'очки есть');
  eq(s.S.recordPending, false, 'оповещение не взводится, пока до рекорда далеко');
  eq(calls.length, n0, 'в базу не ушло ни одного запроса');
  eq(s.lbRecord(), false, 'lbRecord тоже держит');
  s.addScore(9000, 2);                     /* 9500 > 9000 — настоящий рекорд */
  eq(s.S.recordPending, true, 'рекорд побит — флаг взведён');
  eq(s.S.recordPrev, 9000, 'прежней цифрой считается значение из базы, а не ноль');
  assert(calls.length > n0, 'заявка в базу ушла');
  const sent = JSON.parse(calls[calls.length - 1].init.body);
  eq(sent.p_score, 9500, 'ушла ровно новая цифра');
  eq(s.S.recordPending, true, 'сам тост всё ещё ждёт конца чесания');
});

test('scores_best не перезалита в базе → чтение строки напрямую', () => {
  const calls = [];
  const g = game({ seedCookie: { test_name: 'ИВАН' } });
  const s = g.surface;
  g.env.win.fetch = mkFetch(calls, (rec) =>
    bestUrl(rec.url) ? { status: 404, body: { code: 'PGRST202', message: 'Could not find the function' } }
                     : { body: [{ score: 777, player: 'ИВАН' }] });
  s.LB.best = -1; s.LB.bestTry = 0;
  s.lbMineBest();
  eq(calls.length, 2, 'после 404 был второй запрос');
  assert(/\/rest\/v1\/scores\?/.test(calls[1].url), 'прямое чтение строки: ' + calls[1].url);
  assert(/player_key=eq\.%D0%B8%D0%B2%D0%B0%D0%BD/.test(calls[1].url),
         'ключ имени — нижний регистр, как в базе: ' + calls[1].url);
  eq(calls[1].init.method, 'GET', 'чтение — GET');
  eq(s.LB.best, 777, 'значение получено со старой схемы');
  eq(s.S.best, 777, 'и кэш подтянут');
});

test('у базы нет строки игрока — это ноль, а не ошибка', () => {
  const calls = [];
  const g = game({ seedCookie: { test_name: 'ИВАН' }, seedStore: { test_best_key: '120' } });
  const s = g.surface;
  g.env.win.fetch = mkFetch(calls, () => ({ body: [] }));
  s.LB.best = -1; s.LB.bestTry = 0;
  s.lbMineBest();
  eq(s.LB.best, 0, 'база знает ноль');
  eq(s.S.best, 120, 'локальный рекорд не обнуляется: его база просто ещё не видела');
  eq(s.lbRecord(), true, 'и он будет отправлен');
});

test('прилетевший из базы рекорд отменяет ложное оповещение', () => {
  const g = game({ seedCookie: { test_name: 'ИВАН' }, seedStore: { test_best_key: '100' } });
  const s = g.surface;
  s.LB.best = -1; s.LB.sent = -1;
  eq(s.S.best, 100, 'кэш: 100');
  s.S.score = 0; s.S.combo = 1; s.S.bonus = 1; s.S.eventMult = 1; s.S.ach = {};
  s.S.newRecordShown = false; s.S.recordPending = false; s.S.recordPrev = 0;
  s.addScore(300, 2);
  eq(s.S.recordPending, true, 'от устаревшего кэша флаг взвёлся');
  eq(s.applyRemoteBest(9000, 'rpc'), true, 'база говорит 9000 — кэш вырос');
  eq(s.S.best, 9000, 'кэш подтянут');
  eq(s.S.recordPending, false, 'ложное оповещение снято: 300 < 9000');
  /* а если игрок и правда уже выше базы — оповещение остаётся, и прежней
     цифрой становится значение из базы */
  s.S.score = 9400;
  s.addScore(200, 2);
  eq(s.S.recordPending, true, 'настоящий рекорд по-прежнему помечен');
  eq(s.S.recordPrev, 9000, 'прежняя цифра — из базы');
});
