# Отладочные хуки: `window.__DBG` и `window.__GS`

Читать перед написанием/правкой любого инжекта и перед правкой `tools/debug_hooks.js`.

Хуки существуют **только** в `dist/debug.html`; в `dist/index.html` их быть не должно
(CI и релиз проверяют артефакт на отсутствие `window.__DBG` и `"cheatPanel":true`).
`tools/build.js` вставляет текст хуков перед строкой `bindInput();` и падает, если эта
строка пропала. Хуки попадают ВНУТРЬ общего IIFE игры, поэтому видят переменные
js1..js6 напрямую. `window.__GS = S` — живое состояние игры.

**Новые проверки интерактива стоит писать на хуках, а не дублировать игровую логику
прямо в инжекте.**

## Сцена, камера, геометрия

`cam` (camera), `ctl` (controls), `group`, `mesh` (sacMesh), `floor` (floor.position.y),
`renderer`, `scene`, `geo` (sacGeo), `sacPoint`, `cm` (CM), `dent` (DENT),
`bb()` → размеры баунд-бокса `[dx, dy, dz, min.y]`,
`gold` (goldMesh), `gmat` (goldMat), `goldMask()` → Float32Array значений маски
золота по вершинам (тот же буфер `aGold`, не булева маска),
`goldMaskAt(x,y,z,i)`, `gmaskL`/`gmaskR` (маски золота на вершину), `goldTouchMin`
(GOLD_TOUCH), `env` (GOLD_ENV), `genvi` (GOLD_ENVI), `goldEdge`, `clight` (coldLight),
`mist`, `mistSpawn`, `mistUpd`, `dirty()` (пометить цвет грязным).

## Волосы

`hairs` (число), `hairData`, `hairMeshes`, `hairms` (`window.__HAIRMS` или −1),
`hairVis()` — сколько из 12 мешей волос видимо, `updateHair(t)`,
`fxHair(cold, goldAmt, goldIndex, cover)` — то, что вызывает `animate`,
`slotOf` (`_slotOf` или null).

## Физика

`wob` (WOB), `tests` (**TEST — это тела долек**), `lim()` → `[T_LIM, NET_LIM, BODY_LIM]`,
`kick(x,y,z,fx,fy,fz)`, `step(dt,t)`, `squeeze(p)`, `apply()` (wobApply), `reset()`
(wobReset), `wbase`, `wl`, `wr`, `wn`, `wb`, `bl`, `br`, `dwt`,
`coldSet(v)` (ставит `S.cold`/`S.iceStand` и цвет грязным).

## Слои (деним, сомбреро, маракасы, камень)

`denimFx(a)` (= `setDenimFx`), `denimTex()` (DENIM_MAP), `skinFx()` →
`[SKIN_FX.cold, SKIN_FX.denim]`, `mats()` → `[roughness, bumpScale, map]`
(map = 1, если это деним), `sombr(a,t)` (= `setSombreroLook`), `sombrObj()`,
`sombrKids()` (число мешей шляпы, норма ≥ 6), `maracaFx(a)` (= `setMaracaLook`),
`maracaObj()`, `maracaFlags()` (три буля шейдерного патча росписи — появляются только
после первого рендера), `paintGeo()` → `[count aPaint, count aPaintM]` (null, если
атрибутов нет), `gemFx(a, t)` (вызов `setGemLook` — непрозрачность слоя и униформы блика),
`gemObj()` (меш «gem» или null), `gemFlags()` (пять булей шейдерного патча камня —
появляются только после первой реальной компиляции программы), `gemEnv()` (PMREM-окружение
камня), `gemU` (живые униформы `uFlare`/`uTime`),
`gemCut` — не функция, а массив значений `[GEM_LAT, GEM_LON, GEM_OFF]`.

## Одежда событий и форма (ушанка, бандана, шляпа-конус, наклейки «ВОДКА»)

`ushFx(a, t)` (= `setUshankaLook`), `ushObj()` (группа ушанки или null),
`bandFx`/`bandObj` (= `setBandanaLook`/группа), `coneFx`/`coneObj` (= `setConeLook`/
группа), `vodFx(a)`/`vodObj()` (= `setVodkaLook`/группа наклеек), `vodKids()` (детей: 2,
по одному листу на долю), `vodVis()` (сколько наклеек РЕАЛЬНО рисуется: видимы и родитель,
и сам меш — невидимая дочерняя группа в r128 вырезает этикетку молча), `kids(obj)` (число
мешей в группе — норма ≥ 3 для ушанки (`fur` — меховой околыш, `crown` — макушка, тоже мех,
два `flap` — клапаны) и ≥ 3 для конуса).
`shp()` → `[on, gx, gy, gz, piv, lobe]` из живого `shapeCalc()`; `shapeC` — не функция, а
константы `{grow: GROW, shrink: SHRINK, sink: BOTTLE_SINK}` (у `sink` значение 0: «Русский»
форму не трогает, яички остаются яичками). Живой кадр доли меряют `vodF(i)` →
`[x, y, z, gx, gy, gz]` (центр своей доли и множители формы), а `vodK()` → `[ST_K, азимут
левой наклейки, азимут правой, угол места, полуширина, полувысота]` — те же константы, из
которых собран лист (углы в градусах)). Прилегание бумаги меряют по ЖИВОЙ коже: `vodFit(i)` →
`[прорезанных вершин, максимальный зазор]` — для каждой вершины листа ищется ближайшая
вершина кожи и её отстояние ПО НОРМАЛИ кожи (положительное — бумага снаружи, отрицательное —
утонула). Лучом от центра доли мерить нельзя: мошонка не звёздообразная, шейка и вторая доля
дают попадание ближе настоящей поверхности, и «зазор» выходил за 0.12 при листе, который
лежит на коже. По нему проверяют `rus_label_fit` и `rus_label_gap`, а не повторением формул:
повторившая формулу проверка проверяла бы саму себя. Мех ушанки — `ushFit()` →
`[прорезанных вершин, максимальный зазор, максимальная глубина, минимальный зазор]`: берут ВСЕ
меши ушанки с именем `fur` или `flap` (околыш и оба клапана) и по сетке азимут × высоты
сравнивают их с живой кожей (`sacMesh`), соседями только по азимуту (ряды высот сравнивать
нельзя — околыш сужается кверху, и соседний ряд ложно считался прорезью). Прорезь и глубину
считают по всем деталям, а зазор — ТОЛЬКО по околышу (`fur`) и только в зоне посадки: не выше
самой широкой линии кожи + 0.25. Клапаны по своей природе свешиваются ниже тела и висят в
воздухе, а верх околыша имеет свою форму — их зазор ложно считали отрывом шапки (0.51 против
нормы 0.34). Минимальный зазор обязан быть < 0.12: где-то околыш обязан касаться тела, иначе
шапка снова висит кольцом (`ushanka_hug`). Габарит по частям: `ushBand()` → бокс ТОЛЬКО
мехового околыша `fur` (посадку меряют по околышу, а не по всей шапке: клапаны заведомо
свисают вниз), `ushEars()` → `[число клапанов, низ y, верх y, макс |x|]`. Читаемость этикеток —
`vodClear(i)` → `[закрыто балалайкой, закрыто кожей, всего точек]`: из камеры в 17 точек
бумаги идут лучи; кожа засчитывается только если вошла в луч на 0.05 раньше точки бумаги
(иначе заслону мешает сам запас листа). Кадр ВПЛОТНУЮ к листу наводят по `vodAim(i)` →
`[cx, cy, cz, ox, oy, oz]`: центр листа в мире и его наружная нормаль (камеру ставят на неё);
`vodPx(i)` → экранное окно `[x0, y0, x1, y1, видно]` — проекция вершин, только ориентир: реальный
след бумаги на PNG меряют цветовой меткой (см. `checks.md`). Печать на полотне — `labelInk()` →
`[доля буквы, доля слова, контраст, доля чернил, px буквы, «дырки» в плотной строке, тончайший
просвет px, стена px]` и `labelMet()` → `{size, w0, lw, LW, LH}` (кегль, ширина слова, обводка,
размер полотна). Тон меха —
`furTone()` (средняя яркость текстуры 0..255; тон несёт `map`, а `color 0x6b5c50` — множитель: с белым
`color` сцена поднимала ворс до rgb 120…210, и шапка выглядела бежевой).
Габарит узла в ЛОКАЛЬНЫХ координатах `group` — `localBox(obj)` → `[minx, maxx, miny, maxy,
minz, maxz]`: сравнивать с кожей (`wobBase` — тоже локальные) можно только в них, в мировых
мешают рост формы и перенос тела. Балалайка — `balFx(a, t)`/`balObj()`/`balKids()`
(≥ 12 мешей) и `balVis()`; меши деки и грифа подписаны `deck` и `neck`.
`skin()` вызывает `updateSacColor()` (пересчёт вершинных тонов кожи), `skinAvg()` →
средний вершинный цвет `[r, g, b]` — по нему видно, что кожа «нИгоря» потемнела, а после
события вернулась.

## Геймплей

`scratch(x,y)` (= `scratchMove`), `score(base)` (= `addScore(base)`), `ach()`
(`checkAchievements`), `pause()/resume()/restart()`, `ui()` (`updateUI`), `frost(c)`
(`setFrost`), `fxGold` (= `setGoldLook`), `fxCold` (= `setColdFx`),
`strokeDbg()` → `[lastX, lastY, scratchAccum, scratchCount]` — по ней видно, что игрок
вообще «почесал», `evStart(kind)`/`evEnd()`/`evUpd(dt)`/`eggsUpd(dt)` (запуск/конец/шаг
события и шаг пасхалок), `evInfo` (EVENT_INFO), `evKind(r)` (`pickEvent`),
`eggs.{tap(x,y), superItch, sleep, wake, over, word(s)}` (`registerTap`,
`triggerSuperItch`, `triggerSleep`, `wakeUp`, `triggerOverheat`, `feedKeyBuffer`).

## Звук

`au` (AU), `pinkBuf`, `rubVoice`, `rubApply`, `rubStart`, `rubStop`, `rubFrame`,
`clips()` → длительности `igor/mex/jew/rus/neg/chn` (−1 = ещё нет) плюс `st`
(`wait/fail/ok`), `len` (длина base64; при звуке файлами = 0), `src` (что реально
выбрано), `url`, `err`, `head`, `ctx` (состояние AudioContext), `clipUrls()`, `clipSrc(n)`,
`b64s(n)`, `loadClips()` (грузит все шесть клипов), `music(on)` (марьячи),
`snore(on)` (храп), `voice(n, on)` (`voicePlay(n, 0.9)` при `on=1`, `voiceStop(n)` при `on=0`), `voiceOn()` → массив имён играющих голосов (обычно пусто; `n` = `rus`/`neg`/`chn`).

## Мета, имя, рекорд

`cfg()` (весь CFG), `cfgSet(path, v)`, `name(v)` (без аргумента — прочитать, с
аргументом — `setPlayerName`), `nameLoad()`, `who()` (текст `#who`), `cookie(n, v, d)`,
`clean(s)` (`cleanName`), `open(id)`/`close()`/`uiOpen()` (`openUi`/`closeUi`/`uiOpenId`),
`lb()` → `{on, rows, err, sent, busy, mine, best, posted, bestErr}`, `lbFetch(done)`,
`lbSubmit(score, sec, force)`, `lbRender()`, `lbState()` (весь `LB`), `lbBest(done)`
(`lbMineBest`), `lbRecord()`, `rec()` → `{pending, prev, shown, quiet, sent, inTable}`
(флаги тоста «НОВЫЙ РЕКОРД»), `recFlush(force)` (прямой вызов `flushRecordToast`).

## Чего в хуках НЕТ (намеренно удалено)

`detectCircle` и zen-режима (`zenSet`) в игре нет; пасхалка «десять кругов» — тоже,
вместо неё `eggs.tap`/`eggs.superItch`.
