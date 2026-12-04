# AGENTS.md

Инструкция для агентов, которые работают с этим репозиторием.

## Что это за проект

**Scratch Simulator 3D** — браузерная 3D-игра на одной HTML-странице: Three.js + OrbitControls
подключаются с CDN, звук — Web Audio API, таблица лидеров — Supabase (REST RPC). Внешних зависимостей и
сборки-фреймворка нет. Итоговый артефакт — `dist/index.html` (кроме двух CDN-тегов внешних
зависимостей у страницы нет; голоса лежат **рядом** с ней, файлами `dist/media/*.m4a`):
собирается из `src/` по `config/default.json` и публикуется Actions в gh-pages.

Исходное ТЗ — `docs/PROJECT.txt` (7 этапов с чек-листами), описание модели — `docs/object.txt`,
референс для формы и кадрирования — `docs/example.png`. Быстрый старт и подключение Supabase —
в `README.md`.

## Расположение файлов

```
README.md             как играть, как собрать, как подключить Supabase
AGENTS.md             этот файл
.gitignore            dist/ и config/local.json не хранятся
.gitattributes        LF везде, бинарники помечены
config/default.json   ВСЕ настройки игры одним JSON (meta, build.cdn, build.audio +
                      build.audioDir/audioInline, runtime.bestKey, runtime.player,
                      runtime.leaderboard (в т. ч. rpcBest и bestSyncMs),
                      runtime.debug.cheatPanel) — читается сборщиком
config/local.json     необязательный оверрайд (в .gitignore): свои ключи Supabase;
                      образец — config/local.example.json (пустые url/anonKey)
src/shell_head.html   <head> + DOM-оверлей: HUD, #who, #cornerBar (ПОМОЩЬ/РЕКОРДЫ/
                      ЗВУК), старт-экран с полем имени, #helpScreen, #lbScreen, пауза,
                      чит-панель. Все id интерфейса объявлены здесь
src/hud.css           стили интерфейса, вставляются в <style> маркером __HUD_CSS__
src/js/js1_core.js    шапка, утилиты, чтение конфига (CFG/cfgGet), состояние S, аудио
src/js/js2_body.js    форма объекта (FORM) и физика (WOB / TEST / канатик / кожа / маятник)
src/js/js3_scene.js   волосы (buildHair / updateHair / applyHairFx), частицы, сцена
src/js/js4_game.js    геймплей: чесание, очки (addScore), комбо, достижения, события
src/js/js5_loop.js    UI, пауза/restart, ввод (pointer/touch), игровой цикл, boot
src/js/js6_meta.js    имя игрока (кука + localStorage), панели ПОМОЩЬ/РЕКОРДЫ,
                      сетевой слой таблицы лидеров; ЗАКРЫВАЕТ общий IIFE
audio/igor-8.m4a      голоса: Игорь, Мексиканец, Ювелир — при сборке КОПИРУЮТСЯ в
audio/mexican.m4a     dist/media/ и грузятся страницей по относительному пути
audio/sasha-you-are-a-jeweler.m4a   (index.html без media/ = тишина)
supabase/schema.sql   таблица scores + RLS + RPC scores_top / scores_best / scores_submit
supabase/README.md    подключение и устройство таблицы лидеров
tools/build.js        сборщик: конфиг → __CFG_JSON__, склейка src/js, CSS, CDN,
                      звук → media/ (или base64 при build.audioInline), хуки из
                      debug_hooks.js → dist/index.html + dist/media/
tools/debug_hooks.js  window.__DBG / window.__GS — только в debug-сборке
tools/check.js        переносимый прогон инжекта в headless Chrome (тот же в Actions);
                      страницу подаёт по http://127.0.0.1, чтобы куки работали;
                      --expect=рег. — код 1, если строки нет в заголовке (для CI);
                      --size=ШхВ — окно прогона, по умолчанию 1280,720
tools/serve.js        статический сервер (`node tools/serve.js 8731 [debug]`, слушает
                      только 127.0.0.1) — живой браузер, где честно крутится rAF
tools/test.js         unit-тесты чистого JS на встроенном node:test (без npm): конфиг,
                      событие/шансы, формулы очков, имя/кука; стабы DOM/fetch в vm
tests/*.test.js       сами тесты (8 файлов, 78 проверок); живых багов сейчас нет, поэтому
                      EXPECTED_XFAILS в tools/test.js пуст: новый живой баг сначала
                      вписывают туда, потом помечают в тесте как knownBug(...)
tools/checks/err_inject.js        ошибки консоли + NaN в геометрии до/после жёсткой физики
tools/checks/hair_check_inject.js волосы: количество, посадка, длина, NaN, стоимость сборки
tools/checks/perf_inject.js       стоимость updateHair за кадр, число мешей
tools/checks/audio_inject.js      офлайн-рендер голоса трения (режимы ?old=1 ?live=1
                                  ?denim=1 ?hot=1)
tools/checks/clips_inject.js      звук рядом со страницей: качает media/*.m4a по тем же
                                  URL, что и игра, сверяет байты (djb2) и декодирует
                                  (нужен бюджет 1500000 мс)
tools/checks/rel_inject.js        смоук БОЕВОЙ сборки (клик «Начать», игра, счётчик ошибок)
tools/checks/gold_score_inject.js правило золотого яичка: pointermove + независимый подсчёт
tools/checks/gold_hud_inject.js   текст баннера/тоста/статуса «золота» для проверки глазами
tools/checks/interactive_inject.js смоук ВСЕГО интерактива (81 проверка, ok=80/81 — одна skip)
tools/checks/events_inject.js     127 проверок событий, шансов, баннеров, достижений, пасхалок
tools/checks/jewel_inject.js      «Ювелир» на живом цикле (13 проверок)
tools/checks/quake_inject.js      физика «землетрясения»: размах долек и пределы
tools/checks/meta_inject.js       127 проверок имени/куки, панелей ПОМОЩЬ и РЕКОРДЫ и
                                  разговора с таблицей лидеров (сеть подменена стабом
                                  window.fetch: важны URL, заголовки, тело и отрисовка;
                                  плюс личный рекорд из базы и политика тоста «НОВЫЙ
                                  РЕКОРД»)
tools/checks/shot_inject.js       ставит камеру в __POS__ (по умолчанию для shot.ps1)
tools/checks/gc_inject.js         запускает игру, включает событие, ставит камеру
tools/checks/release_inject.js    скриншотный инжект для боевой сборки (без __DBG)
tools/checks/ui_inject.js         скриншот интерфейса: старт с полем имени, панель
                                  ПОМОЩЬ, панель РЕКОРДЫ (режим токеном __PANEL__)
tools/ps1/_common.ps1             общие пути и поиск Chrome ($PSScriptRoot, CHROME_BIN)
tools/ps1/chkrun.ps1              обёртка над node tools/check.js (быстрый прогон)
tools/ps1/audrun.ps1              то же с большим --timeout: офлайн-рендер звука идёт в
                                  РЕАЛЬНОМ времени, виртуальный бюджет ему не помощник
tools/ps1/shot.ps1                скриншот debug-сборки (сам её пересобирает)
tools/ps1/shotgc.ps1              скриншот с событием: gold|gold0|ice|igor|mex|quake|jew|none
tools/ps1/shotany.ps1             скриншот произвольного html с произвольным инжектом
                                  (5-й параметр __GT__, 6-й 'yes' прячет HUD, 7-й
                                  __PANEL__ для ui_inject, 8-й размер окна «w,h»)
tools/ps1/zoomcrop.ps1            кроп с увеличением — прочитать мелкий текст на скриншоте
tools/ps1/mont2x2.ps1             4 скриншота в сетку 2×2
docs/PROJECT.txt      ТЗ (7 этапов с чек-листами; обёрнуто случайными тегами — это текст)
docs/object.txt       анатомическое описание объекта (пропорции, складки, волоски)
docs/example.png      фото-референс: по нему вымеряна геометрия и сверяют скриншоты
.github/workflows/ci.yml       unit-тесты логики (первый шаг, ~0.2 с без Chrome) +
                               сборка + все проверки в headless Chrome
.github/workflows/release.yml  сборка (секреты Supabase) → dist/ в ветку gh-pages
dist/                 собранный артефакт: index.html + media/*.m4a, debug.html,
                      _chk_*.html, скриншоты
```

`dist/` целиком в `.gitignore`: артефакт производится сборкой и публикуется Actions.
`dist/debug.html`, `_chk_*.html`, `shot_*.png` — временные, в репозиторий не попадают.

## Сборка

```
node tools/build.js            # → dist/index.html (~283 КБ символов, голоса рядом:
                               #   dist/media/*.m4a; сборщик печатает ЧИСЛО СИМВОЛОВ, а
                               #   не байт: кириллица в комментариях в UTF-8 идёт по 2
                               #   байта) и копирует dist/media/
node tools/build.js --debug    # → dist/debug.html с window.__DBG и window.__GS
                               #   (и с включённой чит-панелью: --debug сам ставит
                               #    runtime.debug.cheatPanel = true)
```

Сборка детерминированна: `src/js/js1_core..js6_meta` + `src/shell_head.html` +
`src/hud.css` дают байт-в-байт тот же `dist/index.html`. Если после правки исходников
артефакт не пересобран — изменения не видны в игре.

**Конфиг.** `tools/build.js` читает `config/default.json`, поверх накладываются
переменные окружения `S3D_SUPABASE_URL` / `S3D_SUPABASE_KEY`, поверх — `config/local.json`
(в `.gitignore`). В страницу уходит ТОЛЬКО `meta` + `runtime` (сборочные пути туда не
едут), одним токеном `__CFG_JSON__`; игра читает его через `cfgGet('a.b', def)`
(`js1_core.js`), пустая строка = «не задано». Пути `cfgGet` считаются **от runtime-ветки**:
`cfgGet('player.minLen')`, `cfgGet('bestKey')`, `cfgGet('leaderboard.url')` — это
`runtime.player.minLen` и т. д.; от корня работают только `meta.…` и явный `runtime.…`.
Именно поэтому адрес Supabase — не
строка в коде, а конфиг: без него `lbConfigured()` возвращает false и сетевых запросов
нет вовсе. Лог сборки печатает `supabase=on|off` и версию.

**Звук.** Последний шаг — голоса. Список файлов берётся из `build.audio` в конфиге
(`[{key:'IGOR', file:'audio/igor-8.m4a'}, …]`). По умолчанию (`build.audioInline: false`,
`build.audioDir: "media"`) сборщик **копирует** файл в `dist/media/<имя>` и тут же сверяет
копию побайтово (расхождение роняет сборку), а токены `__AUDIO_URL_IGOR__` /
`__AUDIO_URL_MEX__` / `__AUDIO_URL_JEW__` получают относительный путь `media/<имя>`.
При `build.audioInline: true` файлы уходят в base64 в токены `__AUDIO_IGOR__` /
`__AUDIO_MEX__` / `__AUDIO_JEW__` (`CLIP_B64` в `js1_core.js`) — страница живёт одна,
но весит ~990 КБ. Игра сначала смотрит в `CLIP_B64`, нет — качает `CLIP_URL` через
`fetch` с `credentials: 'same-origin'`. Нет файла — пустой токен и предупреждение в
логе; звук молчит, игра не падает. Чужих доменов для звука быть не должно: на Pages
`media/` рядом со страницей, потому CORS не мешает. Логи сборки печатают
`audio=files:media/IGOR=media/igor-8.m4a(18322B) …`; `ci.yml` и `release.yml` сверяют
`cmp audio/<файл> dist/media/<файл>`; сборщик сам падает, если в артефакте остался не
подставленный токен (`__AUDIO_`, `__CFG_JSON__`, `__HUD_CSS__`) — в комментариях их быть
не должно.

**CSS** вставляется маркером `/*__HUD_CSS__*/` в `src/shell_head.html`, **CDN**-теги —
массивом `build.cdn`. Сборщик падает, если маркеров нет.

## Как проверять свою работу

Проверка = unit-тесты чистого JS + сборка + headless-прогоны + скриншот глазами.
Команды из корня проекта (`node tools/check.js …` переносим и работает везде, обёртки
`.ps1` — под PowerShell 7 или 5.1):

```
node tools/test.js            # unit-тесты (node:test, без npm): cfgGet, границы
                              #   pickEvent, формулы очков, имя/кука/чистка, конфиг,
                              #   рекорд из базы (tests/best.test.js)
#   ожидается: == passed=78 failed=0 known-bug=0 tests=78 (живых xfail сейчас нет,
#   EXPECTED_XFAILS пуст). known-bug — это живые баги, помеченные как ожидаемые xfail;
#   stale-xfail (такой тест вдруг прошёл) роняет прогон с кодом 1: значит баг починили
#   и xfail надо перевести в обычное утверждение. `--strict` красит прогон даже при
#   живых xfail — чтобы баги не забывались
#   в CI это ПЕРВЫЙ шаг (ci.yml): node tools/test.js --expect="failed=0 known-bug=0
#   tests=78". Добавил или убрал проверку — синхронно правь число в ci.yml и строку
#   «8 файлов, 78 проверок» в списке файлов выше
```

```
node tools/build.js
node tools/check.js dist/debug.html err_inject.js
#   ожидается: TITLE: CHK nan_base=0 nan_phys=0 nan_reset=0 hairs=265 || errs=none
node tools/check.js dist/index.html rel_inject.js
#   ожидается: TITLE: REL errs=none score=… canvas=1  (в боевой сборке нет __DBG — это норма)
node tools/check.js dist/debug.html hair_check_inject.js
node tools/check.js dist/debug.html perf_inject.js
node tools/check.js dist/debug.html gold_score_inject.js
#   ожидается: TITLE: GSC ok=1 eq=1 goldR+… offL+0 offT+0 goldL+… offR+0 free+… frac=0.9… gt=1/0/0/-1/-1 … errs=none
node tools/check.js dist/debug.html quake_inject.js
#   ожидается: TITLE: QK lobes=0.20/0.18 mm=5.4/4.8 net=… body=0.35/0.14 … nan=0 errs=none
node tools/check.js dist/debug.html jewel_inject.js --budget=30000
#   ожидается: TITLE: JEW ok=13/13 op=… cut=16/24/0.009 facets=324 badn=0 glow=1 hair=0
#     conf=34 rar=rar4 frames=… play=0.1… nan=0 bad=none
node tools/check.js dist/debug.html events_inject.js --budget=120000
#   ожидается: TITLE: EV ok=127/127 bad=none T=… clips=-1/-1/-1 ctx=suspended errs=none
#   (clips=-1 в headless — норма: decodeAudioData не успевает; эти проверки самим тестом
#    помечены skip, а звук проверяется clips_inject.js ниже)
node tools/check.js dist/debug.html interactive_inject.js --budget=120000
#   ожидается: TITLE: IX ok=80/81 bad=none T=… || errs=none
#   (81-я проверка — skip:combo_reset_after_idle: в headless rAF почти не крутится,
#    это единственный «не ok», он ожидаем и не считается падением)
node tools/check.js dist/debug.html meta_inject.js --budget=60000
#   ожидается: TITLE: MTA ok=127/127 bad=none T=2 || errs=none
#   (имя из куки, чистка имён, отсутствие стены текста на старте, панели ПОМОЩЬ/РЕКОРДЫ,
#    пауза при открытии панели, RPC таблицы лидеров через стаб window.fetch: URL,
#    apikey/Authorization, тело, отрисовка строк, «имя не разметка»; личный рекорд из
#    базы — scores_best, штатный второй GET при 404, шлюз отправки по这个数字; тост
#    «НОВЫЙ РЕКОРД» ровно один раз и только когда чесание кончилось)
node tools/check.js dist/debug.html clips_inject.js --budget=1500000 --timeout=200000
#   ожидается: TITLE: CLIPS ok=111 dur=1.07/15.17/6.25 st=ok/ok/ok url=media/… ck=… errs=none
#   (ck — djb2-хеши скачанных байт плюс длина, обязаны совпадать с файлами в audio/:
#    18322:1694571666|367586:584265779|151898:805423260; бюджет 1500000 мс нужен, чтобы
#    decodeAudioData досчитал длинный mex)
pwsh tools/ps1/audrun.ps1 audio_inject.js         # звук чесания (офлайн-рендер трения)
pwsh tools/ps1/audrun.ps1 audio_inject.js 200000 120000 debug.html "?old=1"   # старый рецепт
pwsh tools/ps1/audrun.ps1 audio_inject.js 120000 240000 debug.html "?denim=1" # кожа vs деним
pwsh tools/ps1/shot.ps1 front            # виды: front|side|back|close|left|top|bottom|under|playA|playB [dist] [inject]
pwsh tools/ps1/shotgc.ps1 gold           # события: gold|gold0|ice|igor|mex|quake|jew|none "x,y,z,tx,ty,tz" out.png
pwsh tools/ps1/shotany.ps1 dist/index.html release_inject.js "0,0.15,3.0" out.png
pwsh tools/ps1/shotany.ps1 dist/index.html ui_inject.js "0,0.15,3.0" shot_ui_start.png off no start "1280,800"
pwsh tools/ps1/shotany.ps1 dist/index.html ui_inject.js "0,0.15,3.0" shot_ui_lb.png    off no lb    "1280,800"
#   интерфейс: старт с полем имени, панель ПОМОЩЬ (прокручивается, окно 1280,900),
#   панель РЕКОРДЫ; 7-й параметр — режим ui_inject, 8-й — размер окна
```

`--budget=…` (в обёртках `.ps1` — 3-й параметр) — `--virtual-time-budget` в мс: тесту
интерактива и событий нужно ~120000, иначе они не доходят до последних шагов.

`--expect=регулярка` — код возврата 1, если такой строки нет в заголовке. Без неё прогон
«зелёный» и тогда, когда проверка внутри инжекта провалилась: инжект пишет итог в
`<title>` при любом раскладе. Поэтому у каждого прогона в `ci.yml` и `release.yml` свой
`--expect` (`errs=none`, `nan=0`, `ok=127/127 bad=none` — одинаково у событий и у меты,
`ok=111.*st=ok/ok/ok.*ck=[0-9]`), и локально стоит гонять так же. Числа в `ok=N/M` писать
**фиксированными**, не обратной ссылкой `ok=([0-9]+)/\1`: она принимает и `ok=0/0`, когда
проверка до своих шагов не дошла. Заголовок приходит HTML-экранированным (`>` как `&gt;`),
потому шаблоны обходят такие места через `.*`.

`tools/check.js` читает результат из `<title>` через `chrome --dump-dom` и **подаёт
страницу по http://127.0.0.1** со своего мини-сервера: на `file://` браузер не хранит
куки, а кука с именем игрока — часть игры (`--file` — старый режим, `--chrome=path`,
`--keep` оставляет временный html). Chrome: `CHROME_BIN` → стандартные места, профиль
свежий на каждый прогон.

`--size=ШхВ` — окно прогона, по умолчанию **1280,720**; задаёт его сам `tools/check.js`,
потому что дефолтное окно headless Chrome зависит от платформы, а интерактивные проверки
работают в пикселях: у `gold_score_inject` круг «пальца» фиксированного радиуса и на
маленьком окне он вылезает за золотую маску (800×600 → `offR+300` вместо `offR+0`,
764×429 → `anchors=truetruefalse`). Локальный прогон и Actions обязаны видеть одно окно.

Падение по `--expect` в Actions (`GITHUB_ACTIONS=true`) уходит ещё и в аннотацию
`::error::` с содержимым `<title>`: логи Actions без токена не читаются (403), а
аннотации видны в UI и через API.

Артефакты прогонов (`dist/_chk_*.html`, `dist/shot_*.png`, `dist/_any_*.html`,
`dist/_gc_*.html`) — временные, в `dist/`, в репозиторий не попадают.
Любую правку, влияющую на внешний вид, подтверждать скриншотом, а не только отсутствием
ошибок.

## Правила кода

- `js1_core..js6_meta` склеиваются в **один** IIFE: `js1_core.js` открывает `(function () {`, `js6_meta.js` закрывает
  `})();`. Поэтому `node --check` по отдельным файлам легитимно падает (js1_core, js6_meta) — валидация
  только через сборку и `tools/check.js`.
- Порядок файлов задан в `tools/build.js` (массив `files`) и менять его нельзя: переменные верхнего
  уровня (`S`, `W`, `FORM`, `CM`, `WOB`, `TEST`, `AU`, `hairData`, …) общие на все файлы.
  Новые глобалы вводить аккуратно — коллизия видна только после склейки.
- Стиль — ES5: `var`, `function`, без `let`/`const`/стрелок/классов/модулей (Three r128,
  широкая совместимость). Комментарии — на русском, файлы — UTF-8 (сборщик читает их как есть).
- Three.js: `three@r128` + `examples/js/controls/OrbitControls.js` (глобал `THREE.OrbitControls`),
  теги вставляет `tools/build.js`. Не переводить на ES-модули и не менять версию CDN без правки API.
- DOM: все id в `src/shell_head.html`, доступ через `$('id')`. Правка HUD = правка `src/shell_head.html`,
  `src/hud.css` **и** `js5_loop.js`/`js6_meta.js` одновременно.
- Отладочные хуки (`window.__DBG`, `window.__GS`) существуют только в `dist/debug.html`; в
  `dist/index.html` их быть не должно. `tools/build.js` вставляет их перед `bindInput();` и падает, если
  эта строка пропала. Через `__DBG` доступны не только меш/сцена/физика, но и игровые функции:
  `scratch(x,y)`, `score(base)`, `ach()`, `pause()/resume()/restart()`, `ui()`,
  `frost(c)`, `goldMask()`, `strokeDbg()` (последняя отдаёт `[lastX, lastY, scratchAccum, scratchCount]`
  — по ней видно, что игрок вообще «почесал»), `evStart(kind,r)/evEnd()/evUpd(dt)/eggsUpd(dt)`
  (запуск/конец/шаг события и шаг пасхалок), `denimFx(a)`, `sombr(a,t)`, `sombrObj()`,
  `sombrKids()` (число мешей шляпы), `maracaFx(a)`, `maracaObj()`, `maracaFlags()` (три буля
  шейдерного патча росписи — появляются только после первого рендера), `paintGeo()` →
  `[count aPaint, count aPaintM]`, `denimTex()`, `hairVis()` (сколько из 12 мешей волос видимо),
  `updateHair(t)`, `fxHair(cold, goldAmt, goldIndex, cover)` (то, что вызывает `animate`),
  `skinFx()`, `gemFx(a, t)` (вызов `setGemLook` — непрозрачность слоя и униформы блика),
  `gemObj()` (меш «gem» или null), `gemFlags()` (пять булей шейдерного патча камня — появляются
  только после первой реальной компиляции программы), `gemEnv()` (PMREM-окружение камня),
  `gemU` (живые униформы `uFlare`/`uTime`), `gemCut` → `[GEM_LAT, GEM_LON, GEM_OFF]`,
  `mats()` → `[roughness, bumpScale, map]`, `evInfo`/`evKind`, `eggs.{tap,superItch,sleep,wake,over,word}`,
  `clips()` → длительности `igor/mex/jew` (−1 = ещё нет) плюс `st` (`wait/fail/ok`), `len`
  (длина base64; при звуке файлами = 0), `src` (что реально выбрано), `url`, `err`, `ctx` /
  `clipUrls()` / `clipSrc(n)` / `b64s(n)` / `loadClips()` (грузит все три клипа),
  `rec()` → `{pending, prev, shown, quiet, sent, inTable}` (флаги тоста «НОВЫЙ РЕКОРД») /
  `recFlush(force)` (прямой вызов `flushRecordToast`),
  `music(on)`, `snore(on)`, `lim()` → `[T_LIM, NET_LIM, BODY_LIM]`.
  `detectCircle` и пасхалка «десять кругов» УДАЛЕНЫ: вместо них `registerTap`/`triggerSuperItch`.
  `zenSet` и весь zen-режим УДАЛЕНЫ из игры и из хуков.
  Новые проверки интерактива стоит писать на них, а не дублировать игровую логику прямо в инжекте.
- Единицы измерения — юниты сцены; привязка к реальности: `CM = 0.375` (1 см объекта),
  высота тела `FORM.H = 5.5 * CM`. Числовые константы формы — результат замеров `example.png`,
  менять их можно только вместе со скриншот-сравнением.
- Физика: `WOB.lobes[i]` — это **те же объекты**, что `TEST[i]` (массив тел долек, а не тесты),
  `x,y,z` в них — смещение от покоя. Пределы хода: `T_LIM`, `NET_LIM`, `BODY_LIM`, `SKIN_SOFT`.
- Волосы: `HAIR_N = 265` (в ТЗ было 800 — осознанно меньше), ленты в 12 инстанс-мешах,
  `updateHair` ≈ 47 мкс/кадр, сборка ≈ 6 мс. `updateHair` умеет полностью прятать волосы
  (`hairHidden`, гейт по `1 - (S.denim + S.gem)` в начале функции): ни под джинсовой тканью,
  ни под камнем их быть не должно. В `animate` тот же коэффициент (`clamp(S.denim + S.gem, 0, 1)`)
  уходит в `applyHairFx` четвёртым аргументом — править надо оба места, иначе волосы останутся
  торчать из-под камня на неполном покрытии.
  Позолоту волос **не делать**: `setColorAt`/`instanceColor` в r128 без `vertexColors: true` и
  белого атрибута `color` молча не рисуется, и чинить это не нужно — игрок решил волосы в золото
  не красить (в `docs/REVIEW-2026-12.md` P0.3 закрыта именно решением не делать).
- Звук чесания — **непрерывный голос трения** (`pinkBuffer` / `rubVoice` / `rubApply` /
  `rubStart` / `rubStop` / `rubFrame` в `js1_core.js`): граф поднимается один раз на сессию
  чесания, а каждое движение пальца лишь меняет силу и тембр (`setTargetAtTime`, без
  перезапуска источника). `rubFrame()` из игрового цикла гасит шум через 80 мс после
  остановки пальца и закрывает граф через 600 мс. Возврат к «burst на каждое событие
  мыши» недопустим: это снова «ц-ц-ц» щелчками вместо трения.
- Голос трения собран по модели «залип и сорвался» (`slipBuffer` в `js1_core.js`): силу ведёт
  поток коротких срывов со случайными промежутками и высотами, в двух слоях (крупные
  ~22/с и мелкие ~48/с; скорость пальца меняет и частоту срывов, и их длительность).
  Низ срезан (highpass 300..520 Гц, кожа не гудит), тело трения 0.86..2.3 кГц, скрип-резонанс
  (Q 6.5) поднимается со скоростью, полоса ~230 Гц (мякоть складок) остаётся только на
  медленном ходе. Периодическое тремоло (синусоидный LFO вместо срывов) запрещено: оно
  даёт машинное «бр-р-р». Метрики `grain` (частота срывов и неровность промежутков),
  `low` (доля низа), `bal`/`cen` (баланс полос и светлота) в `audio_inject.js` ловят и то,
  и другое.
- Частицы: не больше `P_MAX = 100`. UI обновляется раз в 100 мс, FPS-счётчик раз в 500 мс.
- **Рекорд** живёт в `localStorage[CFG.runtime.bestKey]` (`scratch3d_best`, ключ через
  `cfgGet('bestKey', …)`) и при новом рекорде уходит в базу (`lbRecord()` в js6, зовёт
  `addScore`/`saveBest`). Но **цифра из localStorage — не источник правды**, если таблица
  подключена: на boot, на старте захода и при смене имени игра спрашивает личный рекорд
  у базы — `lbMineBest()` (RPC `rpcBest` = `scores_best`, при 404 штатный второй запрос
  `GET {url}/rest/v1/scores?select=score,player&player_key=eq.<key>&limit=1`, троттлинг
  `bestSyncMs`) — и `applyRemoteBest()` подтягивает кэш: `S.best`, localStorage и `LB.best`.
  Без этого на телефоне с пустым localStorage каждая сотня очков объявлялась рекордом,
  хотя в базе лежали тысячи. Все шлюзы («это рекорд?», «отправлять ли?») считают по
  `Math.max(LB.sent, LB.best)`. При побитом рекорде `addScore` ставит **только флаг**
  `S.recordPending` (и `S.recordPrev`), сам тост «НОВЫЙ РЕКОРД» печатает
  `flushRecordToast(force)` (js4): ровно один раз за заход (`S.newRecordShown`) и только
  когда чесание кончилось — палец в покое `REC_QUIET = 1.6` с (проверка из `animate`) либо
  принудительно из `pauseGame`/`restartGame`. Спамить тостом посреди чесания запрещено:
  это держат `rec_no_toast_while_scratching` / `rec_toast_once` и тест в `tests/score.test.js`.
- Достижения (`js4.checkAchievements`, семь): a1 «Разогрев» = 500 очков, a2 «Мастер зуда» = 2500,
  a3 «В ударе» = держать множитель x5 три секунды подряд (таймер `S.x5time` ведёт `updateEvents`,
  а не сам комбо), a4 «Железные пальцы» = 600 с чесания, a5 «Золотые руки» = 1000 очков, набранных
  во время «золотого яичка» (копится в `S.goldScore`), a6 «Свидетель чудес» = пережить 5 событий
  (считает `updateEvents` на естественном конце, не `startEvent`), a7 «ЛЕГЕНДА ЗУДА» = 10000 очков.
- События (`js4.EVENT_INFO` / `pickEvent` / `startEvent` / `endEvent` / `updateEvents`), шесть, без
  «тишины»; шансы задаются ГРАНИЦАМИ в `pickEvent`, сумма ровно 100 %:
  mex 10 % (r<0.10, x50, 12 с, сомбреро + роспись яичек под маракасы + марьячи),
  igor 5 % (r<0.15, x200, 12 с, деним + голос Игоря + `centerMsg` «Игорь, чеши лучше!»),
  gold 35 % (r<0.50, x15, 10 с), ice 20 % (r<0.70, минус, 10 с), quake 29 % (r<0.99, x10, 10 с),
  jew 1 % (остальное, x500, 12 с — «Ты настоящий ювелир», голос Ювелира + бриллиант).
  Любая правка шансов обязана пройти `pick_bounds` (пограничные r) и `pick_freq` (20000 бросков,
  допуск 4σ) в `events_inject.js`.
  У события есть ТОЛЬКО баннер `#eventBanner` с текстом из `EVENT_INFO` — тост справа для событий
  запрещён (`events_inject` это ловит). Текст баннера — 3–5 слов, говоривших, что делать или что
  происходит («Чеши по золоту», «Не чеши! Жди тепла», «Мексиканец! Чеши быстрее»): пользователь
  попросил короткие подписи, поэтому правило «текст дословно из ТЗ» для gold/ice БОЛЬШЕ НЕ действует,
  а длину держит `banner_short` (2–5 слов) + `gold_text`/`ice_text`/`mex_text`/`igor_text`/
  `quake_text`/`jew_text`.
  Редкость события (`rar` в `EVENT_INFO`: 1 обычное, 2 редкое, 3 очень редкое, 4 легендарное)
  красит рамку баннера: `banner(text, color, rar)` вешает на `#eventBanner` класс `rar1..rar4`
  (CSS в `src/hud.css`: своя подсветка `--bc`, у `rar3`/`rar4` — бегущий блик), а при
  `rar >= 4` ещё и осыпает рамку конфетти (`bannerConfetti()` в js5, 34 клочка класса
  `.confetti.bnr` в `#confetti`, живут 2.2 с). Проверки: `rar_order`, `banner_rar`, `banner_confetti`.
  Множитель может быть ОТРИЦАТЕЛЬНЫМ и КРЕПНУТЬ: при льде `S.iceBurn` растёт от движения пальца
  (`ICE_BURN = 0.0035` на пиксель в `scratchMove`, ДО `applyIrritation`), в покое (>1.2 с без
  чесания) тает по 0.25/с, а `S.eventMult = -clamp(1 + S.iceBurn, 1, ICE_CAP)`, где `ICE_CAP = 12`:
  чем больше трёшь на холоде, тем больше снимаешь (до −12). `addScore` держит `S.score >= 0` и
  подсвечивает `#score.neg`; HUD печатает `x-5` (combo 5 × −1); `endEvent` обнуляет `S.iceTarget`
  и `S.iceBurn`. Проверки: `ice_start_minus1`, `ice_burn_grows`, `ice_deeper_than_start`,
  `ice_burn_cap`, `ice_melt`, `ice_back_to_one`, `ice_end_reset`.
- Пасхалки (`js4.updateEggs` + `registerTap/feedKeyBuffer/...`): главная «СВЕРХЗУД» — 5 `pointerdown`
  по мешку за 1.5 с с разбросом ≤ 0.8 юнита (`TAP_R2 = 0.64` — квадрат расстояния), награда
  300 × combo, `S.shake = 0.1`, `S.squeeze = 1`, `irrit → 1.0`, кулдаун `S.tapCool` 15 с.
  Дальше: «режим сна» (`IDLE_SLEEP = 45` с, автоповорот 0.1, `spawnZzz`, храп; пробуждение —
  `wakeUp()` +50 и x2 на 5 с), «кодовое слово» (`feedKeyBuffer`, ЧЕСАТЬ/SCRATCH → `confettiBurst` + ровно +1000),
  «перегрев» (`speed > 150 px/s` 5 с → пульс счёта, виньетка ≤ 0.4, pitch +20 %, при сбросе пар
  и +200), «левша/правша» (20 с по одной половине, `|normal.x| > 0.5` → наклон 15°, x1.5 на 10 с).
  Все бонусы идут через `setBonus(mult, secs, label)` / `bonusMult()`, а `addScore(base, mode)`:
  mode 0 = combo × bonus × eventMult, 1 = без множителя события, 2 = ровно `base`.
- «Золотое яичко» (`js4.scratchMove`): во время этого события очко капает, только когда
  палец на золотой доле — засчёт смотрит по маске доли (`goldL`/`goldR`, то же сырьё, из
  которого складывается плёнка `aGold`), порог `GOLD_TOUCH = 0.5`. Мимо золота очки НЕ
  начисляются, но трение, физика, покраснение и комбо работают как обычно; накопленные
  «мимо» пиксели сбрасываются, чтобы их нельзя было перенести на золотой. Подсказка в HUD —
  `S.goldTouch` (1 по золоту / 0 мимо / −1 события нет), её печатает `updateUI` в `js5_loop.js`.
- Деним («Игорь», `js2.denimMaps` / `applySkinMat` / `setDenimFx`) и сомбреро (`js2.buildSombrero` /
  `setSombreroLook`) — это материалы и меш в сцене: у кожи меняется `map`/`bumpMap` на пороге
  `SKIN_FX.denim > 0.40` (смена карты = пересборка шейдера, поэтому только на пороге), сомбреро
  висит на `group` и пружинит. `denimMaps` рисует ЧЕСТНОЕ переплетение (саржа 3/1: 12 нитей на
  сторону карты, уток приглушён, поверх — float-клетки со сдвигом в ряд → диагональ 45°, лессировка
  индиго, потёртости, ворс; `repeat(13,10)`, `anisotropy` по максимуму рендерера, `bumpScale`
  ≈ 0.034): задиры в этих числах дают «вязаный свитер», а не джинсу. При `S.denim > 0.98`
  волосы ПОД тканью — `updateHair` прячет все 12 мешей (`hairHidden`), а не красит их;
  волоски в `DENIM_HAIR` (`js3.applyHairFx`) остаются только как слабая подсветка при неполном
  дениме. Любая правка здесь — со скриншотом `tools/ps1/shotgc.ps1 igor` / `tools/ps1/shotgc.ps1 mex`.
- Сомбреро — латч-меш с процедурной картой 2048×512, разложенной ПО UV профиля (`uv.y` — вдоль
  профиля, `uv.x` — азимут): три вышитых пояса (`SOMBR_BAND1/2/3`) и золотой кант по краю
  (`SOMBR_RIMV`) + отдельные меш-декоры (кордоны, лента, кант, узел; `sombrKids()` ≥ 6).
  Красная лента-торус над лентой тульи УДАЛЕНА — она закрывала вышивку.
- Маракасы («Мексиканец», `js2.maracaTexture` / `buildMaraca` / `setMaracaLook`, поле `S.maraca`
  в `js1_core.js`, лерп в `updateEvents`, вызов в `animate` после `setSombreroLook`): это НЕ отдельная
  геометрия, а роспись ПОВЕРХ той же кожи — второй меш-«рубашка» с `transparent`,
  `depthWrite:false`, `polygonOffset -2/-2`, `renderOrder 2`, смещённый по нормали на 0.0075.
  Координаты росписи приходят атрибутами геометрии `aPaint` (азимут вокруг наружной оси доли +
  высота) и `aPaintM` (маска доли), которые `buildSac()` считает рядом с `aGold`; материал
  патчится через `onBeforeCompile` (`diffuseColor = vec4(diffuse, opacity * vPaintMask)` +
  замена `#include <map_fragment>`). Правка `buildSac()` ОБЯЗАНА сохранять эти атрибуты, иначе
  роспись отваливается (проверка `paint_attrs`). `maracaMat.opacity` пересчитывается только
  когда слой видим (`a > 0.01`), поэтому «замороженное» значение вне события — норма.
- Бриллиант («Ювелир», `js2.buildGem` / `setGemLook` / `gemEnvTexture` / `GEM_U`, поле `S.gem`
  в `js1_core.js`, лерп в `updateEvents`, вызов `setGemLook(S.gem, t)` в `animate`, `jewStop()` +
  `setGemLook(0,0)` на `endEvent`/`restartGame`): это ВТОРОЙ меш-«рубашка» поверх той же `sacGeo`
  (`transparent`, `depthWrite:false`, `polygonOffset -2/-2`, `renderOrder 4`, подъём по нормали
  `GEM_OFF = 0.0090`), а НЕ смена текстуры кожи. Огранка держится на атрибутах геометрии, которые
  считает `buildSac()` рядом с `aGold`/`aPaint`: `aGem` — ПОСТОЯННАЯ нормаль грани, посчитанная из
  БАЗОВОЙ формы доли (пояс `GEM_LAT = 16`, долота `GEM_LON = 24`, всего ~324 грани), и `aGemId` —
  номер грани, по нему фаза вспышки. Правка `buildSac()` ОБЯЗАНА сохранять ВСЕ атрибуты
  (`aGold`, `aPaint`/`aPaintM`, `aGem`/`aGemId`), иначе то роспись отвалится, то огранка (проверки
  `gem_attrs`, `gem_normals`, `gem_facets`).
  Материал — `MeshPhysicalMaterial` с ТЁМНЫМ диффузом (0.07, 0.10, 0.15), `roughness` 0.02,
  `envMapIntensity` 2.70 и clearcoat: свет даёт PMREM-окружение `gemEnvTexture()`. Светлый диффуз
  даёт молочный «пластик» вместо камня.
  Патч шейдера — `onBeforeCompile` с флагами в `material.userData.shaderFlags` (`n` подмена нормали
  по `vGemN`, `q` квантование, `r` Френель, `f` вспышка, `u` униформы `uFlare`/`uTime`); блик
  вставляется ПЕРЕД `#include <tonemapping_fragment>` — якорей `output_fragment` / `opaque_fragment`
  в `meshphysical_frag` r128 нет, и патч на них просто не сработает. Квантовать нормаль в вершинном
  шейдере запрещено — грани выходят «сахаром/обточенным льдом», нормаль обязана приходить из геометрии.
  Любая правка камня — со скриншотом `tools/ps1/shotgc.ps1 jew` и прогоном `jewel_inject.js`; при камне волосы
  прячутся (см. правило волос), иначе они торчат из кристалла.
- Тряска («землетрясение»): доли тянутся согласованными силами в `wobStep` при `S.quake`, пределы
  хода при этом расширяются (`T_LIM*(1+1.5·qk)` и т. п.), а меш трясётся жёстко через `WOB.qX/qY/qZ`
  в `wobApply`; камера — `Math.max(S.quake*0.02, S.shake)` в `animate` (js5). Числа проверять
  `quake_inject.js`, а не глазом: на одном кадре тряску не видно.

- **Конфиг.** Всё настраиваемое живёт в `config/default.json`, а не в коде: заголовок и
  версия, CDN-ссылки, список голосов и способ их укладки (`build.audio` +
  `build.audioDir`/`build.audioInline`), ключ localStorage рекорда, параметры имени
  (имя куки, ключ localStorage, срок, min/max длина, fallback), таблица лидеров
  (`url`/`anonKey`/имена RPC `rpcTop`/`rpcBest`/`rpcSubmit`/`top`/таймауты/шлюзы/
  `bestSyncMs`), чит-панель. В игре читать только через
  `cfgGet('путь.подпуть', значение_по_умолчанию)` (`js1_core.js`) — пустая строка в конфиге
  трактуется как «не задано». **Пути в `cfgGet` относительные к `runtime`**: `cfgGet('player.minLen')`
  читает `runtime.player.minLen`; от корня работают только `meta.…` и явный `runtime.…`
  (`build.*` странице не нужен). Сравнение идёт по собственным полям (`hasOwnProperty`), иначе
  путь вроде `meta.toString` возвращает нативную функцию вместо дефолта. В страницу уезжают ТОЛЬКО `meta` и `runtime`: `build.*`
  (пути и режимы сборки) в артефакте быть не должно. Ключи Supabase в исходники не
  вписывать: для разработки — `config/local.json` (в `.gitignore`) или переменные
  `S3D_SUPABASE_URL` / `S3D_SUPABASE_KEY`; для релиза — секреты Actions. Логи сборки
  печатают `supabase=on|off` — это и есть проверка, что конфиг уехал.
- **Имя игрока** (`js6_meta.js`). Хранится дважды: кука `runtime.player.cookie`
  (`s3d_name`, `path=/; SameSite=Lax`, `cookieDays` дней) и зеркало
  `localStorage[runtime.player.storeKey]` (на `file://` куки нет, без зеркала имя терялся бы).
  Порядок восстановления: кука → localStorage → `fallback` («АНОН»). `cleanName()` обязан
  совпадать с классом имени в `supabase/schema.sql:77` (`^[[:alpha:][:digit:] ._-]+$`):
  2..`maxLen` знаков, буква/цифра **любого** алфавита плюс пробел/`.`/`_`/`-`. Режется БЕЛЫМ
  списком `NAME_BAD = new RegExp('[^\\p{L}\\p{N} ._\\-]', 'gu')` (ES2018 в `try/catch`: без
  поддержки откат на ASCII), поэтому `—`, `№`, эмодзи, `«»`, `’` до базы не доезжают — иначе
  клиент пропускает, а база отвечает `bad name: chars`. Порядок замен важен:
  табуляция/перевод строки/`\v\f`/NEL/`\u2028\u2029` → обычный пробел (иначе «ИванПетров»),
  прочие управляющие и невидимки → пустота. Меняешь границу — меняй в обоих местах. В DOM
  имя уходит ТОЛЬКО через `textContent` (`updateWhoHud`, пауза, строки таблицы) — `innerHTML`
  с именем запрещён (`names_not_markup`). `setPlayerName()` пишет куку, зеркало, оба поля
  ввода и сбрасывает `LB.sent`, `LB.best` и флаги тоста.
- **Панели интерфейса.** Оверлеи списком `UI_PANELS` (`helpScreen`, `lbScreen`);
  `openUi(id)` открытую в игре панель ставит игру на паузу, `closeUi()` закрывает, Esc в
  `js5_loop.js` сначала закрывает панель и только потом паузу. Кнопки — в `#cornerBar`
  (правый нижний угол, `z-index` выше любого оверлея), новую панель добавлять в три
  места: DOM в `src/shell_head.html`, стили в `src/hud.css`, id в `UI_PANELS`.
- **Чит-панель** (`#cheat` в `src/shell_head.html`, `cheatShow`/`cheatFeed`/`bindCheat` в
  `js5_loop.js`) включается ТОЛЬКО при `runtime.debug.cheatPanel === true`: в
  `config/default.json` стоит `false`, а `node tools/build.js --debug` сам ставит `true`.
  Весь код панели обёрнут в гейт `cheatEnabled()` — подключать её безусловно запрещено: кнопка
  «+1000 очков» это `addScore(1000, 2)` → `lbRecord()`, то есть рекорд уходит в общую таблицу
  Supabase, а хоткеи `c-h-e-a-t` печатаются и с поля имени на стартовом экране. CI и релиз
  проверяют артефакт на `"cheatPanel":true` и на `window.__DBG`.
- **Описание игры** живёт ТОЛЬКО в панели ПОМОЩЬ (`#helpScreen` в `src/shell_head.html`).
  На стартовом экране стены текста быть не должно (проверка `start_no_wall_of_text`,
  < 320 знаков) и пояснять, «зачем нужно имя», запрещено (`start_no_name_explanation`);
  поле подписано «КАК ТЕБЯ ЗОВУТ» — проверка `start_asks_name` ищет именно эту форму.
  В помощи — только как играть: управление, комбо и очки, пасхалки, достижения, имя и
  таблица лидеров. Про СОБЫТИЯ там нет ни строчки (ни названий, ни шансов, ни
  множителей) — так попросил игрок, это ловят проверки `help_no_events_*` в
  `meta_inject.js`; правки шансов и множителей в тексте помощи НЕ требуют.
- **Таблица лидеров** (`lb*` в `js6_meta.js`). Считается подключённой, только если
  `runtime.leaderboard.url` похож на `http(s)://…` и `anonKey` длиннее 10 символов
  (`lbConfigured()`); иначе сетевых вызовов нет вовсе, а панель пишет, что адреса не
  заполнены. Три вызова: `POST {url}/rest/v1/rpc/{rpcTop}`, `.../{rpcBest}` (`scores_best`)
  и `.../{rpcSubmit}` с `apikey` и `Authorization: Bearer`, `keepalive: true` (отправка при
  закрытии вкладки), таймаут `timeoutMs`. При 404 на `rpcBest` (схему не перезалили)
  работает запасной `GET
  {url}/rest/v1/scores?select=score,player&player_key=eq.<ключ>&limit=1`. Отправка —
  ТОЛЬКО при новом личном рекорде: `lbRecord()` зовут `addScore` и `saveBest` (js4),
  шлюз `minSubmitMs`, повтор той же цифры не шлётся, ухудшить отправленное нельзя. Личный
  рекорд базы живёт в `LB.best` (−1 = ещё не спрашивали) и подтягивается на boot, на старте
  захода и после смены имени; `saveBestLocal()` пишет только локально. Ответ базы рисуется
  построчно через `textContent`, своя строка — класс `.me`; примечание панели говорит,
  сколько раз рекорд ушёл в таблицу (`LB.posted`) и почему он не ушёл (`LB.bestErr`).
  Границы `minScore`/`maxScore`/длина имени обязаны совпадать с `supabase/schema.sql` —
  править в двух местах. В CI смоук боевой сборки собирается БЕЗ ключей (см. `release.yml`),
  иначе прогон запишет рекорд «АНОН» в настоящую таблицу.
- **Порядок IIFE:** `(function () {` открывает `js1_core.js`, закрывает `js6_meta.js`
  (`})();` есть ТОЛЬКО в конце `js6_meta.js`, в `js5_loop.js` его нет). Хвост `js6_meta.js`
  — инициализация меты: `S.name = loadPlayerName(); updateWhoHud(); bindMetaUi();`, затем
  блок `if (lbEnabled() && lbConfigured()) { LB.sent = -1; if (playerNameSet()) lbMineBest(); }`
  (при известном имени сразу тянем личный рекорд из базы) и в конце `lbRenderNote();`.
  Функции хуков видны через hoisting, поэтому `js4_game.js` законно зовёт
  `lbRecord()` из `js6_meta.js`.
- **Отладочные хуки** (`tools/debug_hooks.js`, только в `dist/debug.html`) дополнены метой и
  рекордом: `cfg()`, `cfgSet(path, v)`, `name(v)`, `nameLoad()`, `who()`, `cookie(n, v, d)`,
  `clean(s)`, `open(id)`, `close()`, `uiOpen()`, `lb()`, `lbFetch(done)`,
  `lbSubmit(score, sec, force)`, `lbRender()`, `lbState()`, `lbBest(done)`, `lbRecord()`.
  Звук и тост — хуки из правила про `__DBG`. Новые проверки писать на хуки.
- **Инжекты** пишут результат в `<title>` коротким префиксом (`CHK`, `REL`, `GSC`, `EV`,
  `IX`, `JEW`, `QK`, `MTA`, `CLIPS`), работают под `--virtual-time-budget` и обязаны
  выдерживать http-режим `tools/check.js`: там доступны куки и `localStorage`, поэтому
  проверки имени можно гонять честно, а сеть в `meta_inject.js` подменяется стабом
  `window.fetch` (важны URL, заголовки, тело и отрисовка, а не ответ Supabase).

## Известные грабли

- Пути больше не захардкожены: `tools/ps1/_common.ps1` считает `$ROOT` от
  `$PSScriptRoot`, Chrome ищется по `CHROME_BIN` → стандартным местам. При переносе
  проекта ничего править не нужно; при переносе Chrome — достаточно `CHROME_BIN`.
- `.ps1` — UTF-8 **с BOM**: PowerShell 5.1 без BOM читает файл как ANSI, кириллица
  становится кашей и парсер падает на первой русской строке («Unexpected token …»).
  pwsh 7 работает и без BOM, но BOM — цена совместимости с 5.1; при создании скрипта
  заново его надо вернуть (EF BB BF). Переносимый путь без PowerShell —
  `node tools/check.js …` (он же в Actions); если `pwsh` не в PATH —
  `& tools\ps1\chkrun.ps1 dist/debug.html err_inject.js`.
- Рабочее дерево обязано быть LF, как требует `.gitattributes`. `git mv` не переписывает
  файл на диске: в `src/js/js2_body.js` остались CRLF, и локальная сборка отличалась от
  actions-сборки ровно концами строк (2231 байт). Лечится при чистом дереве: удалить
  файл и вернуть его из индекса (`git checkout -- src/js/js2_body.js`); после этого
  локальный `dist/index.html` байт-в-байт равен опубликованному (и размер, и sha256).
  Такие файлы ищутся среди `git ls-files` по байту 0x0d (у m4a и png он — норма).
- Chrome пишет «N bytes written to file …» в **stderr**, и PowerShell 5.1 делает из
  любой строки stderr ошибку (`NativeCommandError`, exit code 1 при удачном скриншоте).
  В съёмочных скриптах вокруг Chrome стоят `$ErrorActionPreference='SilentlyContinue'`
  и `2>&1 | Out-Null`; ориентир — строка `OK … -> dist\shot_*.png` и сам файл.
- Прогон идёт по `http://127.0.0.1` со мини-сервера внутри `tools/check.js`: на `file://`
  браузер не хранит куки, и проверка имени игрока была бы фиктивной. `--file` — старый
  режим (там имя из куки не восстанавливается, это НЕ баг игры). Chrome стартует с
  `--proxy-bypass-list=127.0.0.1`, иначе системный прокси съедает локальный адрес и
  прогон уходит в таймаут.
- Скриншоты делаются с `--virtual-time-budget`, поэтому время в виртуальном кадре
  «проматывается»: события и анимации на снимке — установившееся состояние, а не живой кадр.
- В headless `requestAnimationFrame` почти не крутится: за 12 с виртуального времени
  `S.playTime` вырастает на ~0.1 с. Всё, что висит на игровом цикле (сброс комбо, плавный
  набор холода, длительность события, `updateUI` раз в 100 мс, лерп камня), в проверках
  вызывается напрямую или помечено `skip:` (потому у `interactive_inject.js` честный
  результат `ok=80/81`). Для настоящих чисел — `node tools/serve.js 8731` и живой браузер.
- Звук проверяется **только** `tools/ps1/audrun.ps1`: офлайн-рендер AudioContext в
  headless идёт в реальном времени, а виртуальный бюджет его обрывает.
- Голоса — **файлы**, а не base64: `dist/index.html` без `dist/media/*.m4a` = тишина
  (игра не падает, клипы просто не грузятся), потому на Pages обязан уезжать весь `dist/`.
  Открыть html двойным кликом (`file://`) — тоже тишина: `fetch` по `file:` запрещён,
  играют лишь синтезированные запасы (`sadHorn`/`mariachiSynth`/`crystalPing`).
- RPC `scores_best` существует только после **перезаливки** `supabase/schema.sql` на
  готовую базу. До этого клиент честно получает 404 и берёт личный рекорд прямым
  `GET /rest/v1/scores?...` (штатный второй запрос). Чтобы он не отвечал `401 / 42501`,
  на таблице обязан быть `grant select ... to anon`: политика RLS прав не даёт.
- Тосты (`toast()` в js4) в headless нельзя ловить `MutationObserver`-ом: инжект — один
  синхронный таск, колбэк наблюдателя в нём не отрабатывает. Правильный способ —
  синхронный скан `#toasts` с флагом `__seen` на узле (см. `scanToasts` в
  `interactive_inject.js` и `newToast` в `meta_inject.js`). `toast()` держит только 4 узла,
  поэтому перед проверкой конкретного тоста поле достижений стоит обнулить и сканировать
  сразу после вызова.
- `TEST` в `js2_body.js` — это тела долек, а не набор тестов; не путать при поиске «тестов».
- `dist/` целиком в `.gitignore`, `dist/index.html` вручную не правится. `dist/debug.html` тоже
  производный: `tools/check.js` соберёт его сам.
- Git-репозиторий есть (`main`). Ветка **gh-pages** создаётся `release.yml`
  force-push'ом — локально её держать не нужно, правки в неё не делать. Pages впервые
  включается руками: Settings → Pages → Deploy from a branch → `gh-pages` / root.
  Без секретов `SUPABASE_URL` / `SUPABASE_ANON_KEY` публикуется игра с выключенной
  таблицей лидеров — это штатный режим, а не поломка.
- Границы имени и очков живётся в двух местах: `config/default.json` (клиент) и
  `supabase/schema.sql` (база). Расхождение выглядит как «рекорд не ушёл»: клиент
  пропускает, база отклоняет с `raise exception`, в панели появляется текст ошибки.
  Postgres — это POSIX ARE, а не JavaScript/PCRE: `\p{L}` и `\p{N}` он не понимает
  **вообще** (ни внутри `[...]`, ни снаружи), поэтому класс имени пишется через
  `[:alpha:]`/`[:digit:]` (в UTF-8-базе туда попадает и кириллица), а точка и дефис —
  без слэша, дефис последним знаком. Ошибка ловится НЕ при создании функции, а при
  первом вызове: `400 … invalid regular expression: invalid escape \ sequence`, и
  выглядит как «рекорд вообще не уходит».
  Второй независимый баг той же функции: OUT-колонки `player/score/rank` в plpgsql —
  она же переменные, поэтому голый `where score > rec.score` даёт `42702 column
  reference "score" is ambiguous` и заявка падает уже после вставки. Колонки таблицы
  в теле функции обязаны быть квалифицированы (`… from public.scores t where t.score …`).
  Проверить, что в базе лежит нужная версия: `select prosrc from pg_proc where
  proname = 'scores_submit';` (комментарии тоже попадают в `prosrc` — искать по коду).
  После правки функции её надо перезалить в Supabase (`create or replace` в SQL Editor,
  в **новое** окно: из History подставляется старый текст), в репозитории файл сам
  базу не меняет.
- Правки, меняющие форму/цвет/волосы/HUD, без скриншота считаются непроверенными.
