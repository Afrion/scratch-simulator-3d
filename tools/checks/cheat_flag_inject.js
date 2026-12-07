/* Проверка ЖИВОГО переключателя чит-панели: строка `cheat_enabled` в таблице
   `settings` (Supabase), которую игра читает в момент набора c-h-e-a-t.

   Правила, которые здесь проверяются:
     * страница не ходит за флагом просто так: запрос появляется только на
       нажатии секрета (у обычного игрока трафика к базе нет);
     * заявка — один GET по одной строке с apikey/Bearer (read-only);
     * флаг on  → панель открывается;
     * флаг off → панель закрывается, а отказ объясняется тостом («ничего не
       произошло» без объяснения выглядит как сломанная клавиатура);
     * строки нет / база не подключена → решает то, что зашито в артефакт,
       и запросов к базе при этом нет вовсе;
     * у страницы БЕЗ права на чит (runtime.debug.cheatPanel=false — это
       index.html) флаг не читается и панель не открывается, даже если флаг on.

   Сеть подменяем честным стабом window.fetch (как в meta_inject.js): важно,
   какие заявки делает игра и как она переваривает ответ, а не то, что отвечает
   настоящий Supabase. Остальные URL (напр. голоса из media/) уходят в настоящий
   fetch, чтобы стаб не ломал загрузку звука.

   Запуск: node tools/check.js dist/debug.html cheat_flag_inject.js --budget=20000 \
             --expect="ok=20/20 bad=none"                                     */
(function () {
  var L = [], errs = [], tries = 0, ST = '';
  window.onerror = function (m, s, l) { errs.push('' + m + '@' + l); };
  function ok(cond, name, extra) {
    L.push((cond ? 'ok:' : 'BAD:') + name + (extra === undefined ? '' : '[' + extra + ']'));
  }
  function mark(n) {
    ST = n;
    document.title = 'CFL@' + n + ' n=' + L.length + ' e=' + (errs.length ? errs.join(';').slice(0, 90) : '0');
  }
  function report() {
    var bad = [], good = 0;
    for (var i = 0; i < L.length; i++) { if (L[i].indexOf('BAD:') === 0) bad.push(L[i]); else good++; }
    document.title = 'CFL ok=' + good + '/' + L.length +
      ' bad=' + (bad.length ? bad.join(',').slice(0, 240) : 'none') +
      ' req=' + CALLS.length +
      ' || errs=' + (errs.length ? errs.join(' | ').slice(0, 200) : 'none');
  }
  function later(ms, fn) { setTimeout(fn, ms); }
  function step(name, fn) { try { fn(); } catch (e) { L.push('BAD:exc_' + name + '[' + e.message + ']'); } }

  /* стаб базы: CALLS — что реально ушло, FLAG — что лежит в строке,
     ROWS=false — строки нет (PostgREST отвечает []), ERROR=true — база недоступна */
  var CALLS = [], FLAG = true, ROWS = true, ERROR = false;
  function installFetch() {
    var NATIVE = window.fetch;
    window.fetch = function (url) {
      var u = String(url);
      if (u.indexOf('/rest/v1/') < 0) {
        return NATIVE ? NATIVE.apply(window, arguments) : Promise.reject(new Error('no native fetch'));
      }
      CALLS.push({ url: u, opt: arguments[1] || {} });
      if (ERROR) {
        return Promise.resolve({ ok: false, status: 500,
          text: function () { return Promise.resolve('service unavailable'); },
          json: function () { return Promise.reject(new Error('not json')); } });
      }
      var body = ROWS ? [{ value: FLAG }] : [];
      return Promise.resolve({ ok: true, status: 200,
        json: function () { return Promise.resolve(body); },
        text: function () { return Promise.resolve(JSON.stringify(body)); } });
    };
  }
  /* тосты в headless ловятся только синхронным сканом #toasts (см. checks.md) */
  function scanToasts() {
    var box = document.getElementById('toasts'), out = [];
    if (!box) return out;
    for (var i = 0; i < box.children.length; i++) {
      var n = box.children[i];
      if (n.__seen) continue;
      n.__seen = 1;
      out.push((n.textContent || '').replace(/\s+/g, ' '));
    }
    return out;
  }

  function run() {
    if (!window.__DBG) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var d = window.__DBG;
    installFetch();

    /* ---------- 0: старт страницы ---------- */
    mark('start');
    step('start', function () {
      ok(d.cheat().right === true, 'cheat_right_compiled');      // debug-сборка: право есть
      ok(CALLS.length === 0, 'no_flag_request_at_start', CALLS.length);
      ok(d.cf().db === false, 'db_off_before_cfg');
      d.cfgSet('leaderboard.url', 'https://example.supabase.co');
      d.cfgSet('leaderboard.anonKey', 'eyJhbGciOi-test-anon-key-1234567890');
      ok(d.cf().db === true, 'db_on_after_cfg');
      ok(CALLS.length === 0, 'no_flag_request_until_combo', CALLS.length);
    });

    /* ---------- 1: флаг on → панель открывается ---------- */
    mark('flag_on');
    step('flag_on', function () { FLAG = true; ROWS = true; d.cheatKeys(); });
    later(500, function () {
      step('flag_on_check', function () {
        var c = CALLS[0] || {};
        ok(CALLS.length === 1, 'one_request_per_combo', CALLS.length);
        ok(/\/rest\/v1\/settings\?select=value&id=eq\.cheat_enabled&limit=1$/.test(c.url || ''), 'flag_url', c.url);
        var h = (c.opt && c.opt.headers) || {};
        ok(c.opt.method === 'GET' && h.apikey === 'eyJhbGciOi-test-anon-key-1234567890' &&
           h.Authorization === 'Bearer eyJhbGciOi-test-anon-key-1234567890', 'flag_headers_readonly', c.opt.method);
        ok(d.cheat().open === true, 'panel_open_by_flag');
        ok(/чит-флаг: on/.test(d.cheat().state), 'state_shows_flag_on', d.cheat().state.slice(-40));
      });
      /* ---------- 2: флаг off → панель закрывается и отказ объяснён ---------- */
      mark('flag_off');
      FLAG = false;
      d.cheatKeys();
      later(500, function () {
        step('flag_off_check', function () {
          var t = scanToasts().join(' | ');
          ok(d.cheat().open === false, 'panel_closed_by_flag');
          ok(/служебная панель выключена/.test(t), 'refusal_explained_toast', t.slice(0, 80));
          ok(/чит-флаг: off/.test(d.cheat().state), 'state_shows_flag_off', d.cheat().state.slice(-40));
          ok(CALLS.length === 2, 'request_on_every_press', CALLS.length);
        });
        /* ---------- 3: строки нет → решает артефакт ---------- */
        mark('no_row');
        ROWS = false;
        d.cheatKeys();
        later(500, function () {
          step('no_row_check', function () {
            ok(d.cheat().open === true, 'panel_opens_without_row');
            ok(d.cf().val === null, 'flag_null_without_row', d.cf().val);
            /* ---------- 4: база отключена → панель по артефакту, запросов нет ---------- */
            mark('db_off');
            var before = CALLS.length;
            d.cfgSet('leaderboard.url', '');
            d.cheatKeys();
            later(500, function () {
              step('db_off_check', function () {
                ok(CALLS.length === before, 'no_request_when_db_off', CALLS.length - before);
                ok(d.cheat().open === false, 'panel_toggled_without_db');
                /* ---------- 5: нет права на чит → флаг не читается вовсе ---------- */
                mark('no_right');
                var b2 = CALLS.length;
                FLAG = true; ROWS = true;
                d.cfgSet('leaderboard.url', 'https://example.supabase.co');
                d.cfgSet('debug.cheatPanel', false);      // как в боевом index.html
                d.cheatKeys();
                later(500, function () {
                  step('no_right_check', function () {
                    ok(CALLS.length === b2, 'no_flag_request_without_right', CALLS.length - b2);
                    ok(d.cheat().open === false, 'panel_stays_closed_without_right');
                    report();
                  });
                });
              });
            });
          });
        });
      });
    });
  }
  run();
})();
