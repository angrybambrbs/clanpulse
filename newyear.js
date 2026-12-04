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
    link.href = 'newyear.css?v=22.24';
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
      for (var k = 0; k < 36; k++) {
        var p = document.createElement('i');
        p.className = 'ny-confetti';
        p.style.left = (4 + Math.random() * 92) + 'vw';
        p.style.background = colors[k % colors.length];
        p.style.animationDelay = (Math.random() * 0.45) + 's';
        p.style.width = (4 + Math.random() * 5) + 'px';
        p.style.height = (8 + Math.random() * 9) + 'px';
        p.style.setProperty('--dx', (Math.random() * 180 - 90) + 'px');
        box.appendChild(p);
      }
      document.body.appendChild(box);
      setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 3400);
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
