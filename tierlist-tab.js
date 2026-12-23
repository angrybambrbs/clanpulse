// ClanPulse · Конструктор тир-листов (клон STALZONE Wiki Tier List Maker + публикация в ClanPulse).
(function () {
  'use strict';

  var STORAGE = 'cp_tierlist_state_v1';
  var MAX_TIERS = 15;
  var MAX_ON_BOARD = 100;
  var VERSION = '22.97';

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

  var TL_TEMPLATES = [
    { id:'empty', name:'Пустой (S-F)', desc:'Чистый лист со стандартными тирами.', apply:function(){ TL.title='MY TIER LIST'; TL.tiers=cloneDefaults(); TL.addTo=''; } },
    { id:'weapons_demo', name:'Пример: оружие', desc:'Готовая раскладка, чтобы понять как работает конструктор. Можно переделать под себя.', apply:function(){
      TL.title='Оружие — пример'; TL.tiers=cloneDefaults();
      var map={S:['weapon|zz7y2','weapon|knm0v'],A:['weapon|vjr1n','weapon|7lrz3'],B:['weapon|S8kK0D62','weapon|zz7d2'],C:['weapon|7lrm3'],D:['weapon|wtNFFzkU']};
      TL.tiers.forEach(function(t){ t.items=(map[t.id]||[]).slice(); }); TL.cat='weapon'; TL.addTo='';
    } },
    { id:'meta5', name:'5 уровней (META)', desc:'Короткая шкала S/A/B/C/D без F — удобно для быстрых рейтингов.', apply:function(){
      TL.title='MY TIER LIST'; TL.tiers=[{id:'S',label:'S',color:'#ff7f7f',items:[]},{id:'A',label:'A',color:'#ffbf7f',items:[]},{id:'B',label:'B',color:'#ffdf7f',items:[]},{id:'C',label:'C',color:'#ffff7f',items:[]},{id:'D',label:'D',color:'#bfff7f',items:[]}]; TL.addTo='';
    } }
  ];

  var TL = {
    title: 'MY TIER LIST',
    tiers: [],          // [{id,label,color,items:[k,...]}]
    cat: 'weapon',
    query: '',
    rank: '',
    addTo: '',          // tier id for click-to-add
    community: false,
    communityRows: null,
    communityError: '',
    loaded: false
  };

  var DATA = null;      // {items:[...]}
  var ITEM_BY_KEY = {}; // 'cat|id' -> item

  function E(s) { return typeof window.esc === 'function' ? window.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function toast(msg, kind) { try { if (typeof window.toast === 'function') window.toast(msg, kind); } catch (e) {} }
  function num(v) { var n = Number(v); return Number.isFinite(n) ? n : 0; }
  function cloneDefaults() { return DEFAULT_TIERS.map(function (t) { return { id: t.id, label: t.label, color: t.color, items: [] }; }); }
  function keyOf(it) { return it.c + '|' + it.i; }
  function validKey(k) { return typeof k === 'string' && k.indexOf('|') > 0; }
  function tierById(id) { return TL.tiers.find(function (t) { return t.id === id; }) || null; }
  function placedKeys() { var s = {}; TL.tiers.forEach(function (t) { t.items.forEach(function (k) { s[k] = true; }); }); return s; }
  function onBoardCount() { var n = 0; TL.tiers.forEach(function (t) { n += t.items.length; }); return n; }
  function persist() { try { localStorage.setItem(STORAGE, JSON.stringify({ title: TL.title, tiers: TL.tiers })); } catch (e) {} }
  function sanitizeColor(c, fb) { return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? c : (fb || '#ff7f7f'); }
  function sanitizeLabel(s, fb) { var v = String(s == null ? '' : s).trim().slice(0, 12); return v || (fb || 'S'); }
  function sanitizeTitle(s) { return String(s == null ? '' : s).trim().slice(0, 60); }

  function sanitizeTiers(raw) {
    var out = []; var used = {};
    (Array.isArray(raw) ? raw : []).slice(0, MAX_TIERS).forEach(function (t, i) {
      if (!t || typeof t !== 'object') return;
      var id = String(t.id || ('t' + (i + 1))).slice(0, 32); if (used[id]) id = id + '_' + i; used[id] = true;
      var items = []; var seen = {};
      (Array.isArray(t.items) ? t.items : []).forEach(function (k) { if (validKey(k) && !seen[k] && items.length < MAX_ON_BOARD) { seen[k] = true; items.push(k); } });
      out.push({ id: id, label: sanitizeLabel(t.label, 'T' + (i + 1)), color: sanitizeColor(t.color, DEFAULT_TIERS[i % DEFAULT_TIERS.length].color), items: items });
    });
    return out.length ? out : cloneDefaults();
  }

  function snapshot() { return { version: 1, title: TL.title || 'MY TIER LIST', tiers: TL.tiers }; }

  function applySnapshot(obj, keepTitle) {
    if (!obj || typeof obj !== 'object') return false;
    var title = sanitizeTitle(obj.title || obj.name || '');
    if (title && !keepTitle) TL.title = title;
    var tiers = sanitizeTiers(obj.tiers || obj.rows || []);
    // удаляем глобально повторяющиеся ключи (Wiki не разрешает дубликаты на доске)
    var seen = {}; var board = 0;
    tiers.forEach(function (t) { var keep = []; t.items.forEach(function (k) { if (seen[k] || board >= MAX_ON_BOARD) return; seen[k] = true; board++; keep.push(k); }); t.items = keep; });
    TL.tiers = tiers; persist(); return true;
  }

  function restore() {
    TL.tiers = cloneDefaults();
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE) || 'null');
      if (saved && typeof saved === 'object') {
        var title = sanitizeTitle(saved.title); if (title) TL.title = title;
        if (saved.tiers) applySnapshot({ title: TL.title, tiers: saved.tiers }, true);
      }
    } catch (e) { /* ignore */ }
  }

  // ---------- share link ----------
  function b64urlEncode(str) {
    var bytes = new TextEncoder().encode(str); var bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(str) {
    var s = String(str).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var bin = atob(s); var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function shareURL() { return location.origin + location.pathname + '?tab=tierlists&tier=' + b64urlEncode(JSON.stringify(snapshot())); }

  function renderPoolOnly() {
    var pool = document.querySelector('.tl-pool'); if (!pool) { renderTierLists(); if (typeof wrapTiles === 'function') wrapTiles('tierlists'); return; }
    var s0 = document.getElementById('tlSearch'); var caret = s0 ? s0.selectionStart : null;
    pool.outerHTML = renderPool();
    var s = document.getElementById('tlSearch'); if (s) { s.focus(); if (caret !== null && caret !== undefined) { try { s.setSelectionRange(caret, caret); } catch (e) {} } }
  }

  // ---------- rendering ----------
  function icon(it, cls) {
    var name = it ? (it.n || it.i) : '';
    return '<span class="tl-icon' + (cls ? ' ' + cls : '') + '">' +
      (it && it.p ? '<img referrerpolicy="no-referrer" loading="lazy" src="' + E(it.p) + '" alt="" onerror="this.style.display=\'none\';var f=this.parentElement.querySelector(\'.tl-icon-fallback\');if(f)f.style.display=\'grid\'">' : '') +
      '<span class="tl-icon-fallback"' + (it && it.p ? ' style="display:none"' : '') + '>' + E((name || '?').slice(0, 1)) + '</span></span>';
  }

  function renderChip(k, tierId) {
    var it = ITEM_BY_KEY[k]; var name = it ? it.n : k.split('|').pop(); var title = it ? (it.n + (it.e ? ' · ' + it.e : '')) : k;
    return '<div class="tl-chip" draggable="true" data-key="' + E(k) + '" data-from="' + E(tierId || '') + '" title="' + E(title) + '" aria-label="' + E(name) + '">' +
      icon(it) +
      '<button type="button" class="tl-chip-x" data-tl-action="item-remove" data-key="' + E(k) + '" aria-label="Убрать" title="Убрать">×</button>' +
      '</div>';
  }

  function renderPoolItem(it, k) {
    return '<div class="tl-pool-item" draggable="true" data-key="' + E(k) + '" data-from="" title="' + E(it.n + (it.e ? ' · ' + it.e : '')) + '" aria-label="' + E(it.n) + '" role="button" tabindex="0">' +
      icon(it) + '<span class="tl-pool-name">' + E(it.n) + '</span></div>';
  }

  function renderTier(t) {
    var inner = t.items.map(function (k) { return renderChip(k, t.id); }).join('');
    return '<div class="tl-tier" data-tier="' + E(t.id) + '">' +
      '<div class="tl-tier-label" style="background:' + E(t.color) + '"><span>' + E(t.label) + '</span></div>' +
      '<div class="tl-tier-items" data-drop="tier" data-tier="' + E(t.id) + '">' + inner + (inner ? '' : '<span class="tl-drop-hint">Перетащите сюда</span>') + '</div>' +
      '</div>';
  }

  function availableItems() {
    var placed = placedKeys(); var q = (TL.query || '').trim().toLowerCase();
    var items = DATA && Array.isArray(DATA.items) ? DATA.items : [];
    return items.filter(function (it) {
      if (!it || typeof it !== 'object') return false;
      if (it.g !== TL.cat) return false;
      var k = keyOf(it); if (placed[k]) return false;
      if (TL.rank && it.r !== TL.rank) return false;
      if (q) { var hay = ((it.n || '') + ' ' + (it.e || '') + ' ' + (it.i || '')).toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      return true;
    });
  }

  function renderPool() {
    var avail = availableItems();
    var poolHTML = avail.map(function (it) { return renderPoolItem(it, keyOf(it)); }).join('');
    var dataItems = DATA && Array.isArray(DATA.items) ? DATA.items : [];
    var poolCount = dataItems.filter(function (it) { return it && it.g === TL.cat; }).length;
    return '<section class="tl-pool" data-drop-pool="1">' +
      '<div class="tl-pool-head"><h3>Доступно</h3>' +
        '<span class="tl-count"><span id="tlAvail">' + avail.length + '</span> · на доске <span id="tlOnBoard">' + onBoardCount() + '</span>/' + MAX_ON_BOARD + '</span></div>' +
      '<div class="tl-categories">' + CATEGORIES.map(function (c) {
        var n = dataItems.filter(function (it) { return it && it.g === c.key; }).length;
        return '<button type="button" class="tl-cat' + (TL.cat === c.key ? ' on' : '') + '" data-tl-action="cat" data-value="' + c.key + '">' + E(c.label) + ' <small>' + n + '</small></button>';
      }).join('') + '</div>' +
      '<div class="tl-filters">' +
        '<input type="search" id="tlSearch" placeholder="Поиск по названию…" value="' + E(TL.query) + '" aria-label="Поиск">' +
        '<select id="tlRank" aria-label="Фильтр по рангу">' + RANKS.map(function (r) { return '<option value="' + r[0] + '"' + (TL.rank === r[0] ? ' selected' : '') + '>' + E(r[1]) + '</option>'; }).join('') + '</select>' +
      '</div>' +
      (TL.cat === 'backpacks' ? '<div class="tl-pool-note">В STALZONE Wiki в этой категории всего 3 предмета. Уже размещённые предметы исчезают из доступных.</div>' : '') +
      '<div class="tl-pool-grid">' + (poolHTML || '<div class="tl-empty">' + (poolCount ? 'Нет предметов. Измените поиск или фильтр.' : 'Нет данных.') + '</div>') + '</div>' +
      '</section>';
  }

  function renderSettings(ov) {
    if (!ov) return;
    var rows = TL.tiers.map(function (t, i) {
      return '<div class="tl-set-row" data-tl-tier="' + E(t.id) + '">' +
        '<input type="color" value="' + E(t.color) + '" data-tl-tier-color="' + E(t.id) + '" aria-label="Цвет тира">' +
        '<input type="text" maxlength="12" value="' + E(t.label) + '" placeholder="' + E('T' + (i + 1)) + '" data-tl-tier-label="' + E(t.id) + '" aria-label="Название тира">' +
        '<button type="button" class="tl-x" data-tl-action="tier-remove" data-tl-tier="' + E(t.id) + '" aria-label="Удалить тир"' + (TL.tiers.length <= 1 ? ' disabled' : '') + '>×</button>' +
        '</div>';
    }).join('');
    ov.innerHTML = '<div class="tac-dlg-box tl-dlg" style="text-align:left">' +
      '<button class="ttk-close" type="button" data-tl-action="settings-close" aria-label="Закрыть">×</button>' +
      '<h2>Настройки тиров</h2>' +
      '<p class="tl-dlg-sub">Настройте названия и цвета для каждого уровня тир-листа.</p>' +
      '<div class="tl-set-list">' + rows + '</div>' +
      '<div class="tl-dlg-actions">' +
        '<button type="button" class="ghost" data-tl-action="tier-add"' + (TL.tiers.length >= MAX_TIERS ? ' disabled' : '') + '>Добавить тир (' + TL.tiers.length + ' / ' + MAX_TIERS + ')</button>' +
        '<button type="button" class="ghost" data-tl-action="settings-reset">Сбросить</button>' +
        '<button type="button" class="ghost" data-tl-action="settings-close">Закрыть</button>' +
      '</div></div>';
  }

  function openSettings() { var ov = (typeof window.modal === 'function') ? window.modal('') : null; if (ov) { ov.classList.add('tl-modal'); renderSettings(ov); ov._tlSettings = true; } }

  function renderTemplates(ov) {
    if (!ov) return;
    ov.innerHTML = '<div class="tac-dlg-box tl-dlg" style="text-align:left">' +
      '<button class="ttk-close" type="button" data-tl-action="settings-close" aria-label="Закрыть">×</button>' +
      '<h2>Шаблоны тир-листа</h2>' +
      '<p class="tl-dlg-sub">Быстрый старт: выберите шаблон. Текущая раскладка будет заменена.</p>' +
      '<div class="tl-set-list">' + TL_TEMPLATES.map(function(t){
        return '<div class="tl-set-row" style="align-items:flex-start;gap:10px"><div style="flex:1;min-width:0"><b style="display:block">' + E(t.name) + '</b><span class="mut" style="font-size:12px">' + E(t.desc) + '</span></div><button type="button" class="ghost" data-tl-action="template-apply" data-template="' + E(t.id) + '">Применить</button></div>';
      }).join('') + '</div>' +
      '<div class="tl-dlg-actions"><button type="button" class="ghost" data-tl-action="settings-close">Закрыть</button></div></div>';
  }
  function openTemplates() { var ov = (typeof window.modal === 'function') ? window.modal('') : null; if (ov) { ov.classList.add('tl-modal'); renderTemplates(ov); } }
  function applyTemplate(id) {
    var t = TL_TEMPLATES.find(function(x){ return x.id === id; });
    if (!t) return;
    if (!window.confirm('Применить шаблон «' + t.name + '»? Текущая раскладка будет заменена.')) return;
    t.apply();
    persist();
    if (window.closeModal) window.closeModal();
    renderTierLists();
    toast('Шаблон применён');
  }

  function renderCommunityHTML() {
    if (!TL.community) return '';
    var rows = TL.communityRows;
    var body;
    if (TL.communityError) body = '<div class="tl-empty tl-err">' + E(TL.communityError) + '</div>';
    else if (rows === null) body = '<div class="tl-empty">Загружаю опубликованные тир-листы…</div>';
    else {
      var safeRows = (Array.isArray(rows) ? rows : []).filter(function (row) { return row && typeof row === 'object' && !Array.isArray(row); });
      if (!safeRows.length) body = '<div class="tl-empty">Пока никто ничего не опубликовал. Соберите свой тир-лист (можно начать с «Шаблонов») и нажмите «Опубликовать».</div>';
      else body = safeRows.map(function (row) {
        var snap = row.data && typeof row.data === 'object' && !Array.isArray(row.data) ? row.data : {};
        var rawTiers = Array.isArray(snap.tiers) ? snap.tiers : [];
        var tiers = rawTiers.filter(function (t) { return t && typeof t === 'object'; }).slice(0, 15).map(function (t) {
          return { label: typeof t.label === 'string' ? t.label : '', color: sanitizeColor(t.color), items: Array.isArray(t.items) ? t.items : [] };
        });
        var count = 0; rawTiers.forEach(function (t) { if (t && typeof t === 'object' && Array.isArray(t.items)) count += t.items.length; });
        var mine = currentUserId() === row.user_id;
        var date = ''; try { date = row.created_at ? new Date(row.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; } catch (e) {}
        var id = row.id || '';
        return '<article class="tl-pub">' +
          '<div class="tl-pub-head"><b>' + E(row.title || 'Без названия') + '</b><small>' + E(row.author_name || 'Игрок') + (date ? ' · ' + E(date) : '') + '</small></div>' +
          '<div class="tl-pub-tiers">' + tiers.slice(0, 12).map(function (t) { return '<span class="tl-pub-tier" style="background:' + E(sanitizeColor(t.color)) + '" title="' + E(t.label || '') + '">' + E((t.label || '').slice(0, 4)) + '</span>'; }).join('') + '</div>' +
          '<div class="tl-pub-meta">' + count + ' предметов · ' + rawTiers.filter(function (t) { return t && typeof t === 'object'; }).length + ' тиров</div>' +
          '<div class="tl-pub-actions"><button type="button" class="ghost" data-tl-action="community-open-row" data-id="' + E(id) + '">Открыть</button>' +
            '<button type="button" class="ghost" data-tl-action="share-published" data-id="' + E(id) + '">Копировать ссылку</button>' +
            (mine ? '<button type="button" class="ghost tl-danger" data-tl-action="community-delete" data-id="' + E(id) + '">Удалить</button>' : '') +
          '</div></article>';
      }).join('');
    }
    return '<section class="tl-community"><div class="tl-section-head"><h3>Список тир-листов</h3><button type="button" class="ghost" data-tl-action="community-refresh">Обновить</button></div>' + body + '</section>';
  }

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
          '<button type="button" class="ghost" data-tl-action="templates-open">Шаблоны</button>' +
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
          '<div class="tl-hint">Быстрый старт: нажмите <b>Шаблоны</b>. Дальше — выберите категорию справа, перетащите предмет в тир <b>или</b> нажмите тир выше, затем предмет. Порядок и перенос — перетаскиванием; убрать — ×.</div></section>' +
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
      if (action === 'templates-open') { openTemplates(); return; }
      if (action === 'template-apply') { var tid = btn.getAttribute('data-template') || ''; applyTemplate(tid); return; }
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
