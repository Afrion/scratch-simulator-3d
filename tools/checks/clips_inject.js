/* Проверка ГОЛОСОВ: все шесть файлов (igor, mexican,
   jeweler, mylife, rap, chinese) лежат РЯДОМ со страницей в
   media/ и должны честно грузиться по относительному пути и декодироваться
   в AudioBuffer.
   decodeAudioData работает в РЕАЛЬНОМ времени, а прогон живёт на виртуальном
   бюджете — поэтому тест гоняется с большим --budget/--timeout:
     node tools/check.js dist/debug.html clips_inject.js --budget=1500000 --timeout=200000
   Целостность: здесь же, в браузере, качаем тот же файл и считаем djb2 байт.
   Копию audio/ → dist/media/ делает сборщик и сверяет байт в байт; CI сверяет
   файлы cmp'ом, так что обрезанный или подменённый файл ловится с двух сторон.
   Результат — в <title>: длительности, состояния, пути, контрольные суммы. */
(function () {
  var tries = 0, decErr = [];
  window.onerror = function (m, s, l) { decErr.push('' + m + '@' + l); };
  function ckBytes(u8) {
    var h = 0;
    for (var i = 0; i < u8.length; i++) h = ((h * 31 + u8[i]) & 0x7fffffff);
    return u8.length + ':' + h;
  }
  function run() {
    if (!window.__DBG) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var d = window.__DBG;
    var nm = ['igor', 'mex', 'jew', 'rus', 'neg', 'chn'];
    /* Ожидаемая длина каждой дорожки в секундах (замер ffprobe'ом). Нужна
       не ради справки: длительность события «голосового» типа обязана
       совпадать с длиной файла, иначе трек либо обрывается на середине
       события, либо доигрывает уже после его конца. Событие проверяется
       здесь же: dur из EVENT_INFO сравнивается с длиной буфера. */
    var WANT = { igor: 1.07, mex: 15.17, jew: 6.25, rus: 14.68, neg: 14.51, chn: 19.14 };
    /* «русский», «нИгорь» и «Китаец» играют дорожкой целиком всё событие */
    var VOX = { rus: 1, neg: 1, chn: 1 };
    /* вшитого звука в боевой сборке нет — есть пути; if build.audioInline,
       пути пустые, и качать нечего (тогда ck = base64) */
    var urls = d.clipUrls(), src = {}, i;
    for (i = 0; i < nm.length; i++) src[nm[i]] = 'wait';
    for (var k = 0; k < nm.length; k++) {
      (function (n, url) {
        if (!url) { src[n] = 'no-url'; return; }
        try {
          window.fetch(url).then(function (r) {
            if (!r.ok) throw new Error('http ' + r.status);
            return r.arrayBuffer();
          }).then(function (ab) { src[n] = ckBytes(new Uint8Array(ab)); })
            ["catch"](function (e) { src[n] = 'err:' + (e && e.message ? e.message : 'fail'); });
        } catch (e) { src[n] = 'err:threw'; }
      })(nm[k], urls[k]);
    }
    var c0 = d.clips();
    document.title = 'CLIPS start url=' + urls.join(',') + ' src=' + c0.src.join(',') + ' ctx=' + c0.ctx;
    d.loadClips();
    (function wait(left) {
      var c = d.clips();
      var loaded = true, okbits = '', durbits = '', dok = 0, dst = '';
      for (var j = 0; j < nm.length; j++) {
        var n = nm[j], dur = c[n];
        if (src[n] === 'wait') loaded = false;
        okbits += (dur > 0 ? '1' : '0');
        durbits += (durbits ? '/' : '') + dur;
        /* допуск 0.06 с: ffprobe и декодер округляют по-разному */
        if (dur > 0 && Math.abs(dur - WANT[n]) <= 0.06) dok++;
        /* Событие играет ЭТОЙ дорожкой ЦЕЛИКОМ (не выкрик и не луп) — значит его
           dur обязана покрывать трек и не тянуть тишину больше 0.8 с.
           Игорь — выкрик на 1 с внутри 12-секундного события, марьячи
           «мексиканца» играет по кругу: для них это сравнение не ставится. */
        var ev = d.evInfo[n];
        if (VOX[n] && dur > 0 && ev.dur >= dur - 0.06 && ev.dur <= dur + 0.8) dst += (dst ? '/' : '') + 'y';
        else if (VOX[n]) dst += (dst ? '/' : '') + 'n';
        else dst += (dst ? '/' : '') + '-';
      }
      document.title = 'CLIPS ok=' + okbits +
        ' dur=' + durbits + ' st=' + c.st.join('/') +
        ' dok=' + dok + '/' + nm.length + ' evdur=' + dst +
        ' err=' + c.err.join('/') +
        ' ck=' + nm.map(function (n) { return src[n]; }).join('|') +
        ' url=' + urls.join(',') +
        ' b64=' + c.len.join('/') +
        ' ctx=' + c.ctx +
        ' left=' + left +
        ' errs=' + (decErr.length ? decErr.join(';').slice(0, 120) : 'none');
      var all = okbits.length === nm.length && okbits.indexOf('0') < 0;
      if ((all && loaded) || left <= 0) return;
      setTimeout(function () { wait(left - 1); }, 400);
    })(400);
  }
  run();
})();
