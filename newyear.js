/* Новогодняя тема: включается сама 1 декабря – 31 января и сама отключается после.
   Ручной контроль: ?newyear=1 — включить, ?newyear=0 — выключить.
   Поздравление на кнопке меняется по дате, по клику — конфетти и новая надпись. */
(function () {
  try {
    var q = new URLSearchParams(location.search).get('newyear');
    var now = new Date();
    var month = now.getMonth() + 1;
    var day = now.getDate();
    var inSeason = month === 12 || month === 1;
    var active = q === '1' || (q !== '0' && inSeason);
    if (!active) return;

    document.documentElement.setAttribute('data-festive', '1');

    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'newyear.css?v=22.26';
    document.head.appendChild(link);

    // До 31 декабря — «наступающий», 1–13 января — «с Новым», с 14 января — «со старым».
    var phase = month === 12 ? 'before' : (day <= 13 ? 'new' : 'old');
    var messages = {
      before: ['С наступающим Новым годом!', 'Скоро бой курантов!', 'Нажми ещё раз ✦'],
      new: ['С Новым годом!', 'Побед и очков в новом году!', 'Нажми ещё раз ✦'],
      old: ['Со старым Новым годом!', 'Ещё один праздник — это хорошо!', 'Нажми ещё раз ✦'],
    };
    var list = messages[phase];
    var index = 0;

    function burst() {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var colors = ['#f43f5e', '#fbbf24', '#4ade80', '#22d3ee', '#a78bfa', '#ffffff'];
      var box = document.createElement('div');
      box.className = 'ny-confetti-wrap';

      // Обильное конфетти, медленно падает
      for (var k = 0; k < 120; k++) {
        var p = document.createElement('i');
        p.className = 'ny-confetti';
        p.style.left = (2 + Math.random() * 96) + 'vw';
        p.style.background = colors[k % colors.length];
        p.style.animationDelay = (Math.random() * 0.8) + 's';
        p.style.width = (4 + Math.random() * 6) + 'px';
        p.style.height = (9 + Math.random() * 10) + 'px';
        p.style.setProperty('--dx', (Math.random() * 220 - 110) + 'px');
        box.appendChild(p);
      }

      // Фейерверки: вспышка + разлёт искр в нескольких точках
      for (var f = 0; f < 5; f++) {
        var fw = document.createElement('div');
        fw.className = 'ny-firework';
        fw.style.left = (12 + Math.random() * 76) + 'vw';
        fw.style.top = (10 + Math.random() * 38) + 'vh';
        var delay = (f * 0.17) + 's';
        for (var s = 0; s < 20; s++) {
          var a = (Math.PI * 2 * s / 20) + Math.random() * 0.25;
          var dist = 55 + Math.random() * 110;
          var sp = document.createElement('i');
          sp.className = 'ny-spark';
          var col = colors[(s + f) % colors.length];
          sp.style.color = col;
          sp.style.background = col;
          sp.style.animationDelay = delay;
          sp.style.setProperty('--tx', Math.round(Math.cos(a) * dist) + 'px');
          sp.style.setProperty('--ty', Math.round(Math.sin(a) * dist) + 'px');
          fw.appendChild(sp);
        }
        var flash = document.createElement('b');
        flash.className = 'ny-flash';
        flash.style.animationDelay = delay;
        fw.appendChild(flash);
        box.appendChild(fw);
      }

      document.body.appendChild(box);
      setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 7000);
    }

    document.addEventListener('DOMContentLoaded', function () {
      var badge = document.createElement('button');
      badge.type = 'button';
      badge.className = 'ny-badge';
      badge.textContent = list[0];
      badge.title = 'Нажми — будет фейерверк';
      badge.setAttribute('aria-label', 'Праздничная кнопка: нажмите для фейерверка');
      badge.addEventListener('click', function () {
        index = (index + 1) % list.length;
        badge.textContent = list[index];
        badge.classList.remove('ny-pop');
        void badge.offsetWidth;
        badge.classList.add('ny-pop');
        burst();
      });
      document.body.appendChild(badge);
    });
  } catch (e) { /* тема не критична — при ошибке остаётся обычный вид */ }
})();
