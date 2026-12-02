# Scratch Simulator 3D

Браузерная 3D-игра на одной HTML-странице: Three.js + OrbitControls с CDN, звук —
Web Audio API, таблица лидеров — Supabase. Игрок «чешет» объект, копит очки, комбо и
достижения, ловит случайные события и пасхалки. Имя игрока живёт в куке, новый рекорд
уходит в таблицу лидеров автоматически.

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
src/js/js2_body.js      форма объекта и физика (дольки, кожа, канатик, маятник)
src/js/js3_scene.js     волосы, частицы, сцена/свет/рендерер
src/js/js4_game.js      геймплей: чесание, очки, комбо, достижения, события, пасхалки
src/js/js5_loop.js      UI, ввод, пауза/restart, игровой цикл, boot
src/js/js6_meta.js      имя игрока (кука + localStorage), панели ПОМОЩЬ/РЕКОРДЫ,
                        разговор с таблицей лидеров (RPC), закрытие общего IIFE
audio/*.m4a             три встроенных голоса (ИГОРЬ, МЕКСИКАНЕЦ, ЮВЕЛИР) — вшиваются
                        в страницу base64, внешних ссылок на звук нет
supabase/schema.sql     таблица scores + RPC scores_top / scores_submit (запускать в
                        Supabase SQL Editor), supabase/README.md — как подключить
tools/build.js          сборщик: конфиг → токен, склейка src/js в один IIFE, CSS, CDN,
                        звук → base64. dist/index.html (и dist/debug.html с --debug)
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
   выполнить `supabase/schema.sql`. Создадутся таблица `scores`, политики RLS и две
   RPC-функции: `scores_top(p_limit)` и `scores_submit(p_player, p_score, p_seconds)`.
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

## Проверки

Тестового фреймворка нет: проверка = сборка + прогоны инжектов в headless Chrome
(результат — в `<title>`) + скриншоты глазами.

```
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
pwsh tools/ps1/audrun.ps1 audio_inject.js     # звук чесания (офлайн-рендер, реальное время)
pwsh tools/ps1/shot.ps1 front                 # скриншоты: front|side|back|close|playA…
pwsh tools/ps1/shotgc.ps1 gold                # события: gold|ice|igor|mex|quake|jew|none
```

`tools/check.js` подаёт страницу Chrome по `http://127.0.0.1` (на `file://` браузер не
хранит куки, а кука с именем — часть игры). `--file` возвращает старый режим.
Любую правку, влияющую на вид, подтверждать скриншотом.

## Публикация

`git push` в `main` (или тег `v*`) запускает `release.yml`: сборка → смоук → `dist/`
летит в ветку **gh-pages**. Впервые: Settings → Pages → Source: **Deploy from a
branch** → `gh-pages` / `/ (root)`. Секреты `SUPABASE_URL` и `SUPABASE_ANON_KEY`
задают в Settings → Secrets and variables → Actions.

## Известные грабли

- `dist/` и `config/local.json` в репозиторий не попадают; `index.html` вручную не
  правится — только сборкой.
- В headless `requestAnimationFrame` почти не крутится: всё, что висит на игровом
  цикле, в проверках вызывается руками или помечено `skip:`.
- Времена/шансы/масштабы в проверках — числа из `config/default.json` и игровой
  констант; меняя их, правь и проверки.
