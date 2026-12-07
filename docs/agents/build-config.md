# Сборка, конфиг, укладка голоса

Читать перед правкой `tools/build.js`, `config/*`, `src/shell_head.html`, `src/hud.css`
и перед любым «почему в артефакте нет/есть X».

## Порядок склейки и артефакт

```
js1_core.js, js2a_form.js, js2b_phys.js, js2c_sac_gold.js, js2d_cover.js,
js2e_sombrero.js, js2f_costume.js, js3_scene.js, js4_game.js, js5_loop.js, js6_meta.js
```

Порядок задан массивом `files` в `tools/build.js` и менять его нельзя: все файлы
склеиваются в **один** IIFE, переменные верхнего уровня (`S`, `CFG`, `W`, `FORM`, `CM`,
`WOB`, `TEST`, `AU`, `hairData`, …) общие на все файлы. `js1_core.js` открывает
`(function () {`, `js6_meta.js` закрывает `})();` — из-за этого `node --check` по
отдельным файлам легитимно падает, валидация только через сборку и `tools/check.js`.

`js2a..js2e` — разрезанный прежний `js2_body.js` (самого файла в репозитории уже нет):
границы строго по старым баннерам секций, порядок = порядок в файле. `js2f_costume.js`
вставлен ПОСЛЕ `js2e` и к старому разрезу отношения не имеет: это одежда событий
(ушанка, бандана, конусная шляпа, бумажные наклейки «ВОДКА», балалайка). Настоящий порядок
задаёт не склейка, а вызовы внутри `buildScene()`: `buildVodkaLabels()` обязан идти после
`buildSac()`, потому что замер листа (`stLut`) и приводка (`skinSnap`) берут базовую кожу `wobBase` и её нормали, а не веса
`wobWL/wobWR`. Отражения (`GEM_ENV`) одежде событий больше не нужны: стекла в игре нет.

Новые глобалы вводить аккуратно: после склейки они окажутся в одной области видимости, и
коллизия видна только после сборки.

## Команды

```
node tools/build.js            # → dist/index.html + копия dist/media/*.m4a
node tools/build.js --debug    # → dist/debug.html: window.__DBG, window.__GS
                               #   и runtime.debug.cheatPanel = true
node tools/build.js --out=cheat.html   # → dist/cheat.html, index.html не трогается
CHEAT_ENABLED=true node tools/build.js # чит-панель включена в артефакт
pwsh: $env:CHEAT_ENABLED = 'true'; node tools/build.js
```

`CHEAT_ENABLED` (`true/1/yes/on` или `false/0/no/off`, разбор в
`tools/cheat-env.js`) — главный переключатель чит-панели: он перебивает и
`config/*`, и `--debug` (то есть `CHEAT_ENABLED=false node tools/build.js --debug`
даёт отладочную сборку БЕЗ панели). Страница статическая, окружение браузера до неё
не доезжает, поэтому значение фиксируется при СБОРКЕ; лог сборки печатает
`cheat=on|off (CHEAT_ENABLED | --debug | config)`, чтобы источник режима было видно.
На Pages включённая панель в `index.html` не уедет никогда: `ci.yml` и `release.yml`
валят шаг, если в `dist/index.html` есть `"cheatPanel":true`. Для отладки боевой
сборки служит **отдельная страница `cheat.html`**: `release.yml` собирает её по
repository-переменной **Settings → Secrets and variables → Actions → Variables →
`CHEAT_ENABLED=true`** (`node tools/build.js --out=cheat.html`) и публикует рядом с
чистым `index.html`; при `false`/пусто файл удаляется и не публикуется. Важный нюанс:
переменная GitHub (`vars.*` / `secrets.*`) сама переменной окружения раннера НЕ
становится — её обязан пробросить `env:` шага, иначе режим молча остаётся выключенным.
`ci.yml` проверяет обе половины: что `CHEAT_ENABLED=true` включает панель в
`cheat.html` и что `dist/index.html` при этом остаётся выключенным.

Сборщик печатает **ЧИСЛО СИМВОЛОВ**, а не байт: кириллица в комментариях в UTF-8 идёт
по 2 байта. Ориентиры: `dist/index.html` ≈ 319 К символов (≈ 386 КиБ на диске),
`dist/debug.html` ≈ 327 К символов (≈ 395 КиБ).

Сборка детерминированна: `src/js/js1_core..js6_meta` + `src/shell_head.html` +
`src/hud.css` дают байт-в-байт тот же `dist/index.html` — при чисто LF рабочем дереве
(`.gitattributes`). CRLF ищутся среди `git ls-files` по байту `0x0d` (у `*.m4a` и `*.png`
он — норма). Если после правки исходников артефакт не пересобран, изменения в
игре не видны. `dist/` целиком в `.gitignore`, вручную не правится; `dist/debug.html`
тоже производный — `tools/check.js` соберёт его сам.

Артефакты прогонов (`dist/_chk_*.html`, `dist/shot_*.png`, `dist/_any_*.html`,
`dist/_gc_*.html`) — временные, в репозиторий не попадают. На Pages обязан уезжать
весь `dist/` (страница без `media/` = тишина).

## Конфиг

`tools/build.js` читает `config/default.json`, поверх накладываются переменные окружения
`S3D_SUPABASE_URL` / `S3D_SUPABASE_KEY`, поверх — `config/local.json` (в `.gitignore`;
образец `config/local.example.json` с пустыми `url`/`anonKey`). Над всеми файлами —
`CHEAT_ENABLED`: она задаёт `runtime.debug.cheatPanel` напрямую (см. «Команды»).

`tools/serve.js` читает ту же переменную и подменяет `"cheatPanel":false|true` в
ОТДАВАЕМЫХ байтах `index.html`/`debug.html`, не трогая файл на диске: панель включается
и выключается без пересборки. Сервер слушает только `127.0.0.1`, поэтому это локальная
отладка, а не способ протащить чит на Pages.

В страницу уходит **ТОЛЬКО** `meta` + `runtime` (сборочные пути туда не едут), одним
токеном `__CFG_JSON__`. Игра читает через `cfgGet('a.b', def)` (`js1_core.js`), пустая
строка = «не задано».

- Пути `cfgGet` считаются **от runtime-ветки**: `cfgGet('player.minLen')`,
  `cfgGet('bestKey')`, `cfgGet('leaderboard.url')` — это `runtime.player.minLen` и т. д.;
  от корня работают только `meta.…` и явный `runtime.…` (`build.*` странице не нужен).
- Сравнение идёт по собственным полям (`hasOwnProperty`), иначе путь вроде `meta.toString`
  возвращает нативную функцию вместо дефолта.
- Всё настраиваемое живёт в `config/default.json`, а не в коде. Ключи: `meta.version`,
  `build.cdn`, `build.audio` + `build.audioDir`/`build.audioInline`,
  `runtime.bestKey` (`scratch3d_best`), `runtime.player` (`cookie`, `storeKey`,
  `cookieDays`, `minLen`, `maxLen`, `fallback`), `runtime.leaderboard` (`enabled` =
  `true`, `url`, `anonKey`, `rpcTop`/`rpcBest`/`rpcSubmit`, `top`, `timeoutMs`,
  `minSubmitMs`, `bestSyncMs`, `minScore` = 50, `maxScore` = 20000000),
  `runtime.debug.cheatPanel`.
- Ключи Supabase в исходники не вписывать: для разработки — `config/local.json` или
  `S3D_SUPABASE_URL` / `S3D_SUPABASE_KEY`; для релиза — секреты Actions.
- Лог сборки печатает `supabase=on|off` и версию: это и есть проверка, что конфиг уехал.
  В `build.*` (пути и режимы сборки) в артефакте быть не должно.

## Голоса: файлы или base64

Список файлов берётся из `build.audio` в конфиге (`[{key:'IGOR', file:'igor.m4a'}, …]`;
сейчас шесть дорожек — `IGOR`, `MEX`, `JEW`, `RUS` (`mylife.m4a`), `NEG` (`rap.m4a`),
`CHN` (`chinese.m4a`), всего 1,71 МБ).

- По умолчанию (`build.audioInline: false`, `build.audioDir: "media"`) сборщик
  **копирует** файл в `dist/media/<имя>` и тут же сверяет копию побайтово (расхождение
  роняет сборку), а токены `__AUDIO_URL_IGOR__` / `__AUDIO_URL_MEX__` /
  `__AUDIO_URL_JEW__` / `__AUDIO_URL_RUS__` / `__AUDIO_URL_NEG__` / `__AUDIO_URL_CHN__`
  получают относительный путь `media/<имя>`.
- При `build.audioInline: true` файлы уходят в base64 в токены `__AUDIO_IGOR__` /
  `__AUDIO_MEX__` / `__AUDIO_JEW__` / `__AUDIO_RUS__` / `__AUDIO_NEG__` / `__AUDIO_CHN__`
  (`CLIP_B64` в `js1_core.js`) — страница живёт одна, но весит ≈2.6 МБ: base64 шести m4a
  — это ещё 2 279 952 знаков к ≈319 К обычных.
- Игра сначала смотрит в `CLIP_B64`, нет — качает `CLIP_URL` через `fetch` с
  `credentials: 'same-origin'`. Нет файла — пустой токен и предупреждение в логе; звук
  молчит, игра не падает. Чужих доменов для звука быть не должно: на Pages `media/`
  рядом со страницей, потому CORS не мешает.
- Логи сборки печатают `audio=files:media/IGOR=media/igor.m4a(18322B) …`; `ci.yml` и
  `release.yml` сверяют `cmp audio/<файл> dist/media/<файл>`.

Синтез и проверка звука чесания — `docs/agents/audio.md`.

## CDN, CSS, маркеры

- **CSS** вставляется маркером `/*__HUD_CSS__*/` в `src/shell_head.html`, **CDN**-теги —
  массивом `build.cdn` (`three@r128` + `examples/js/controls/OrbitControls.js`, глобал
  `THREE.OrbitControls`). Сборщик падает, если маркеров нет. Не переводить на ES-модули
  и не менять версию CDN без правки API.
- Сборщик сам падает, если в артефакте остался не подставленный токен (`__AUDIO_`,
  `__CFG_JSON__`, `__HUD_CSS__`) — в комментариях их быть не должно.
- Хуки из `tools/debug_hooks.js` вставляются перед строкой `bindInput();`; сборщик
  падает, если эта строка пропала.
- Все id интерфейса объявлены в `src/shell_head.html`; правка HUD = правка
  `src/shell_head.html`, `src/hud.css` **и** `js5_loop.js`/`js6_meta.js` одновременно.

## Ключи `runtime.debug` для флага чита

`cheatTable` (по умолчанию `settings`), `cheatFlagId` (`cheat_enabled`) и
`cheatSyncMs` (`2000`) — адрес строки флага в Supabase и срок короткого кэша для
непринудительных чтений. Набор `c-h-e-a-t` читает флаг с `force=true`, то есть кэш его
не касается. Право страницы по-прежнему даёт `cheatPanel` (`--debug`,
`CHEAT_ENABLED=true`, `--out=cheat.html`).
