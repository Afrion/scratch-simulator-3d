# Слои ПОВЕРХ кожи: деним, сомбреро, маракасы, бриллиант, одежда событий

Читать перед правкой `src/js/js2d_cover.js`, `src/js/js2e_sombrero.js`,
`src/js/js2f_costume.js`, `buildSac()` в `src/js/js2c_sac_gold.js`, а также
`updateEvents` (`js4_game.js`) и `animate` (`js5_loop.js`), где эти слои лерпятся и
вызываются.

Поля состояния — в `S` (`js1_core.js`): `denim`, `sombrero`, `salsa`, `maraca`,
`gem`, `gemFlare`, `flareT`, `flareHit`; одежда трёх новых событий — `ushanka`, `vodka`,
`bandana`, `negSkin`, `negGrow`, `coneHat`, `chnShrink`; лерп — в `updateEvents`
(`js4_game.js`), helper `evLerp(key, on, dt, kUp, kDown)` доезжает ровно до 0/1, чтобы
после события costume-поля гарантированно обнулялись.
Вызовы в `animate` (`js5_loop.js`) идут в таком порядке: сначала
`setGemLook(S.gem, t)` (строка 501), и только в самом конце цикла —
`setSombreroLook` и следом `setMaracaLook` (558–559), и уже ПОСЛЕ `wobApply()` (536) —
`setUshankaLook`, `setBandanaLook`, `setConeLook`, `setBottleLook` (563–566): они ставят
предмет по центру доли, а центр доли пересчитывает физика текущего кадра.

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
- Когда `denim + gem + vodka > 0.98` волосы ПОД тканью/камнем/стеклом — `updateHair`
  прячет все 12 мешей (`hairHidden`), а не красит их (правило волос —
  `docs/agents/scene-body.md`).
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

## Одежда трёх событий (`js2f_costume.js`)

Три новых события надевают на мошонку предмет, и у каждого он свой меш на `group`
(НЕ роспись по коже, в отличие от маракасов):

- **Ушанка («Русский»)** — `furTexture` / `buildUshanka` / `setUshankaLook(a, t)`:
  тулья + кант-тор + два уха + поднятый передний клапан + красная звезда (лучи 0.115, центр (0, 0.200, 0.352) — чуть СНАРУЖИ эллипсоида
   тульи 0.40×0.416×0.38, иначе боковые лучи тонут в меху),
  `USH_Y = 0.88` (высота «шеечного» края). Детей ≥ 6 (`ushanka_parts`).
- **Бандана («нИгорь»)** — `bandanaTexture` (чёрная с белым пейсли, как у 2Pac) /
  `curvePlane(w, h, seg, bend)` / `buildBandana` / `setBandanaLook(a, t)`,
  `BAND_Y = 0.70`. Высота и масштаб ЕДУТ ИЗ `shapeCalc()`: мешок при событии растёт, и
  повязка обязана остаться на мошонке, а не повиснуть в воздухе.
- **Конусная шляпа («Китаец»)** — `coneTexture` / `buildConeHat` / `setConeLook(a, t)`,
  `CONE_Y = 0.80`; сам конус 0.92×0.42 + кант + макушка. Шляпа СВОЕГО размера: доли при
  событии сдуваются, шляпа — нет (иначе она исчезнет вместе с ними).
- **Бутылки («Русский»)** — профили `BOTTLE_PROF` / `BOTTLE_LIQ`, `bottleLabelTexture`
  («ВОДКА / МОСКВА / 0,5 л»), `bottleEnv()` (PMREM с `GEM_ENV`), `buildBottles()`.
   Видимость держит ТОЛЬКО родитель `bottles`: невидимая дочерняя
   группа в r128 вырезает из рендера всю бутылку, и прогон этого не заметит
   (`rus_bottles_visible` считает детей и меши),
  `setBottleLook(a, t)`. На КАЖДУЮ долю: спирт (`transparent`, opacity 0.86,
  `renderOrder 5`), стекло (`MeshPhysicalMaterial`, opacity 0.34, clearcoat 1,
  `envMapIntensity` 2.20, `renderOrder 6`), этикетка-цилиндр (`renderOrder 7`), пробка.
  Стекло и спирт обязаны быть прозрачными — иначе «водку» не видно; этикетка и пробка
  непрозрачные по смыслу (проверка `rus_bottle_glass`: прозрачных мешей ≥ 4, из них со
  спиртом ≥ 2). Позиция — из `LOBE_C[i]` через ту же формулу формы + `WOB.lobes[i]`,
  поэтому вызов строго после `wobApply()`.

Общее по вызовам: все четыре сеттера вызываются в `animate` пачкой после `wobApply()` и
в `restartGame` с нулём (`setUshankaLook(0, 0)` и т. д.) — поле `S` обнулить НЕДОСТАТОЧНО,
меш обязан стать `visible = false` (проверки `restart_costume_off`, `*_off`).

Голоса событий (`rusVoice` / `negVoice` / `chnVoice` в `js1_core.js`) играются ОДИН РАЗ
за событие, не в лупе; запасной синтез (`rusSynth` / `negSynth` / `chnSynth`) — только
если файл не докачался. `voiceStop(kind)` на `endEvent`, `voiceStopAll()` на рестарте.

Правка внешности — со скриншотом `tools/ps1/shotgc.ps1 rus|neg|chn` и прогоном
`events_inject.js` (секции 5c/5d/5e).
