/* Переменная окружения CHEAT_ENABLED — переключатель чит-панели.

     CHEAT_ENABLED = true | 1 | yes | on    → runtime.debug.cheatPanel = true
     CHEAT_ENABLED = false | 0 | no | off   → runtime.debug.cheatPanel = false
     не задана / пустая / непонятная        → null: решает конфиг (config/default.json
                                             и config/local.json) и флаг --debug

    Страница статическая: окружение браузера до неё не доезжает, поэтому значение
    читают инструменты разработки:
      tools/build.js — зашивает режим в артефакт (dist/index.html или debug.html);
      tools/serve.js — подменяет режим в ОТДАВАЕМЫХ байтах, без пересборки.
    Игра же смотрит runtime.debug.cheatPanel заново на КАЖДОЙ клавише секрета
    c-h-e-a-t (cheatEnabled() в src/js/js5_loop.js), а не один раз на старте. */
'use strict';

const TRUE_WORDS = ['true', '1', 'yes', 'on'];
const FALSE_WORDS = ['false', '0', 'no', 'off'];

/* Значение переменной как строка без пробелов; '' = переменной нет или она пустая. */
function rawFlag(env) {
  const v = env ? env.CHEAT_ENABLED : undefined;
  return (v === undefined || v === null) ? '' : String(v).trim();
}

/* true / false / null. null = переменная режим НЕ задала (нет, пустая, мусор). */
function cheatFlag(env) {
  const v = rawFlag(env).toLowerCase();
  if (TRUE_WORDS.indexOf(v) >= 0) return true;
  if (FALSE_WORDS.indexOf(v) >= 0) return false;
  return null;
}

/* Итоговый режим панели. Порядок: CHEAT_ENABLED (если задала) → --debug → конфиг.
   Явный false из переменной выключает панель даже в --debug-сборке. */
function resolveCheat(env, opts) {
  opts = opts || {};
  const flag = cheatFlag(env);
  if (flag !== null) return flag;
  if (opts.debug) return true;
  return !!opts.cfg;
}

/* Пустая строка = предупреждение не нужно; иначе — почему значение проигнорили. */
function cheatFlagWarning(env) {
  if (rawFlag(env) === '' || cheatFlag(env) !== null) return '';
  return 'CHEAT_ENABLED=' + rawFlag(env) +
    ' не распознано: ожидаются true/false (1/0, yes/no, on/off) — решает конфиг';
}

module.exports = { cheatFlag, resolveCheat, cheatFlagWarning };
