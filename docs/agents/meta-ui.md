# Мета и интерфейс: имя, кука, рекорд, таблица лидеров, панели, чит-панель

Читать перед правкой `src/js/js6_meta.js`, `src/js/js5_loop.js` (панели, HUD, чит),
`src/shell_head.html`, `src/hud.css`, `config/default.json` (`runtime.player`,
`runtime.leaderboard`, `runtime.bestKey`), `supabase/schema.sql`.

Правка HUD = правка `src/shell_head.html`, `src/hud.css` **и** `js5_loop.js`/`js6_meta.js`
одновременно; все id интерфейса объявлены в `src/shell_head.html`, доступ через `$('id')`.

## Порядок IIFE и хвост js6

`(function () {` открывает `js1_core.js`, закрывает `js6_meta.js` (`})();` есть ТОЛЬКО в
конце `js6_meta.js`, в `js5_loop.js` его нет). Хвост `js6_meta.js` — инициализация меты:
`S.name = loadPlayerName(); updateWhoHud(); bindMetaUi();`, затем блок
`if (lbEnabled() && lbConfigured()) { LB.sent = -1; if (playerNameSet()) lbMineBest(); }`
(при известном имени сразу тянем личный рекорд из базы) и в конце `lbRenderNote();`.
Функции хуков видны через hoisting, поэтому `js4_game.js` законно зовёт `lbRecord()`
из `js6_meta.js`.

## Имя игрока (`js6_meta.js`)

Хранится дважды: кука `runtime.player.cookie` (`s3d_name`, `path=/; SameSite=Lax`,
`cookieDays` дней) и зеркало `localStorage[runtime.player.storeKey]` (на `file://` куки
нет, без зеркала имя терялся бы). Порядок восстановления: кука → localStorage → `fallback`
(«АНОН»).

- `cleanName()` обязан совпадать с классом имени в `supabase/schema.sql:100`
  (`^[[:alpha:][:digit:] ._-]+$`): 2..`maxLen` знаков, буква/цифра **любого** алфавита
  плюс пробел/`.`/`_`/`-`. Режется БЕЛЫМ списком
  `NAME_BAD = new RegExp('[^\\p{L}\\p{N} ._\\-]', 'gu')` (ES2018 в `try/catch`: без
  поддержки откат на ASCII), поэтому `—`, `№`, эмодзи, `«»`, `’` до базы не доезжают —
  иначе клиент пропускает, а база отвечает `bad name: chars`.
- Порядок замен важен: табуляция/перевод строки/`\v\f`/NEL/`\u2028\u2029` → обычный пробел
  (иначе «ИванПетров»), прочие управляющие и невидимки → пустота.
  Меняешь границу — меняй в обоих местах (клиент и `schema.sql`).
- В DOM имя уходит ТОЛЬКО через `textContent` (`updateWhoHud`, пауза, строки таблицы) —
  `innerHTML` с именем запрещён (`names_not_markup`).
- `setPlayerName()` пишет куку, зеркало, оба поля ввода и сбрасывает `LB.sent`, `LB.best`
  и флаги тоста.

## Панели интерфейса

Оверлеи списком `UI_PANELS` (`helpScreen`, `lbScreen`); `openUi(id)` открытую в игре
панель ставит игру на паузу, `closeUi()` закрывает, Esc в `js5_loop.js` сначала закрывает
панель и только потом паузу. Кнопки — в `#cornerBar` (правый нижний угол, `z-index` выше
любого оверлея), новую панель добавлять в три места: DOM в `src/shell_head.html`, стили в
`src/hud.css`, id в `UI_PANELS`.

## Описание игры

Живёт ТОЛЬКО в панели ПОМОЩЬ (`#helpScreen` в `src/shell_head.html`). На стартовом экране
стены текста быть не должно (проверка `start_no_wall_of_text`, < 320 знаков) и пояснять,
«зачем нужно имя», запрещено (`start_no_name_explanation`); поле подписано
«КАК ТЕБЯ ЗОВУТ» — проверка `start_asks_name` ищет именно эту форму. В помощи — карточки:
управление, комбо и очки, пасхалки, достижения, СОБЫТИЯ, имя и таблица лидеров. Карточка
«СОБЫТИЯ» называет все девять событий и ТОЛЬКО названия: шансы, множители, длительности и
подписи `<small>` игрок просил убрать, поэтому в карточке их быть не должно (ловят
`help_event_*`, `help_event_items`, `help_only_names` в `meta_inject.js`; сами шансы и
множители живут в `EVENT_INFO`). Значит, правка названия события требует правки текста
помощи в тот же день, а правка шанса или множителя справку не касается.

## Чит-панель

`#cheat` в `src/shell_head.html`, `cheatShow`/`cheatFeed`/`bindCheat` в `js5_loop.js`;
включается ТОЛЬКО при `runtime.debug.cheatPanel === true`: в `config/default.json` стоит
`false`, `node tools/build.js --debug` сам ставит `true`, а переменная окружения
`CHEAT_ENABLED=true|false` перебивает и конфиг, и `--debug` (разбор — `tools/cheat-env.js`,
подробности — `docs/agents/build-config.md`; `tools/serve.js` подменяет значение в
отдаваемой странице, так что локально панель включается без пересборки — с перезагрузкой
страницы). Гейт `cheatEnabled()` вызывается заново на КАЖДОЙ клавише секрета
`c-h-e-a-t`, а не один раз при старте страницы. Подключать панель безусловно запрещено:
кнопка «+1000 очков» это `addScore(1000, 2)` → `lbRecord()`, то есть рекорд уходит в общую
таблицу Supabase, а хоткеи `c-h-e-a-t` печатаются и с поля имени на стартовом экране.
На Pages панель живёт ТОЛЬКО в отдельной странице `cheat.html` (её собирает и публикует
`release.yml` при repository-переменной `CHEAT_ENABLED=true`, `node tools/build.js
--out=cheat.html`); в `index.html` `"cheatPanel":false` держат гарды `ci.yml` и релиза.
Чит-страница пользуется той же таблицей лидеров, поэтому «+1000 очков» на ней уходит
в общий рейтинг под текущим именем.

## Рекорд

Живёт в `localStorage[CFG.runtime.bestKey]` (`scratch3d_best`, ключ через
`cfgGet('bestKey', …)`) и при новом рекорде уходит в базу (`lbRecord()` в `js6_meta.js`,
зовёт `addScore`/`saveBest`). Но **цифра из localStorage — не источник правды**, если
таблица подключена: на boot, на старте захода и при смене имени игра спрашивает личный
рекорд у базы — `lbMineBest()` (RPC `rpcBest` = `scores_best`, при 404 штатный второй
запрос `GET {url}/rest/v1/scores?select=score,player&player_key=eq.<key>&limit=1`,
троттлинг `bestSyncMs`) — и `applyRemoteBest()` подтягивает кэш: `S.best`, localStorage
и `LB.best`. Без этого на телефоне с пустым localStorage каждая сотня очков объявлялась
рекордом, хотя в базе лежали тысячи.

- Все шлюзы («это рекорд?», «отправлять ли?») считают по `Math.max(LB.sent, LB.best)`.
- При побитом рекорде `addScore` ставит **только флаг** `S.recordPending` (и
  `S.recordPrev`), сам тост «НОВЫЙ РЕКОРД» печатает `flushRecordToast(force)`
  (`js4_game.js`): ровно один раз за заход (`S.newRecordShown`) и только когда чесание
  кончилось — палец в покое `REC_QUIET = 1.6` с (проверка из `animate`) либо
  принудительно из `pauseGame`/`restartGame`. Спамить тостом посреди чесания запрещено:
  это держат `rec_no_toast_while_scratching` / `rec_toast_once` и тест в
  `tests/score.test.js`.

## Таблица лидеров (`lb*` в `js6_meta.js`)

Считается подключённой, только если выполнены ТРИ условия (`lbConfigured()`):
флаг `runtime.leaderboard.enabled` истинен (`lbEnabled()`), `runtime.leaderboard.url`
похож на `http(s)://…` и `anonKey` длиннее 10 символов; иначе сетевых вызовов нет
вовсе, а панель пишет, что адреса не заполнены.

- Три вызова: `POST {url}/rest/v1/rpc/{rpcTop}`, `.../{rpcBest}` (`scores_best`) и
  `.../{rpcSubmit}` (`scores_submit`) с `apikey` и `Authorization: Bearer`,
  `keepalive: true` (отправка при закрытии вкладки), таймаут `timeoutMs`.
- При 404 на `rpcBest` (схему не перезалили) работает запасной
  `GET {url}/rest/v1/scores?select=score,player&player_key=eq.<ключ>&limit=1`.
  Чтобы он не отвечал `401 / 42501`, на таблице обязан быть `grant select ... to anon`:
  политика RLS прав не даёт (подробности — `supabase/README.md`).
- Отправка — ТОЛЬКО при новом личном рекорде: `lbRecord()` зовут `addScore` и `saveBest`
  (js4), шлюз `minSubmitMs`, повтор той же цифры не шлётся, ухудшить отправленное нельзя.
- Личный рекорд базы живёт в `LB.best` (−1 = ещё не спрашивали) и подтягивается на boot,
  на старте захода и после смены имени; `saveBestLocal()` пишет только локально.
- Ответ базы рисуется построчно через `textContent`, своя строка — класс `.me`;
  примечание панели печатает, сколько уже ушло в базу — это `LB.sent`
  (`js6_meta.js:355`, строка появляется, когда `LB.posted > 0`) и почему рекорд
  не ушёл (`LB.bestErr`).
- Границы `minScore`/`maxScore`/длина имени обязаны совпадать с `supabase/schema.sql` —
  править в двух местах.
- В CI смоук боевой сборки собирается БЕЗ ключей (см. `release.yml`), иначе прогон
  запишет рекорд «АНОН» в настоящую таблицу.

## Проверки

`meta_inject.js` — 129 проверок имени/куки, панелей ПОМОЩЬ и РЕКОРДЫ и разговора с
таблицей лидеров (сеть подменена стабом `window.fetch`: важны URL, заголовки, тело и
отрисовка; плюс личный рекорд из базы и политика тоста «НОВЫЙ РЕКОРД»). В карточке
«СОБЫТИЯ» — ТОЛЬКО девять названий: шансов, множителей, длительностей и пояснений там нет
по просьбе игрока, и это держат проверки `help_event_items` и `help_only_names` — числа
возвращать в справку нельзя.
`ui_inject.js` — скриншот интерфейса (старт с полем имени, ПОМОЩЬ, РЕКОРДЫ, режим
`__PANEL__`). Команды и ожидаемые `<title>` — `docs/agents/checks.md`; хуки меты —
`docs/agents/debug-hooks.md`.
