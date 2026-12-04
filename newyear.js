/* Новогодняя тема: включается сама 15 декабря – 15 января и сама отключается после.
   Ручной контроль: ?newyear=1 — включить, ?newyear=0 — выключить. */
(function () {
  try {
    var q = new URLSearchParams(location.search).get('newyear');
    var now = new Date();
    var month = now.getMonth() + 1;
    var day = now.getDate();
    var inSeason = (month === 12 && day >= 15) || (month === 1 && day <= 15);
    var active = q === '1' || (q !== '0' && inSeason);
    if (!active) return;

    document.documentElement.setAttribute('data-festive', '1');

    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'newyear.css';
    document.head.appendChild(link);

    var badge = document.createElement('div');
    badge.className = 'ny-badge';
    badge.textContent = 'С Новым годом!';
    document.addEventListener('DOMContentLoaded', function () {
      document.body.appendChild(badge);
    });
  } catch (e) { /* тема не критична — при ошибке остаётся обычный вид */ }
})();
