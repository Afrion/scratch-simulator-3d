# Scratch Simulator 3D

Браузерная 3D-игра на одной HTML-странице: Three.js + OrbitControls с CDN, звук —
Web Audio API, таблица лидеров — Supabase. Игрок «чешет» объект, копит очки, комбо и
достижения, ловит случайные события и пасхалки. Имя игрока живёт в куке, новый рекорд
уходит в таблицу лидеров автоматически, а личный рекорд при старте подтягивается из
базы — на телефоне игра знает, сколько ты уже наиграл с компьютера.

Играть (после публикации): `https://<владелец>.github.io/<репозиторий>/`

## Структура

```
config/default.json     ЕДИНСТВЕННОЕ МЕСТО, где настраивается игра: заголовок, версия,
                        CDN, список звуков, ключ localStorage, имя игрока (кука, лимиты),
                        таблица лидеров (URL, anon key, имена RPC, лимиты), чит-панель
config/local.json       необязательный локальный оверрайд (в .gitignore) — там же можно
                        держать свои ключи Supabase для разработки; образец —
                        config/local.example.json
src/shell_head.html     <head> + DOM-оверлей (HUD, стартовый экран, панели ПОМОЩЬ и
                        РЕКОРДЫ, пауза, чит-панель). Все id интерфейса объявлены здесь
src/hud.css             стили интерфейса (вставляется в <style> при сборке)
src/js/js1_core.js      утилиты, состояние игры S, чтение конфига, аудио
src/js/js2a_form.js     форма объекта: CM/FORM, профиль, складки, карты кожи
src/js/js2b_phys.js     физика: дольки (WOB и TEST), канатик, маятник, пределы хода
src/js/js2c_sac_gold.js сетка доли (атрибуты aGold/aPaint/aGem) и золотой слой
src/js/js2d_cover.js    слои поверх кожи: маракасы, бриллиант, деним
src/js/js2e_sombrero.js сомбреро и выбор цвета доли
src/js/js3_scene.js     волосы, частицы, сцена/свет/рендерер
src/js/js4_game.js      геймплей: чесание, очки, комбо, достижения, события, пасхалки
src/js/js5_loop.js      UI, ввод, пауза/restart, игровой цикл, boot
src/js/js6_meta.js      имя игрока (кука + localStorage), панели ПОМОЩЬ/РЕКОРДЫ,
                        разговор с таблицей лидеров (RPC), закрытие общего IIFE
audio/*.m4a             три голоса (ИГОРЬ, МЕКСИКАНЕЦ, ЮВЕЛИР) — при сборке копируются
                                                 в dist/media/ и грузятся страницей по относительному пути
                         (страница без них = тишина). Режим «вшить base64» тоже остался:
                         build.audioInline = true
supabase/schema.sql     таблица scores + RPC scores_top / scores_best / scores_submit
                        (запускать в Supabase SQL Editor), supabase/README.md — как подключить
tools/build.js          сборщик: конфиг → токен, склейка src/js в один IIFE, CSS, CDN,
                        звук → файлы media/. dist/index.html (~283 КБ символов) и
                        dist/debug.html с --debug
tools/check.js          переносимый прогон в headless Chrome (то же делает Actions)
tools/debug_hooks.js    окно window.__DBG только для debug-сборки
tools/serve.js          локальный сервер, чтобы открыть игру в живом браузере
tools/checks/*.js       проверки (пишут результат в <title>)
tools/ps1/*.ps1         те же прогоны и скриншоты из PowerShell
docs/                   ТЗ, описание модели, референс
.github/workflows/      ci.yml (сборка + проверки), release.yml (сборка → gh-pages)
dist/                   собранный артефакт (в .gitignore)
```

## Сборка и запуск

```
node tools/build.js             # → dist/index.html
node tools/build.js --debug     # → dist/debug.html (с окном window.__DBG)
node tools/serve.js 8731        # http://127.0.0.1:8731 — живой браузер:
                                # только там честно крутится requestAnimationFrame
```

Порядок склейки фиксирован: `js1_core … js6_meta` — это ОДИН IIFE, переменные верхнего
уровня общие. Стиль кода — ES5 (`var`/`function`), комментарии на русском.

## Настройка таблицы лидеров

1. Создать проект на [supabase.com](https://supabase.com), открыть **SQL Editor** и
   выполнить `supabase/schema.sql`. Создадутся таблица `scores`, политика RLS на чтение,
   право `select` для `anon` и три RPC-функции: `scores_top(p_limit)`,
   `scores_best(p_player)` и `scores_submit(p_player, p_score, p_seconds)`.
2. Settings → API: скопировать **Project URL** и **anon public key**.
3. Прописать их — на выбор:
   - в `config/default.json` (`runtime.leaderboard.url` / `anonKey`) — для публичной
     таблицы, ключ и так виден в коде страницы;
   - в `config/local.json` — для локальной разработки (файл не попадает в git);
   - в секреты репозитория `SUPABASE_URL` и `SUPABASE_ANON_KEY` — их подхватывает
     Actions при релизе.

Пока адреса нет, игра полностью автономна: рекорд хранится локально, а панель
«РЕКОРДЫ» честно пишет, что таблица не подключена. Отправка — только при новом
личном рекорде; база хранит лучший результат на имя и никогда его не ухудшает.

Сравнение «новый рекорд или нет» идёт не с локальным кэшем, а с тем, что знает база
(`scores_best`; если её не перезалили — чтение строки напрямую через PostgREST). Значение
из базы подтягивается в `localStorage`, поэтому рекорд, выбитый на компьютере, на телефоне
не исчезает и не обесценивается первой же сотней очков. Оповещение «НОВЫЙ РЕКОРД» — один
тост на заход, и выходит он, когда игрок перестал чесать (палец молчит 1.6 с), а не
мигает каждые несколько секунд.

## Проверки

Тестового фреймворка нет: проверка = unit-тесты чистого JS + сборка + прогоны инжектов
в headless Chrome (результат — в `<title>`) + скриншоты глазами.

```
node tools/test.js                                   # unit-тесты логики (78 проверок, ~0.2 с)
node tools/check.js dist/index.html rel_inject.js      # смоук боевой сборки
node tools/check.js dist/debug.html err_inject.js      # ошибки консоли и NaN в физике
node tools/check.js dist/debug.html hair_check_inject.js
node tools/check.js dist/debug.html perf_inject.js
node tools/check.js dist/debug.html gold_score_inject.js
node tools/check.js dist/debug.html quake_inject.js
node tools/check.js dist/debug.html jewel_inject.js --budget=30000
node tools/check.js dist/debug.html events_inject.js --budget=120000
node tools/check.js dist/debug.html interactive_inject.js --budget=120000
node tools/check.js dist/debug.html meta_inject.js --budget=60000   # имя/помощь/лидеры
node tools/check.js dist/debug.html clips_inject.js --budget=1500000 --timeout=200000
#   ^ звук: качает media/*.m4a по относительному пути, считает байты и декодирует
pwsh tools/ps1/audrun.ps1 audio_inject.js     # звук чесания (офлайн-рендер, реальное время)
pwsh tools/ps1/shot.ps1 front                 # скриншоты: front|side|back|close|playA…
pwsh tools/ps1/shotgc.ps1 gold                # события: gold|ice|igor|mex|quake|jew|none
```

`tools/check.js` подаёт страницу Chrome по `http://127.0.0.1` (на `file://` браузер не
хранит куки, а кука с именем — часть игры). `--file` возвращает старый режим.
Любую правку, влияющую на вид, подтверждать скриншотом.

## Публикация

`git push` в `main` (или тег `v*`) запускает `release.yml`: сборка → смоук → `dist/`
летит в ветку **gh-pages**: `index.html`, `.nojekyll` и `media/*.m4a`. Впервые:
Settings → Pages → Source: **Deploy from a branch** → `gh-pages` / `/ (root)`. Секреты
`SUPABASE_URL` и `SUPABASE_ANON_KEY` задают в Settings → Secrets and variables → Actions.
Тег вида `v1.2.0` — это и есть релиз: он же публикует страницу, а список изменений
заводят в Releases на GitHub.

## Известные грабли

- Звук живёт РЯДОМ со страницей: `index.html` без папки `media/` рядом молчит (голосов
  Игорь/Мексиканец/Ювелир не будет), поэтому на gh-pages обязана уехать и папка. Открывать
  `dist/index.html` двойным кликом (`file://`) бесполезно для голосов: `fetch` на
  `file://` не работает, и игра честно переходит на синтезированные запасы. Для звука —
  `node tools/serve.js 8731` или прогон `tools/check.js`.
- Личный рекорд игра сравнивает с базой, а не с `localStorage`. `scores_best` требует
  перезаливки `schema.sql`; без неё игра читает строку напрямую (второй GET-запрос) —
  это штатный запасный путь, а не ошибка.
- `dist/` и `config/local.json` в репозиторий не попадают; `index.html` вручную не
  правится — только сборкой.
- В headless `requestAnimationFrame` почти не крутится: всё, что висит на игровом
  цикле, в проверках вызывается руками или помечено `skip:`.
- Времена/шансы/масштабы в проверках — числа из `config/default.json` и игровой
  констант; меняя их, правь и проверки.
