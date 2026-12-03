/* cleanName (js6_meta.js) и границы имени. Отдельно — сверка с тем, что
   реально принимает база (supabase/schema.sql:74-78): длина 2..20 и
   класс [:alpha:][:digit:] . _ - */
'use strict';
const H = require('../tools/test.js');
const { test, assert, eq, near } = H;

/* конфиг, совпадающий с config/default.json: тогда границы из кода и из
   конфига равны, и проверяем сами правила чистки, а не баг конфига */
function defaultLikeConfig() {
  const c = H.testConfig();
  c.runtime.player = { cookie: 's3d_name', storeKey: 'scratch3d_name', cookieDays: 400,
                       minLen: 2, maxLen: 20, fallback: 'АНОН' };
  return c;
}
const G = H.loadGame({ config: defaultLikeConfig() });
const s = G.surface;

/* зеркало проверки базы: [:alpha:] и [:digit:] в UTF-8-базе = любая буква/цифра */
function dbViolations(t) {
  const bad = [];
  for (const ch of String(t)) if (!/[\p{L}\p{N} ._-]/u.test(ch)) bad.push(ch + '(U+' + ch.codePointAt(0).toString(16).toUpperCase() + ')');
  return bad;
}

test('cleanName: нижняя граница длины (2 знака) и пустые имена', () => {
  eq(s.cleanName(''), '', 'пустая строка');
  eq(s.cleanName('   '), '', 'одни пробелы');
  eq(s.cleanName(null), '', 'null');
  eq(s.cleanName(undefined), '', 'undefined');
  eq(s.cleanName('А'), '', '1 знак — слишком коротко');
  eq(s.cleanName('А1'), 'А1', '2 знака — ровно граница, принимается');
  eq(s.cleanName(' А '), '', 'обрезка пробелов не должна превращать 1 букву в имя');
});

test('cleanName: верхняя граница длины (20 знаков, как в базе)', () => {
  const long = 'А'.repeat(25);
  eq(s.cleanName(long).length, 20, '25 знаков подрезаны до 20');
  eq(s.cleanName('Б'.repeat(20)), 'Б'.repeat(20), '20 знаков целком');
  eq(s.cleanName('В'.repeat(21)).length, 20, '21 знак подрезан');
  /* подрезка не должна оставлять висячий пробел: база его съест, а длина обманет */
  const tail = 'Г'.repeat(19) + ' Д';
  const r = s.cleanName(tail);
  eq(r.length, 19, 'подрезано по границе');
  assert(!/\s$/.test(r), 'на конце остался пробел: ' + JSON.stringify(r));
});

test('cleanName: разрешённые символы — буквы, цифры, пробел, точка, подчёркивание, дефис', () => {
  eq(s.cleanName('Иван-Петров_1.2'), 'Иван-Петров_1.2', 'разрешённая пунктуация цела');
  eq(s.cleanName('Фёдор Ёлкин'), 'Фёдор Ёлкин', 'кириллица и ё');
  eq(s.cleanName('Oleg Petrov'), 'Oleg Petrov', 'латиница');
  eq(s.cleanName("O'Brien"), 'OBrien', 'апостроф в базе не разрешён → вычищен');
  eq(s.cleanName('Вася2026'), 'Вася2026', 'цифры');
});

test('cleanName: управляющие и невидимые символы вычищаются', () => {
  eq(s.cleanName('Ив\u0000а\u001fн\u007f'), 'Иван', 'NUL / ESC / DEL');
  eq(s.cleanName('И\u200bв\u200eа\u200fн\ufeff'), 'Иван', 'zero-width и BOM');
  eq(s.cleanName('\u200b\u200c'), '', 'из одних невидимок имени не выходит');
  eq(s.cleanName('\u0001'), '', 'из одного управляющего символа — пусто');
});

test('cleanName: ASCII-пунктуация кроме . _ - вычищается (как в базе)', () => {
  eq(s.cleanName('И@в#а$н'), 'Иван', '@ # $');
  eq(s.cleanName('А"Б(В)Г*Д+Е,Ж'), 'АБВГДЕЖ', 'кавычки, скобки, звёздочки, плюс');
  eq(s.cleanName('A;B=C?D[E]F^G`H'), 'ABCDEFGH', 'остаток ASCII-пунктуации');
  eq(s.cleanName('<script>'), 'script', 'разметка не проходит — имя уйдёт через textContent');
});

test('cleanName: пробелы схлопнуты, края обрезаны', () => {
  eq(s.cleanName('   Иван    Петров  '), 'Иван Петров', 'много пробелов → один');
  eq(s.cleanName('Иван    '), 'Иван', 'хвостовые пробелы');
  eq(s.cleanName('\u00a0Иван\u00a0'), 'Иван', 'неразрывный пробел не остаётся в имени');
});

test('чистое имя всегда проходит проверку базы по классу символов (обычные имена)', () => {
  ['Иван Петров', 'Анна-МариЯ', 'П.И._1', 'Фёдор Ёлкин', 'А1'].forEach(n => {
    const c = s.cleanName(n);
    assert(c.length >= 2, 'имя пропало: ' + n);
    eq(dbViolations(c).length, 0, 'база отвергнет «' + c + '» (имя ввведено как ' + n + ')');
    assert(c.length >= 2 && c.length <= 20, 'длина ' + c.length + ' вне 2..20: ' + c);
  });
});

test('setPlayerName / loadPlayerName: кука из конфига (имя, path=/, SameSite=Lax, cookieDays) + зеркало', () => {
  const g = H.loadGame({ config: defaultLikeConfig() });
  const p = g.surface;
  eq(p.setPlayerName('  Марья  '), 'Марья', 'имя принято и почищено');
  eq(p.S.name, 'Марья', 'S.name');
  eq(g.env.jar.s3d_name, 'Марья', 'кука s3d_name (config runtime.player.cookie)');
  eq(g.env.store.scratch3d_name, 'Марья', 'зеркало в localStorage');
  /* та же запись — но глазами cookieSet: имя куки, path=/, SameSite=Lax и срок из конфига
     (cookie = s3d_name, cookieDays = 400 в defaultLikeConfig) */
  const line = g.env.cookieLog[g.env.cookieLog.length - 1];
  assert(line.indexOf('s3d_name=') === 0, 'кука пишется под именем из конфига: ' + line);
  assert(line.indexOf('path=/') >= 0, 'в строке куки нет path=/: ' + line);
  assert(line.indexOf('SameSite=Lax') >= 0, 'в строке куки нет SameSite=Lax: ' + line);
  const m = line.match(/expires=([^;]+)/i);
  assert(m, 'в строке куки нет срока: ' + line);
  near((Date.parse(m[1]) - Date.now()) / 864e5, 400, 0.01, 'срок куки = runtime.player.cookieDays');
  /* стаб куки честный: просроченная кука исчезает — иначе порядок «кука → зеркало»
     проверялся бы на фантомной куке */
  g.env.doc.cookie = 's3d_name=Старое; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
  eq(g.env.jar.s3d_name, undefined, 'истёкшая expires кука удалена');
  g.env.doc.cookie = 'probe=1; path=/; max-age=0';
  eq(g.env.jar.probe, undefined, 'max-age=0 удаляет куку');
  g.env.doc.cookie = 'probe=жива; path=/; max-age=600';
  eq(g.env.jar.probe, 'жива', 'живая max-age кука читается');
  eq(g.surface.cookieGet('probe'), 'жива', 'cookieGet игры видит её же');
  eq(g.surface.loadPlayerName(), 'Марья', 'без живой куки имя берётся из localStorage-зеркала');
  /* порядок восстановления: кука → localStorage → fallback */
  const g2 = H.loadGame({ config: defaultLikeConfig(), seedCookie: { s3d_name: 'Из куки' } });
  eq(g2.surface.loadPlayerName(), 'Из куки', 'кука приоритетнее');
  const g3 = H.loadGame({ config: defaultLikeConfig(), seedStore: { scratch3d_name: 'Из хранилища' } });
  eq(g3.surface.loadPlayerName(), 'Из хранилища', 'без куки работает зеркало (file://)');
  const g4 = H.loadGame({ config: defaultLikeConfig() });
  eq(g4.surface.playerName(), 'АНОН', 'без имени — fallback из конфига');
});

test('cleanName: табуляция и перевод строки становятся пробелом, прочие невидимки — пустотой', () => {
  eq(s.cleanName('Иван\tПетров'), 'Иван Петров', 'табуляция между частями имени');
  eq(s.cleanName('Иван\nПетров'), 'Иван Петров', 'перевод строки между частями имени');
  eq(s.cleanName('Иван\r\nПетров'), 'Иван Петров', 'CRLF');
  eq(s.cleanName('Иван\u000b\u000cПетров'), 'Иван Петров', 'вертикальная табуляция и разрыв страницы');
  eq(s.cleanName('Иван\u0085Петров'), 'Иван Петров', 'NEL');
  eq(s.cleanName('Иван\u2028\u2029Петров'), 'Иван Петров', 'линии разрыва строки и параграфа');
  /* обратная сторона того же правила: NUL и zero-width — ПУСТОТА, а не пробел */
  eq(s.cleanName('ив\u0000\u200bан'), 'иван', 'NUL и zero-width не раздвигают буквы');
  eq(s.cleanName('И\u0001\u001fв\u007f\u009fа\u202aн\u202c'), 'Иван', 'прочие управляющие и direction-метки');
  eq(s.cleanName('\t\t'), '', 'из одних пробельных управляющих имени не выходит');
});

test('cleanName режет ровно то же, что отвергает база (класс из supabase/schema.sql:77)', () => {
  /* белый список клиента = класс базы: буква/цифра любого алфавита, пробел, . _ - */
  const bad = [];
  [['Аня—Маша', 'тире em dash'], ['Пётр №1', 'номерной знак'], ['Оля\u{1F600}', 'эмодзи'],
   ['«Вася»', 'ёлочки'], ['Иван•', 'средняя точка'], ['Sasha\u2019s', 'курсивный апостроф']].forEach(pr => {
    const c = s.cleanName(pr[0]);
    const v = dbViolations(c);
    if (v.length) bad.push(pr[1] + ': «' + pr[0] + '» → «' + c + '» пропускает ' + v.join(','));
  });
  assert(bad.length === 0, 'база отвергла бы: ' + bad.join(' | '));
  eq(s.cleanName('Аня—Маша'), 'АняМаша', 'em dash вырезается');
  eq(s.cleanName('Пётр №1'), 'Пётр 1', '№ вырезан, пробел остался');
  eq(s.cleanName('Оля\u{1F600}'), 'Оля', 'эмодзи вырезан');
  eq(s.cleanName('«Вася»'), 'Вася', 'ёлочки вырезаны');
  eq(s.cleanName('Иван•'), 'Иван', 'средняя точка вырезана');
  eq(s.cleanName('Sasha\u2019s'), 'Sashas', 'курсивный апостроф вырезан');
  /* буквы любых алфавитов проходят — в базе это POSIX [:alpha:] в UTF-8 */
  eq(s.cleanName('Björk Guðmundsdóttir'), 'Björk Guðmundsdóttir', 'латиница с диакритикой');
  eq(s.cleanName('ΑΒΓδ 1'), 'ΑΒΓδ 1', 'греческие буквы');
  eq(s.cleanName('李雷'), '李雷', 'иероглифы');
  /* путь без \p{L} (старый движок) не должен тихо подменять проверяемый:
     NAME_BAD обязан собраться, иначе выше проверялся бы ASCII-откат */
  assert(s.NAME_BAD !== null, 'NAME_BAD не собрался — тест проверял бы запасной ASCII-набор');
  assert(String(s.NAME_BAD.source).indexOf('\\p{L}') >= 0, 'NAME_BAD без \p{L}: ' + s.NAME_BAD);
});

test('границы имени читаются из конфига: minLen/maxLen реально двигают порог', () => {
  /* конфиг теста: player.minLen=3, player.maxLen=12 — отличаются от кодовых 2/20,
     поэтому «конфиг работает» нельзя пройти, читай код дефолты */
  const g = H.loadGame({ config: H.testConfig() });
  eq(g.surface.cleanName('ab'), '', 'minLen=3 → «ab» отклоняется');
  eq(g.surface.cleanName('abc'), 'abc', '3 знака — ровно нижняя граница конфига');
  eq(g.surface.cleanName('А'.repeat(30)).length, 12, 'maxLen=12 → подрезка на 12');
  eq(g.surface.cleanName('Б'.repeat(12)), 'Б'.repeat(12), '12 знаков целком');
  /* другой конфиг — другой порог: minLen=4 меняет решение про «abc» */
  const c4 = H.testConfig();
  c4.runtime.player.minLen = 4;
  c4.runtime.player.maxLen = 6;
  const g4 = H.loadGame({ config: c4 });
  eq(g4.surface.cleanName('abc'), '', 'minLen=4 → три знака уже коротко');
  eq(g4.surface.cleanName('abcd'), 'abcd', 'четыре знака — ровно граница');
  eq(g4.surface.cleanName('В'.repeat(9)).length, 6, 'maxLen=6 → подрезка на 6');
  /* на конфиге, совпадающем с config/default.json (2..20), те же правила дают другое решение */
  eq(s.cleanName('ab'), 'ab', 'при minLen=2 имя из двух знаков проходит');
});
