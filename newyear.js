/* Новогодняя тема: по умолчанию выключена, включается вручную в меню оформления.
   Ручной контроль в ссылке: ?newyear=1 — включить, ?newyear=0 — выключить.
   Снег доступен только при включённой зимней теме и по умолчанию выключен. */
(function () {
  try {
    var SNOW_KEY = 'cp_snow';
    var FESTIVE_KEY = 'cp_newyear';
    function festiveOn() { return document.documentElement.getAttribute('data-festive') === '1'; }
    function snowOn() { try { return festiveOn() && localStorage.getItem(SNOW_KEY) === '1'; } catch (e) { return false; } }
    function updateSnowButtons() {
      var on = snowOn();
      var avail = festiveOn();
      document.querySelectorAll('[data-snow-toggle]').forEach(function (b) {
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
        b.disabled = !avail;
        b.style.opacity = avail ? '' : '.45';
        b.style.cursor = avail ? '' : 'not-allowed';
        b.title = !avail ? 'Сначала включите зимнюю тему' : (on ? 'Отключить снег' : 'Включить снег');
        b.setAttribute('aria-label', b.title);
        if (b.classList.contains('tp-theme')) b.textContent = '❄ Снег · ' + (on ? 'вкл' : 'выкл');
      });
    }
    function applySnow() { document.documentElement.setAttribute('data-snow', snowOn() ? 'on' : 'off'); updateSnowButtons(); }
    window.cpSnowOn = snowOn;
    window.cpSnowToggle = function () { if (!festiveOn()) return; try { localStorage.setItem(SNOW_KEY, snowOn() ? '0' : '1'); } catch (e) {} applySnow(); };
    window.cpSnowApply = applySnow;
    window.cpUpdateSnowButtons = updateSnowButtons;
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-snow-toggle]') : null;
      if (!b) return; e.preventDefault(); window.cpSnowToggle();
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applySnow); else applySnow();
    applySnow();

    var q = new URLSearchParams(location.search).get('newyear');
    var savedFestive = ''; try { savedFestive = localStorage.getItem(FESTIVE_KEY) || ''; } catch (e) {}
    var now = new Date();
    var month = now.getMonth() + 1;
    var day = now.getDate();
    var inSeason = month === 12 || month === 1;
    var active;
    if (q === '1') active = true;
    else if (q === '0') active = false;
    else if (savedFestive === '1') active = true;
    else if (savedFestive === '0') active = false;
    else active = false;

    // До 31 декабря — «наступающий», 1–13 января — «с Новым», с 14 января — «со старым».
    var phase = month === 12 ? 'before' : (day <= 13 ? 'new' : 'old');
    var messages = {
      before: ['С наступающим Новым годом!', 'Скоро бой курантов!', 'Нажми ещё раз ✦'],
      new: ['С Новым годом!', 'Побед и очков в новом году!', 'Нажми ещё раз ✦'],
      old: ['Со старым Новым годом!', 'Ещё один праздник — это хорошо!', 'Нажми ещё раз ✦'],
    };
    var list = messages[phase];
    var index = 0;

    function updateNewYearButtons() {
      var on = festiveOn();
      document.querySelectorAll('[data-newyear-toggle]').forEach(function (b) {
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
        b.setAttribute('title', on ? 'Отключить новогоднюю тему' : 'Включить новогоднюю тему');
        if (b.classList.contains('tp-theme')) b.textContent = '🎄 Новогодняя тема · ' + (on ? 'вкл' : 'выкл');
      });
    }
    function injectFestiveCSS() {
      if (document.getElementById('ny-style')) return;
      var link = document.createElement('link');
      link.id = 'ny-style'; link.rel = 'stylesheet'; link.href = 'newyear.css?v=22.97'; document.head.appendChild(link);
    }
    function makeBadge() {
      if (!document.body || document.querySelector('.ny-badge')) return;
      var badge = document.createElement('button');
      badge.type = 'button'; badge.className = 'ny-badge'; badge.textContent = list[0]; badge.title = 'Нажми — будет фейерверк';
      badge.setAttribute('aria-label', 'Праздничная кнопка: нажмите для фейерверка');
      badge.addEventListener('click', function () {
        index = (index + 1) % list.length; badge.textContent = list[index]; badge.classList.remove('ny-pop'); void badge.offsetWidth; badge.classList.add('ny-pop'); burst();
      });
      document.body.appendChild(badge);
    }
    function enableFestive() { document.documentElement.setAttribute('data-festive', '1'); injectFestiveCSS(); makeBadge(); updateNewYearButtons(); try { if (window.cpSnowApply) window.cpSnowApply(); } catch (e) {} }
    function disableFestive() { document.documentElement.removeAttribute('data-festive'); var badge = document.querySelector('.ny-badge'); if (badge) badge.remove(); updateNewYearButtons(); try { if (window.cpSnowApply) window.cpSnowApply(); } catch (e) {} }
    window.cpFestiveOn = festiveOn;
    window.cpUpdateNewYearButtons = updateNewYearButtons;
    window.cpFestiveApply = function (on) { if (on) enableFestive(); else disableFestive(); };
    window.cpFestiveToggle = function () {
      var on = festiveOn(); try { localStorage.setItem(FESTIVE_KEY, on ? '0' : '1'); } catch (e) {}
      if (on) disableFestive(); else enableFestive();
    };
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-newyear-toggle]') : null; if (!b) return; e.preventDefault(); window.cpFestiveToggle();
    });
    if (active) enableFestive(); else disableFestive();

    function burst() {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var colors = ['#f43f5e', '#fbbf24', '#4ade80', '#22d3ee', '#a78bfa', '#ffffff'];
      var box = document.createElement('div');
      box.className = 'ny-confetti-wrap';

      // Пять запусков: ракетка вверх, затем вспышка, искры и небольшое облако конфетти
      for (var f = 0; f < 5; f++) {
        var x = 14 + Math.random() * 72;
        var y = 12 + Math.random() * 34;
        var launchDelay = f * 0.14;
        var boomDelay = 0.72 + launchDelay;

        var fw = document.createElement('div');
        fw.className = 'ny-firework';
        fw.style.left = x + 'vw';
        fw.style.top = y + 'vh';
        fw.style.setProperty('--rise', (94 - y) + 'vh');

        var rocket = document.createElement('i');
        rocket.className = 'ny-rocket';
        rocket.style.animationDelay = launchDelay + 's';
        var rocketColor = colors[(f + 1) % colors.length];
        rocket.style.setProperty('--c', rocketColor);
        fw.appendChild(rocket);

        for (var s = 0; s < 22; s++) {
          var a = (Math.PI * 2 * s / 22) + Math.random() * 0.2;
          var dist = 70 + Math.random() * 120;
          var sp = document.createElement('i');
          sp.className = 'ny-spark';
          var col = colors[(s + f) % colors.length];
          sp.style.color = col;
          sp.style.background = col;
          sp.style.animationDelay = boomDelay + 's';
          sp.style.setProperty('--tx', Math.round(Math.cos(a) * dist) + 'px');
          sp.style.setProperty('--ty', Math.round(Math.sin(a) * dist) + 'px');
          fw.appendChild(sp);
        }

        var flash = document.createElement('b');
        flash.className = 'ny-flash';
        flash.style.animationDelay = boomDelay + 's';
        fw.appendChild(flash);

        // Конфетти вылетает из точки взрыва, а не ровным слоем сверху
        for (var c = 0; c < 9; c++) {
          var p = document.createElement('i');
          p.className = 'ny-confetti';
          p.style.left = (Math.random() * 90 - 45) + 'px';
          p.style.background = colors[(c + f * 2) % colors.length];
          p.style.animationDelay = (boomDelay + Math.random() * 0.35) + 's';
          p.style.setProperty('--dx', (Math.random() * 260 - 130) + 'px');
          p.style.setProperty('--fall-dur', (4.4 + Math.random() * 2.6) + 's');
          p.style.width = (3 + Math.random() * 4) + 'px';
          p.style.height = (7 + Math.random() * 7) + 'px';
          fw.appendChild(p);
        }
        box.appendChild(fw);
      }

      document.body.appendChild(box);
      setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 7600);
    }

    document.addEventListener('DOMContentLoaded', function () { if (festiveOn()) makeBadge(); updateNewYearButtons(); });
  } catch (e) { /* тема не критична — при ошибке остаётся обычный вид */ }
})();
