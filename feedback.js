// ClanPulse · обратная связь + уведомления модерации
(function () {
  'use strict';

  var KINDS = [
    ['bug', 'Нашли баг'],
    ['suggestion', 'Предложение'],
    ['question', 'Вопрос'],
    ['other', 'Другое']
  ];

  function E(s) { return typeof window.esc === 'function' ? window.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function toast(msg, kind) { try { if (typeof window.toast === 'function') window.toast(msg, kind); } catch (e) {} }
  function db() { try { if (typeof sb !== 'undefined' && sb) return sb; } catch (e) {} return window.sb || null; }
  function authUser() { try { if (typeof user !== 'undefined' && user) return user; } catch (e) {} return window.user || null; }
  function currentUserId() { var u = authUser(); return u && u.id ? u.id : null; }

  function dbErrorMessage(error) {
    var msg = (error && error.message) ? String(error.message) : String(error || 'ошибка');
    if (/could not find the table|schema cache|feedback_reports/i.test(msg) && /find|exist|schema|relation/i.test(msg)) return 'нужно применить миграцию supabase/feedback_reports.sql';
    return msg;
  }

  function openFeedback(kind) {
    kind = kind || 'bug';
    var page = ''; try { page = location.href; } catch (e) {}
    var ov = (typeof window.modal === 'function') ? window.modal('') : null; if (!ov) return;
    ov.classList.add('feedback-modal');
    ov.innerHTML = '<div class="tac-dlg-box feedback-dlg" style="text-align:left">' +
      '<button class="ttk-close" type="button" data-feedback-close aria-label="Закрыть">×</button>' +
      '<h2>Нашли баг?</h2>' +
      '<p class="feedback-sub">Напишите, что произошло. Модерация получит уведомление и разберёт сообщение. Без входа тоже можно.</p>' +
      '<div class="feedback-grid">' +
        '<label class="feedback-field"><span>Тип</span><select id="feedbackKind">' + KINDS.map(function (k) { return '<option value="' + k[0] + '"' + (k[0] === kind ? ' selected' : '') + '>' + E(k[1]) + '</option>'; }).join('') + '</select></label>' +
        '<label class="feedback-field"><span>Контакт <small>необязательно</small></span><input id="feedbackContact" maxlength="200" placeholder="email / Discord / ник"></label>' +
      '</div>' +
      '<label class="feedback-field"><span>Сообщение</span><textarea id="feedbackMessage" rows="5" maxlength="4000" placeholder="Что не работает, что улучшить, что предложить…" required></textarea></label>' +
      '<label class="feedback-field"><span>Страница</span><input id="feedbackPage" maxlength="1000" value="' + E(page) + '"></label>' +
      '<div class="feedback-actions"><button type="button" class="ghost" data-feedback-close>Отмена</button><button type="button" class="feedback-submit" id="feedbackSubmit">Отправить</button></div>' +
      '<p class="feedback-status" id="feedbackStatus" aria-live="polite"></p>' +
      '</div>';

    var closeBtns = ov.querySelectorAll('[data-feedback-close]');
    closeBtns.forEach(function (b) { b.onclick = function () { if (window.closeModal) window.closeModal(); }; });
    var msgEl = ov.querySelector('#feedbackMessage'); if (msgEl) msgEl.focus();
    var submit = ov.querySelector('#feedbackSubmit'); if (submit) submit.onclick = function () { submitFeedback(ov); };
  }

  async function submitFeedback(ov) {
    var kindEl = ov.querySelector('#feedbackKind'); var msgEl = ov.querySelector('#feedbackMessage');
    var contactEl = ov.querySelector('#feedbackContact'); var pageEl = ov.querySelector('#feedbackPage'); var statusEl = ov.querySelector('#feedbackStatus');
    var submit = ov.querySelector('#feedbackSubmit');
    var message = msgEl ? String(msgEl.value || '').trim() : '';
    if (message.length < 3) { if (statusEl) statusEl.textContent = 'Напишите хотя бы несколько слов.'; return; }
    var client = db(); if (!client) { if (statusEl) statusEl.textContent = 'База данных не подключена.'; return; }
    var row = {
      kind: kindEl ? kindEl.value : 'bug',
      message: message.slice(0, 4000),
      contact: contactEl ? String(contactEl.value || '').trim().slice(0, 200) || null : null,
      page_url: pageEl ? String(pageEl.value || '').trim().slice(0, 1000) || null : null,
      user_id: currentUserId(),
      user_agent: (navigator.userAgent || '').slice(0, 300) || null
    };
    if (submit) { submit.disabled = true; submit.textContent = 'Отправляю…'; }
    if (statusEl) statusEl.textContent = '';
    try {
      var res = await client.from('feedback_reports').insert(row);
      if (res.error) throw res.error;
      if (window.closeModal) window.closeModal();
      toast('Спасибо! Сообщение отправлено модерации.');
    } catch (e) {
      if (statusEl) statusEl.textContent = 'Не удалось отправить: ' + dbErrorMessage(e);
      if (submit) { submit.disabled = false; submit.textContent = 'Отправить'; }
    }
  }

  document.addEventListener('click', function (ev) {
    var target = ev.target; if (!target || !target.closest) return;
    var btn = target.closest('[data-feedback-open]'); if (!btn) return;
    ev.preventDefault(); openFeedback(btn.getAttribute('data-feedback-kind') || 'bug');
  });

  window.openFeedback = openFeedback;
})();
