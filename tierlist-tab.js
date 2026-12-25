// ClanPulse · Конструктор тир-листов (клон STALZONE Wiki Tier List Maker + публикация в ClanPulse).
(function () {
  'use strict';

  var STORAGE = 'cp_tierlist_state_v1';
  var MAX_TIERS = 15;
  var MAX_ON_BOARD = 100;
  var VERSION = '22.97';

  function E(s) { return typeof window.esc === 'function' ? window.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  var CATEGORIES = [
    { key: 'weapon', label: 'Оружие' },
    { key: 'armor', label: 'Броня' },
    { key: 'artefacts', label: 'Артефакты' },
    { key: 'attachments', label: 'Обвесы' },
    { key: 'containers', label: 'Контейнеры' },
    { key: 'backpacks', label: 'Рюкзаки' }
  ];

  var RANKS = [
    ['', 'Все ранги'],
    ['DEFAULT', 'Отмычка'],
    ['RANK_NEWBIE', 'Новобранец'],
    ['RANK_STALKER', 'Сталкер'],
    ['RANK_VETERAN', 'Ветеран'],
    ['RANK_MASTER', 'Мастер'],
    ['RANK_LEGEND', 'Легенда']
  ];

  var DEFAULT_TIERS = [
    { id: 'S', label: 'S', color: '#ff7f7f' },
    { id: 'A', label: 'A', color: '#ffbf7f' },
    { id: 'B', label: 'B', color: '#ffdf7f' },
    { id: 'C', label: 'C', color: '#ffff7f' },
    { id: 'D', label: 'D', color: '#bfff7f' },
    { id: 'F', label: 'F', color: '#7fff7f' }
  ];

  function renderTierLists() {
    var body = document.getElementById('body'); if (!body) return;
    var board = TL.tiers.map(renderTier).join('');
    var addTo = TL.addTo || '';
    var addButtons = TL.tiers.map(function (t) {
      return '<button type="button" class="tl-addto' + (addTo === t.id ? ' on' : '') + '" style="--tl-tier-color:' + E(t.color) + '" data-tl-action="add-to" data-tl-tier="' + E(t.id) + '" title="Добавлять кликом в тир ' + E(t.label) + '">' + E((t.label || '').slice(0, 4)) + '</button>';
    }).join('');
    body.innerHTML = '<div class="tl-wrap">' +
      '<div class="tl-hero">' +
        '<div class="tl-title"><span class="tl-kicker">Коммьюнити · тир-листы</span><h2>Конструктор тир-листов</h2><p>Оружие, броня, артефакты, обвесы, контейнеры и рюкзаки STALZONE — ранжируйте, делитесь и публикуйте.</p></div>' +
        '<div class="tl-actions">' +
          '<button type="button" class="tl-primary" data-tl-action="publish">Опубликовать</button>' +
          '<button type="button" class="ghost" data-tl-action="share-link">Копировать ссылку</button>' +
          '<button type="button" class="ghost" data-tl-action="settings-open">Настройки</button>' +
          '<button type="button" class="ghost" data-tl-action="community-toggle">' + (TL.community ? 'Скрыть список' : 'Список тир-листов') + '</button>' +
          '<button type="button" class="ghost tl-danger" data-tl-action="reset">Сбросить</button>' +
        '</div>' +
      '</div>' +
      '<div class="tl-topbar">' +
        '<label class="tl-listname"><span>Название</span><input type="text" id="tlTitle" maxlength="60" value="' + E(TL.title) + '" placeholder="MY TIER LIST" data-tl-title="1"></label>' +
        '<div class="tl-addto-wrap"><span class="tl-addto-label">Добавить кликом в:</span><div class="tl-addto-row">' + addButtons + '</div></div>' +
      '</div>' +
      '<div class="tl-main">' +
        '<section class="tl-board"><div class="tl-tiers">' + board + '</div>' +
          '<div class="tl-hint">Быстрый старт: Дальше — выберите категорию справа, перетащите предмет в тир <b>или</b> нажмите тир выше, затем предмет. Порядок и перенос — перетаскиванием; убрать — ×.</div></section>' +
        renderPool() +
      '</div>' +
      '<div data-tl-community="1">' + renderCommunityHTML() + '</div>' +
      '</div>';
  }

  // ---------- mutations ----------
  function removeKey(k) { TL.tiers.forEach(function (t) { var i = t.items.indexOf(k); if (i >= 0) t.items.splice(i, 1); }); }
  function findKey(k) { for (var i = 0; i < TL.tiers.length; i++) if (TL.tiers[i].items.indexOf(k) >= 0) return TL.tiers[i].id; return ''; }
  function placeKey(k, tierId, insertBeforeKey) {
    var tier = tierById(tierId); if (!tier || !validKey(k)) return;
    var wasOn = !!findKey(k);
    if (!wasOn && onBoardCount() >= MAX_ON_BOARD) { toast('На доске уже ' + MAX_ON_BOARD + ' предметов', 'err'); return; }
    removeKey(k);
    var pos = insertBeforeKey ? tier.items.indexOf(insertBeforeKey) : -1;
    if (pos < 0) tier.items.push(k); else tier.items.splice(pos, 0, k);
    persist(); renderTierLists();
  }
  function resetTierLists() {
    if (!window.confirm('Сбросить тир-лист? Все распределения и настройки тиров будут удалены.')) return;
    TL.title = 'MY TIER LIST'; TL.tiers = cloneDefaults(); TL.addTo = ''; persist(); renderTierLists();
  }

  // ---------- publishing ----------
  function db() { try { if (typeof sb !== 'undefined' && sb) return sb; } catch (e) {} return (typeof window !== 'undefined' && window.sb) ? window.sb : null; }
  function authUser() { try { if (typeof user !== 'undefined' && user) return user; } catch (e) {} return (typeof window !== 'undefined' && window.user) ? window.user : null; }
  function accountName(u) { try { if (typeof cpAccountName === 'function') return cpAccountName(u); } catch (e) {} return (u && u.email) || 'Игрок'; }
  function accountAvatar(u) { try { if (typeof cpAccountAvatar === 'function') return cpAccountAvatar(u); } catch (e) {} return null; }
  function currentUserId() { var u = authUser(); return u && u.id ? u.id : ''; }

  function dbErrorMessage(error, fallback) {
    var msg = (error && error.message) ? String(error.message) : String(error || fallback || 'ошибка');
    if (/could not find the table|schema cache|relation .*tier_lists.*does not exist|Could not find.*tier_lists/i.test(msg) || msg.indexOf('tier_lists') >= 0 && /find|exist|schema/i.test(msg)) {
      return 'нужно применить миграцию supabase/tier_lists.sql (таблица public.tier_lists)';
    }
    return msg;
  }

  async function publishTierList() {
    var client = db(); if (!client) return toast('База данных не подключена', 'err');
    var uid = currentUserId(); if (!uid) return toast('Нужно войти в аккаунт', 'err');
    var title = sanitizeTitle(TL.title); if (title.length < 2) return toast('Название тир-листа — от 2 символов', 'err');
    var me = authUser();
    var row = { user_id: uid, author_name: accountName(me) || 'Игрок', author_avatar: accountAvatar(me) || null, title: title, data: snapshot() };
    try {
      var res = await client.from('tier_lists').insert(row);
      if (res.error) throw res.error;
      toast('Тир-лист опубликован'); if (TL.community) renderCommunity();
    } catch (e) { toast('Не удалось опубликовать: ' + dbErrorMessage(e, 'ошибка'), 'err'); }
  }

  function renderCommunitySection() { var el = document.querySelector('[data-tl-community]'); if (el) el.innerHTML = renderCommunityHTML(); }
  async function loadCommunity() {
    TL.communityError = ''; TL.communityRows = null; renderCommunitySection();
    var client = db(); if (!client) { TL.communityError = 'База данных не подключена'; renderCommunitySection(); return; }
    try {
      var res = await client.from('tier_lists').select('*').order('created_at', { ascending: false }).limit(50);
      if (res.error) throw res.error;
      TL.communityRows = res.data || []; renderCommunitySection();
    } catch (e) { TL.communityRows = []; TL.communityError = dbErrorMessage(e, 'не удалось загрузить'); renderCommunitySection(); }
  }
  function renderCommunity() { loadCommunity(); }

  async function communityOpenRow(id) {
    var client = db(); if (!client || !id) return;
    try {
      var res = await client.from('tier_lists').select('*').eq('id', id).maybeSingle(); if (res.error) throw res.error;
      if (res.data) { var snap = res.data.data || {}; applySnapshot({ title: res.data.title || snap.title, tiers: snap.tiers || [] }); renderTierLists(); toast('Тир-лист открыт'); }
    } catch (e) { toast('Не удалось открыть: ' + dbErrorMessage(e), 'err'); }
  }

  async function communityDelete(id) {
    var client = db(); if (!client || !id) return;
    if (!window.confirm('Удалить опубликованный тир-лист?')) return;
    try { var res = await client.from('tier_lists').delete().eq('id', id); if (res.error) throw res.error; renderCommunity(); } catch (e) { toast('Не удалось удалить: ' + dbErrorMessage(e), 'err'); }
  }

  async function copyText(text, okMsg) {
    try { await navigator.clipboard.writeText(text); toast(okMsg || 'Ссылка скопирована'); }
    catch (e) { toast('Не удалось скопировать, выделите и скопируйте вручную', 'err'); }
  }

  async function sharePublishedLink(id) {
    var url = location.origin + location.pathname + '?tab=tierlists&pub=' + encodeURIComponent(id);
    await copyText(url, 'Ссылка на опубликованный тир-лист скопирована');
  }

  async function restoreFromURL() {
    try {
      var params = new URLSearchParams(location.search);
      var tier = params.get('tier');
      var pub = params.get('pub');
      if (tier) { var obj = JSON.parse(b64urlDecode(tier)); applySnapshot(obj); renderTierLists(); return; }
      if (pub && db()) { await communityOpenRow(pub); }
    } catch (e) { /* ignore bad links */ }
  }

  // ---------- events ----------
  function findTierForDrop(el) { return el && el.getAttribute('data-tier'); }

  document.addEventListener('click', function (ev) {
    var target = ev.target; if (!target || !target.closest) return;
    var btn = target.closest('[data-tl-action]');
    if (btn) {
      ev.preventDefault();
      var action = btn.getAttribute('data-tl-action'); var id = btn.getAttribute('data-id') || btn.getAttribute('data-value') || ''; var tierId = btn.getAttribute('data-tl-tier') || id;
      if (action === 'cat') { TL.cat = id; renderTierLists(); return; }
      if (action === 'add-to') { TL.addTo = (TL.addTo === tierId) ? '' : tierId; renderTierLists(); return; }
      if (action === 'item-remove') { var k = btn.getAttribute('data-key') || ''; removeKey(k); persist(); renderTierLists(); return; }
      if (action === 'reset') { resetTierLists(); return; }
      if (action === 'settings-open') { openSettings(); return; }
      if (action === 'settings-close') { if (window.closeModal) window.closeModal(); return; }
      if (action === 'publish') { publishTierList(); return; }
      if (action === 'share-link') { copyText(shareURL(), 'Ссылка на тир-лист скопирована'); return; }
      if (action === 'community-toggle') { TL.community = !TL.community; renderTierLists(); if (TL.community) renderCommunity(); return; }
      if (action === 'community-refresh') { renderCommunity(); return; }
      if (action === 'community-open-row') { communityOpenRow(id); return; }
      if (action === 'community-delete') { communityDelete(id); return; }
      if (action === 'share-published') { sharePublishedLink(id); return; }
      // settings modal actions
      if (action === 'tier-add') { if (TL.tiers.length < MAX_TIERS) { TL.tiers.push({ id: 't' + Date.now().toString(36) + TL.tiers.length, label: 'T' + (TL.tiers.length + 1), color: '#a78bfa', items: [] }); persist(); renderTierLists(); } var ov1 = document.querySelector('.tl-modal'); renderSettings(ov1); return; }
      if (action === 'tier-remove') { if (TL.tiers.length > 1) { var rid = tierId; var rem = TL.tiers.find(function (t) { return t.id === rid; }); if (rem) { rem.items.forEach(function (k) { }); rem.items = []; } TL.tiers = TL.tiers.filter(function (t) { return t.id !== rid; }); persist(); renderTierLists(); } var ov2 = document.querySelector('.tl-modal'); renderSettings(ov2); return; }
      if (action === 'settings-reset') { TL.tiers = cloneDefaults(); persist(); renderTierLists(); var ov3 = document.querySelector('.tl-modal'); renderSettings(ov3); return; }
      return;
    }
    // pool click-to-add
    if (TL.addTo) {
      var poolItem = target.closest('.tl-pool-item');
      if (poolItem) { var pk = poolItem.getAttribute('data-key') || ''; if (pk) placeKey(pk, TL.addTo); return; }
    }
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    var target = ev.target; if (!target || !target.closest) return;
    var poolItem = target.closest('.tl-pool-item');
    if (poolItem && TL.addTo) { ev.preventDefault(); var pk = poolItem.getAttribute('data-key') || ''; if (pk) placeKey(pk, TL.addTo); }
  });

  document.addEventListener('change', function (ev) {
    var el = ev.target; if (!el || !el.matches) return;
    if (el.matches('[data-tl-title]')) { var t = sanitizeTitle(el.value); TL.title = t; persist(); return; }
    if (el.matches('#tlRank')) { TL.rank = el.value || ''; renderPoolOnly(); return; }
    // settings fields
    var tlId = el.getAttribute('data-tl-tier-color'); if (tlId) { var tier1 = tierById(tlId); if (tier1) { tier1.color = sanitizeColor(el.value, tier1.color); persist(); renderTierLists(); } var ov = document.querySelector('.tl-modal'); renderSettings(ov); return; }
    var lbId = el.getAttribute('data-tl-tier-label'); if (lbId) { var tier2 = tierById(lbId); if (tier2) { tier2.label = sanitizeLabel(el.value, tier2.label); persist(); renderTierLists(); } var ov2 = document.querySelector('.tl-modal'); renderSettings(ov2); return; }
  });

  document.addEventListener('input', function (ev) {
    var el = ev.target; if (!el || !el.matches) return;
    if (el.matches('[data-tl-title]')) { TL.title = sanitizeTitle(el.value); persist(); return; }
    if (el.matches('#tlSearch')) { TL.query = el.value || ''; renderPoolOnly(); return; }
  });

  // ---------- drag & drop ----------
  var DRAG = null;
  document.addEventListener('dragstart', function (ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest('[draggable=true]') : null; if (!el) return;
    var k = el.getAttribute('data-key') || ''; if (!k) return;
    DRAG = { k: k, from: el.getAttribute('data-from') || '' };
    try { ev.dataTransfer.setData('text/plain', JSON.stringify(DRAG)); ev.dataTransfer.effectAllowed = 'move'; } catch (e) {}
    el.classList.add('tl-dragging');
  });
  document.addEventListener('dragend', function (ev) { var el = ev.target; if (el && el.classList) el.classList.remove('tl-dragging'); DRAG = null; });
  document.addEventListener('dragover', function (ev) { var drop = ev.target && ev.target.closest ? ev.target.closest('[data-drop],[data-drop-pool]') : null; if (drop) { ev.preventDefault(); drop.classList.add('tl-dragover'); } });
  document.addEventListener('dragleave', function (ev) { var drop = ev.target && ev.target.closest ? ev.target.closest('[data-drop],[data-drop-pool]') : null; if (drop) drop.classList.remove('tl-dragover'); });
  document.addEventListener('drop', function (ev) {
    var drop = ev.target && ev.target.closest ? ev.target.closest('[data-drop],[data-drop-pool]') : null; if (!drop) return;
    ev.preventDefault(); drop.classList.remove('tl-dragover');
    var payload = DRAG; if (!payload) { try { payload = JSON.parse(ev.dataTransfer.getData('text/plain') || 'null'); } catch (e) { payload = null; } }
    if (!payload || !payload.k) return;
    if (drop.hasAttribute('data-drop-pool')) { removeKey(payload.k); persist(); renderTierLists(); return; }
    var tierId = drop.getAttribute('data-tier'); if (!tierId) return;
    var insertBefore = ''; var overChip = ev.target && ev.target.closest ? ev.target.closest('.tl-chip') : null;
    if (overChip) { var ck = overChip.getAttribute('data-key') || ''; if (ck && ck !== payload.k) insertBefore = ck; }
    placeKey(payload.k, tierId, insertBefore);
  });

  // ---------- data + view ----------
  async function ensureData() {
    if (DATA) return;
    var r = await fetch('tierlists-data.json?v=' + VERSION); if (!r.ok) throw new Error('HTTP ' + r.status);
    DATA = await r.json(); ITEM_BY_KEY = {};
    (DATA.items || []).forEach(function (it) { ITEM_BY_KEY[keyOf(it)] = it; });
  }

  async function viewTierLists() {
    var body = document.getElementById('body'); if (!body) return;
    body.innerHTML = '<div class="tl-wrap"><div class="tl-empty">Загружаю данные тир-листов…</div></div>';
    try { await ensureData(); } catch (e) { body.innerHTML = '<div class="card err">Не удалось загрузить данные: ' + E(e.message) + '.</div>'; return; }
    if (!TL.loaded) { restore(); TL.loaded = true; }
    renderTierLists();
    await restoreFromURL();
    if (typeof window !== 'undefined' && window.location && new URLSearchParams(location.search).get('pub')) { /* communityOpenRow called */ }
  }

  window.viewTierLists = viewTierLists;
  window.renderTierLists = renderTierLists;
  window.TIERLIST_STATE = TL;
})();
