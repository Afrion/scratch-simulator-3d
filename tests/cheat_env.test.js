/* Переключатель чит-панели из окружения: CHEAT_ENABLED (tools/cheat-env.js).
   Тот же модуль зовут tools/build.js — он зашивает runtime.debug.cheatPanel в
   артефакт — и tools/serve.js — он подменяет значение в отдаваемой странице без
   пересборки. Игра решает по runtime.debug.cheatPanel (гейт cheatEnabled в
   js5_loop.js), поэтому здесь проверяется именно разбор режима и его приоритет. */
'use strict';
const fs = require('fs');
const path = require('path');
const H = require('../tools/test.js');
const { test, assert, eq } = H;
const CE = require('../tools/cheat-env.js');

test('CHEAT_ENABLED: true-значения включают чит-панель', () => {
  ['true', 'TRUE', ' True ', '1', 'yes', 'on'].forEach(v => {
    eq(CE.cheatFlag({ CHEAT_ENABLED: v }), true, 'CHEAT_ENABLED=' + JSON.stringify(v) + ' → true');
    /* выключенный конфиг не мешает: переменная — главный переключатель */
    eq(CE.resolveCheat({ CHEAT_ENABLED: v }, { cfg: false, debug: false }), true,
       'конфиг false → всё равно включаем (' + JSON.stringify(v) + ')');
  });
});

test('CHEAT_ENABLED: false-значения выключают панель, даже в --debug', () => {
  ['false', 'FALSE', ' Off ', '0', 'no', 'off'].forEach(v => {
    eq(CE.cheatFlag({ CHEAT_ENABLED: v }), false, 'CHEAT_ENABLED=' + JSON.stringify(v) + ' → false');
    eq(CE.resolveCheat({ CHEAT_ENABLED: v }, { cfg: true, debug: true }), false,
       '--debug и конфиг true не перебивают явный false (' + JSON.stringify(v) + ')');
  });
});

test('CHEAT_ENABLED не задана / пустая / мусор → решает конфиг и --debug', () => {
  [undefined, null, ''].forEach(v => eq(CE.cheatFlag({ CHEAT_ENABLED: v }), null, 'пустое = не вмешиваемся'));
  ['maybe', 'истина', '2'].forEach(v => eq(CE.cheatFlag({ CHEAT_ENABLED: v }), null, 'мусор = не вмешиваемся'));
  eq(CE.resolveCheat({}, { cfg: false, debug: false }), false, 'боевой конфиг → панель выключена');
  eq(CE.resolveCheat({ CHEAT_ENABLED: '' }, { cfg: true, debug: false }), true, 'пустая переменная → решает конфиг');
  eq(CE.resolveCheat({}, { cfg: false, debug: true }), true, '--debug включает панель сам');
});

test('мусорный CHEAT_ENABLED даёт предупреждение, валидный — молчание', () => {
  eq(CE.cheatFlagWarning({}), '', 'переменной нет — молчим');
  eq(CE.cheatFlagWarning({ CHEAT_ENABLED: '' }), '', 'пустая — молчим');
  eq(CE.cheatFlagWarning({ CHEAT_ENABLED: 'on' }), '', 'валидное on — молчим');
  assert(CE.cheatFlagWarning({ CHEAT_ENABLED: '0ff' }).indexOf('не распознано') >= 0,
         'мусор обязан предупреждать, а не молча включать/выключать панель');
});

test('и сборщик, и локальный сервер читают CHEAT_ENABLED через tools/cheat-env.js', () => {
  /* иначе настройка «почему у меня не открылась панель» ищется не там: режим
     задаёт ОДИН разбор, а не два разных */
  const build = fs.readFileSync(path.join(H.ROOT, 'tools', 'build.js'), 'utf8');
  const serve = fs.readFileSync(path.join(H.ROOT, 'tools', 'serve.js'), 'utf8');
  assert(build.indexOf('cheatEnv.resolveCheat(process.env') >= 0, 'tools/build.js не зовёт resolveCheat(process.env, …)');
  assert(serve.indexOf('cheatEnv.cheatFlag(process.env') >= 0, 'tools/serve.js не зовёт cheatFlag(process.env)');
  assert(serve.indexOf('patchCheat(') >= 0, 'tools/serve.js не подменяет режим в отдаваемой странице');
  assert(build.indexOf('--out=') >= 0, 'tools/build.js не умеет --out=<имя>.html — отдельная чит-страница не соберётся');
});

test('публикация: cheat.html собирается всегда, а включается флагом в Supabase', () => {
   /* переживаемую историю: переменная GitHub (Variables) САМА не становится
      переменной окружения раннера, и настройка в репозитории ничего не меняла.
      Теперь workflow сам ставит CHEAT_ENABLED='true' для сборки cheat.html, а
      показывает ли страница панель — решает строка cheat_enabled в Supabase
      (см. supabase/schema.sql). Настраивать что-либо в репозитории не нужно. */
  const rel = fs.readFileSync(path.join(H.ROOT, '.github', 'workflows', 'release.yml'), 'utf8');
  assert(/CHEAT_ENABLED:\s*'true'/.test(rel),
         'release.yml не зашивает CHEAT_ENABLED=true в шаг сборки cheat.html');
  assert(rel.indexOf('vars.CHEAT_ENABLED') < 0 && rel.indexOf('secrets.CHEAT_ENABLED') < 0,
         'чит снова зависит от настроек репозитория: их нужно править руками, а флаг — в Supabase');
  assert(rel.indexOf('--out=cheat.html') >= 0, 'release.yml не собирает чит-страницу cheat.html');
  assert(rel.indexOf('git add -f cheat.html') >= 0, 'release.yml не публикует cheat.html на gh-pages');
  assert(/grep -q '"cheatPanel":true' dist\/cheat\.html/.test(rel),
         'нет проверки, что в cheat.html чит-панель действительно зашита');
  /* чистота боевой страницы остаётся обязательной: чит живёт ТОЛЬКО в cheat.html */
  assert(rel.indexOf('grep -q \'"cheatPanel":true\' dist/index.html') >= 0,
         'из release.yml пропал гард, что в index.html чит выключен');
  const ci = fs.readFileSync(path.join(H.ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert(ci.indexOf('node tools/build.js --out=cheat.html') >= 0,
         'ci.yml не проверяет, что CHEAT_ENABLED действительно включает cheat.html');
});
