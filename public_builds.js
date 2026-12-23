// Сборки сообщества: публикация из калькулятора, лента, лайки, открытие в калькуляторе.
// Отдельный файл подключается до основного скрипта и использует глобалы ClanPulse (sb, user, modal, ...).
let pendingCalcBuild = null;
let buildsRows = [];
let myLikedBuilds = new Set();
let buildsSort = 'new';
let buildsQuery = (typeof window!=='undefined' && window.buildsQuery) ? window.buildsQuery : '';
let buildsContainer = 'all';

const buildsEsc = s => (typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
const buildsRank = c => (typeof calcRankColor === 'function' ? calcRankColor(c) : '#9ca3af');
const buildsQColor = q => (typeof calcQColor === 'function' ? calcQColor(q) : '#9ca3af');
const buildsFmtDate = t => { try { return t ? new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; } catch (e) { return ''; } };
const buildsHeart = on => `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-4.3-9.5-8.5C.7 9.4 2.4 6 6 6c2 0 3.4 1.2 4 2.4C10.6 7.2 12 6 14 6c3.6 0 5.3 3.4 3.5 6.5C19 16.7 12 21 12 21Z"/></svg>`;
const buildsEye = `<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`;

async function buildsEnsureCalc() {
  if (CALC_DATA) return true;
  const r = await fetch('calc-data.json');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  CALC_DATA = await r.json();
  if (typeof calcLoadSave === 'function') calcLoadSave();
  return true;
}
function calcBuildHasContent(b) {
  if (!b) return false;
  return !!(b.container || b.armor || (b.artifacts || []).some(Boolean) || (b.boosts || []).length);
}
function buildStatName(s) { return (s && s.name && (s.name.ru || s.name.en)) || (s && s.key) || ''; }
function buildStatVal(s) { return String((s && s.formattedValue && (s.formattedValue.ru || s.formattedValue.en)) || (s && s.value) || ''); }
function buildSnapshot(b) {
  const slots = typeof calcSlots === 'function' ? calcSlots(b) : 6;
  const stats = (typeof calcBuildStats === 'function' ? calcBuildStats(b) : [])
    .filter(s => Math.abs(Number(s.value) || 0) > 0.001)
    .sort((a, b2) => (b2.isHighlighted ? 1 : 0) - (a.isHighlighted ? 1 : 0));
  const statList = stats.slice(0, 12).map(s => ({ key: s.key, name: buildStatName(s), value: buildStatVal(s), positive: !!s.isPositive, neutral: !!s.isNeutral, highlighted: !!s.isHighlighted }));
  return {
    container: b.container ? { id: b.container.id, name: calcName(b.container), icon: b.container.iconURL || '', color: b.container.color, slots, protection: b.container.protection || 0, efficiency: b.container.efficiency || 0 } : null,
    armor: b.armor ? { id: b.armor.id, name: calcName(b.armor), icon: b.armor.iconURL || '', color: b.armor.color, level: b.armorLevel || 0 } : null,
    artifacts: (b.artifacts || []).slice(0, slots).map(a => a ? ({ id: a.id, name: calcName(a), icon: a.iconURL || '', color: a.qualityClass, qualityClass: a.qualityClass, quality: a.quality || 100, level: a.level || 0 }) : null),
    boosts: (b.boosts || []).length,
    stats: statList,
    cardStats: statList.slice(0, 4)
  };
}
function buildArtifactIcons(snap, max) {
  const arts = (snap.artifacts || []).filter(Boolean).slice(0, max || 6);
  if (!arts.length) return '<span class="mut" style="font-size:11px">без артефактов</span>';
  return arts.map(a => `<span class="build-art" title="${buildsEsc(a.name)} · ${a.quality}% · +${a.level || 0}" style="border-color:${buildsQColor(a.qualityClass)}55">${a.icon ? `<img referrerpolicy="no-referrer" src="${buildsEsc(a.icon)}" alt="" loading="lazy">` : ''}</span>`).join('');
}
function buildGearRow(snap) {
  const c = snap.container, a = snap.armor;
  return `<div class="build-gear">
    <span class="build-gear-item" title="${buildsEsc(c ? c.name : 'Контейнер не выбран')}" style="color:${buildsRank(c && c.color)}">${c && c.icon ? `<img referrerpolicy="no-referrer" src="${buildsEsc(c.icon)}" alt="" loading="lazy">` : ''}<span>${buildsEsc(c ? c.name : 'Без контейнера')}</span></span>
    <span class="build-gear-item" title="${buildsEsc(a ? a.name : 'Броня не выбрана')}" style="color:${buildsRank(a && a.color)}">${a && a.icon ? `<img referrerpolicy="no-referrer" src="${buildsEsc(a.icon)}" alt="" loading="lazy">` : ''}<span>${buildsEsc(a ? a.name + ' +' + (a.level || 0) : 'Без брони')}</span></span>
  </div>`;
}
function buildCardStats(row) {
  const snap = row.snapshot || {};
  const list = snap.cardStats || snap.stats || [];
  if (!list.length) return '<p class="mut" style="font-size:11px;margin:0">Статы будут показаны в калькуляторе.</p>';
  return `<div class="build-stats">${list.slice(0, 4).map(s => `<div class="build-stat ${s.positive ? 'pos' : s.neutral ? '' : 'neg'}"><span>${buildsEsc(s.name)}</span><b>${buildsEsc(s.value)}</b></div>`).join('')}</div>`;
}
function buildCard(row) {
  const snap = row.snapshot || {};
  const liked = myLikedBuilds.has(row.id);
  const mine = !!(user && row.user_id === user.id);
  const author = row.author_name || 'Игрок';
  return `<article class="build-card" data-build-id="${buildsEsc(row.id)}" tabindex="0" role="button" aria-label="Открыть сборку ${buildsEsc(row.title)}">
    <div class="build-card-head">
      <span class="build-author">${row.author_avatar ? `<img class="build-ava" referrerpolicy="no-referrer" src="${buildsEsc(row.author_avatar)}" alt="">` : `<span class="build-ava ph">${buildsEsc(author.slice(0, 1).toUpperCase())}</span>`}<span class="build-author-name"><b>${buildsEsc(author)}</b><small>${buildsFmtDate(row.created_at)}${row.updated_at && row.updated_at !== row.created_at ? ' · изм.' : ''}</small></span></span>
      ${mine ? `<span class="build-card-actions"><button class="ghost" data-build-edit="${buildsEsc(row.id)}" title="Редактировать">✎</button><button class="ghost" data-build-del="${buildsEsc(row.id)}" title="Удалить">×</button></span>` : ''}
    </div>
    <h3 class="build-title">${buildsEsc(row.title)}</h3>
    ${row.description ? `<p class="build-desc">${buildsEsc(row.description)}</p>` : ''}
    ${buildGearRow(snap)}
    <div class="build-arts">${buildArtifactIcons(snap)}</div>
    ${buildCardStats(row)}
    <div class="build-card-foot">
      <button class="build-like ${liked ? 'on' : ''}" data-build-like="${buildsEsc(row.id)}" title="${liked ? 'Убрать лайк' : 'Поставить лайк'}" aria-pressed="${liked}">${buildsHeart(liked)}<span>${row.likes || 0}</span></button>
      <span class="build-views">${buildsEye}<span>${row.views || 0}</span></span>
      ${snap.boosts ? `<span class="build-chip">+${snap.boosts} усил.</span>` : ''}
      <button class="ghost build-open" data-build-open="${buildsEsc(row.id)}">Открыть</button>
    </div>
  </article>`;
}
function buildsRowMatches(row, q) {
  if (!q) return true;
  const snap = row.snapshot || {};
  const hay = [row.title, row.description, row.author_name,
    snap.container && snap.container.name, snap.armor && snap.armor.name,
    ...(snap.artifacts || []).map(a => a.name),
    ...(snap.stats || []).map(s => s.name + ' ' + s.value)].filter(Boolean).join(' ').toLowerCase();
  return hay.includes(q);
}
function renderBuildsGrid() {
  const grid = document.getElementById('builds_grid');
  const count = document.getElementById('builds_count');
  if (!grid) return;
  const q = (document.getElementById('build_search') ? document.getElementById('build_search').value : buildsQuery).trim().toLowerCase();
  buildsQuery = q;
  let rows = buildsRows.filter(r => buildsRowMatches(r, q));
  if (buildsContainer !== 'all') rows = rows.filter(r => (((r.snapshot || {}).container || {}).name) === buildsContainer);
  rows = rows.slice().sort((a, b) => {
    if (buildsSort === 'likes') return (b.likes || 0) - (a.likes || 0) || new Date(b.created_at) - new Date(a.created_at);
    if (buildsSort === 'views') return (b.views || 0) - (a.views || 0) || new Date(b.created_at) - new Date(a.created_at);
    return new Date(b.created_at) - new Date(a.created_at);
  });
  grid.innerHTML = rows.length ? rows.map(buildCard).join('') : `<div class="builds-empty"><b>Сборок не найдено</b><span>${buildsRows.length ? 'Измените поиск или фильтр.' : 'Пока никто не опубликовал сборку. Опубликуй свою первой!'}</span>${buildsRows.length ? '' : '<button class="ghost" data-build-publish>+ Опубликовать сборку</button>'}</div>`;
  if (count) count.textContent = rows.length + ' из ' + buildsRows.length;
  bindBuildCardEvents(grid);
  const emptyPublish = grid.querySelector('[data-build-publish]');
  if (emptyPublish) emptyPublish.onclick = () => openPublishBuild();
}
function bindBuildCardEvents(root) {
  root.querySelectorAll('[data-build-id]').forEach(card => {
    card.onclick = e => { if (e.target.closest('button')) return; openBuildDetail(buildsRows.find(x => x.id === card.dataset.buildId)); };
    card.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('button')) { e.preventDefault(); openBuildDetail(buildsRows.find(x => x.id === card.dataset.buildId)); } };
  });
  root.querySelectorAll('[data-build-open]').forEach(b => b.onclick = e => { e.stopPropagation(); openBuildInCalc(buildsRows.find(x => x.id === b.dataset.buildOpen)); });
  root.querySelectorAll('[data-build-like]').forEach(b => b.onclick = e => { e.stopPropagation(); toggleBuildLike(b.dataset.buildLike); });
  root.querySelectorAll('[data-build-edit]').forEach(b => b.onclick = e => { e.stopPropagation(); openEditBuild(buildsRows.find(x => x.id === b.dataset.buildEdit)); });
  root.querySelectorAll('[data-build-del]').forEach(b => b.onclick = e => { e.stopPropagation(); deleteBuild(buildsRows.find(x => x.id === b.dataset.buildDel)); });
}
function renderBuildsShell() {
  const body = document.getElementById('body');
  if (!body) return;
  const containers = [...new Set(buildsRows.map(r => (((r.snapshot || {}).container || {}).name)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  body.innerHTML = `<div class="builds-wrap">
    <div class="builds-hero">
      <div><span class="builds-kicker">СООБЩЕСТВО · STALZONE</span><h2>Сборки сообщества</h2><p>Готовые сборки игроков: контейнер, артефакты, броня и итоговые характеристики. Понравившуюся можно открыть в калькуляторе.</p></div>
      <button data-build-publish>+ Опубликовать сборку</button>
    </div>
    <div class="builds-toolbar">
      <input id="build_search" type="search" placeholder="Поиск по названию, автору или снаряжению" value="${buildsEsc(buildsQuery)}" aria-label="Поиск сборок">
      <select id="build_container" aria-label="Фильтр по контейнеру"><option value="all">Все контейнеры</option>${containers.map(c => `<option value="${buildsEsc(c)}" ${buildsContainer === c ? 'selected' : ''}>${buildsEsc(c)}</option>`).join('')}</select>
      <div class="builds-sort" role="group" aria-label="Сортировка">
        <button class="${buildsSort === 'new' ? 'on' : ''}" data-sort="new">Новые</button>
        <button class="${buildsSort === 'likes' ? 'on' : ''}" data-sort="likes">Популярные</button>
        <button class="${buildsSort === 'views' ? 'on' : ''}" data-sort="views">Просмотры</button>
      </div>
      <span class="builds-count" id="builds_count"></span>
    </div>
    <div class="builds-grid" id="builds_grid"></div>
  </div>`;
  body.querySelectorAll('[data-build-publish]').forEach(b => b.onclick = () => openPublishBuild());
  if (typeof window!=='undefined' && window.buildsQuery) { buildsQuery = window.buildsQuery; window.buildsQuery=''; } const search = body.querySelector('#build_search');
  if (search) search.oninput = renderBuildsGrid;
  const sel = body.querySelector('#build_container');
  if (sel) sel.onchange = () => { buildsContainer = sel.value; renderBuildsGrid(); };
  body.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { buildsSort = b.dataset.sort; body.querySelectorAll('[data-sort]').forEach(x => x.classList.toggle('on', x === b)); renderBuildsGrid(); });
  renderBuildsGrid();
}
async function viewBuilds() {
  const body = document.getElementById('body');
  if (!body) return;
  body.innerHTML = '<div class="builds-wrap"><div class="card"><div class="mp-loading">Загружаю сборки…</div></div></div>';
  let rows = [], liked = new Set(), error = null;
  try {
    const [bq, lq] = await Promise.all([
      sb.from('public_builds').select('*').order('created_at', { ascending: false }).limit(200),
      sb.from('public_build_likes').select('build_id').eq('user_id', user.id)
    ]);
    if (bq.error) throw bq.error;
    if (lq.error) throw lq.error;
    rows = bq.data || [];
    for (const l of (lq.data || [])) liked.add(l.build_id);
  } catch (e) { error = e; }
  if (typeof tab === 'string' && tab !== 'builds') return;
  if (error) { body.innerHTML = `<div class="builds-wrap">${(typeof failBox === 'function' ? failBox(error.message || String(error)) : '<div class="card err">' + buildsEsc(error.message || error) + '</div>')}</div>`; return; }
  buildsRows = rows;
  myLikedBuilds = liked;
  renderBuildsShell();
  if (typeof wrapTiles === 'function') wrapTiles('builds');
  const buildParam = new URLSearchParams(location.search).get('build');
  if (buildParam) { const row = rows.find(x => x.id === buildParam); if (row) openBuildDetail(row); }
}
function buildPreviewHtml(snap) {
  if (!snap) return '';
  return `<div class="build-preview">${buildGearRow(snap)}<div class="build-arts">${buildArtifactIcons(snap)}</div>${snap.cardStats ? `<div class="build-stats">${snap.cardStats.slice(0, 4).map(s => `<div class="build-stat ${s.positive ? 'pos' : ''}"><span>${buildsEsc(s.name)}</span><b>${buildsEsc(s.value)}</b></div>`).join('')}</div>` : ''}</div>`;
}
async function openPublishBuild(preselect) {
  try { await buildsEnsureCalc(); } catch (e) { toast('Не удалось загрузить данные калькулятора: ' + (e.message || e), 'err'); return; }
  const local = (calcState.builds || []).filter(calcBuildHasContent);
  if (!local.length) {
    const ov = modal(`<div class="tac-dlg-box build-modal" style="text-align:left"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px"><h3 style="margin:0">Опубликовать сборку</h3><button class="ghost" data-close style="padding:4px 9px">×</button></div><p class="mut">Сначала соберите снаряжение в калькуляторе: выберите контейнер, артефакты или броню.</p><div class="tac-dlg-act"><button data-go-calc>Перейти в калькулятор</button></div></div>`);
    ov.querySelector('[data-close]').onclick = closeModal;
    ov.querySelector('[data-go-calc]').onclick = () => { closeModal(); tab = 'calc'; if (typeof saveTab === 'function') saveTab(); render(); };
    return;
  }
  let selIdx = 0;
  if (preselect) { const i = calcState.builds.indexOf(preselect); if (i >= 0) { const k = local.indexOf(preselect); selIdx = k >= 0 ? k : 0; } }
  const options = local.map((b, i) => `<option value="${i}" ${i === selIdx ? 'selected' : ''}>${buildsEsc(b.name || 'Сборка ' + (i + 1))}${b.container ? ' · ' + buildsEsc(calcName(b.container)) : ''}</option>`).join('');
  const ov = modal(`<div class="tac-dlg-box build-modal" style="text-align:left">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 18px;border-bottom:1px solid var(--bd)"><div><small style="display:block;font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--mut)">Публикация</small><h3 style="margin:0">Опубликовать сборку</h3></div><button class="ghost" data-close style="padding:4px 9px">×</button></div>
    <div class="build-modal-body">
      <label class="build-fld">Какая сборка<select id="build_pick">${options}</select></label>
      <label class="build-fld">Название<input id="build_title" type="text" maxlength="60" placeholder="Например: Тихий Легионер на метели"></label>
      <label class="build-fld">Описание<textarea id="build_desc" maxlength="500" placeholder="Для какой задачи, на каких картах, что важно помнить..."></textarea></label>
      <div id="build_preview"></div>
      <p class="mut" style="font-size:11px;margin:10px 0 0">Сборка сохранится со снимком иконок и характеристик. Открыть её потом можно в калькуляторе. Автор: ${buildsEsc((typeof cpAccountName === 'function' ? cpAccountName(user) : (user && user.email)) || 'вы')}.</p>
    </div>
    <div class="tac-dlg-act" style="padding:12px 18px;border-top:1px solid var(--bd);margin:0"><button class="ghost" data-close>Отмена</button><button data-publish>Опубликовать</button></div>
  </div>`);
  ov.querySelectorAll('[data-close]').forEach(b => b.onclick = closeModal);
  const pick = ov.querySelector('#build_pick'), title = ov.querySelector('#build_title'), preview = ov.querySelector('#build_preview');
  let titleTouched = false; title.oninput = () => { titleTouched = true; };
  const sync = () => { const b = local[Number(pick.value) || 0]; title.placeholder = b.name || 'Сборка'; if (!titleTouched) title.value = b.name || ''; preview.innerHTML = buildPreviewHtml(buildSnapshot(b)); };
  pick.onchange = sync; sync();
  ov.querySelector('[data-publish]').onclick = async () => { await publishBuild(ov, local[Number(pick.value) || 0]); };
}
async function publishBuild(ov, b) {
  let btn = null;
  try {
    const titleEl = ov && ov.querySelector('#build_title');
    const descriptionEl = ov && ov.querySelector('#build_desc');
    const title = String((titleEl && titleEl.value) || '').trim();
    const description = String((descriptionEl && descriptionEl.value) || '').trim();
    if (title.length < 2) return toast('Название сборки — от 2 символов', 'err');
    if (title.length > 60) return toast('Название сборки — до 60 символов', 'err');
    if (description.length > 500) return toast('Описание сборки — до 500 символов', 'err');
    if (!user || !user.id) return toast('Нужно войти в аккаунт', 'err');
    btn = ov && ov.querySelector('[data-publish]'); if (btn) btn.disabled = true;
    const snapshot = buildSnapshot(b);
    const row = {
      user_id: user.id,
      author_name: (typeof cpAccountName === 'function' ? cpAccountName(user) : (user.email || 'Игрок')) || 'Игрок',
      author_avatar: (typeof cpAccountAvatar === 'function' ? cpAccountAvatar(user) : null) || null,
      title, description: description || null,
      build: calcExportBuild(b), snapshot
    };
    const { error } = await sb.from('public_builds').insert(row);
    if (error) throw error;
    closeModal(); toast('Сборка опубликована'); if (tab === 'builds') await viewBuilds();
  } catch (e) { toast('Не удалось опубликовать: ' + (e && e.message || e), 'err'); }
  finally { if (btn) btn.disabled = false; }
}
function openEditBuild(row) {
  if (!row || !user || row.user_id !== user.id) return;
  const ov = modal(`<div class="tac-dlg-box build-modal" style="text-align:left"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px"><h3 style="margin:0">Редактировать сборку</h3><button class="ghost" data-close style="padding:4px 9px">×</button></div>
    <label class="build-fld">Название<input id="edit_title" type="text" maxlength="60" value="${buildsEsc(row.title)}"></label>
    <label class="build-fld">Описание<textarea id="edit_desc" maxlength="500">${buildsEsc(row.description || '')}</textarea></label>
    <p class="mut" style="font-size:11px">Снаряжение и статы не меняются — чтобы обновить их, удалите сборку и опубликуйте заново.</p>
    <div class="tac-dlg-act"><button class="ghost" data-close>Отмена</button><button data-save>Сохранить</button></div></div>`);
  ov.querySelectorAll('[data-close]').forEach(b => b.onclick = closeModal);
  const saveBtn = ov.querySelector('[data-save]');
  if (!saveBtn) return;
  saveBtn.onclick = async () => {
    try {
      const titleEl = ov.querySelector('#edit_title');
      const descriptionEl = ov.querySelector('#edit_desc');
      const title = String((titleEl && titleEl.value) || '').trim();
      const description = String((descriptionEl && descriptionEl.value) || '').trim();
      if (title.length < 2) return toast('Название сборки — от 2 символов', 'err');
      if (title.length > 60) return toast('Название сборки — до 60 символов', 'err');
      if (description.length > 500) return toast('Описание сборки — до 500 символов', 'err');
      const { error } = await sb.from('public_builds').update({ title, description: description || null }).eq('id', row.id);
      if (error) throw error;
      closeModal(); toast('Сохранено'); await viewBuilds();
    } catch (e) { toast('Не удалось сохранить: ' + (e && e.message || e), 'err'); }
  };
}
async function deleteBuild(row) {
  if (!row || !user || row.user_id !== user.id) return;
  if (!window.confirm('Удалить сборку «' + (row.title || '') + '»?')) return;
  try {
    const { error } = await sb.from('public_builds').delete().eq('id', row.id);
    if (error) throw error;
    toast('Сборка удалена'); await viewBuilds();
  } catch (e) { toast('Не удалось удалить: ' + (e && e.message || e), 'err'); }
}
async function toggleBuildLike(id) {
  try {
    const { data, error } = await sb.rpc('toggle_build_like', { p_build_id: id });
    if (error) throw error;
    const row = buildsRows.find(x => x.id === id);
    if (row) row.likes = data || 0;
    if (myLikedBuilds.has(id)) myLikedBuilds.delete(id); else myLikedBuilds.add(id);
    renderBuildsGrid();
  } catch (e) { toast('Не удалось изменить лайк: ' + (e.message || e), 'err'); }
}
async function openBuildDetail(row) {
  if (!row) return;
  const snap = row.snapshot || {};
  const liked = myLikedBuilds.has(row.id);
  const mine = !!(user && row.user_id === user.id);
  try { sb.rpc('increment_build_view', { p_build_id: row.id }).then(() => { row.views = (row.views || 0) + 1; }).catch(() => {}); } catch (e) {}
  const ov = modal(`<div class="tac-dlg-box build-modal" style="text-align:left">
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:15px 18px;border-bottom:1px solid var(--bd)">
      <div style="min-width:0"><span class="build-author">${row.author_avatar ? `<img class="build-ava" referrerpolicy="no-referrer" src="${buildsEsc(row.author_avatar)}" alt="">` : ''}<span class="build-author-name"><b>${buildsEsc(row.author_name || 'Игрок')}</b><small>${buildsFmtDate(row.created_at)}</small></span></span><h3 style="margin:8px 0 0">${buildsEsc(row.title)}</h3></div>
      <button class="ghost" data-close style="padding:4px 9px">×</button></div>
    <div class="build-modal-body">
      ${row.description ? `<p class="build-desc">${buildsEsc(row.description)}</p>` : ''}
      ${buildGearRow(snap)}
      <div class="build-arts" style="margin-top:8px">${buildArtifactIcons(snap, 6)}</div>
      <h4 class="build-sub">Итоговые свойства</h4>
      <div class="build-stats build-stats-wide">${(snap.stats || []).length ? snap.stats.map(s => `<div class="build-stat ${s.positive ? 'pos' : s.neutral ? '' : 'neg'}"><span>${buildsEsc(s.name)}</span><b>${buildsEsc(s.value)}</b></div>`).join('') : '<p class="mut">Нет данных.</p>'}</div>
      ${snap.boosts ? `<p class="mut" style="font-size:11px;margin:10px 0 0">Учтено усилений: ${snap.boosts}. Полный состав — в калькуляторе.</p>` : ''}
    </div>
    <div class="tac-dlg-act" style="padding:12px 18px;border-top:1px solid var(--bd);margin:0;justify-content:flex-start">
      <button class="build-like ${liked ? 'on' : ''}" data-detail-like="${buildsEsc(row.id)}">${buildsHeart(liked)}<span>${row.likes || 0}</span></button>
      <span class="build-views">${buildsEye}<span>${row.views || 0}</span></span>
      ${mine ? `<button class="ghost" data-detail-edit>Редактировать</button><button class="ghost" data-detail-del>Удалить</button>` : ''}
      <button class="ghost" data-detail-share>Ссылка</button>
      <button data-open-calc style="margin-left:auto">Открыть в калькуляторе</button></div></div>`);
  ov.querySelector('[data-close]').onclick = closeModal;
  ov.querySelector('[data-open-calc]').onclick = () => openBuildInCalc(row);
  ov.querySelector('[data-detail-share]').onclick = async () => { const url = buildShareUrl(row); try { await navigator.clipboard.writeText(url); toast('Ссылка на сборку скопирована'); } catch (e) { window.prompt('Скопируйте ссылку', url); } };
  ov.querySelector('[data-detail-like]').onclick = async () => { await toggleBuildLike(row.id); closeModal(); };
  if (mine) { ov.querySelector('[data-detail-edit]').onclick = () => { closeModal(); openEditBuild(row); }; ov.querySelector('[data-detail-del]').onclick = () => { closeModal(); deleteBuild(row); }; }
}
function buildShareUrl(row) { return location.origin + location.pathname + '?tab=builds&build=' + encodeURIComponent(row.id); }
async function openBuildInCalc(row) {
  if (!row || !row.build) return;
  closeModal();
  pendingCalcBuild = row.build;
  tab = 'calc';
  if (typeof saveTab === 'function') saveTab();
  render();
}
