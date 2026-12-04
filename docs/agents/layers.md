# Слои ПОВЕРХ кожи: деним, сомбреро, маракасы, бриллиант

Читать перед правкой `src/js/js2d_cover.js`, `src/js/js2e_sombrero.js`,
`buildSac()` в `src/js/js2c_sac_gold.js`, а также `updateEvents` (`js4_game.js`) и
`animate` (`js5_loop.js`), где эти слои лерпятся и вызываются.

Поля состояния — в `S` (`js1_core.js`): `denim`, `sombrero`, `salsa`, `maraca`,
`gem`, `gemFlare`, `flareT`, `flareHit`; лерп — в `updateEvents` (`js4_game.js`).
Вызовы в `animate` (`js5_loop.js`) идут в таком порядке: сначала
`setGemLook(S.gem, t)` (строка 492), и только в самом конце цикла —
`setSombreroLook` и следом `setMaracaLook` (549–550).

## Главное про атрибуты геометрии

`buildSac()` в `js2c_sac_gold.js` считает рядом с `aGold` все атрибуты, на которых
держатся слои: `aGold`, `aPaint`/`aPaintM`, `aGem`/`aGemId`. **Правка `buildSac()`
ОБЯЗАНА сохранять ВСЕ эти атрибуты**, иначе то роспись отвалится, то огранка
(проверки `paint_attrs`, `gem_attrs`, `gem_normals`, `gem_facets`).

## Деним («Игорь», `js2d_cover.js`)

- `denimMaps` / `applySkinMat` / `setDenimFx(a)` (пишет `SKIN_FX.denim`, `SKIN_FX` общий
  для холода и денима): у кожи меняется `map`/`bumpMap` на пороге `SKIN_FX.denim > 0.40`
  — смена карты = пересборка шейдера, поэтому **только на пороге**.
- `denimMaps` рисует ЧЕСТНОЕ переплетение (саржа 3/1: 12 нитей на сторону карты, уток
  приглушён, поверх — float-клетки со сдвигом в ряд → диагональ 45°, лессировка индиго,
  потёртости, ворс; `repeat(13,10)`, `anisotropy` по максимуму рендерера, `bumpScale`
  ≈ 0.034): задиры в этих числах дают «вязаный свитер», а не джинсу.
- Когда `denim + gem > 0.98` волосы ПОД тканью — `updateHair` прячет все 12 мешей
  (`hairHidden`), а не красит их (правило волос — `docs/agents/scene-body.md`).
- Любая правка — со скриншотом `tools/ps1/shotgc.ps1 igor`.

## Сомбреро («Мексиканец», `js2e_sombrero.js`)

- `sombreroTexture` / `buildSombrero` / `setSombreroLook(a, t)`; меш висит на `group` и
  пружинит.
- Латч-меш с процедурной картой 2048×512, разложенной ПО UV профиля (`uv.y` — вдоль
  профиля, `uv.x` — азимут): три вышитых пояса (`SOMBR_BAND1`/`SOMBR_BAND2`/`SOMBR_BAND3`)
  и золотой кант по краю (`SOMBR_RIMV`) + отдельные меш-декоры (кордоны, лента, кант,
  узел; `sombrKids()` ≥ 6). Профиль — 15 точек, `uv.y = индекс / 14`; константы зон узора
  отвечают ровно этим индексам, иначе вышивка уедет на поля. 2048 на 512: по окружности
  мотива в 24 раза больше, чем по высоте пояса, иначе узор на полях смажется.
- Правка — со скриншотом `tools/ps1/shotgc.ps1 mex`.

## Маракасы («Мексиканец», `js2d_cover.js`)

- `maracaTexture` / `buildMaraca` / `setMaracaLook(a)`.
- Это НЕ отдельная геометрия, а роспись ПОВЕРХ той же кожи: второй меш-«рубашка» с
  `transparent`, `depthWrite:false`, `polygonOffset -2/-2`, `renderOrder 2`, смещённый по
  нормали на `MARACA_OFF = 0.0075`.
- Координаты росписи приходят атрибутами геометрии `aPaint` (азимут вокруг наружной оси
  доли + высота) и `aPaintM` (маска доли), которые `buildSac()` считает рядом с `aGold`;
  материал патчится через `onBeforeCompile`
  (`diffuseColor = vec4(diffuse, opacity * vPaintMask)` + замена `#include <map_fragment>`).
- `maracaMat.opacity` пересчитывается только когда слой видим (`a > 0.01`), поэтому
  «замороженное» значение вне события — норма. `maracaFlags()` — три буля шейдерного
  патча росписи, появляются только после первого рендера.
- Маракасы проступают вслед за шляпой: `setMaracaLook(S.maraca)` в `animate` идёт после
  `setSombreroLook`.

## Бриллиант («Ювелир», `js2d_cover.js`)

- `buildGem` / `setGemLook(a, t)` / `gemEnvTexture` / `GEM_U` (`uFlare`, `uTime`).
  `jewStop()` (`js1_core.js`) + `setGemLook(0, 0)` на `endEvent`/`restartGame`.
- Это ВТОРОЙ меш-«рубашка» поверх той же `sacGeo` (`transparent`, `depthWrite:false`,
  `polygonOffset -2/-2`, `renderOrder 4`, подъём по нормали `GEM_OFF = 0.0090`),
  а НЕ смена текстуры кожи.
- Огранка держится на атрибутах геометрии, которые считает `buildSac()` рядом с
  `aGold`/`aPaint`: `aGem` — ПОСТОЯННАЯ нормаль грани, посчитанная из БАЗОВОЙ формы доли
  (пояс `GEM_LAT = 16`, долота `GEM_LON = 24`, всего ~324 грани), и `aGemId` — номер
  грани, по нему фаза вспышки.
- Материал — `MeshPhysicalMaterial` с ТЁМНЫМ диффузом (0.07, 0.10, 0.15), `roughness`
  0.02, `envMapIntensity` 2.70 и clearcoat: свет даёт PMREM-окружение `gemEnvTexture()`.
  Светлый диффуз даёт молочный «пластик» вместо камня.
- Патч шейдера — `onBeforeCompile` с флагами в `material.userData.shaderFlags`
  (`n` подмена нормали по `vGemN`, `q` квантование, `r` Френель, `f` вспышка,
  `u` униформы `uFlare`/`uTime`); блик вставляется ПЕРЕД `#include <tonemapping_fragment>`
  — якорей `output_fragment` / `opaque_fragment` в `meshphysical_frag` r128 нет, и патч
  на них просто не сработает.
- Квантовать нормаль в вершинном шейдере запрещено — грани выходят «сахаром/обточенным
  льдом», нормаль обязана приходить из геометрии. `gemFlags()` — пять булей патча камня,
  появляются только после первой реальной компиляции программы.
- Любая правка камня — со скриншотом `tools/ps1/shotgc.ps1 jew` и прогоном
  `jewel_inject.js`; при камне волосы прячутся (см. `scene-body.md`), иначе они торчат
  из кристалла.

## Золотая плёнка («Золотое яичко», `js2c_sac_gold.js`)

`buildGold` / `updateGoldMask` / `setGoldLook` / `goldMaskAt(x, y, z, i)`; маски доли
`goldL`/`goldR` — то же сырьё, из которого складывается плёнка `aGold`. Игровое правило
начисления (порог `GOLD_TOUCH = 0.5`) — в `docs/agents/gameplay.md`.
