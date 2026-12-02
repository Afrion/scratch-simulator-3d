/* Проверка NAME / ПОМОЩЬ / РЕКОРДЫ — того, что живёт в js6_meta.
   Правила, которые здесь проверяются:
     - на стартовом экране нет стены текста: только имя, рекорд и кнопка старта;
     - имя: чистится так же, как его принимает база (пунктуация, длина, невидимки),
       сохраняется в куку и в localStorage, восстанавливается из куки,
       применяется при нажатии «НАЧАТЬ ЧЕСАТЬ» и показывается в HUD и в паузе;
     - кнопки ПОМОЩЬ и РЕКОРДЫ живут в углу поверх оверлеев; панель помощи
       содержит только то, как играть (управление, комбо, пасхалки, достижения, таблица лидеров) — про события ни строчки; открытая в
       игре ставит игру на паузу, Esc и крестик закрывают;
     - таблица лидеров: без адресов в конфиге она выключена и честно об этом
       говорит; с адресом игра зовёт правильные RPC (apikey в заголовке,
       p_limit/p_player/p_score/p_seconds в теле), рисует строки по убыванию,
       помечает свою, НЕ строит разметку из имени, шлёт только новый рекорд
       и не ухудшает отправленное.
   Сеть подменяем честным стабом window.fetch: важно, какие запросы делает игра
   и как она переваривает ответ, а не то, что Supabase действительно отвечает.
   Запуск:  pwsh tools/ps1/chkrun.ps1 dist/debug.html meta_inject.js 60000      */
(function () {
  var L = [], errs = [], tries = 0, ST = '';
  window.onerror = function (m, s, l) { errs.push('' + m + '@' + l); };
  function ok(cond, name, extra) {
    L.push((cond ? 'ok:' : 'BAD:') + name + (extra === undefined ? '' : '[' + extra + ']'));
  }
  function mark(n) {
    ST = n;
    document.title = 'MTA@' + n + ' n=' + L.length + ' e=' + (errs.length ? errs.join(';').slice(0, 90) : '0');
  }
  function report() {
    var bad = [], good = 0;
    for (var i = 0; i < L.length; i++) { if (L[i].indexOf('BAD:') === 0) bad.push(L[i]); else good++; }
    document.title = 'MTA ok=' + good + '/' + L.length + ' bad=' + (bad.length ? bad.join(',').slice(0, 240) : 'none') +
      ' T=' + Math.round(performance.now() / 1000) + ' || errs=' + (errs.length ? errs.join(' | ').slice(0, 200) : 'none');
  }
  function later(ms, fn) { setTimeout(fn, ms); }
  function step(name, fn) { try { fn(); } catch (e) { L.push('BAD:exc_' + name + '[' + e.message + ']'); } }

  function run() {
    if (!window.__DBG || !window.__GS) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var d = window.__DBG, g = window.__GS;
    var $ = function (i) { return document.getElementById(i); };
    var txt = function (id) { var e = $(id); return e ? String(e.textContent || '') : ''; };
    var hidden = function (id) { var e = $(id); return e ? e.classList.contains('hidden') : true; };
    function newToast() {
      var box = $('toasts'), out = [];
      for (var i = 0; i < box.children.length; i++) {
        var n = box.children[i];
        if (n.__seen) continue;
        n.__seen = 1;
        out.push((n.textContent || '').replace(/\s+/g, ' '));
      }
      return out;
    }

    /* ---------- 0: стартовый экран (игра ещё не начата) ---------- */
    mark('start');
    step('start', function () {
      ok(!!$('nameInput'), 'name_input_exists');
      var st = txt('startScreen').replace(/\s+/g, ' ');
      ok(st.length < 320, 'start_no_wall_of_text', st.length);
      ok(/КАК ТЕБЯ ЗОВУТ/.test(st), 'start_asks_name');
      ok(st.indexOf('Имя нужно') < 0, 'start_no_name_explanation', st.length);
      ok(/НАЧАТЬ ЧЕСАТЬ/.test(st), 'start_play_button');
      var cb = getComputedStyle($('cornerBar')).zIndex, ov = getComputedStyle($('startScreen')).zIndex;
      ok(+cb > +ov, 'corner_above_overlay', cb + '/' + ov);
      /* offsetParent у fixed-элементов null, поэтому видимость меряем размером */
      var hbr = $('helpBtn').getBoundingClientRect(), lbr = $('lbBtn').getBoundingClientRect();
      ok(hbr.width > 20 && hbr.height > 14 && lbr.width > 20 && lbr.height > 14, 'corner_visible',
        Math.round(hbr.width) + 'x' + Math.round(hbr.height));
      ok(/ПОМОЩЬ/.test(txt('helpBtn')) && /РЕКОРД/.test(txt('lbBtn')), 'corner_labels');

      ok(d.cookie('s3d_t', 'ив ан', 400) === 'ив ан', 'cookie_roundtrip');
      ok(d.clean('  Иван  ') === 'Иван', 'clean_trim');
      ok(d.clean('a') === '', 'clean_min_len');
      ok(d.clean(new Array(41).join('x')).length === 20, 'clean_max_len', d.clean(new Array(41).join('x')).length);
      ok(d.clean('ив\u0000\u200bан') === 'иван', 'clean_invisible');
      ok(d.clean('<b>ЗЛ</b>').indexOf('<') < 0 && d.clean('<b>ЗЛ</b>').length === 4, 'clean_no_markup', d.clean('<b>ЗЛ</b>'));
      ok(d.clean('a/b:c*d?e') === 'abcde', 'clean_punct', d.clean('a/b:c*d?e'));

      ok(d.lb().on === false, 'lb_off_without_config');
      d.open('lbScreen');
      ok(d.uiOpen() === 'lbScreen', 'lb_panel_open');
      ok(!hidden('lbScreen'), 'lb_panel_visible');
      ok(/не задан адрес сервера/.test(txt('lbNote')), 'lb_note_says_unconfigured', txt('lbNote').slice(0, 60));
      ok(g.phase === 'start', 'panel_no_pause_on_start', g.phase);
      d.close();
      ok(d.uiOpen() === '', 'panel_closed');

      d.open('helpScreen');
      var h = txt('helpScreen').replace(/\s+/g, ' ');
      ok(d.uiOpen() === 'helpScreen', 'help_panel_open');
      ['УПРАВЛЕНИЕ', 'КОМБО', 'ПАСХАЛКИ', 'ДОСТИЖЕНИЯ', 'ТАБЛИЦА ЛИДЕРОВ'].forEach(function (w) {
        ok(h.indexOf(w) >= 0, 'help_has_' + w.slice(0, 6));
      });
      ['Сверхзуд', 'Esc'].forEach(function (w) {
        ok(h.indexOf(w) >= 0, 'help_has_' + w.replace(/[^a-z0-9]/gi, ''));
      });
      /* по просьбе игрока про СОБЫТИЯ в помощи ни слова: ни названий, ни шансов,
         ни множителей — карточка удалена целиком */
      ['СОБЫТИ', 'Золотое яичко', 'Землетрясение', 'Ледяной', 'Мексиканец', 'Игорь',
       'ЮВЕЛИР', 'x15', 'x500', '35 %'].forEach(function (w) {
        ok(h.indexOf(w) < 0, 'help_no_events_' + w.replace(/[^a-z0-9а-яё]/gi, '').slice(0, 8));
      });
      var cards = document.querySelectorAll('#helpScreen .hCard').length;
      ok(cards >= 4, 'help_cards', cards);
      ok(h.length > 700 && h.length < 6000, 'help_length', h.length);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      ok(d.uiOpen() === '', 'esc_closes_panel');
      $('helpBtn').click();
      ok(d.uiOpen() === 'helpScreen', 'help_btn_opens');
      $('helpClose').click();
      ok(d.uiOpen() === '', 'help_close_btn');
      mark('start_done');
    });

    /* ---------- 1: имя из куки применяется при старте ---------- */
    later(40, function () {
      mark('name');
      step('name', function () {
        d.cookie('s3d_name', 'ПРОВЕРКА', 400);
        ok(d.nameLoad() === 'ПРОВЕРКА', 'name_restored_from_cookie', d.nameLoad());
        $('nameInput').value = '  ПРОВЕРКА ';
        $('startBtn').click();
        ok(g.phase === 'play', 'phase_play_after_start', g.phase);
        ok(g.name === 'ПРОВЕРКА', 'name_applied_on_start', JSON.stringify(g.name));
        ok(d.cookie('s3d_name') === 'ПРОВЕРКА', 'name_saved_to_cookie');
        var ls = ''; try { ls = localStorage.getItem('scratch3d_name') || ''; } catch (e) {}
        ok(ls === 'ПРОВЕРКА', 'name_local_mirror', ls);
        ok(d.who().indexOf('ПРОВЕРКА') >= 0, 'who_hud', d.who());
        d.pause();
        ok(/ПРОВЕРКА/.test(txt('pauseStats')), 'pause_shows_name', txt('pauseStats').slice(0, 40));
        ok(document.querySelectorAll('#pauseStats b').length === 4, 'pause_markup_only_numbers',
          document.querySelectorAll('#pauseStats b').length);
        d.resume();
        mark('name_done');
      });

      /* ---------- 2: панель помощи в игре морозит игру ---------- */
      later(40, function () {
        mark('pause');
        step('pause', function () {
          d.open('helpScreen');
          ok(g.phase === 'pause', 'help_pauses_game', g.phase);
          ok(!$('helpScreen').classList.contains('hidden'), 'help_visible_in_game');
          ok(!$('pauseMenu').classList.contains('hidden'), 'pause_menu_behind');
          d.close();
          ok(d.uiOpen() === '' && g.phase === 'pause', 'close_leaves_pause', g.phase);
          d.resume();
          ok(g.phase === 'play', 'resumed', g.phase);
          mark('pause_done');
        });

        /* ---------- 3: таблица лидеров с честным стабом сети ---------- */
        later(40, function () {
          mark('net');
          var reqs = [];
          window.fetch = function (url, opt) {
            reqs.push({ url: String(url), opt: opt || {} });
            var body = {};
            try { body = JSON.parse(opt && opt.body ? opt.body : '{}'); } catch (e) {}
            var res;
            if (String(url).indexOf('scores_top') >= 0) {
              res = { ok: true, json: function () { return Promise.resolve([
                { player: 'МЕРИ', score: 5000, play_seconds: 300, rank: 1 },
                { player: 'ПРОВЕРКА', score: 4000, play_seconds: 200, rank: 2 },
                { player: '<b>ЛОМ', score: 300, play_seconds: 20, rank: 3 }]); } };
            } else if (String(url).indexOf('scores_submit') >= 0) {
              res = { ok: true, json: function () { return Promise.resolve({ player: body.p_player, score: body.p_score, rank: 2 }); } };
            } else {
              res = { ok: false, status: 404, text: function () { return Promise.resolve('nope'); } };
            }
            return Promise.resolve(res);
          };
          step('net_off', function () {
            d.cfgSet('leaderboard.url', 'https://example.supabase.co');
            d.cfgSet('leaderboard.anonKey', 'eyJhbGciOi-test-anon-key-1234567890');
            d.cfgSet('leaderboard.minSubmitMs', 0);
            ok(d.lb().on === true, 'lb_on_with_config');
          });
          d.lbFetch(function () {});
          later(120, function () {
            mark('rows');
            step('rows', function () {
              var r = d.lb();
              ok(r.rows && r.rows.length === 3, 'rows_loaded', r.rows ? r.rows.length : 'null');
              ok(r.rows && r.rows[0].s === 5000 && r.rows[1].s === 4000, 'rows_sorted_desc',
                r.rows ? r.rows.map(function (x) { return x.s; }).join('/') : '-');
              var q = document.querySelectorAll('#lbBody .lbRow');
              ok(q.length === 3, 'rows_in_dom', q.length);
              var me = document.querySelectorAll('#lbBody .lbRow.me');
              ok(me.length === 1 && /ПРОВЕРКА/.test(me[0].textContent), 'my_row_marked', me.length);
              ok(r.mine === 2, 'lb_mine_rank', r.mine);
              ok(document.querySelectorAll('#lbBody b').length === 0, 'names_not_markup');
              ok(/<b>ЛОМ/.test(txt('lbBody')), 'hostile_name_is_text', txt('lbBody').indexOf('<b>ЛОМ'));
              var rq = reqs[0] || {};
              ok(/\/rest\/v1\/rpc\/scores_top$/.test(rq.url || ''), 'rpc_top_url', rq.url);
              ok(rq.opt && rq.opt.headers && rq.opt.headers.apikey === 'eyJhbGciOi-test-anon-key-1234567890', 'apikey_header');
              ok(rq.opt && rq.opt.headers && /^Bearer /.test(rq.opt.headers.Authorization || ''), 'bearer_header');
              var b0 = {}; try { b0 = JSON.parse(rq.opt.body || '{}'); } catch (e) {}
              ok(b0.p_limit === 25, 'rpc_top_limit', b0.p_limit);
              mark('rows_done');
            });

            /* ---------- 4: отправка рекорда ---------- */
            later(40, function () {
              mark('submit');
              step('submit', function () {
                ok(!d.lbSubmit(10, 60, true), 'gate_min_score');
                ok(!d.lbSubmit(99000000, 600, true), 'gate_max_score');
                ok(d.lbSubmit(1234, 60, true) === true, 'submit_fired');
                var rq = reqs[reqs.length - 1] || {};
                ok(/scores_submit/.test(rq.url || ''), 'rpc_submit_url', rq.url);
                var b = {}; try { b = JSON.parse(rq.opt.body || '{}'); } catch (e) {}
                ok(b.p_player === 'ПРОВЕРКА' && b.p_score === 1234 && b.p_seconds === 60, 'submit_body',
                  JSON.stringify(b));
                ok(rq.opt.keepalive === true, 'submit_keepalive');
                ok(!d.lbSubmit(500, 30), 'no_downgrade');
              });
              later(150, function () {
                mark('submit_done');
                step('submit_after', function () {
                  ok(d.lb().sent === 1234, 'sent_recorded', d.lb().sent);
                  var t = newToast().join(' || ');
                  ok(t.indexOf('РЕКОРД В ТАБЛИЦЕ') >= 0, 'submit_toast', t.slice(0, 80));
                  /* настоящий путь: очко капнуло в addScore → рекорд → отправка.
                     sent обнуляем руками — это ровно то состояние, в которое
                     игра попадает после смены имени: рекорд есть, а в базе его нет */
                  d.lbState().sent = -1;
                  g.score = 0; g.best = 0; g.combo = 1; g.bonus = 1; g.eventMult = 1;
                  var before = reqs.length;
                  d.score(80);
                  ok(g.best === 80, 'best_after_addscore', g.best);
                  ok(reqs.length === before + 1, 'addscore_triggers_submit', reqs.length - before);
                  var b2 = {}; try { b2 = JSON.parse(reqs[reqs.length - 1].opt.body || '{}'); } catch (e) {}
                  ok(b2.p_score === 80, 'addscore_submit_body', JSON.stringify(b2));
                });
                later(150, function () {
                  step('final', function () { ok(d.lb().sent >= 80, 'sent_after_addscore', d.lb().sent); });
                  report();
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
