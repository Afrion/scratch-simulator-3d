/* ---------------- GAMEPLAY ---------------- */
var colorDirty = true, uiAcc = 0, frames = 0, fpsAcc = 0, colorThrottle = 0;
/* последнее состояние цвета, которое реально легло на мешок — по нему
   решаем, нужен ли ещё перекрас (см. animate в js5) */
var colorSeen = { cold: -1, itch: -1, gold: -1, score: -1, denim: -1 };
var lastX = null, lastY = null, lastMoveT = 0, scratchAccum = 0, scratchCount = 0;
var elScore = $('score'), elMult = $('mult'), elStatus = $('status'), elTimer = $('timer'),
    elBest = $('best'), elFps = $('fps'), elBanner = $('eventBanner'), elMsg = $('centerMsg'),
    elToasts = $('toasts'), elStartBest = $('startBest');
var MULT_COLORS = ['#43e08a', '#ffe14f', '#ff9838', '#ff4d5e'];

function nowS() { return performance.now() * 0.001; }

function toast(title, sub) {
  var el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = title + (sub ? '<small>' + sub + '</small>' : '');
  elToasts.appendChild(el);
  requestAnimationFrame(function () { el.classList.add('show'); });
  setTimeout(function () {
    el.classList.remove('show');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 400);
  }, 3000);
  while (elToasts.children.length > 4) elToasts.removeChild(elToasts.firstChild);
}

function centerMsg(text, dur) {
  elMsg.innerHTML = text;
  elMsg.style.opacity = '1';
  clearTimeout(elMsg._t);
  elMsg._t = setTimeout(function () { elMsg.style.opacity = '0'; }, dur || 2500);
}

/* Баннер события. Рамка ПОДСВЕЧИВАЕТСЯ ПО РЕДКОСТИ (rar 1..4): чем реже
   событие, тем шире свечение и тем живее блик по рамке (классы rar1..rar4
   в shell_head.html). У самой редкой рамки (rar 4) кадр дополнительно
   осыпается конфетти от краёв баннера — это событие должно ощущаться
   находкой, а не строчкой текста. */
function banner(text, color, rar) {
  if (!text) {
    elBanner.style.opacity = '0';
    if (elBanner.className !== 'hud') elBanner.className = 'hud';
    return;
  }
  var r = rar || 1;
  elBanner.innerHTML = text;
  elBanner.style.color = color || '#fff';
  elBanner.style.borderColor = color || '#fff';
  elBanner.style.setProperty('--bc', color || '#fff');
  if (elBanner.className !== 'hud rar' + r) {
    elBanner.className = 'hud rar' + r;
    if (r >= 4) bannerConfetti();
  }
  elBanner.style.opacity = '1';
}

/* Бонусный множитель от пасхалок («пробуждение», «удобно»). Не
   складывается: новый бонус просто заменяет старый и продлевает срок. */
function bonusMult() { return (S.bonus > 1 && nowS() < S.bonusUntil) ? S.bonus : 1; }
function setBonus(m, secs, label) { S.bonus = m; S.bonusUntil = nowS() + secs; S.bonusLabel = label || ''; }

/* mode: 0 — обычное начисление (комбо × множитель события × бонус),
         1 — награда пасхалки: без множителя СОБЫТИЯ, но с комбо
             (иначе «Сверхзуд» при «ледяном ветре» отнял бы 300×combo),
         2 — ровно base очков, без множителей (кодовое слово). */
function addScore(base, mode) {
  var m = mode || 0;
  var mult = (m === 2) ? 1 : S.combo * bonusMult();
  if (m === 0) mult *= S.eventMult;
  var gain = Math.round(base * mult);
  if (gain === 0) return;
  if (gain < 0) {
    /* «ЛЕДЯНОЙ ВЕТЕР» (−1x): чесание не приносит, а СНИМАЕТ очки — и чем
       быстрее чешешь (комбо выше), тем больше теряешь. В минус не уходим. */
    S.score = Math.max(0, S.score + gain);
    S.negFlash = 1;
    colorDirty = true;
    return;
  }
  S.score += gain;
  scratchCount++;
  if (S.eventName === 'gold') S.goldScore += gain;   // a5: «Золотые руки»
  if (S.score > S.best) {
    /* Оповещение ставим НЕ здесь. Очки капают почти каждое движение, и
       тост «новый рекорд» вылезал бы спамом всю игру; плюс на другом
       устройстве локальный рекорд пустой, и тост врал бы, пока до
       настоящего рекорда в таблице далеко. Здесь только флаг: «побито» —
       а тост выходит ОДИН раз, когда игрок закончил чесать. */
    if (S.best > 0 && !S.newRecordShown && !S.recordPending) {
      S.recordPending = true;
      /* прежний рекорд — это S.best ДО перезаписи: bestSaved заполняется только
         в saveBest (пауза/рестарт/закрытие), а при первом побитии в сессии оно
         ещё undefined, и тост говорил «Прежний: undefined» */
      S.recordPrev = S.best;
    }
    S.best = S.score;
    /* рекорд обновился — просим js6 отвезти его в таблицу лидеров. Отправка
       умеет сама выдерживать паузу между заявками, знает пороги и честно
       молчит, если база не подключена: здесь только сигнал «есть чем
       гордиться». Тостов отправка сама не даёт — иначе «РЕКОРД В ТАБЛИЦЕ»
       мелькал бы каждые несколько секунд, пока счёт растёт. */
    lbRecord();
  }
  colorDirty = true;
  checkAchievements();
}

/* Достижения. Раньше a1 = 10 очков и a2 = 100 — это был мусор: обе
   включались за первые секунды чесания и ничего не проверяли, кроме
   факта «игрок нажал мышь». Теперь пороги подняты и добавлены достижения
   за ВЫНОСЛИВОСТЬ (a4 — 10 минут), ЗА НАВЫК (a3 — удержать x5 три
   секунды) и ЗА РАБОТУ СОБЫТИЙ (a5 — 1000 очков по золоту, a6 — пережить
   пять событий). Вызывается и из addScore, и из игрового цикла: a3/a4/a6
   вообще не зависят от начисления очков. */
function checkAchievements() {
  if (!S.ach.a1 && S.score >= 500) { S.ach.a1 = 1; toast('ДОСТИЖЕНИЕ: Разогрев', '500 очков'); chime(); }
  if (!S.ach.a2 && S.score >= 2500) { S.ach.a2 = 1; toast('ДОСТИЖЕНИЕ: Мастер зуда', '2500 очков'); chime(); }
  if (!S.ach.a3 && S.x5time >= 3) { S.ach.a3 = 1; toast('ДОСТИЖЕНИЕ: В ударе', '3 секунды на максимуме'); chime(); }
  if (!S.ach.a4 && S.playTime >= 600) { S.ach.a4 = 1; toast('ДОСТИЖЕНИЕ: Железные пальцы', '10 минут чесания'); chime(); }
  if (!S.ach.a5 && S.goldScore >= 1000) { S.ach.a5 = 1; toast('ДОСТИЖЕНИЕ: Золотые руки', '1000 очков по золоту'); chime(); }
  if (!S.ach.a6 && S.eventsSurvived >= 5) { S.ach.a6 = 1; toast('ДОСТИЖЕНИЕ: Свидетель чудес', '5 событий за игру'); chime(); }
  if (!S.ach.a7 && S.score >= 10000) { S.ach.a7 = 1; toast('ДОСТИЖЕНИЕ: ЛЕГЕНДА ЗУДА', '10 000 очков'); sparkle(); chime(); }
}

/* Локальный рекорд — в localStorage, общий — в таблице лидеров (js6).
   saveBest дёргается на паузе, рестарте и закрытии страницы, поэтому он же
   и «последняя миля» отправки: fetch с keepalive уходит даже на pagehide.
   saveBestLocal — та же запись в кэш, но БЕЗ отправки: так делает синхронизация
   с базой (значение уже в базе, слать его обратно незачем). */
function saveBestLocal() {
  try {
    if (S.best > 0) localStorage.setItem(String(cfgGet('bestKey', 'scratch3d_best')), String(S.best));
    S.bestSaved = S.best;
  } catch (e) {}
}
function saveBest() { saveBestLocal(); lbRecord(); }

/* ---------------- оповещение о рекорде ----------------
   Раньше тост «НОВЫЙ РЕКОРД» вылетел в момент, когда счёт впервые обогнал
   рекорд, а дальше рекорд обновляется каждое движение пальца — и при побитых
   достижениях/отправках получалось сплошное мелькание. Теперь addScore только
   выставляет флаг, а тост выходит ОДИН раз за заход, когда игрок КОНЧИЛ
   чесать: палец молчит REC_QUIET секунд. Тот же сброс — на паузе и на новом
   заходе (игрок мог выйти из игры, не остановившись). */
var REC_QUIET = 1.6;
function flushRecordToast(force) {
  if (!S.recordPending) return false;
  if (!force) {
    var T = nowS();
    if (!(S.lastScratchT > 0 && T - S.lastScratchT >= REC_QUIET)) return false;
  }
  S.recordPending = false;
  S.newRecordShown = true;
  var sub = 'Прежний: ' + S.recordPrev + ' · теперь ' + S.best;
  /* про таблицу говорим только если заявка уже ушла: «отправили» и «лежит в
     таблице» — разные ситуации, и врать про базу нельзя */
  if (LB.sent > 0 && S.best <= LB.sent) sub += ' · в таблице';
  toast('НОВЫЙ РЕКОРД', sub);
  chime();
  return true;
}

/* --- покраснение в точке касания --- */
var _lp = new THREE.Vector3(), _sp = new THREE.Vector3(), _gp = new THREE.Vector3();
function applyIrritation(obj, point, amount) {
  if (obj !== sacMesh) return;
  _lp.copy(point); sacMesh.worldToLocal(_lp);
  var pos = sacGeo.attributes.position, n = pos.count, r2 = 0.19 * 0.19;
  for (var i = 0; i < n; i++) {
    var dx = pos.getX(i) - _lp.x, dy = pos.getY(i) - _lp.y, dz = pos.getZ(i) - _lp.z;
    var d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < r2) {
      var w = 1 - d2 / r2;
      irrit[i] = Math.min(1, irrit[i] + amount * w * w);
    }
  }
  colorDirty = true;
}

/* --- золотое яичко: где поглаживание засчитывается -------------------
   Пока идёт событие «золотое яичко», очки платит ТОЛЬКО золотая область:
   водишь пальцем по розовой коже — трение, качание и покраснение есть, а
   очков нет. Границу зоны берём не на глаз по экрану, а из тех же масок
   долей (goldL / goldR), из которых складывается золотая плёнка aGold:
   луч уже вернул треугольник попадания, усредняем маску его трёх вершин.
   Поэтому зона засчёта едет вместе с кожей — при качании долей, при сжатии
   от холода и при вмятине от пальца, и ровно там, где золото видно глазами.
   Порог 0.5 — середина мягкой кромки плёнки (это 4..5 мм по поверхности,
   см. GOLD_EDGE): то, что ещё выглядит кожей, не засчитываем. */
var GOLD_TOUCH = 0.5;
function goldMaskAtHit(hit) {
  /* goldL / goldR — маски по вершинам для каждой доли; берём напрямую нужную,
     а не рабочий буфер aGold: он перезакладывается при смене доли и может
     отставать на кадр. */
  var src = S.goldIndex === 1 ? goldR : goldL, f = hit.face, m;
  if (f && src) {
    m = (src[f.a] + src[f.b] + src[f.c]) * 0.3333333;
  } else {
    /* страховка: у попадания нет грани (другой пересекатель) — считаем маску
       по точке попадания, это тот же goldMaskAt, что строил плёнку */
    _gp.copy(hit.point); sacMesh.worldToLocal(_gp);
    m = goldMaskAt(_gp.x, _gp.y, _gp.z, S.goldIndex);
  }
  return m;
}

/* --- чесание --- */
function scratchMove(cx, cy, isTouch) {
  if (S.phase !== 'play') return;
  var T = nowS();
  S.pointerT = T;                  // «жив ли курсор»: нужно для режима сна
  pointerNDC.set((cx / W) * 2 - 1, -(cy / H) * 2 + 1);
  raycaster.setFromCamera(pointerNDC, camera);
  var hit = raycaster.intersectObject(sacMesh, false)[0];
  if (!hit) {
    S.over = false;
    S.goldTouch = -1;          // палец вне мешка — подсказку про золото прячем
    lastX = lastY = null;
    return;
  }
  S.over = true;
  if (lastX !== null) {
    var dx = cx - lastX, dy = cy - lastY, dist = Math.sqrt(dx * dx + dy * dy);
    var dt = Math.max(0.008, T - lastMoveT);
    var speed = dist / dt;
    /* Золотое яичко: во время события очко капает, только пока палец на
       золотой плёнке. Всё остальное — трение, физика, покраснение — работает
       и мимо золота, чтобы мешок оставался живым. */
    var goldMode = (S.eventName === 'gold' && S.goldIndex >= 0);
    var onGold = !goldMode || goldMaskAtHit(hit) >= GOLD_TOUCH;
    S.goldTouch = goldMode ? (onGold ? 1 : 0) : -1;   // подсказка в HUD
    if (dist > 0.6) {
      if (onGold) {
        scratchAccum += dist;
        while (scratchAccum >= 10) { scratchAccum -= 10; addScore(1); }
      } else {
        /* «недоход» мимо золота не переносим на золотой: иначе 9 пикселей по
           коже плюс 1 пиксель по золоту дали бы очко, и правило обходило бы
           само себя */
        scratchAccum = 0;
      }

      S.lastScratchT = T;
      if (speed > 50) S.fastTime += dt; else S.fastTime = Math.max(0, S.fastTime - dt * 0.6);
      var tier = S.fastTime > 4 ? 3 : S.fastTime > 2 ? 2 : S.fastTime > 0.8 ? 1 : 0;
      if (tier !== S.comboTier) {
        S.comboTier = tier; S.combo = COMBO[tier];
        if (tier === 3) toast('НЕИСТОВО!', 'множитель x5');
        colorDirty = true;
      }

      /* ПЕРЕГРЕВ (пасхалка): очень быстрое ведение (больше 150 px/с) копится
         5 секунд; как только игрок сбрасывает темп, копилка тает вдвое
         быстрее, и на нуле «стравливается пар» — уже с наградой. */
      if (speed > 150) S.overheat += dt;
      else S.overheat = Math.max(0, S.overheat - dt * 2);
      if (S.overheat >= 5 && !S.overheated) triggerOverheat();
      /* ЛЕВША/ПРАВША: куда смотрит нормаль в точке чесания. face.normal —
         локальная нормаль грани; группа в покое не повёрнута, поэтому знак
         x читается как «левая/правая половина мешка». */
      if (hit.face) S.sideAvg = lerp(S.sideAvg, clamp(hit.face.normal.x, -1, 1), 0.05);

      /* «ЛЕДЯНОЙ ВЕТЕР»: минус крепнет от самого факта чесания. Копим в
         пикселях пути, чтобы глубина минуса зависела от усердия, а не от
         числа событий мыши: 1000 px пути ≈ −3.5, больше −ICE_CAP не будет. */
      if (S.eventName === 'ice') S.iceBurn += dist * ICE_BURN;

      applyIrritation(hit.object, hit.point, 0.055 + Math.min(0.12, speed / 4000));
      /* физика: палец тянет кожу по ходу движения и слегка вдавливает её внутрь */
      var imp = clamp(0.12 + speed / 2300, 0.08, 1.0);
      screenDir3(dx, dy, _fdir);
      /* _sp — точка касания в локальных координатах мешка */
      _sp.copy(hit.point); sacMesh.worldToLocal(_sp);
      wobKick(_sp.x, _sp.y, _sp.z, _fdir.x * imp, _fdir.y * imp, _fdir.z * imp);
      if (Math.random() < 0.45) spawnParticles(hit.point, 1 + (Math.random() * 2 | 0));
    }
    /* Звук трения живёт отдельно от очков: ведём палец медленно — трение есть,
       а очков нет. Порог меньше, чем у начисления, иначе медленное ведение
       молчало бы. Пауза в движении сама по себе гасит шум (rubFrame). */
    if (dist > 0.12) playScratch(speed, performance.now());
  }
  lastMoveT = T; lastX = cx; lastY = cy;
}

/* ---------------- ПАСХАЛКИ ----------------
    Главная пасхалка — «СВЕРХЗУД» (вместо прежних «десяти кругов»). Круги
    по деформируемому мешку нарисовать невозможно: траектория «плывёт»
    вместе с кожей, и игрок не может её удержать. Тычки — наоборот: их
    легко сделать и они дают мгновенный, очень телесный отклик.
    Условие: 5 нажатий по мешку за 1.5 с, причём ВСЕ точки тычка лежат в
    circle диаметром 0.8 юнита (≈3 см по поверхности) — то есть игрок долбит
    в ОДНО место. Расстояние меряем по точкам попадания луча, а не по
    пикселям экрана: экран меняется при вращении камеры, а поверхность нет. */
var TAP_R2 = 0.8 * 0.8;              // квадрат «разброса» тычков, юниты
function registerTap(cx, cy) {
  if (S.phase !== 'play') return;
  var T = nowS();
  pointerNDC.set((cx / W) * 2 - 1, -(cy / H) * 2 + 1);
  raycaster.setFromCamera(pointerNDC, camera);
  var hit = raycaster.intersectObject(sacMesh, false)[0];
  if (!hit) { S.tapHistory.length = 0; return; }      // мимо мешка — серия сброшена
  var H2 = S.tapHistory;
  H2.push({ t: T, p: new THREE.Vector3().copy(hit.point) });
  while (H2.length && T - H2[0].t > 1.5) H2.shift();  // старше 1.5 с не считается
  if (H2.length < 5 || T < S.tapCool) return;
  for (var i = 0; i < H2.length; i++) {
    for (var j = i + 1; j < H2.length; j++) {
      if (H2[i].p.distanceToSquared(H2[j].p) > TAP_R2) return;
    }
  }
  triggerSuperItch();
}
function triggerSuperItch() {
  S.tapHistory.length = 0;
  S.tapCool = nowS() + 15;                 // кулдаун, чтобы не спамить
  S.shake = 0.1;                           // тряска камеры на ~0.5 с (см. animate)
  if (irrit) {
    for (var i = 0; i < irrit.length; i++) irrit[i] = Math.min(1, irrit[i] + 0.85);
    colorDirty = true;
  }
  wobSqueeze(1.4);
  S.squeeze = 1;                         // «подмигивание» меша: pulse в group.scale
  /* мешок дёргается во все стороны сразу — «критический удар» */
  for (var l = 0; l < 2; l++) {
    testPush(TEST[l], rand(-1.5, 1.5), rand(-0.9, 1.7), rand(-1.5, 1.5));
  }
  netPush(WOB.body, rand(-0.8, 0.8), rand(-0.8, 0.8), rand(-0.8, 0.8));
  spring(); sparkle();
  toast('ПАСХАЛКА: СВЕРХЗУД!', 'Критический удар!');
  centerMsg('СВЕРХЗУД!', 1500);
  addScore(300, 1);                         // награда растёт с комбо
}

/* РЕЖИМ СНА. Палец убран, курсор по канвасу не ходит 45 секунд — мошонка
   засыпает: камера почти останавливается, над объектом всплывают «Zzz»,
   вместо трения слышен храп. Первое касание пугает её и платит бонус. */
var IDLE_SLEEP = 45;
function triggerSleep() {
  S.sleeping = true;
  snoreStart();
  toast('МОШОНКА УСНУЛА', 'разбуди её');
}
function wakeUp() {
  S.sleeping = false;
  S.idleTime = 0;
  snoreStop();
  /* испуг: мешок дёргается вверх на пятую часть юнита */
  netPush(WOB.body, 0, 2.2, 0);
  for (var l = 0; l < 2; l++) testPush(TEST[l], 0, 1.1, 0);
  sparkle();
  setBonus(2, 5, 'x2');
  toast('ПРОБУЖДЕНИЕ!', '+50 и x2 на 5 секунд');
  addScore(50, 1);
}

/* КОДОВОЕ СЛОВО: игрок печатает ЧЕСАТЬ (или SCRATCH) прямо в игре.
   Буфер держим в нижнем регистре, проверка — по верхнему, раскладка не
   важна: ищетcя и русское, и английское слово. */
function feedKeyBuffer(ch) {
  S.keyBuf = (S.keyBuf + ch).slice(-12);
  var u = S.keyBuf.toUpperCase();
  if (u.indexOf('ЧЕСАТЬ') >= 0 || u.indexOf('SCRATCH') >= 0) {
    S.keyBuf = '';
    wordEgg();
  }
}
function wordEgg() {
  confettiBurst();
  jingle8();
  toast('ПАСХАЛКА: ЧИИИИЗ!', '+1000 очков');
  centerMsg('ЧИИИИЗ!', 2200);
  addScore(1000, 2);                       // ровно 1000, как обещано тостом
}

/* ПЕРЕГРЕВ: 5 секунд чесания быстрее 150 px/с. Пока идёт — красная
   виньетка и визжащий тембр трения; как только игрок сбавил темп,
   раздаётся «паровой клапан» и приходит награда. */
function triggerOverheat() {
  S.overheated = true;
  S.overheat = 5;
  beep(1700, 0.3, 'sawtooth', 0.07, 2700);
  toast('ПЕРЕГРЕВ!', 'сбавь темп');
}
function releaseOverheat() {
  S.overheated = false;
  S.overheat = 0;
  steam();
  toast('ПАААР ВЫШЕЛ', '+200 за перегрев');
  addScore(200, 1);
}

/* ЛЕВША/ПРАВША: 20 секунд чесания только по одной половине мешка — объект
   «подставляется» под руку (наклон 15°) и получает x1.5 на 10 секунд. */
var SIDE_T = 20, SIDE_X = 0.5, SIDE_LEAN = 0.26;
function triggerSide(sgn) {
  S.sideLean = sgn * SIDE_LEAN;
  S.sideTime = 0;
  setBonus(1.5, 10, 'x1.5');
  sparkle();
  toast('ПАСХАЛКА: Удобно!', 'объект подстроился под руку');
}

/* Один кадр обслуживания всех пасхалок. Вызывается из игрового цикла,
   когда phase === 'play'. */
function updateEggs(dt) {
  var T = nowS();
  /* --- сон --- */
  var still = !S.over && (T - (S.pointerT || 0)) > 1.0;
  S.idleTime = still ? S.idleTime + dt : 0;
  if (!S.sleeping && S.idleTime >= IDLE_SLEEP) triggerSleep();
  if (S.sleeping && S.over) wakeUp();

  /* --- перегрев: если палец вообще не двигается, scratchMove не вызывается,
         поэтому копилку стравливает здесь --- */
  if (S.overheat > 0 && T - S.lastScratchT > 0.3) S.overheat = Math.max(0, S.overheat - dt * 2);
  if (S.overheated && S.overheat <= 0.01) releaseOverheat();

  /* --- левша/правша --- */
  var scratchIdle = T - S.lastScratchT > 1.5;
  if (!scratchIdle && Math.abs(S.sideAvg) > SIDE_X) S.sideTime += dt;
  else if (scratchIdle) S.sideTime = Math.max(0, S.sideTime - dt * 1.5);
  if (S.sideTime >= SIDE_T && bonusMult() === 1) triggerSide(S.sideAvg > 0 ? 1 : -1);
  if (S.sideLean !== 0 && bonusMult() === 1) { S.sideLean = 0; S.sideTime = 0; S.sideAvg = 0; }

  /* --- затухания --- */
  if (S.negFlash > 0) S.negFlash = Math.max(0, S.negFlash - dt * 1.4);
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 0.2);
}

/* ---------------- СОБЫТИЯ ----------------
    Правила: у события есть ТОЛЬКО баннер сверху. Правых всплывающих тостов
    у событий больше нет — они спамом наслаивались друг на друга и на
    достижения. «Тишины» (20% шанс, что ничего не произойдёт) тоже больше
    нет: она была бесполезна и только разводила паузы.
    Баннер — 3..4 слова: что делать или что происходит. Множитель игрок и
    так видит в HUD (поле «x…») и в статусной строке; в баннере он только
    съедал место, и текст переставал читаться одним взглядом.
    Редкость (rar 1..4) правит ПОДСВЕТКУ РАМКИ баннера: чем реже событие,
    тем сильнее свечение и бегущий блик; рамка rar 4 ещё и осыпает кадр
    конфетти.
    Шансы (сумма 100%): мексиканец 10%, «Русский» 10%, «нИгорь» 10%,
    «Китаец» 10%, Игорь 5%, золото 24%, лёд 15%, земля 15%, ювелир 1%.
    Четыре «одевающих» события (мексиканец и трое новых) выпадают с
    ОДИНАКОВЫМ шансом — раньше мексиканец был одним из редких, и игрок
    успевал увидеть только золото с землетрясением.
    Множители: золото x15, земля x10, мексиканец и все трое новых x50,
    Игорь x200, ювелир x500. У льда множитель ОТРИЦАТЕЛЬНЫЙ и РАСТУЩИЙ по
    модулю: чем упорнее чешешь на морозе, тем глубже минус (до −ICE_CAP).
    Длительности «голосовых» событий подогнаны под длину дорожки: Игорь,
    «Русский», «нИгорь» и «Китаец» играют ЦЕЛОЙ записью один раз, поэтому
    dur = длина файла (1.07 / 13.29 / 14.51 / 19.14 с); марьячи
    «мексиканца» — луп, его длина от записи не зависит. */
var ICE_CAP = 12;            // до какого минуса доходит «ледяной ветер»
var ICE_BURN = 0.0035;       // насколько крепнет минус на каждый пиксель чесания
var EVENT_INFO = {
  jew:   { text: 'Ты настоящий ювелир.', color: '#dff2ff', mult: 500, dur: 12, rar: 4 },
  igor:  { text: 'Игорь: джинса, скользко', color: '#8fb2ff', mult: 200, dur: 12, rar: 3 },
  mex:   { text: 'Мексиканец! Чеши быстрее', color: '#ff8a3d', mult: 50, dur: 12, rar: 2 },
  rus:   { text: 'Русский! Под водку чеши', color: '#ff4d4d', mult: 50, dur: 13.3, rar: 2 },
  neg:   { text: 'нИгорь: больше и темнее', color: '#c98a4b', mult: 50, dur: 14.6, rar: 2 },
  chn:   { text: 'Китаец: чеши по мелочи', color: '#7fd6a2', mult: 50, dur: 19.2, rar: 2 },
  gold:  { text: 'Чеши по золоту', color: '#ffd35c', mult: 15, dur: 10, rar: 1 },
  ice:   { text: 'Не чеши! Жди тепла', color: '#8fe4ff', mult: -1, dur: 10, rar: 1 },
  quake: { text: 'Землетрясение! Держись', color: '#ff9b6a', mult: 10, dur: 10, rar: 1 }
};
/* Выбор по заранее данному числу: отдельно, чтобы это можно было
   проверить в инжекте, не подменяя Math.random на весь мир. */
function pickEvent(r) {
  if (r < 0.10) return 'mex';      // 10%
  if (r < 0.20) return 'rus';      // 10% — четыре «одевающих» события равны
  if (r < 0.30) return 'neg';      // 10%
  if (r < 0.40) return 'chn';      // 10%
  if (r < 0.45) return 'igor';     //  5%
  if (r < 0.69) return 'gold';     // 24%
  if (r < 0.84) return 'ice';      // 15%
  if (r < 0.99) return 'quake';    // 15%
  return 'jew';                    //  1% — самое редкое событие
}

function endEvent() {
  if (!S.eventName) return;
  var kind = S.eventName;
  if (kind === 'ice') { S.iceTarget = 0; S.iceBurn = 0; }
  if (kind === 'mex') mariachiStop();
  if (kind === 'jew') { jewStop(); S.gemFlare = 0; S.flareHit = 0; }
  /* Дорожки новых событий длинные: если событие кончилось досрочно
     (рестарт, выключение читом), хвост трека надо заглушить, иначе он
     будет играть поверх уже начавшегося события. */
  if (kind === 'rus' || kind === 'neg' || kind === 'chn') voiceStop(kind);
  S.eventName = null; S.eventMult = 1; S.eventEnd = 0;
  S.goldTouch = -1;               // подсказка «чеши по золоту» больше не нужна
  banner('');
}
/* kind можно задать руками (панель проверки); без него событие выбирается
   по шансам. Вызов без аргументов — это обычный игровой путь. */
function startEvent(kind) {
  if (!kind || !EVENT_INFO[kind]) kind = pickEvent(Math.random());
  var inf = EVENT_INFO[kind];
  S.eventName = kind;
  S.eventMult = inf.mult;
  S.eventEnd = S.playTime + inf.dur;
  /* только баннер: ниже подписи множителя нет, он виден в статусе и в «mult» */
  banner(inf.text, inf.color, inf.rar);
  if (kind === 'gold') {
    S.goldIndex = Math.random() < 0.5 ? 0 : 1;
    updateGoldMask(S.goldIndex);
    sparkle();
  } else if (kind === 'ice') {
    S.iceTarget = 1; S.iceBurn = 0; whoosh();
  } else if (kind === 'quake') {
    S.quake = 1; rumble();
    /* первый удар: доли разлетаются в РАЗНЫЕ стороны — дальше их ведёт
       согласованная тряска в wobStep */
    for (var l = 0; l < 2; l++) {
      testPush(TEST[l], rand(-1.8, 1.8), rand(-1.0, 1.8), rand(-1.8, 1.8));
    }
    netPush(WOB.body, rand(-1.2, 1.2), rand(-1.2, 1.2), rand(-1.2, 1.2));
  } else if (kind === 'igor') {
    /* Игорь: сверху играет голос файлом рядом со страницей (media/igor.m4a),
       джинса натягивается со звуком задранной молнии */
    igorVoice(); denimRip();
    centerMsg('Игорь, чеши лучше!', 2600);
  } else if (kind === 'jew') {
    /* «Ювелир» (1%): мошонка превращается в бриллиант — гранёный слой
       поверх той же кожи (buildGem в js2), а не подмена текстуры. Сверху
       играет голос файлом (media/jeweler.m4a). Конфетти
       осыпает рамку баннера: это rar 4, самое редкое событие в игре. */
    S.flareT = 0.25; S.flareHit = 0;
    jewelerTune();
  } else if (kind === 'rus') {
    /* «Русский»: на каждой доле по бумажной наклейке «ВОДКА», сверху — ушанка
       из тёмного меха (околыш, колпак, два клапана-уха и подвёрнутый вверх
       передний козырёк), к мешку прижата балалайка. Стеклянных бутылок и звезды
       нет: яички остаются яичками. Играет life.m4a ОДИН РАЗ: длительность
       события равна длине дорожки (13.29 с), а её бит 0.375 с (160 BPM) задаёт
       ритм «игры» на балалайке (BAL_BEAT). */
    S.vodka = 0.001; S.ushanka = 0.001;
    rusVoice();
  } else if (kind === 'neg') {
    /* «нИгорь»: кожа мошонки становится тёмно-коричневой и сильно растёт
       (GROW в js2c — рост вокруг середины мешка, чтобы низ не ушёл в пол
       вместе с тенью), сверху бандана с пейсли, как носил 2Pac. rap.m4a. */
    S.bandana = 0.001;
    negVoice();
  } else if (kind === 'chn') {
    /* «Китаец»: яички очень сильно уменьшаются (SHRINK в js2c), сверху —
       соломенная конусная шляпа, и вся щетина седеет (chnGray ведёт
       updateEvents, красит applyHairFx). chinese.m4a. */
    S.coneHat = 0.001;
    chnVoice();
  } else {
    /* мексиканец: сомбреро надевается пружиной, играет mexican.m4a (по кругу) */
    S.sombrero = 0.001;
    mariachiStart();
  }
  colorDirty = true;
}
/* Лерп поля-переключателя события: v тянется к 0 или 1, приходит быстрее,
   чем уходит, и в конце доезжает ровно до значения (вне события поля
   обязаны быть точными нулями: на них держатся видимость предметов,
   форма кожи и гейт волос). Возвращает true, если поле в этом кадре
   менялось — тем, кто по нему перекрашивает кожу (colorDirty). */
function evLerp(key, on, dt, kUp, kDown) {
  var v = S[key], t = on ? 1 : 0;
  if (Math.abs(v - t) > 0.001) {
    S[key] = lerp(v, t, 1 - Math.exp(-dt * (t > v ? kUp : kDown)));
    return true;
  }
  if (v !== t) { S[key] = t; return true; }
  return false;
}
function updateEvents(dt) {
  if (S.eventName && S.playTime >= S.eventEnd) {
    /* событие ПЕРЕЖИЛИ — это условие a6; считаем здесь, а не в endEvent,
       потому что endEvent зовут и при рестарте, и при досрочном выключении,
       где «переживать» нечего */
    S.eventsSurvived++;
    endEvent();
    checkAchievements();
  }
  if (!S.eventName && S.playTime >= S.nextEventAt) {
    startEvent();
    S.nextEventAt = S.playTime + rand(30, 60);
  }
  var goldTarget = S.eventName === 'gold' ? 1 : 0;
  if (Math.abs(S.goldAmount - goldTarget) > 0.001) {
    S.goldAmount = lerp(S.goldAmount, goldTarget, 1 - Math.exp(-dt * 5));
    colorDirty = true;
  } else if (S.goldAmount < 0.02 && S.eventName !== 'gold' && S.goldIndex >= 0) {
    S.goldAmount = 0; S.goldIndex = -1; colorDirty = true;
  }
  var iceTarget = S.iceTarget;
  if (Math.abs(S.iceStand - iceTarget) > 0.001) S.iceStand = lerp(S.iceStand, iceTarget, 1 - Math.exp(-dt * 6));
  /* Сжатие тканей по ВРЕМЕНИ не совпадает с рефлексом: волоски встают дыбом
     почти сразу (краткий рефлекс), а dartos сводит кожу минуты... нет,
     секунды две — и так же неспешно отпускает. Поэтому cold — инерционно
     сглаженная версия iceStand: вверх быстрее, вниз медленнее. */
  if (Math.abs(S.cold - S.iceStand) > 0.0008) {
    var cr = S.iceStand > S.cold ? 2.2 : 1.15;
    S.cold = lerp(S.cold, S.iceStand, 1 - Math.exp(-dt * cr));
    colorDirty = true;
  } else if (S.cold !== S.iceStand) {
    S.cold = S.iceStand;
    colorDirty = true;
  }
  /* Землетрясение держится всю длину события (0.02/с), а не сдувается за
     секунду: «полезность» x2 без тряски была бы просто цифрой в HUD. */
  if (S.quake > 0) S.quake = Math.max(0, S.quake - dt * (S.eventName === 'quake' ? 0.02 : 1.2));
  if (S.squeeze > 0) S.squeeze = Math.max(0, S.squeeze - dt * 0.85);
  /* Джинса «Игоря»: приходит быстро (ткань набросили), уходит медленно. */
  var dT = S.eventName === 'igor' ? 1 : 0;
  if (Math.abs(S.denim - dT) > 0.001) {
    S.denim = lerp(S.denim, dT, 1 - Math.exp(-dt * (dT > S.denim ? 4.5 : 2.2)));
    colorDirty = true;
  } else if (S.denim !== dT) { S.denim = dT; colorDirty = true; }
  /* Сомбреро «мексиканца» и пружинящий шаг под музыку. */
  var sT = S.eventName === 'mex' ? 1 : 0;
  if (Math.abs(S.sombrero - sT) > 0.001) {
    S.sombrero = lerp(S.sombrero, sT, 1 - Math.exp(-dt * (sT > S.sombrero ? 6 : 3.2)));
  } else S.sombrero = sT;
  /* Роспись яичек под маракасы едет чуть медленнее шляпы: сначала на
     мошонку садится сомбреро, потом уже проступает краска — событие
     читается как «переодевание», а не как щелчок. */
  if (Math.abs(S.maraca - sT) > 0.001) {
    S.maraca = lerp(S.maraca, sT, 1 - Math.exp(-dt * (sT > S.maraca ? 3.4 : 3.0)));
  } else S.maraca = sT;
  S.salsa = clamp(S.salsa + dt * (S.eventName === 'mex' ? 2.2 : -2.2), 0, 1);
  /* ---------------- НОВЫЕ СОБЫТИЯ: НАДЕВАНИЕ И СНЯТИЕ ----------------
     Общий лерп «надето/снято»: приходит быстрее, чем уходит (как джинса и
     сомбреро), и доезжает ровно до 0/1, чтобы вне события поля S были
     точными нулями — на них держатся видимость предметов и форма кожи. */
  var rusOn = S.eventName === 'rus', negOn = S.eventName === 'neg',
      chnOn = S.eventName === 'chn';
  /* Бутылки появляются быстро — это превращение, а не примерка; ушанка
     садится чуть вязче. Тон кожи под стеклом правится вместе с vodka. */
  if (evLerp('vodka', rusOn, dt, 4.2, 2.6)) colorDirty = true;
  evLerp('ushanka', rusOn, dt, 4.6, 3.2);
  /* «нИгорь»: темнеет кожа довольно быстро, а ВОТ РАСТЁТ медленно — это
     ткань, а не щелчок; отпускает ещё медленнее, чтобы мешок «оседал». */
  if (evLerp('negSkin', negOn, dt, 3.2, 2.2)) colorDirty = true;
  evLerp('negGrow', negOn, dt, 1.7, 1.25);
  evLerp('bandana', negOn, dt, 4.6, 3.2);
  /* «Китаец»: шляпа садится быстро, яички сдуваются заметно медленнее. */
  evLerp('coneHat', chnOn, dt, 4.6, 3.2);
  evLerp('chnShrink', chnOn, dt, 2.3, 1.7);
  /* Седина щетины идёт в том же темпе, что сдувание: «поседел от страха»
     — волосы светлеют вслед за долями, а не щелчком вместе со шляпой. */
  evLerp('chnGray', chnOn, dt, 2.3, 1.7);
  /* «Ювелир»: бриллиантовый слой «схватывается» быстро и уходит чуть
     медленнее. Блик на гранях — не каждый кадр, а редкие вспышки:
     0.9..2.4 с пауза, сама вспышка гаснет за ~0.4 с. */
  var gemT = S.eventName === 'jew' ? 1 : 0;
  if (Math.abs(S.gem - gemT) > 0.001) {
    S.gem = lerp(S.gem, gemT, 1 - Math.exp(-dt * (gemT > S.gem ? 6.5 : 2.6)));
  } else if (S.gem !== gemT) S.gem = gemT;
  if (S.gem > 0.05) {
    S.flareT -= dt;
    if (S.flareT <= 0) { S.flareT = rand(0.9, 2.4); S.flareHit = 1; }
    S.flareHit = Math.max(0, S.flareHit - dt * 2.6);
    S.gemFlare = S.gem * S.flareHit;
  } else { S.flareHit = 0; S.gemFlare = 0; }
  /* «Ледяной ветер»: минус НЕ постоянный. Каждое чесание злит холод
     (S.iceBurn растёт в scratchMove), и множитель уходит всё глубже в
     минус: чем упорнее чешешь на морозе, тем больше теряешь. Лапа
     остывает — и минус чуть отпускает, но медленно. */
  if (S.eventName === 'ice') {
    if (nowS() - S.lastScratchT > 1.2) S.iceBurn = Math.max(0, S.iceBurn - dt * 0.25);
    S.eventMult = -clamp(1 + S.iceBurn, 1, ICE_CAP);
  }
  /* a3: удержание x5. Сбрасывается, стоит комбо упасть ниже пятёрки. */
  if (S.combo >= 5) S.x5time += dt; else S.x5time = 0;
  /* Проверка достижений нужна и вне начисления очков: a3 (три секунды на
     x5), a4 (10 минут) и a6 (пять событий) проистекают из ВРЕМЕНИ. */
  checkAchievements();
}
