/* Скриншот интерфейсных панелей: старт с полем имени, ПОМОЩЬ, РЕКОРДЫ.
   Режим передаётся токеном __PANEL__ (start | help | lb). Имя в поле ввода
   печатается руками — так видно, как оно выглядит и как переносится. */
(function () {
  var tries = 0;
  function run() {
    var btn = document.getElementById('startBtn');
    if (!btn) { if (++tries < 300) { setTimeout(run, 30); return; } return; }
    var mode = '__PANEL__';
    var inp = document.getElementById('nameInput');
    if (inp) inp.value = 'ИВАН ПРОВЕРКА';
    var who = document.getElementById('who');
    if (mode !== 'start') {
      btn.click();                                   // настоящий старт игры
      setTimeout(function () {
        var id = (mode === 'help') ? 'helpBtn' : 'lbBtn';
        document.getElementById(id).click();         // настоящая кнопка в углу
        var p = (window.__GS && window.__GS.phase) || '?';
        document.title = 'UI ' + mode + ' phase=' + p + ' who=' + (who ? who.textContent : '-');
      }, 400);
    } else {
      document.title = 'UI start name=' + (inp ? inp.value : '-');
    }
  }
  run();
})();
