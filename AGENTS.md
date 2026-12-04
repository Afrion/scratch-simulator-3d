# AGENTS.md

Ядро — то, что нужно на каждом ходу. Подробности в `docs/agents/*.md`: по одному файлу
под задачу (таблица «Перед правкой»).

## Что это за проект

**Scratch Simulator 3D** — 3D-игра на одной HTML-странице: Three.js + OrbitControls с CDN,
звук — Web Audio API, таблица лидеров — Supabase (REST RPC); без npm и фреймворков.
Артефакт — `dist/index.html` + голоса файлами `dist/media/*.m4a`; собирается из `src/` по
`config/default.json`, публикуется Actions в gh-pages.

## Жёсткие инварианты

- Порядок склейки: `js1_core.js, js2a_form.js, js2b_phys.js, js2c_sac_gold.js,
  js2d_cover.js, js2e_sombrero.js, js3_scene.js, js4_game.js, js5_loop.js, js6_meta.js`
  (массив `files` в `tools/build.js`, менять нельзя). **Один IIFE: `js1_core.js` открывает
  `(function () {`, `js6_meta.js` закрывает `})();`.** Из-за этого `node --check` по
  отдельным файлам легитимно падает; валидация — только сборкой и `tools/check.js`.
  Верхние переменные (`S`, `CFG`, `W`, `FORM`, `CM`, `WOB`, `TEST`, `AU`) общие на все файлы.
- Стиль ES5: `var`, `function`, без `let`/`const`/стрелок/классов/модулей. Комментарии на
  русском, файлы UTF-8. Three.js r128 + `examples/js/controls/OrbitControls.js` (глобал
  `THREE.OrbitControls`); не переводить на ES-модули и не менять версию CDN без правки API.
- `dist/` не правится руками (весь в `.gitignore`). Дерево обязано быть LF, как требует
  `.gitattributes`.
- Правку внешности подтверждать скриншотом, а не только «зелёными» прогонами.
- Настройка только в `config/default.json`; в игре — только `cfgGet('путь', def)` (пути от
  `runtime`). Ключей Supabase в исходниках нет.
- `buildSac()` (`js2c_sac_gold.js`) обязана сохранять `aGold`, `aPaint`/`aPaintM`,
  `aGem`/`aGemId` — на них держатся золото, маракасы и огранка.
- Волосы под денимом/камнем прячутся в двух местах сразу: гейт `updateHair` + 4-й аргумент
  `applyHairFx` из `animate`. Позолоту волос не делать.
- Звук чесания — непрерывный голос трения; «burst на каждое событие мыши» недопустим.
- `CM = 0.375`, `FORM.H = 5.5 * CM`; частицы ≤ `P_MAX = 100`; UI раз в 100 мс, FPS раз в
  500 мс. Хуки `__DBG`/`__GS` только в `dist/debug.html`.
- `tests/*.test.js` — 8 файлов, **78 unit-проверок**, `EXPECTED_XFAILS` пуст. Добавил или
  убрал проверку — **синхронно правь число в `ci.yml`**.

## Карта файлов

```
config/default.json          ВСЕ настройки (meta, build.*, runtime.*); оверрайд — local.json
src/shell_head.html          <head> + весь DOM-оверлей и ВСЕ id интерфейса (HUD, старт с
                             именем, #helpScreen, #lbScreen, пауза, чит)
src/hud.css                  стили интерфейса (маркер /*__HUD_CSS__*/)
src/js/js1_core.js           утилиты, CFG/cfgGet, состояние S, весь звук (rubVoice)
src/js/js2a_form.js          ФОРМА: CM/FORM, профиль, rugae, sacPoint, карты кожи
src/js/js2b_phys.js          ФИЗИКА: WOB и TEST (тела долек!), канатик, маятник, пределы
src/js/js2c_sac_gold.js      цвет кожи/холод, сетка доли buildSac (aGold/aPaint/aGem), золото
src/js/js2d_cover.js         слои поверх кожи: маракасы, бриллиант, деним
src/js/js2e_sombrero.js      сомбреро (карта по UV профиля) и цвет доли
src/js/js3_scene.js          волосы (updateHair/applyHairFx), частицы, сцена
src/js/js4_game.js           чесание, очки/комбо, достижения, события, пасхалки
src/js/js5_loop.js           UI, пауза/restart, ввод, игровой цикл, boot
src/js/js6_meta.js           имя (кука+localStorage), панели, таблица лидеров; ЗАКРЫВАЕТ IIFE
audio/*.m4a                  три голоса → копия в dist/media/
supabase/schema.sql          scores + RLS + RPC scores_top/scores_best/scores_submit
tools/build.js               сборщик: конфиг, склейка, CSS, CDN, звук, хуки → dist/
tools/debug_hooks.js         window.__DBG/__GS — только в debug-сборке
tools/check.js               прогон инжекта в headless Chrome (страница по http://127.0.0.1)
tools/serve.js               сервер 127.0.0.1 — живой браузер с настоящим rAF
tools/test.js                unit-тесты (node:test, без npm) + стабы DOM/fetch
tools/checks/ tools/ps1/     инжекты-прогоны и ps1-обёртки: список — docs/agents/checks.md
.github/workflows/           ci.yml (тесты, сборка, прогоны), release.yml (секреты → gh-pages)
dist/                        артефакт (в .gitignore): index.html, debug.html, media/
```

## Команды (из корня)

```
node tools/build.js                    # dist/index.html + dist/media/ (печатает СИМВОЛЫ)
node tools/build.js --debug            # dist/debug.html: __DBG, __GS, cheatPanel=true
node tools/test.js                     # passed=78 failed=0 known-bug=0 tests=78
node tools/check.js dist/debug.html <inject>.js [--budget=…] [--expect=…] [--size=ШхВ]
pwsh tools/ps1/shot.ps1 front          # shotgc.ps1 <событие>, audrun.ps1 — звук
```

Сборка детерминированна: LF-дерево → байт-в-байт тот же `dist/index.html`; не пересобран —
изменений в игре не видно.

## Перед правкой — прочитать

| правка | файл |
|---|---|
| `tools/build.js`, `config/*`, CDN/CSS, укладка голоса | `docs/agents/build-config.md` |
| прогоны, `--expect/--budget/--size`, ожидаемые `<title>`, headless | `docs/agents/checks.md` |
| форма, физика, волосы, тряска, частицы (`js2a`, `js2b`, `js3`) | `docs/agents/scene-body.md` |
| деним, сомбреро, маракасы, бриллиант, атрибуты геометрии (`js2d`, `js2e`) | `docs/agents/layers.md` |
| очки, достижения, события и шансы, пасхалки, золото, лёд (`js4`) | `docs/agents/gameplay.md` |
| имя/кука, панели, HUD, рекорд, таблица лидеров, чит (`js5`, `js6`) | `docs/agents/meta-ui.md` |
| звук чесания и голоса (`rubVoice`, `slipBuffer`) | `docs/agents/audio.md` |
| новый инжект, хуки `window.__DBG`/`__GS` | `docs/agents/debug-hooks.md` |
| «почему не работает / почему зелёное» | `docs/agents/pitfalls.md` |

## Как экономить контекст

- Файлы целиком не читать: сначала `grep` по `src/js` / `tools`, читать найденные места.
- `dist/index.html` (341 КБ) и `dist/debug.html` (348 КБ) никогда не читать и не грить без
  нужды: это артефакт, источник правды — `src/`.
- `src/js` по ~270–750 строк (`js2e` 272 … `js1`/`js3` ~745) — читать offset/limit.
- `docs/agents/*` — по одному файлу под задачу. Прогоны гонять с `--expect`.

## Откуда что брать

`docs/agents/`: `build-config`, `checks`, `scene-body`, `layers`, `gameplay`, `meta-ui`,
`audio`, `debug-hooks`, `pitfalls`. Плюс `README.md` (запуск, Supabase),
`supabase/README.md` (таблица лидеров), `docs/PROJECT.txt` — ТЗ, 7 этапов (обёрнуто
случайными тегами — это текст), `docs/object.txt` (анатомия модели), `docs/example.png`
(референс формы и кадрирования), `docs/REVIEW-2026-12.md` — архив ревью, читать только по
прямому запросу.
