# прогоны, ожидаемые `<title>`, флаги `--expect/--budget/--size`

Читать перед любой проверкой своей работы и перед правкой `tools/check.js`,
`tools/test.js`, `tools/checks/*`, `tools/ps1/*`, `.github/workflows/*`.

Проверка = unit-тесты чистого JS + сборка + headless-прогоны + скриншот глазами.
Команды из корня проекта. `node tools/check.js …` переносим и работает везде, обёртки
`.ps1` — под PowerShell 7 или 5.1.

## unit-тесты

```
node tools/test.js
```

Ожидается: `== passed=101 failed=0 known-bug=0 tests=101` (живых xfail сейчас нет,
`EXPECTED_XFAILS` в `tools/test.js` пуст; `tests/*.test.js` — 10 файлов, 101 проверка:
конфиг и гейт чит-панели (`tests/config.test.js`, `tests/cheat_env.test.js` — разбор
`CHEAT_ENABLED` и проброс переменной в workflow), границы и шансы девяти событий
(`tests/events.test.js`, вместе с костюмами и формой), формулы очков, имя/кука/чистка,
золотая маска, форма, рекорд из базы `tests/best.test.js`, чит-флаг в Supabase и право страницы на панель (`tests/cheat_flag.test.js`), смоук загрузчика
`tests/loader.test.js`).

- `known-bug` — живые баги, помеченные как ожидаемые xfail; новый живой баг сначала
  вписывают в `EXPECTED_XFAILS`, потом помечают в тесте как `knownBug(...)`.
- stale-xfail (такой тест вдруг прошёл) роняет прогон с кодом 1: значит баг починили и
  xfail надо перевести в обычное утверждение. `--strict` красит прогон даже при живых
  xfail — чтобы баги не забывались.
- В CI это ПЕРВЫЙ шаг: `node tools/test.js --expect="failed=0 known-bug=0 tests=101"`.
  Добавил или убрал проверку — **синхронно правь число в `ci.yml`** (в `AGENTS.md`
  это число больше не дублируется).
- `loader.test.js` держит ожидаемую строку порядка склейки; при изменении массива
  `files` в `tools/build.js` править её.

## headless-прогоны и ожидаемые заголовки

```
node tools/build.js
node tools/check.js dist/debug.html err_inject.js
#   TITLE: CHK nan_base=0 nan_phys=0 nan_reset=0 hairs=265 || errs=none
node tools/check.js dist/index.html rel_inject.js
#   TITLE: REL errs=none score=… canvas=1   (в боевой сборке нет __DBG — это норма)
node tools/check.js dist/debug.html hair_check_inject.js
#   в ci.yml: --expect="n=265.*nan=0"
node tools/check.js dist/debug.html perf_inject.js
#   в ci.yml: --expect="hairs=265 placed=265 capacity=265"
node tools/check.js dist/debug.html gold_score_inject.js
#   TITLE: GSC ok=1 eq=1 goldR+… offL+0 offT+0 goldL+… offR+0 free+… frac=0.9… gt=1/0/0/-1/-1 … errs=none
node tools/check.js dist/debug.html quake_inject.js
#   TITLE: QK lobes=0.20/0.18 mm=5.4/4.8 net=… body=0.35/0.14 … nan=0 errs=none
node tools/check.js dist/debug.html jewel_inject.js --budget=30000
#   TITLE: JEW ok=13/13 op=… cut=16/24/0.009 facets=324 badn=0 glow=1 hair=0
#     conf=34 rar=rar4 frames=… play=0.1… nan=0 bad=none
node tools/check.js dist/debug.html events_inject.js --budget=120000
#   TITLE: EV ok=216/216 bad=none T=… clips=-1/-1/-1 ctx=suspended errs=none
#   (clips=-1 в headless — норма: decodeAudioData не успевает; эти проверки самим тестом
#    помечены skip, а звук проверяется clips_inject.js ниже)
node tools/check.js dist/debug.html interactive_inject.js --budget=120000 --timeout=240000
#   TITLE: IX ok=95/96 bad=none T=… || errs=none
#   (96-я проверка — skip:combo_reset_after_idle: в headless rAF почти не крутится,
#    это единственный «не ok», он ожидаем и не считается падением)
node tools/check.js dist/debug.html meta_inject.js --budget=60000
#   TITLE: MTA ok=129/129 bad=none T=… || errs=none
#   (T — секунды РЕАЛЬНОГО времени с старта страницы, значение плавает по машине;
#    в --expect его не зашивают)
#   (имя из куки, чистка имён, отсутствие стены текста на старте, панели ПОМОЩЬ/РЕКОРДЫ,
#    пауза при открытии панели, RPC таблицы лидеров через стаб window.fetch: URL,
#    apikey/Authorization, тело, отрисовка строк, «имя не разметка»; личный рекорд из
#    базы — scores_best, штатный второй GET при 404, шлюз отправки по这个数字; тост
#    «НОВЫЙ РЕКОРД» ровно один раз и только когда чесание кончилось)
node tools/check.js dist/debug.html clips_inject.js --budget=1500000 --timeout=200000
#   TITLE: CLIPS ok=111111 dur=1.07/15.17/6.25/14.68/14.51/19.14 st=ok/ok/ok/ok/ok/ok
#          url=media/… dok=6/6 evdur=-/-/-/y/y/y ck=… errs=none
#   (ck — djb2-хеши скачанных байт плюс длина, обязаны совпадать с файлами в audio/:
#    18322:1694571666|367586:584265779|151898:805423260|355980:2121669036|352068:1905488281|
#    464110:1861719193; бюджет 1500000 мс нужен, чтобы decodeAudioData досчитал длинные
#    mex / mylife / rap / chinese)
#   (dok — сколько дорожек декодировались с ожидаемой длительностью; evdur — для трёх
#    «голосовых» событий (rus/neg/chn) длительность EVENT_INFO.dur укладывается в длительность
#    файла: y, у остальных «-»; то есть событие не обрывает голос и не висит после него)
```

`--expect` из `ci.yml` / `release.yml` (держать синхронно с числом проверок):

| прогон | `--expect` |
|---|---|
| `tools/test.js` | `failed=0 known-bug=0 tests=101` |
| `rel_inject.js` (боевая) | `errs=none.*canvas=1` |
| `err_inject.js` | `nan_base=0 nan_phys=0 nan_reset=0.*errs=none` |
| `hair_check_inject.js` | `n=265.*nan=0` |
| `perf_inject.js` | `hairs=265 placed=265 capacity=265` |
| `gold_score_inject.js` | `ok=1 eq=1.*errs=none` |
| `quake_inject.js` | `nan=0 errs=none` |
| `jewel_inject.js` (`--budget=30000`) | `ok=13/13` |
| `events_inject.js` (`--budget=120000`) | `ok=216/216 bad=none` |
| `interactive_inject.js` (`--budget=120000 --timeout=240000`) | `ok=9[56]/96 bad=none` |
| `meta_inject.js` (`--budget=60000`) | `ok=129/129 bad=none` |
| `cheat_flag_inject.js` (`--budget=20000`) | `ok=20/20 bad=none` |
| `clips_inject.js` (`--budget=1500000 --timeout=200000`) | `ok=111111.*st=ok/ok/ok/ok/ok/ok.*dok=6/6.*ck=[0-9]` |

## Правила флагов

- `--budget=…` (в `chkrun.ps1` это 3-й параметр, в `audrun.ps1` — 2-й) =
  `--virtual-time-budget` в мс: тесту интерактива и событий нужно ~120000, иначе они
  не доходят до последних шагов.
- `--timeout=…` — сколько РАННЕР реально ждёт страницу (по умолчанию `budget + 60000`).
  Виртуальное время и реальное не совпадают: на софтовом GL Actions интерактив выжигает
  120000 виртуальных мс за ~200 секунд реальных, и дефолтного ожидания не хватает —
  заголовок читается до того, как инжект досчитает проверки. В `ci.yml` у интерактива
  стоит `--timeout=240000`.
- `--expect=регулярка` — код возврата 1, если такой строки нет в заголовке. Без неё
  прогон «зелёный» и тогда, когда проверка внутри инжекта провалилась: инжект пишет итог
  в `<title>` при любом раскладе. Поэтому у каждого прогона в `ci.yml` и `release.yml` свой
  `--expect` (`errs=none`, `nan=0`, `ok=216/216 bad=none` у событий и `ok=129/129 bad=none`
  у меты, `ok=111111.*dok=6/6.*ck=[0-9]` у дорожек), и локально стоит гонять так же.
- Числа в `ok=N/M` писать **фиксированными**, не обратной ссылкой `ok=([0-9]+)/\1`: она
  принимает и `ok=0/0`, когда проверка до своих шагов не дошла.
- Заголовок приходит HTML-экранированным (`>` как `&gt;`), потому шаблоны обходят такие
  места через `.*`.
- `--size=ШхВ` — окно прогона, по умолчанию **1280,720**; задаёт его сам `tools/check.js`,
  потому что дефолтное окно headless Chrome зависит от платформы, а интерактивные проверки
  работают в пикселях: у `gold_score_inject` круг «пальца» фиксированного радиуса и на
  маленьком окне он вылезает за золотую маску. В штатном заголовке якорей нет — там
  только `anch=x,y|x,y`; `anchors=…` печатается лишь на раннем выходе, когда якорь не
  найден (`gold_score_inject.js:169`). Локальный прогон и Actions обязаны видеть одно
  окно.
- `gold_score_inject` глушит пасхалки, которых нет в его модели очков (`tapCool=1e9`,
  `overheated=1`, `bonus=1`): все `pointerdown` прогонов укладываются в окно «Сверхзуда»
  1,5 с, и на Actions пять тычков успевали набраться — +300 прилетало в свободный заход,
  `eq=0` при полностью верной логике золота.
- `--autoplay` — включает в Chrome `--autoplay-policy=no-user-gesture-required`
  (его же передаёт `audrun.ps1`), без него headless не поднимает звук;
  `--qs=?old=1` — query-строка к странице (режимы инжектов); `--chrome=path`,
  `--keep` (оставляет временный html), `--file` — старый режим.
- Падение по `--expect` в Actions (`GITHUB_ACTIONS=true`) уходит ещё и в аннотацию
  `::error::` с содержимым `<title>`: логи Actions без токена не читаются (403), а
  аннотации видны в UI и через API.

## Как устроен `tools/check.js`

Читает результат из `<title>` через `chrome --dump-dom` и **подаёт страницу по
http://127.0.0.1** со своего мини-сервера: на `file://` браузер не хранит куки, а кука с
именем игрока — часть игры. Chrome: `CHROME_BIN` → стандартные места, профиль свежий на
каждый прогон, старт с `--proxy-bypass-list=127.0.0.1;localhost` (иначе системный прокси
съедает локальный адрес и прогон уходит в таймаут).

Инжекты пишут результат в `<title>` коротким префиксом (`CHK`, `REL`, `GSC`, `EV`, `IX`,
`JEW`, `QK`, `MTA`, `CLIPS`, `HAIR`, `PERF`, `AUD`, `LIVE`, `UI`, `HUD`), работают под
`--virtual-time-budget` и обязаны выдерживать http-режим `tools/check.js`: там доступны
куки и `localStorage`, поэтому проверки имени
можно гонять честно, а сеть в `meta_inject.js` подменяется стабом `window.fetch` (важны
URL, заголовки, тело и отрисовка, а не ответ Supabase). Новые проверки писать на хуки
(`docs/agents/debug-hooks.md`), а не дублировать игровую логику прямо в инжекте.

## Особенности headless (почему цифры «не живые»)

- `requestAnimationFrame` почти не крутится: за 12 с виртуального времени `S.playTime`
  вырастает на ~0.1 с. Всё, что висит на игровом цикле (сброс комбо, плавный набор холода,
  длительность события, `updateUI` раз в 100 мс, лерп камня), в проверках вызывается
  напрямую или помечено `skip:` (потому у `interactive_inject.js` честный `ok=95/96`).
  Для настоящих чисел — `node tools/serve.js 8731` и живой браузер (слушает только
  127.0.0.1, честно крутит rAF).
- Скриншоты делаются с `--virtual-time-budget`, поэтому время в виртуальном кадре
  «проматывается»: события и анимации на снимке — установившееся состояние, а не живой кадр.
- Тосты (`toast()` в js4) в headless нельзя ловить `MutationObserver`-ом: инжект — один
  синхронный таск, колбэк наблюдателя в нём не отрабатывает. Рабочий способ — синхронный
  скан `#toasts` с флагом `__seen` на узле (`scanToasts` в `interactive_inject.js`,
  `newToast` в `meta_inject.js`). `toast()` держит лишь 4 узла, поэтому перед проверкой
  конкретного тоста счётчик достижений обнуляют и сканируют сразу после вызова.
- Звук проверяется **только** `tools/ps1/audrun.ps1`.
- В `events_inject` клипы дают `clips=-1` (decodeAudioData не успевает) — норма.

## Обёртки `.ps1` (PowerShell 7 или 5.1)

```
pwsh tools/ps1/audrun.ps1 audio_inject.js         # звук чесания (офлайн-рендер трения)
pwsh tools/ps1/audrun.ps1 audio_inject.js 200000 120000 debug.html "?old=1"   # старый рецепт
pwsh tools/ps1/audrun.ps1 audio_inject.js 120000 240000 debug.html "?denim=1" # кожа vs деним
pwsh tools/ps1/shot.ps1 front            # виды: front|side|back|close|left|top|bottom|under|playA|playB [camDist] [inject]
pwsh tools/ps1/shotgc.ps1 gold           # события: gold|gold0|ice|igor|mex|quake|jew|rus|neg|chn|none "x,y,z,tx,ty,tz" out.png
pwsh tools/ps1/shotany.ps1 dist/index.html release_inject.js "0,0.15,3.0" out.png
pwsh tools/ps1/shotany.ps1 dist/index.html ui_inject.js "0,0.15,3.0" shot_ui_start.png off no start "1280,800"
pwsh tools/ps1/shotany.ps1 dist/index.html ui_inject.js "0,0.15,3.0" shot_ui_lb.png    off no lb    "1280,800"
```

- `chkrun.ps1` — обёртка над `node tools/check.js` (быстрый прогон), `audrun.ps1` — то же
  с большим `--timeout`: офлайн-рендер звука идёт в РЕАЛЬНОМ времени, виртуальный бюджет
  ему не помощник. `shot.ps1` сам пересобирает debug-сборку. `shotany.ps1`: 5-й параметр
  `__GT__`, 6-й `yes` прячет HUD, 7-й — режим `__PANEL__` для `ui_inject`
  (`start`/`help`/`lb`), 8-й — размер окна «w,h» (интерфейс: старт с полем имени,
  панель ПОМОЩЬ прокручивается при окне 1280,900, панель РЕКОРДЫ). `zoomcrop.ps1` — кроп
  с увеличением, прочитать мелкий текст; `mont2x2.ps1` — 4 скриншота в сетку 2×2;
  `_common.ps1` — общие пути и поиск Chrome (`$PSScriptRoot`, `CHROME_BIN`).
- `shot_inject.js` ставит камеру в `__POS__` (по умолчанию для `shot.ps1`),
  `gc_inject.js` запускает игру, включает событие и ставит камеру,
  `release_inject.js` — скриншотный инжект боевой сборки (без `__DBG`). Камера по умолчанию
   `1.30,0.58,4.25,0,0.08,0`; для `neg` (мошонка +45 %) её отодвигают до `1.30,0.58,4.70,0,0.10,0`,
   у `rus` цель по y ставят `-0.34…-0.52` (общий кадр `1.30,0.58,4.25,0,-0.34,0`, этикетки
   крупнее — `0.95,0.05,2.35,0,-0.52,0`): в кадр должны попасть и наклейка «ВОДКА»
   на доле, и прижатая к мешку балалайка; ушанку снимают отдельно — крупно
    `0.35,0.75,2.05,0,0.05,0`, весь силуэт `0,-0.10,4.60,0,-0.10,0` и в профиль
    `3.55,0.35,1.45,0,-0.34,0`.
- **Любую правку, влияющую на внешний вид, подтверждать скриншотом**, а не только
  отсутствием ошибок.
- Если читающая агентская модель не видит картинки, скриншот всё равно проверяют ЧИСЛАМИ:
  `[System.Drawing.Bitmap]::FromFile()` по PNG считают сигнатуры в полосах (доля розовой
  кожи, белые пиксели узора, красный пигмент этикетки и светлые пиксели ВНУТРИ его рамки
  (в `rus` их в десятки раз больше, чем в `none` — сама кремовая бумага под светом сцены
   не белая, поэтому её меряют по рамке), тёмный мех ушанки (медиана яркости в окне околыша 13
   против 18 у прежней шапки) и её силуэт по цветовой метке — с клапанами w/h = 0.92, а без
   клапанов это ободок,
  дерево балалайки, соломенный конус) и сравнивают с кадром `none`
  при той же камере. Это НЕ замена взгляду, а способ не соврать про кадр: цифры обязаны
  сойтись с `*_fields` / `*_off` / `restart_costume_off` из `events_inject.js`.
- **Кадр для замера обязан быть заморожен**, иначе два прогона снимают РАЗНЫЕ кадры:
  `eventMult = 50` трясёт мешок на ±0.3…0.5, и окно этикетки, посчитанное в одном прогоне по
  проекции вершин, не совпадает со снимком другого (расхождение доходило до 75 px по y). В
  съёмочный инжект ставят `g.eventMult = 0.02;` после шагов физики, а камеру держат
  rAF-блокировкой: `js5_loop.js` каждый кадр включает `ctl.autoRotate`, поэтому блокируют не
  один `update()`, а цикл, который ставит `autoRotate = false` перед каждым `ctl.update()`.
- **Границы детали на экране меряют по цветовой метке, а не по проекции вершин**: инжект
  перекрашивает проверяемый мешок (`color = 0xffff00`, `emissiveMap`/`map` сняты,
  `emissiveIntensity = 1`), снимает кадр, а скрипт берёт пиксели метки (правило жёсткое:
  `r ≥ 200`, `g ≥ 190`, `b ≤ 100` — мягче, и в выборку попадает светлое дерево балалайки) и
  считает по ним габарит и посадку. При `--size=1280,800` канвас = 1264 × 649 CSS px, PNG =
  1280 × 800, поэтому координаты из хука ложатся на PNG 1:1. Отчёт инжекта (`<pre>` внизу)
  попадает в кадр: нижнюю левую полосу в замерах не анализировать.

## Переносимость и среда

- Пути в обёртках не захардкожены: `_common.ps1` считает `$ROOT` от `$PSScriptRoot`,
  а Chrome ищется по `CHROME_BIN` → стандартным местам. При переносе проекта править
  нечего; если Chrome в другом месте — достаточно выставить `CHROME_BIN`.
- Chrome пишет «N bytes written to file …» в **stderr**, и PowerShell 5.1 делает из
  любой строки stderr ошибку (`NativeCommandError`, код возврата 1 при удачном
  скриншоте). В съёмочных скриптах вокруг вызова Chrome стоят
  `$ErrorActionPreference = 'SilentlyContinue'` и `2>&1 | Out-Null`; ориентир успеха —
  строка `OK … -> dist\shot_*.png` и сам файл.
- Если `pwsh` не в PATH, обёртку зовут напрямую из PowerShell:
  `& tools\ps1\chkrun.ps1 dist/debug.html err_inject.js`. Переносимый путь без
  PowerShell — `node tools/check.js …`, он же в Actions.
- Все `.ps1` сохраняются UTF-8 **с BOM** (первые байты `EF BB BF`): PowerShell 5.1
  без BOM читает файл как ANSI, кириллица в комментариях превращается в кашу и
  парсер падает на первой русской строке. `pwsh` 7 работает и без BOM — но это цена
  совместимости с 5.1.
