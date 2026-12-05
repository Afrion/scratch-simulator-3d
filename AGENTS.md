# AGENTS.md

Ядро — то, что нужно на каждом ходу. Подробности в `docs/agents/`: один файл под задачу,
выбор — по таблице «Перед правкой».

## Что это

**Scratch Simulator 3D** — 3D-игра на одной HTML-странице: Three.js + OrbitControls с CDN,
звук — Web Audio API, таблица лидеров — Supabase (REST RPC); без npm и фреймворков.
Артефакт — `dist/index.html` + голоса `dist/media/*.m4a`; собирается из `src/` по
`config/default.json`, публикуется Actions в gh-pages.

## Жёсткие инварианты

- **Один IIFE и фиксированная склейка.** `js1_core.js` открывает `(function () {`,
  `js6_meta.js` закрывает `})();`; порядок — массив `files` в `tools/build.js`. Верхние
  переменные (`S`, `CFG`, `W`, `FORM`, `CM`, `WOB`, `TEST`, `AU`) общие на все файлы,
  поэтому синтаксис проверяется сборкой (`node --check` по отдельному файлу падает
  закономерно).
- **Стиль ES5:** `var`, `function`; комментарии на русском; файлы UTF-8. Версия CDN —
  Three.js r128 + глобал `THREE.OrbitControls` (адреса в `config/default.json`); API
  правится только вместе с версией.
- **`dist/` — только сборкой.** Дерево LF (`.gitattributes`) ⇒ `dist/index.html`
  воспроизводится байт в байт; не пересобран — изменений в игре не видно.
- **Настройки в одном месте:** `config/default.json` (+ оверрайд `config/local.json`, затем
  `S3D_SUPABASE_URL`/`S3D_SUPABASE_KEY`); в игре — только `cfgGet('путь', def)`, пути
  считаются от `runtime`. Приватных ключей Supabase в исходниках нет.
- **Геометрия доли:** `buildSac()` сохраняет атрибуты `aGold`, `aPaint`/`aPaintM`,
  `aGem`/`aGemId` — на них держатся золото, маракасы и огранка. Волосы под денимом, камнем
  и бумагой этикеток прячутся в двух местах сразу: гейт `updateHair` + 4-й аргумент `applyHairFx` из
  `animate`; при `denim + gem + vodka > 0.98`. Волосы остаются тёмными — позолота не
  предусмотрена. **Форма** долей правится в трёх местах разом: множители даёт только
  `shapeCalc()` (`js2c`), а `wobApply()` (`js2b`) и `updateHair()` (`js3`) обязаны её
  звать, иначе волосы и одежда отстанут от кожи. «Русский» форму доли НЕ меняет:
  `BOTTLE_SINK` = 0 и морфа кожи нет вовсе — яички остаются яичками, на доле только бумажный
  пояс «ВОДКА» (`labelGeo`/`labLut`, `js2f`), а его кадр даёт `vodFrames()` — тоже строго
  после `wobApply()`.
- **Звук чесания — непрерывный голос трения**; отдельный «burst» на каждое событие мыши
  звучит неправильно.
- **Константы:** `CM = 0.375`, `FORM.H = 5.5 * CM`, частицы ≤ `P_MAX = 100`, UI раз в
  100 мс, FPS раз в 500 мс. Хуки `__DBG`/`__GS` живут только в `dist/debug.html`.
- **Правку внешности подтверждать скриншотом**, а не только зелёными прогонами.

## Порядок работы

1. Найти подсистему в таблице «Перед правкой» и прочитать её файл (один, по делу).
2. Править в `src/`, `tools/` или `config/`; сразу `node tools/build.js` — без сборки
   страница остаётся старой.
3. Доказать результат: `node tools/test.js` даёт `failed=0 known-bug=0`, прогон зелёный
   **с `--expect`**, визуал — скриншотом. Добавил или убрал unit-проверку — синхронно правь
   её число в `.github/workflows/ci.yml` (сводку печатает `tools/test.js`).

## Команды (из корня)

```
node tools/build.js                    # dist/index.html + dist/media/ (печатает СИМВОЛЫ)
node tools/build.js --debug            # dist/debug.html: __DBG, __GS, cheatPanel=true
node tools/test.js                     # unit-проверки логики, без браузера
node tools/check.js dist/debug.html <inject>.js [--budget=…] [--expect=…] [--size=1280,720]
node tools/serve.js 8731               # http://127.0.0.1:8731 — живой браузер, честный rAF
pwsh tools/ps1/shot.ps1 front          # кадры; shotgc.ps1 <событие>; audrun.ps1 — звук
```

## Перед правкой — прочитать

| правка | файл |
|---|---|
| склейка, `tools/build.js`, `config/*`, CDN/CSS, укладка голоса | `docs/agents/build-config.md` |
| прогоны, флаги `--expect/--budget/--size`, ожидаемые `<title>`, headless, скриншоты, `CHROME_BIN` | `docs/agents/checks.md` |
| форма, физика, волосы, тряска, частицы (`js2a`, `js2b`, `js3`) | `docs/agents/scene-body.md` + `docs/example.png` |
| деним, сомбреро, маракасы, бриллиант, одежда событий, атрибуты геометрии (`js2d`, `js2e`, `js2f`) | `docs/agents/layers.md` |
| очки, достижения, события и шансы, пасхалки, золото, лёд (`js4`) | `docs/agents/gameplay.md` |
| имя/кука, панели, HUD, рекорд, таблица лидеров, чит (`js5`, `js6`) | `docs/agents/meta-ui.md` |
| звук чесания и голоса (`rubVoice`, `slipBuffer`) | `docs/agents/audio.md` |
| новый инжект, хуки `window.__DBG`/`__GS` | `docs/agents/debug-hooks.md` |
| таблица лидеров: RPC, RLS, границы имени, ошибки базы | `supabase/README.md` |

## Как экономить контекст

- Файлы целиком не читать: сначала `grep` по `src/js` / `tools`, читать найденные места
  (`offset`/`limit`); исходники — по ~260–730 строк.
- `dist/` — производный артефакт: его не читать и не грить, источник правды — `src/`.
- Из `docs/agents/` открывать один файл под задачу, не все сразу.
- Прогон без `--expect` ничего не доказывает: зелёный заголовок бывает и при том, что
  проверка внутри не дошла до утверждений.
