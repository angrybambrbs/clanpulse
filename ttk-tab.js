// ClanPulse TTK: full STALZONE Wiki-compatible calculator with ClanPulse styling.
(function () {
  'use strict';

  var TTK_VERSION = '22.102';
  var TTK_STORAGE = 'cp_ttk_state_v2';
  var TTK_CDN = 'https://cdn3.stalzone.wiki/exbo_item_parser/';
  var TTK_ZONES = [['head', 'Голова'], ['body', 'Тело'], ['limbs', 'Конечности']];
  var TTK_MODES = [['perWeapon', 'Сравнение сборок по оружию'], ['perBuild', 'Сравнение оружия по сборке']];
  var TTK_BLEEDING = [
    ['off', 'Кровотечение отключено', 'Кровотечение не накладывается, дебаффы и периодический урон отсутствуют.'],
    ['scaled', 'Масштабируемое от урона', 'Кровотечение накладывается пропорционально нанесённому урону.'],
    ['random', 'Случайное от выстрела', 'Кровотечение может наложиться случайно после каждого попадания.'],
    ['fixed', 'Накапливаемое (каждый хит)', 'Кровотечение накапливается с фиксированным шансом каждого попадания.']
  ];
  var TTK_RANK_COLORS = {
    DEFAULT: '#9ca3af', RANK_NEWBIE: '#34d9a5', RANK_STALKER: '#60a5fa', RANK_VETERAN: '#a78bfa',
    RANK_MASTER: '#f87171', RANK_LEGEND: '#fbbf24'
  };
  var TTK_CATEGORIES = {
    'weapon/assault_rifle': 'Автоматы', 'weapon/sniper_rifle': 'Снайперские винтовки',
    'weapon/submachine_gun': 'Пистолеты-пулемёты', 'weapon/shotgun_rifle': 'Дробовики',
    'weapon/pistol': 'Пистолеты', 'weapon/machine_gun': 'Пулемёты', 'weapon/heavy': 'Тяжёлое оружие'
  };
  var TTK_CAT_ORDER = Object.keys(TTK_CATEGORIES).map(function (k) { return TTK_CATEGORIES[k]; });
  var TTK_ICON = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M9 10v8M15 10v8M5 6l1 15h12l1-15"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 3 18 18M10 5.2A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.8M6.5 6.6C3.5 8.6 2 12 2 12s4 7 10 7c1.4 0 2.7-.3 3.8-.8M10.6 10.6A3 3 0 0 0 13.4 13.4"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>',
    weapon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 14h14l4-4-3-3-4 4H5l-2 3Z"/><path d="m8 14-2 6h5l2-5"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
    build: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8M12 8v8"/></svg>',
    condition: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="5" r="1.5"/><circle cx="19" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/><circle cx="5" cy="12" r="1.5"/></svg>',
    results: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 19V5M4 19h16M7 15l4-4 3 2 5-7"/></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>'
  };

  var TTK = {
    weapons: [],
    targets: [],
    conditions: [],
    resultsMode: 'perWeapon',
    resultsConditionId: '',
    resultsSubject: 0,
    resultsZone: 'head',
    resultsDistance: 0,
    resultsSortKey: 'median',
    resultsSortDir: 'asc',
    simulationsCount: 1000,
    favorites: [],
    pickerQuery: '',
    pickerFavoritesOnly: false,
    pickerCategory: 'all',
    pickerMode: 'weapon',
    resultsCache: null
  };

  function num(v) { var n = Number(v); return Number.isFinite(n) ? n : 0; }
  function clamp(n, min, max) { n = Number(n); if (!Number.isFinite(n)) n = min; return Math.max(min, Math.min(max, n)); }
  function escAttr(s) { return window.esc ? window.esc(s).replace(/"/g, '&quot;') : String(s ?? '').replace(/[&<>"']/g, ''); }
  function E(s) { return window.esc ? window.esc(s) : String(s ?? '').replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
  function uid(prefix) { return String(prefix || 'ttk') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9); }
  function fmt(n, digits) {
    if (!Number.isFinite(Number(n))) return '∞';
    var d = digits === undefined ? 2 : digits;
    return String(Number(Number(n).toFixed(d)));
  }
  function fmtNullable(n, suffix) { return n === null || n === undefined || !Number.isFinite(Number(n)) ? '—' : fmt(n) + (suffix || ''); }
  function timeCell(r) {
    if (!r || r.needsReload || !Number.isFinite(r.time)) return '<td class="ttk-infinite" title="Нужна перезарядка / не убивает">∞</td>';
    return '<td class="ttk-num">' + fmt(r.shots, 0) + ' / ' + fmt(r.time) + ' с.</td>';
  }
  function zoneLabel(zone) { var z = TTK_ZONES.find(function (x) { return x[0] === zone; }); return z ? z[1] : zone; }
  function weaponName(w0) { return w0 && w0.name ? (w0.name.ru || w0.name.en || w0.id) : 'Оружие'; }
  function targetName(t) { return t && (t.name || 'Цель'); }
  function rankColor(c) { return TTK_RANK_COLORS[c] || TTK_RANK_COLORS.DEFAULT; }
  function seriesColor(i, color) { return color || ['#fbbf24','#60a5fa','#f87171','#34d399','#a78bfa','#f97316','#22d3ee','#e879f9'][i % 8]; }

  function data() { return window.TTK_DATA || {}; }
  function Engine() { return window.TTK_ENGINE || null; }
  function weaponBase(exboId) { return (data().weapons || []).find(function (w) { return w.id === exboId; }) || null; }
  function bulletById(id) { return (data().bullets || []).find(function (b) { return b.id === id; }) || null; }
  function plateById(id) { return (data().plates || []).find(function (p) { return p.id === id; }) || null; }
  function medicationById(id) { return (data().medicine || []).find(function (m) { return m.id === id; }) || null; }
  function moduleById(id) { return (data().modules || []).find(function (m) { return m.key === id; }) || null; }
  var MODULE_SPECIAL_TEXT = {
    thermos: 'Первые {shots} патронов в магазине получают бонус {bonus}% к урону',
    finisher: 'Последние {shots} патронов в магазине получают бонус {bonus}% к урону',
    sadist: 'Урон увеличивается на {bonus}% за каждый отсутствующий процент здоровья у цели',
    sledgehammer: '{factor} повышается на {bonus} выстрелов'
  };
  function moduleSpecialText(moduleKey, stat, value) {
    var tpl = MODULE_SPECIAL_TEXT[moduleKey];
    var label = (stat.lines && (stat.lines.ru || stat.lines.en)) || stat.key || '';
    if (!tpl) return label + ': ' + fmt(value, 2);
    return tpl.replace('{shots}', '5').replace('{bonus}', fmt(value, 2)).replace('{factor}', label);
  }
  function ammoFor(w0) { return Engine() ? Engine().suitableAmmo(w0, data().bullets || []) : []; }
  function recommendedAmmo(w0) { return Engine() ? Engine().recommendedAmmo(w0, data().bullets || []) : null; }

  function persist() {
    try {
      localStorage.setItem(TTK_STORAGE, JSON.stringify({
        weapons: TTK.weapons, targets: TTK.targets, conditions: TTK.conditions,
        resultsMode: TTK.resultsMode, resultsConditionId: TTK.resultsConditionId,
        resultsSubject: TTK.resultsSubject, resultsZone: TTK.resultsZone, resultsDistance: TTK.resultsDistance,
        resultsSortKey: TTK.resultsSortKey, resultsSortDir: TTK.resultsSortDir,
        simulationsCount: TTK.simulationsCount, favorites: TTK.favorites
      }));
    } catch (e) {}
  }
  function restoreWeapon(raw) {
    var source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    var out = makeWeapon(typeof source.exboId === 'string' ? source.exboId : '');
    out.id = typeof source.id === 'string' && source.id ? source.id : out.id;
    out.exboId = typeof source.exboId === 'string' ? source.exboId : '';
    out.level = clamp(source.level === undefined ? out.level : source.level, 0, 15);
    out.clipSize = clamp(source.clipSize === undefined ? out.clipSize : source.clipSize, 0, 200);
    out.bulletId = typeof source.bulletId === 'string' ? source.bulletId : '';
    out.moduleId = typeof source.moduleId === 'string' ? source.moduleId : '';
    out.moduleQuality = clamp(source.moduleQuality === undefined ? 100 : source.moduleQuality, 0, 200);
    out.isBurstMode = !!source.isBurstMode; out.isChargedMode = !!source.isChargedMode; out.hidden = !!source.hidden;
    return out;
  }
  function restoreCondition(raw, i) {
    var source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    var d = source.distributedHitChances && typeof source.distributedHitChances === 'object' ? source.distributedHitChances : {};
    var bleedingModes = ['off','scaled','random','fixed'];
    return {
      id: typeof source.id === 'string' && source.id ? source.id : uid('c'),
      name: typeof source.name === 'string' ? source.name : 'Условие ' + (i + 1),
      distributedHitChances: { head: num(d.head), body: num(d.body), limbs: num(d.limbs) },
      missChance: num(source.missChance),
      bleedingMode: bleedingModes.indexOf(source.bleedingMode) >= 0 ? source.bleedingMode : 'off'
    };
  }
  function restoreTarget(raw) {
    var source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    var kind = source.kind === 'dummy' || source.kind === 'build' ? source.kind : source.isDummy ? 'dummy' : 'build';
    var name = typeof source.name === 'string' && source.name ? source.name : kind === 'dummy' ? 'Манекен' : 'Сборка';
    var sourceBuildId = typeof source.sourceBuildId === 'string' ? source.sourceBuildId : '';
    var base = kind === 'dummy' ? makeDummy() : makeBuild(sourceBuildId, name);
    var d = source.dummyStats && typeof source.dummyStats === 'object' ? source.dummyStats : {};
    var defaults = base.dummyStats || { bulletDmgFactor: 500, healthBonus: 0, healEfficiency: 0, regenerationBonus: 0 };
    var restored = Object.assign({}, base, source, {
      id: typeof source.id === 'string' && source.id ? source.id : base.id,
      kind: kind, name: name, hidden: !!source.hidden,
      plateId: typeof source.plateId === 'string' ? source.plateId : '',
      medicationId: typeof source.medicationId === 'string' ? source.medicationId : '',
      dummyStats: {
        bulletDmgFactor: num(d.bulletDmgFactor === undefined ? defaults.bulletDmgFactor : d.bulletDmgFactor),
        healthBonus: num(d.healthBonus === undefined ? defaults.healthBonus : d.healthBonus),
        healEfficiency: num(d.healEfficiency === undefined ? defaults.healEfficiency : d.healEfficiency),
        regenerationBonus: num(d.regenerationBonus === undefined ? defaults.regenerationBonus : d.regenerationBonus)
      },
      selectedReactionStats: Array.isArray(source.selectedReactionStats) ? source.selectedReactionStats : []
    });
    if (kind === 'build') restored.sourceBuildId = sourceBuildId;
    return restored;
  }
  function restore() {
    try {
      var saved = JSON.parse(localStorage.getItem(TTK_STORAGE) || 'null');
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
      if (Array.isArray(saved.weapons)) TTK.weapons = saved.weapons.filter(function (w) { return w && typeof w === 'object' && !Array.isArray(w); }).map(restoreWeapon).filter(Boolean);
      if (Array.isArray(saved.targets)) TTK.targets = saved.targets.filter(function (t) { return t && typeof t === 'object' && !Array.isArray(t); }).map(restoreTarget).filter(Boolean);
      if (Array.isArray(saved.conditions)) TTK.conditions = saved.conditions.map(restoreCondition).filter(Boolean);
      if (Array.isArray(saved.favorites)) TTK.favorites = saved.favorites.filter(function (x) { return typeof x === 'string'; });
      if (TTK_MODES.some(function (m) { return m[0] === saved.resultsMode; })) TTK.resultsMode = saved.resultsMode;
      TTK.resultsConditionId = String(saved.resultsConditionId || '');
      TTK.resultsSubject = Math.max(0, num(saved.resultsSubject));
      TTK.resultsZone = ['head','body','limbs'].indexOf(saved.resultsZone) >= 0 ? saved.resultsZone : 'head';
      TTK.resultsDistance = Math.max(0, num(saved.resultsDistance));
      TTK.resultsSortKey = saved.resultsSortKey || 'median'; TTK.resultsSortDir = saved.resultsSortDir === 'desc' ? 'desc' : 'asc';
      TTK.simulationsCount = clamp(saved.simulationsCount || 1000, 100, 10000);
    } catch (e) {}
  }

  function makeWeapon(exboId) {
    var w0 = weaponBase(exboId);
    var ammo = [];
    if (w0) ammo = ammoFor(w0);
    var rec = w0 ? recommendedAmmo(w0) : null;
    var first = rec || ammo[0] || null;
    return {
      id: uid('w'), exboId: exboId || '', level: 15, clipSize: clamp(w0 && w0.clipSize ? w0.clipSize : 1, 0, 200),
      bulletId: first ? first.id : '', moduleId: '', moduleQuality: 100,
      isBurstMode: false, isChargedMode: false, hidden: false
    };
  }
  function makeDummy() {
    return { id: uid('t'), kind: 'dummy', name: 'Манекен', hidden: false, plateId: '', medicationId: '',
      dummyStats: { bulletDmgFactor: 500, healthBonus: 0, healEfficiency: 0, regenerationBonus: 0 } };
  }
  function makeBuild(sourceId, name) {
    return { id: uid('t'), kind: 'build', name: name || 'Сборка', hidden: false, sourceBuildId: sourceId || '', plateId: '', medicationId: '', selectedReactionStats: [] };
  }

  function weaponIconSrc(w0) { return w0 && w0.category && w0.id ? TTK_CDN + w0.category + '/' + w0.id + '.png' : ''; }
  function imgOrFallback(src, fallback, cls) {
    if (!src) return '<span class="ttk-icon ' + cls + '">' + fallback + '</span>';
    return '<span class="ttk-icon ' + cls + '">' + fallback + '<img referrerpolicy="no-referrer" src="' + E(src) + '" alt="" onerror="this.style.display=\'none\'"></span>';
  }
  function weaponIconHTML(exboId, cls) { return imgOrFallback(weaponIconSrc(weaponBase(exboId)), TTK_ICON.weapon, cls || ''); }
  function localCalcBuilds() {
    var list = [];
    try { list = calcState.builds || []; } catch (e) { list = []; }
    return Array.isArray(list) ? list : [];
  }
  function buildSource(id) { return localCalcBuilds().find(function (b) { return b && b.id === id; }) || null; }
  function calcBuildName(b) { return (b && b.name) || (calcName ? calcName(b) : '') || 'Сборка'; }
  function targetIconHTML(t) {
    if (!t || t.kind === 'dummy') return '<span class="ttk-icon ttk-target-icon">' + TTK_ICON.target + '</span>';
    var b = buildSource(t.sourceBuildId);
    var src = b && b.armor && b.armor.iconURL ? b.armor.iconURL
      : b && b.container && b.container.iconURL ? b.container.iconURL
      : b && b.artifacts && b.artifacts.filter(Boolean)[0] && b.artifacts.filter(Boolean)[0].iconURL ? b.artifacts.filter(Boolean)[0].iconURL : '';
    return imgOrFallback(src, TTK_ICON.build, 'ttk-target-icon');
  }

  function resultValue(s, key) {
    if (!s || !s.value) return 0;
    var v = s.value;
    if (typeof v === 'object' && 'calculated' in v) return num(v.calculated);
    return num(v);
  }
  function resultEntry(key, value, name) { return { name: { key: key, lines: { ru: name || key, en: name || key } }, value: { calculated: num(value), min: num(value), max: num(value) } }; }
  function findResult(list, key) { return (list || []).find(function (r) { return r && r.name && r.name.key === key; }); }
  function mergeResult(list, key, value, name) {
    var existing = findResult(list, key);
    var add = num(value);
    if (existing) existing.value.calculated = num(existing.value.calculated) + add;
    else list.push(resultEntry(key, add, name));
  }
  function applyMedication(list, medication) {
    if (!medication) return;
    (medication.stats || []).forEach(function (s) {
      var key = s && s.name && s.name.key;
      if (!key) return;
      mergeResult(list, key, resultValue(s, key), key);
    });
  }
  function makeMedication(id) {
    var m = medicationById(id); if (!m) return null;
    return { id: m.id, exbo_id: m.id, name: m.name || { ru: m.id }, duration: { value: num(m.duration) }, purpose: m.purpose || '',
      stats: m.stats || [], medication: m };
  }
  function makePlate(id) { return plateById(id) || null; }

  function buildResultsPolyhedron(b) {
    var out = [];
    try {
      var EngCalc = window.CALC_ENGINE || {};
      if (!EngCalc.artifactStats || !b) return out;
      var containerEfficiency = b.container && num(b.container.efficiency);
      var keys = ['stalker.tooltip.item.lifesaver_sniper.info.trigger_damage','stalker.tooltip.item.lifesaver_sniper.info.blocking_damage','stalker.tooltip.item.lifesaver.info.recharge'];
      // Как в Wiki: resultsPolyhedron — первые найденные статы артефактов в исходном порядке.
      var seen = {};
      (b.artifacts || []).forEach(function (a) {
        if (!a) return;
        var stats = EngCalc.artifactStats(a, containerEfficiency || 0) || [];
        stats.forEach(function (s) {
          if (keys.indexOf(s.key) < 0 || seen[s.key]) return;
          seen[s.key] = true;
          out.push(resultEntry(s.key, s.value, (s.name && (s.name.ru || s.name.en)) || s.key));
        });
      });
    } catch (e) {}
    return out;
  }

  function availableReactions(t) {
    var b = t.kind === 'build' ? buildSource(t.sourceBuildId) : null; if (!b) return []; var out = []; var seen = {};
    function add(s) { var key = s && s.key; if (!key || key.toLowerCase().indexOf('reaction') < 0 || seen[key]) return; seen[key] = true; out.push({ key: key, name: s.name || { ru: key, en: key } }); }
    (b.artifacts || []).forEach(function (a) { if (!a) return; (a.stats || []).forEach(add); (a.addStats || []).forEach(add); }); return out;
  }
  function selectedReactionKeys(t) { return (t.selectedReactionStats || []).map(function (x) { if (typeof x === 'string') return x; if (x && x.key) return x.key; if (x && x.value && x.value.name) return x.value.name.key; return ''; }).filter(Boolean); }
  function reactionValue(t, key) {
    var b = t.kind === 'build' ? buildSource(t.sourceBuildId) : null; if (!b || !window.CALC_ENGINE || !window.CALC_ENGINE.artifactStats) return 0; var efficiency = b.container ? num(b.container.efficiency) : 0;
    for (var i = 0; i < (b.artifacts || []).length; i++) {
      var a = b.artifacts[i]; if (!a) continue; var computed = window.CALC_ENGINE.artifactStats(a, efficiency) || []; var found = computed.find(function (s) { return s.key === key; }); if (found) return num(found.value);
      var sourceList = (a.stats || []).concat(a.addStats || []); var source = sourceList.find(function (s) { return s.key === key; }); if (source) { var clone = Object.assign({}, a, { stats: [], selectedAddStatKeys: (a.selectedAddStatKeys || []).concat([source]) }); computed = window.CALC_ENGINE.artifactStats(clone, efficiency) || []; found = computed.find(function (s) { return s.key === key; }); if (found) return num(found.value);}
    } return 0;
  }

  function targetResults(t) {
    var list = [];
    if (t.kind === 'dummy') {
      var d = t.dummyStats || {};
      list.push(resultEntry('stalker.artefact_properties.factor.bullet_dmg_factor', num(d.bulletDmgFactor), 'Пулестойкость'));
      list.push(resultEntry('stalker.artefact_properties.factor.health_bonus', num(d.healthBonus), 'Живучесть'));
      list.push(resultEntry('stalker.artefact_properties.factor.heal_efficiency', num(d.healEfficiency), 'Эффективность лечения'));
      list.push(resultEntry('stalker.artefact_properties.factor.regeneration_bonus', num(d.regenerationBonus), 'Регенерация здоровья'));
    } else {
      var b = buildSource(t.sourceBuildId); var stats = [];
      try { stats = (calcBuildStats ? calcBuildStats(b || {}) : []) || []; } catch (e) { stats = []; }
      list = stats.map(function (s) {
        return resultEntry(s.key, num(s.value), s.name && (s.name.ru || s.name.en) || s.key);
      });
    }
    if (t.kind === 'build') { var reactionKeys = selectedReactionKeys(t); reactionKeys.forEach(function (key) { if (!findResult(list, key)) mergeResult(list, key, reactionValue(t, key), key); }); }
    var med = makeMedication(t.medicationId); if (med) applyMedication(list, med);
    return list;
  }

  function targetObject(t) {
    var results = targetResults(t); var poly = t.kind === 'build' ? buildResultsPolyhedron(buildSource(t.sourceBuildId)) : [];
    var calculatedBuild = { results: results, resultsPolyhedron: poly };
    return {
      id: t.id, uuid: t.id, name: targetName(t), originalBuild: null, calculatedBuild: calculatedBuild,
      results: results, resultsPolyhedron: poly, plate: makePlate(t.plateId), medication: makeMedication(t.medicationId),
      selectedReactionStats: t.selectedReactionStats || [], isDummy: t.kind === 'dummy', dummyStats: t.dummyStats || null, kind: t.kind
    };
  }

  function weaponObject(card) {
    var w0 = weaponBase(card.exboId); if (!w0) return null;
    var cfg = moduleById(card.moduleId); var module = cfg ? { id: card.moduleId, config: cfg, quality: clamp(card.moduleQuality === undefined ? 100 : card.moduleQuality, 0, 200) } : null;
    var clipSize = clamp(card.clipSize === undefined ? w0.clipSize || 1 : card.clipSize, 0, 200);
    var exboId = w0.id;
    var out = Object.assign({}, w0, {
      id: card.id || exboId, exbo_id: exboId, level: clamp(card.level, 0, 15), clipSize: clipSize,
      bullet: bulletById(card.bulletId), module: module, isBurstMode: !!(card.isBurstMode && w0.burst),
      isChargedMode: !!(card.isChargedMode && Engine() && Engine().hasChargeMode(w0))
    });
    return out;
  }

  function uniqueName(base, taken) {
    var root = String(base || 'Условие').replace(/\s+\(\d+\)$/, '');
    var name = root; var i = 2; var names = taken || [];
    while (names.indexOf(name) >= 0) name = root + ' (' + (i++) + ')';
    return name;
  }
  function copyTarget(id) {
    var idx = TTK.targets.findIndex(function (t) { return t.id === id; }); if (idx < 0) return;
    var copy = JSON.parse(JSON.stringify(TTK.targets[idx])); copy.id = uid('t'); copy.hidden = false;
    copy.name = uniqueName(copy.name, TTK.targets.map(targetName)); TTK.targets.push(copy); persist(); renderTTK();
  }
  function copyWeapon(id) {
    var idx = TTK.weapons.findIndex(function (w) { return w.id === id; }); if (idx < 0) return;
    var copy = JSON.parse(JSON.stringify(TTK.weapons[idx])); copy.id = uid('w'); copy.hidden = false; TTK.weapons.push(copy); persist(); renderTTK();
  }
  function copyCondition(id) {
    var idx = TTK.conditions.findIndex(function (c) { return c.id === id; }); if (idx < 0) return;
    var copy = JSON.parse(JSON.stringify(TTK.conditions[idx])); copy.id = uid('c'); copy.name = uniqueName(copy.name, TTK.conditions.map(function (c) { return c.name; })); TTK.conditions.push(copy); persist(); renderTTK();
  }

  function renderStepper(actionPrefix, id, value, min, max, label) {
    var v = clamp(value, min, max);
    return '<div class="ttk-field"><span>' + E(label) + '</span><div class="ttk-stepper">' +
      '<button type="button" data-ttk-action="' + actionPrefix + '-down" data-id="' + E(id) + '" aria-label="Уменьшить"' + (v <= min ? ' disabled' : '') + '>−</button>' +
      '<input type="number" min="' + min + '" max="' + max + '" step="1" value="' + v + '" data-ttk-weapon-number="' + actionPrefix + '" data-id="' + E(id) + '" aria-label="' + E(label) + '">' +
      '<button type="button" data-ttk-action="' + actionPrefix + '-up" data-id="' + E(id) + '" aria-label="Увеличить"' + (v >= max ? ' disabled' : '') + '>+</button></div></div>';
  }

  function renderWeapon(card) {
    var w0 = weaponBase(card.exboId); var id = E(card.id); var ammo = w0 ? ammoFor(w0) : []; var list = ammo.map(function (b) { return b; });
    if (card.bulletId && !list.some(function (b) { return b.id === card.bulletId; })) card.bulletId = '';
    var modules = data().modules || [];
    var ammoOptions = '<option value="">Без патрона</option>' + list.map(function (b) { return '<option value="' + E(b.id) + '"' + (b.id === card.bulletId ? ' selected' : '') + '>' + E(b.name.ru || b.name.en || b.id) + '</option>'; }).join('');
    var moduleOptions = '<option value="">Выберите модуль</option>' + modules.map(function (m) { return '<option value="' + E(m.key) + '"' + (m.key === card.moduleId ? ' selected' : '') + '>' + E(m.lines && (m.lines.ru || m.lines.en) || m.key) + '</option>'; }).join('');
    var fireMode = w0 && w0.burst ? '<div class="ttk-mode"><span>Режим огня</span><div class="ttk-segment"><button type="button" data-ttk-action="weapon-auto" data-id="' + id + '" class="' + (card.isBurstMode ? '' : 'on') + '">Авто</button><button type="button" data-ttk-action="weapon-burst" data-id="' + id + '" class="' + (card.isBurstMode ? 'on' : '') + '">Очередь</button></div></div>' : '';
    var shotMode = w0 && Engine() && Engine().hasChargeMode(w0) ? '<div class="ttk-mode"><span>Тип выстрела</span><div class="ttk-segment"><button type="button" data-ttk-action="weapon-regular" data-id="' + id + '" class="' + (card.isChargedMode ? '' : 'on') + '">Обычный</button><button type="button" data-ttk-action="weapon-charged" data-id="' + id + '" class="' + (card.isChargedMode ? 'on' : '') + '">Заряженный</button></div></div>' : '';
    var maxDistance = w0 ? num(w0.maxDistance) : 0;
    var direct = w0 && (w0.stats || []).find(function (s) { return s.name && s.name.key === 'core.tooltip.stat_name.damage_type.direct'; });
    var rate = w0 && (w0.stats || []).find(function (s) { return s.name && s.name.key === 'weapon.tooltip.weapon.info.rate_of_fire'; });
    var directRange = !!direct && (direct.type === 'range' || (direct.min !== undefined && direct.max !== undefined && direct.min !== direct.max));
    var damageLabel = !direct ? '—' : directRange ? num(direct.min) + '–' + num(direct.max) : num(direct.value !== undefined ? direct.value : (direct.min !== undefined ? direct.min : direct.max));
    var noData = w0 && (!w0.damageVariants || !w0.damageVariants.startDamageVariants || !w0.damageVariants.startDamageVariants.length || !w0.damageVariants.endDamageVariants || !w0.damageVariants.endDamageVariants.length);
    var moduleCfg = moduleById(card.moduleId);
    var quality = clamp(card.moduleQuality === undefined ? 100 : card.moduleQuality, 0, 200);
    var moduleStatsHTML = '';
    if (moduleCfg) {
      var statRows = (moduleCfg.stats || []).map(function (s) {
        var min = num(s.value && s.value.min); var max = num(s.value && s.value.max);
        var value = min + (max - min) * (quality / 190);
        if (s.type === 'special') return '<div class="ttk-module-stat special"><span>' + E(moduleSpecialText(moduleCfg.key, s, value)) + '</span></div>';
        var label = (s.lines && (s.lines.ru || s.lines.en)) || s.key;
        var tone = s.type === 'positive' ? 'pos' : s.type === 'negative' ? 'neg' : '';
        return '<div class="ttk-module-stat"><span>' + E(label) + '</span><b class="' + tone + '">' + (value > 0 ? '+' : '') + fmt(value, 2) + '%</b></div>';
      }).join('');
      if (statRows) moduleStatsHTML = '<div class="ttk-module-stats">' + statRows + '</div>';
    }
    var qualityHTML = moduleCfg ? '<div class="ttk-field ttk-quality"><span>Качество, %</span><div class="ttk-stepper">' +
      '<button type="button" data-ttk-action="weapon-quality-down" data-id="' + id + '" aria-label="Уменьшить"' + (quality <= 0 ? ' disabled' : '') + '>−</button>' +
      '<input type="number" min="0" max="200" step="1" value="' + quality + '" data-ttk-weapon-number="weapon-quality" data-id="' + id + '" aria-label="Качество модуля, %">' +
      '<button type="button" data-ttk-action="weapon-quality-up" data-id="' + id + '" aria-label="Увеличить"' + (quality >= 200 ? ' disabled' : '') + '>+</button></div></div>' : '';
    return '<article class="ttk-item ttk-weapon' + (card.hidden ? ' is-hidden' : '') + '" data-ttk-card="' + id + '">' +
      '<header class="ttk-item-head">' + weaponIconHTML(card.exboId) + '<b title="' + E(weaponName(w0)) + '">' + E(weaponName(w0)) + '</b><div class="ttk-icon-actions">' +
      '<button type="button" class="ttk-icon-btn" title="Показать или скрыть" aria-label="Показать или скрыть" data-ttk-action="weapon-toggle" data-id="' + id + '">' + (card.hidden ? TTK_ICON.eyeOff : TTK_ICON.eye) + '</button>' +
      '<button type="button" class="ttk-icon-btn" title="Копировать" aria-label="Копировать" data-ttk-action="weapon-copy" data-id="' + id + '">' + TTK_ICON.copy + '</button>' +
      '<button type="button" class="ttk-icon-btn danger" title="Удалить" aria-label="Удалить" data-ttk-action="weapon-remove" data-id="' + id + '">' + TTK_ICON.trash + '</button>' +
      '</div></header>' +
      '<div class="ttk-two">' + renderStepper('weapon-level', id, card.level, 0, 15, 'Уровень') + renderStepper('weapon-clip', id, card.clipSize, 0, 200, 'Магазин') + '</div>' +
      '<label class="ttk-field"><span>Аккумулятор / патрон</span><select data-ttk-field="bulletId" data-id="' + id + '" data-ttk-weapon-select="bulletId">' + ammoOptions + '</select></label>' +
      '<div class="ttk-module-block' + (moduleCfg ? ' has-quality' : '') + '"><label class="ttk-field"><span>Модуль</span><select data-ttk-field="moduleId" data-id="' + id + '" data-ttk-weapon-select="moduleId">' + moduleOptions + '</select></label>' + qualityHTML + '</div>' +
      moduleStatsHTML +
      fireMode + shotMode +
      '<p class="ttk-note">' + (w0 ? 'Макс. дистанция: ' + maxDistance + ' м · урон: ' + damageLabel + ' · темп: ' + (rate ? num(rate.value) : '—') + ' выстр./мин' : 'Оружие больше недоступно в локальном справочнике.') + (noData ? '<br><b>Для этого оружия нет данных ТТК.</b>' : '') + '</p>' +
      '</article>';
  }

  function renderTarget(t) {
    var id = E(t.id); var eh = 0; var bullet = 0; var maxHp = 100; var plate = plateById(t.plateId); var medication = makeMedication(t.medicationId);
    var obj = targetObject(t); var hp = findResult(obj.results, 'stalker.artefact_properties.factor.health_bonus'); var bf = findResult(obj.results, 'stalker.artefact_properties.factor.bullet_dmg_factor');
    maxHp = 100 + num(hp && hp.value.calculated); bullet = num(bf && bf.value.calculated); eh = maxHp * (100 + bullet) / 100;
    var plateOptions = '<option value="">Без пластины</option>' + (data().plates || []).slice().sort(function (a, b) { return String(a.name.ru || '').localeCompare(String(b.name.ru || ''), 'ru'); }).map(function (p) { return '<option value="' + E(p.id) + '"' + (p.id === t.plateId ? ' selected' : '') + '>' + E(p.name.ru || p.name.en || p.id) + '</option>'; }).join('');
    var medicationOptions = '<option value="">Без медикамента</option>' + (data().medicine || []).slice().sort(function (a, b) { return String(a.name.ru || '').localeCompare(String(b.name.ru || ''), 'ru'); }).map(function (m) { return '<option value="' + E(m.id) + '"' + (m.id === t.medicationId ? ' selected' : '') + '>' + E(m.name.ru || m.name.en || m.id) + '</option>'; }).join('');
    var source = t.kind === 'build' ? buildSource(t.sourceBuildId) : null;
    var kindLabel = t.kind === 'dummy' ? 'Манекен' : 'Сборка' + (source ? ' · ' + calcBuildName(source) : '');
    var reactionList = availableReactions(t); var selectedReactions = selectedReactionKeys(t); var reactionsHTML = reactionList.length ? '<label class="ttk-field"><span>Реакции на аномалии</span><select multiple data-ttk-reactions data-id="' + id + '">' + reactionList.map(function (r) { return '<option value="' + E(r.key) + '"' + (selectedReactions.indexOf(r.key) >= 0 ? ' selected' : '') + '>' + E(r.name && (r.name.ru || r.name.en) || r.key) + '</option>'; }).join('') + '</select></label>' : '';
    return '<article class="ttk-item ttk-target' + (t.hidden ? ' is-hidden' : '') + '">' +
      '<header class="ttk-item-head">' + targetIconHTML(t) + '<b title="' + E(targetName(t)) + '">' + E(targetName(t)) + '</b><div class="ttk-icon-actions">' +
      '<button type="button" class="ttk-icon-btn" title="Редактировать" aria-label="Редактировать" data-ttk-action="target-edit" data-id="' + id + '">' + TTK_ICON.edit + '</button>' +
      '<button type="button" class="ttk-icon-btn" title="Показать или скрыть" aria-label="Показать или скрыть" data-ttk-action="target-toggle" data-id="' + id + '">' + (t.hidden ? TTK_ICON.eyeOff : TTK_ICON.eye) + '</button>' +
      '<button type="button" class="ttk-icon-btn" title="Копировать" aria-label="Копировать" data-ttk-action="target-copy" data-id="' + id + '">' + TTK_ICON.copy + '</button>' +
      '<button type="button" class="ttk-icon-btn danger" title="Удалить" aria-label="Удалить" data-ttk-action="target-remove" data-id="' + id + '">' + TTK_ICON.trash + '</button>' +
      '</div></header><p class="ttk-note">' + E(kindLabel) + '</p>' +
      '<div class="ttk-target-stats"><div class="ttk-target-stat"><span>Приведённое здоровье</span><b>' + eh.toFixed(2) + '</b></div><div class="ttk-target-stat"><span>Пулевая защита</span><b>' + fmt(bullet) + '%</b></div></div>' +
      '<div class="ttk-two"><label class="ttk-field"><span>Пластина</span><select data-ttk-field="plateId" data-id="' + id + '" data-ttk-target-select="plateId">' + plateOptions + '</select></label>' +
      '<label class="ttk-field"><span>Медикамент</span><select data-ttk-field="medicationId" data-id="' + id + '" data-ttk-target-select="medicationId">' + medicationOptions + '</select></label></div>' +
      reactionsHTML +
      (t.kind === 'build' ? '<button type="button" class="ttk-link-btn" data-ttk-action="open-calc">Настроить сборку ↗</button>' : '') +
      '</article>';
  }

  function conditionSum(c) { c = c || {}; var d = c.distributedHitChances || {}; return num(d.head) + num(d.body) + num(d.limbs) + num(c.missChance); }
  function conditionValid(c) { return !!c && Math.abs(conditionSum(c) - 100) <= 0.005; }
  function conditionPie(c) {
    c = c || {}; var d = c.distributedHitChances || {}; var head = num(d.head); var body = num(d.body); var limbs = num(d.limbs); var miss = num(c.missChance); var total = head + body + limbs + miss || 100;
    var h = head / total * 100; var b = h + body / total * 100; var l = b + limbs / total * 100;
    var gradient = 'conic-gradient(#fbbf24 0 ' + h + '%, #60a5fa ' + h + '% ' + b + '%, #f87171 ' + b + '% ' + l + '%, #94a3b8 ' + l + '% 100%)';
    return '<div class="ttk-condition-viz"><div class="ttk-pie" style="background:' + gradient + '"></div><div class="ttk-condition-legend"><span class="head">Голова ' + fmt(head) + '%</span><span class="body">Тело ' + fmt(body) + '%</span><span class="limbs">Конечности ' + fmt(limbs) + '%</span><span class="miss">Промах ' + fmt(miss) + '%</span></div></div>';
  }
  function renderCondition(c) {
    if (!c || typeof c !== 'object') return '';
    var id = E(c.id); var valid = conditionValid(c);
    return '<article class="ttk-item ttk-condition">' +
      '<header class="ttk-item-head ttk-condition-head"><span class="ttk-icon">' + TTK_ICON.condition + '</span><b>' + E(c.name || 'Условие') + '</b><div class="ttk-icon-actions">' +
      '<button type="button" class="ttk-icon-btn" title="Редактировать" aria-label="Редактировать" data-ttk-action="condition-edit" data-id="' + id + '">' + TTK_ICON.edit + '</button>' +
      '<button type="button" class="ttk-icon-btn" title="Копировать" aria-label="Копировать" data-ttk-action="condition-copy" data-id="' + id + '">' + TTK_ICON.copy + '</button>' +
      '<button type="button" class="ttk-icon-btn danger" title="Удалить" aria-label="Удалить" data-ttk-action="condition-remove" data-id="' + id + '">' + TTK_ICON.trash + '</button></div></header>' +
      conditionPie(c) + '<div class="ttk-condition-meta"><span class="' + (valid ? 'ok' : 'bad') + '">' + (valid ? 'Сумма 100%' : 'Сумма ' + fmt(conditionSum(c)) + '%') + '</span><span>' + E(bleedingLabel(c.bleedingMode)) + '</span></div></article>';
  }
  function bleedingLabel(mode) { var x = TTK_BLEEDING.find(function (m) { return m[0] === mode; }); return x ? x[1] : TTK_BLEEDING[0][1]; }

  function activeWeapons() { return TTK.weapons.filter(function (w) { return !w.hidden; }).map(weaponObject).filter(Boolean); }
  function activeTargets() { return TTK.targets.filter(function (t) { return !t.hidden; }).map(targetObject); }
  function selectedCondition() { var valid = conditionsList(); return valid.find(function (c) { return c.id === TTK.resultsConditionId; }) || valid[0] || null; }
  function conditionsList() { return TTK.conditions.filter(conditionValid); }
  function maxDistanceFor(weapons, mode, subjectIndex) {
    var list = weapons || []; if (!list.length) return 0;
    if (mode === 'perBuild' && list[subjectIndex]) return num(list[subjectIndex].maxDistance);
    return Math.max.apply(null, list.map(function (w) { return num(w.maxDistance); }));
  }

  function resultsCacheKey(mode, conditionId, weapons, targets, conditions, maxDistance) {
    return JSON.stringify({ mode: mode, conditionId: conditionId, weapons: weapons, targets: targets, conditions: conditions, maxDistance: maxDistance, count: TTK.simulationsCount });
  }
  function idealPerWeapon(weapons, targets, maxDistance) {
    return targets.map(function (target) {
      return { name: target.name, targetId: target.id, color: '#fbbf24', rows: weapons.map(function (weapon) {
        return { id: weapon.id, name: weaponName(weaponBase(weapon.exbo_id || weapon.id)) || weapon.id, color: rankColor(weapon.color), weaponId: weapon.id,
          head: Engine().calcTTK(weapon, target, 'head', maxDistance), body: Engine().calcTTK(weapon, target, 'body', maxDistance), limbs: Engine().calcTTK(weapon, target, 'limbs', maxDistance) }; }) }; });
  }
  function idealPerBuild(weapon, targets, maxDistance) {
    return { name: weaponName(weaponBase(weapon.exbo_id || weapon.id)) || weapon.id, weaponId: weapon.id, color: rankColor(weapon.color),
      rows: targets.map(function (target) { return { id: target.id, name: target.name, targetId: target.id,
        head: Engine().calcTTK(weapon, target, 'head', maxDistance), body: Engine().calcTTK(weapon, target, 'body', maxDistance), limbs: Engine().calcTTK(weapon, target, 'limbs', maxDistance) }; }) };
  }

  function simulatePerWeapon(weapons, targets, condition, maxDistance, count) {
    var perTarget = targets.map(function (target) {
      var perWeapon = weapons.map(function () { return []; });
      for (var s = 0; s < count; s++) {
        var run = weapons.map(function (weapon) { return calcSimulation(weapon, target, condition, maxDistance); });
        run.forEach(function (results, i) { perWeapon[i].push(results); });
      }
      return { name: target.name, targetId: target.id, color: '#fbbf24', rows: weapons.map(function (weapon, i) {
        return { id: weapon.id, weaponId: weapon.id, name: weaponName(weaponBase(weapon.exbo_id || weapon.id)) || weapon.id, color: rankColor(weapon.color), aggregated: Engine().aggregateSimulationsPerDistance(perWeapon[i]) }; }) };
    }); return perTarget;
  }
  function calcSimulation(weapon, target, condition, maxDistance) {
    var clipSize = clamp(weapon.clipSize === undefined ? 1 : weapon.clipSize, 0, 200);
    var generated = Engine().generateHitPattern(condition.distributedHitChances || { head: 40, body: 20, limbs: 20 }, clipSize);
    var misses = Engine().getFixedMisses(clipSize, num(condition.missChance));
    var offset = Math.floor(Math.random() * Math.max(1, clipSize));
    return Engine().calcTTKWithSimulation(weapon, target, maxDistance, misses, generated, offset, condition).map(function (point) { var p = Object.assign({}, point); delete p.combatLog; return p; });
  }
  function simulatePerBuild(weapons, targets, condition, maxDistance, count) {
    return weapons.map(function (weapon) {
      var perTarget = targets.map(function () { return []; });
      for (var s = 0; s < count; s++) {
        var run = targets.map(function (target) { return calcSimulation(weapon, target, condition, maxDistance); });
        run.forEach(function (results, i) { perTarget[i].push(results); });
      }
      var name = weaponName(weaponBase(weapon.exbo_id || weapon.id)) || weapon.id;
      return { name: name, weaponId: weapon.id, color: rankColor(weapon.color), rows: targets.map(function (target, i) { return { id: target.id, targetId: target.id, name: target.name, aggregated: Engine().aggregateSimulationsPerDistance(perTarget[i]) }; }) };
    });
  }

  function getResults() {
    var mode = TTK.resultsMode; var weapons = activeWeapons(); var targets = activeTargets(); if (!weapons.length || !targets.length) return [];
    var maxDistance = maxDistanceFor(weapons, mode, TTK.resultsSubject); var conditions = conditionsList();
    var useSimulation = conditions.length > 0; var condition = selectedCondition() || conditions[0] || null;
    if (useSimulation && condition) {
      if (TTK.resultsConditionId !== condition.id) TTK.resultsConditionId = condition.id;
      var key = resultsCacheKey(mode, condition.id, weapons, targets, [condition], maxDistance);
      if (TTK.resultsCache && TTK.resultsCache.key === key) return TTK.resultsCache.value;
      var value = mode === 'perWeapon' ? simulatePerWeapon(weapons, targets, condition, maxDistance, TTK.simulationsCount) : simulatePerBuild(weapons, targets, condition, maxDistance, TTK.simulationsCount);
      TTK.resultsCache = { key: key, value: value }; return value;
    }
    var key = resultsCacheKey(mode, '', weapons, targets, [], maxDistance);
    if (TTK.resultsCache && TTK.resultsCache.key === key) return TTK.resultsCache.value;
    var value;
    if (mode === 'perWeapon') {
      value = targets.map(function (target) { var groups = idealPerWeapon(weapons, [target], maxDistance); return groups[0]; });
    } else {
      value = weapons.map(function (weapon) { return idealPerBuild(weapon, targets, maxDistance); });
    }
    TTK.resultsCache = { key: key, value: value }; return value;
  }

  function distancesFor(groups, mode, subjectIndex) {
    var group = groups[subjectIndex] || groups[0]; if (!group) return [];
    var row = group.rows && group.rows[0]; if (!row) return [];
    if (mode === 'condition' || row.aggregated) return (row.aggregated || []).map(function (p) { return p.distance; });
    var zones = row.head || []; return zones.map(function (p) { return p.distance; });
  }

  function sortConditionRows(rows) {
    var key = TTK.resultsSortKey || 'median'; var dir = TTK.resultsSortDir === 'desc' ? -1 : 1; var list = (rows || []).slice();
    function point(row) { var p = (row.aggregated || []).find(function (x) { return x.distance === TTK.resultsDistance; }) || {}; return p; }
    function value(row) { if (key === 'name') return String(row.name || ''); var v = point(row)[key]; return typeof v === 'number' && Number.isFinite(v) ? v : Infinity; }
    list.sort(function (a, b) { var av = value(a); var bv = value(b); if (av === null) return 1; if (bv === null) return -1; if (av === Infinity && bv === Infinity) return 0; if (av === Infinity) return dir; if (bv === Infinity) return -dir; if (av < bv) return -dir; if (av > bv) return dir; return 0; }); return list;
  }

  function renderResults() {
    var mode = TTK.resultsMode; var groups = getResults(); var subjects = groups.length;
    if (TTK.resultsSubject >= subjects) TTK.resultsSubject = 0; var subjectIndex = clamp(TTK.resultsSubject, 0, Math.max(0, subjects - 1));
    var group = groups[subjectIndex]; var conditions = conditionsList(); var isSimulation = conditions.length > 0; var condition = selectedCondition() || conditions[0] || null;
    var subjectLabel = mode === 'perWeapon' ? 'Оружие vs ' + (group ? group.name : 'цель') : (group ? group.name : 'оружие') + ' по сборкам';
    if (mode === 'perWeapon' && group) subjectLabel = 'Оружие vs ' + group.name; else if (group) subjectLabel = group.name + ' по сборкам';
    var tabs = TTK_MODES.map(function (m) { return '<button type="button" role="tab" class="' + (mode === m[0] ? 'on' : '') + '" data-ttk-action="results-mode" data-value="' + m[0] + '">' + E(m[1]) + '</button>'; }).join('');
    var condTabs = ''; if (isSimulation) {
      condTabs = '<div class="ttk-result-filters"><div class="ttk-filter-block"><h4>Условие</h4><div class="ttk-chip-list">' + conditions.map(function (c) { return '<button type="button" class="' + (condition && condition.id === c.id ? 'on' : '') + '" data-ttk-action="results-condition" data-value="' + E(c.id) + '">' + E(c.name) + '</button>'; }).join('') + '</div></div>' +
        '<div class="ttk-filter-block"><h4>' + (mode === 'perWeapon' ? 'Цель' : 'Оружие') + '</h4><div class="ttk-chip-list">' + groups.map(function (g, i) { return '<button type="button" class="' + (i === subjectIndex ? 'on' : '') + '" data-ttk-action="results-subject" data-value="' + i + '">' + E(g.name) + '</button>'; }).join('') + '</div></div></div>';
    } else {
      var filterLabel = mode === 'perWeapon' ? 'Цель' : 'Оружие'; var filterNames = groups.map(function (g) { return g.name; });
      condTabs = '<div class="ttk-result-filters"><div class="ttk-filter-block"><h4>' + filterLabel + '</h4><div class="ttk-chip-list">' + filterNames.map(function (name, i) { return '<button type="button" class="' + (i === subjectIndex ? 'on' : '') + '" data-ttk-action="results-subject" data-value="' + i + '">' + E(name) + '</button>'; }).join('') + '</div></div></div>';
    }

    if (!subjects) return '<div class="ttk-results"><div class="ttk-empty">Добавьте активное оружие и активную цель.</div></div>';
    var tableRows = ''; var columns = isSimulation ? ['Медиана, с.','Интервал P05–P95, с.','Среднее (завершенные бои), с.','Бесконечные бои, %',''] : TTK_ZONES.map(function (z) { return z[1]; });
    if (group) {
      var sourceRows = isSimulation ? sortConditionRows(group.rows) : group.rows;
      tableRows = sourceRows.map(function (row, rowIndex) {
        var weaponId = row.weaponId || (mode === 'perWeapon' ? row.id : group.weaponId); var targetId = row.targetId || (mode === 'perWeapon' ? group.targetId : row.id);
        var cells = ''; var nameCell = '<td class="ttk-name-cell"' + (row.color ? ' style="color:' + E(row.color) + '"' : '') + '>' + E(row.name) + '</td>';
        if (isSimulation) {
          var aggregated = row.aggregated || []; var point = aggregated.find(function (p) { return p.distance === TTK.resultsDistance; }) || aggregated[0]; point = point || {};
          cells += '<td class="ttk-num">' + fmtNullable(point.median) + '</td>';
          cells += '<td class="ttk-num">' + fmtNullable(point.p05) + ' – ' + fmtNullable(point.p95) + '</td>';
          cells += '<td class="ttk-num">' + fmtNullable(point.meanFinite) + '</td>';
          cells += '<td class="ttk-num">' + (point.infiniteProportion === null || point.infiniteProportion === undefined ? '—' : fmt(point.infiniteProportion * 100, 1)) + '</td>';
          cells += '<td class="ttk-row-action"><button type="button" title="Анализ боя" aria-label="Анализ боя" data-ttk-action="combat-log" data-id="' + E(weaponId || '') + '" data-target-id="' + E(targetId || '') + '" data-condition-id="' + E(condition ? condition.id : '') + '">' + TTK_ICON.activity + '</button></td>';
        } else {
          TTK_ZONES.forEach(function (z) { var arr = row[z[0]] || []; var p = arr.find(function (x) { return x.distance === TTK.resultsDistance; }) || arr[0]; cells += timeCell(p); });
        }
        return '<tr>' + nameCell + cells + '</tr>';
      }).join('');
    }
    var distanceSteps = distancesFor(groups, mode, subjectIndex); var distanceMax = distanceSteps.length ? distanceSteps[distanceSteps.length - 1] : 0;
    if (distanceSteps.length) { if (TTK.resultsDistance > distanceMax) TTK.resultsDistance = distanceMax; if (distanceSteps.indexOf(TTK.resultsDistance) < 0) { var nearest = distanceSteps[0]; for (var di = 0; di < distanceSteps.length; di++) if (distanceSteps[di] <= TTK.resultsDistance) nearest = distanceSteps[di]; TTK.resultsDistance = nearest; } }
    TTK.resultsDistanceMax = distanceMax;
    var distancePresets = [0, 50, 100, distanceMax].filter(function (v, i, arr) { return v >= 0 && v <= distanceMax && arr.indexOf(v) === i; }).sort(function (a, b) { return a - b; }).map(function (v) { return '<button type="button" class="' + (num(TTK.resultsDistance) === v ? 'on' : '') + '" data-ttk-action="results-distance-set" data-value="' + v + '">' + fmt(v, 0) + '</button>'; }).join('');
    var distanceControl = '<div class="ttk-distance"><span>Дистанция</span><div class="ttk-distance-stepper"><button type="button" data-ttk-action="results-distance-step" data-value="-10" aria-label="Уменьшить дистанцию"' + (TTK.resultsDistance <= 0 ? ' disabled' : '') + '>−</button><input type="number" min="0" max="' + distanceMax + '" step="10" value="' + TTK.resultsDistance + '" data-ttk-distance-input aria-label="Дистанция, м"><button type="button" data-ttk-action="results-distance-step" data-value="10" aria-label="Увеличить дистанцию"' + (TTK.resultsDistance >= distanceMax ? ' disabled' : '') + '>+</button></div><span>м</span><div class="ttk-distance-presets">' + distancePresets + '</div></div>';
    var zoneTabs = !isSimulation ? '<div class="ttk-zone-tabs" role="tablist">' + TTK_ZONES.map(function (z) { return '<button type="button" role="tab" class="' + (TTK.resultsZone === z[0] ? 'on' : '') + '" data-ttk-action="results-zone" data-value="' + z[0] + '">' + E(z[1]) + '</button>'; }).join('') + '</div>' : '';
    var chartHTML = renderChart(groups, subjectIndex, mode, isSimulation ? 'simulation' : 'ideal');
    var tableHTML = '';
    if (isSimulation) {
      var conditionColumns = [['name', (mode === 'perWeapon' ? 'Оружие' : 'Сборка')], ['median', 'Медиана, с.'], ['p05_p95', 'Интервал P05–P95, с.'], ['meanFinite', 'Среднее (завершенные бои), с.'], ['infinitePct', 'Бесконечные бои, %'], ['', '']];
      var conditionHead = conditionColumns.map(function (c) { if (!c[0]) return '<th></th>'; var sorted = TTK.resultsSortKey === c[0]; var arrow = sorted ? (TTK.resultsSortDir === 'asc' ? ' ↑' : ' ↓') : ''; return '<th class="ttk-sortable" data-ttk-action="results-sort" data-value="' + c[0] + '">' + E(c[1]) + arrow + '</th>'; }).join('');
      tableHTML = '<div class="ttk-table-wrap"><table class="ttk-table"><thead><tr>' + conditionHead + '</tr></thead><tbody>' + (tableRows || '<tr><td colspan="6">Нет данных</td></tr>') + '</tbody></table></div>';
    } else {
      tableHTML = '<div class="ttk-table-wrap"><table class="ttk-table"><thead><tr><th>' + (mode === 'perWeapon' ? 'Оружие' : 'Сборка') + '</th>' + TTK_ZONES.map(function (z) { return '<th>' + E(z[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' + (tableRows || '<tr><td colspan="4">Нет данных</td></tr>') + '</tbody></table></div>';
    }
    return '<div class="ttk-results"><div class="ttk-tabs" role="tablist">' + tabs + '</div>' + condTabs + '<div class="ttk-result-card"><header class="ttk-result-head"><h3>' + E(subjectLabel) + '</h3>' + (isSimulation ? '<button type="button" class="ttk-icon-btn" title="О перцентилях" aria-label="О перцентилях" data-ttk-action="results-help">?</button>' : '') + '</header>' + distanceControl + tableHTML + zoneTabs + chartHTML + '</div></div>';
  }

  function renderChart(groups, subjectIndex, mode, kind) {
    var group = groups[subjectIndex] || groups[0]; if (!group || !group.rows.length) return '<div class="ttk-chart ttk-chart-empty">Нет данных для графика.</div>';
    var isSim = kind === 'simulation'; var zone = TTK.resultsZone; var series = [];
    var maxX = 0; var maxY = 0; var sawInfinite = false;
    group.rows.forEach(function (row, i) {
      var points = []; var lows = []; var highs = []; var name = row.name; var color = seriesColor(i, group.rows.length > 1 ? null : row.color); var data;
      if (isSim) { data = row.aggregated || []; } else { data = row[zone] || []; }
      data.forEach(function (p) {
        var x = num(p.distance); var y; var low; var high;
        if (isSim) { y = p.median; low = p.p05; high = p.p95; } else { y = p.needsReload ? Infinity : p.time; }
        maxX = Math.max(maxX, x); if (!(typeof y === 'number' && Number.isFinite(y)) || p.needsReload) sawInfinite = true; else maxY = Math.max(maxY, Number(y)); if (typeof low === 'number' && Number.isFinite(low)) maxY = Math.max(maxY, low); if (typeof high === 'number' && Number.isFinite(high)) maxY = Math.max(maxY, high);
        points.push({ x: x, y: y, infinite: !(typeof y === 'number' && Number.isFinite(y)) || !!p.needsReload, meta: p }); if (isSim) { lows.push({ x: x, y: low }); highs.push({ x: x, y: high }); }
      });
      var zones = isSim ? null : TTK_ZONES.reduce(function (acc, z) { acc[z[0]] = row[z[0]] || []; return acc; }, {});
      var zonePoints = isSim ? null : TTK_ZONES.reduce(function (acc, z) {
        acc[z[0]] = (row[z[0]] || []).map(function (p) { return { x: num(p.distance), y: p.needsReload ? Infinity : num(p.time) }; });
        return acc;
      }, {});
      series.push({ name: name, color: color, points: points, lows: lows, highs: highs, zones: zones, zonePoints: zonePoints });
    });
    maxY = maxY > 0 ? maxY * 1.08 : 1; var W = 900, H = 300, padL = 48, padR = 18, padT = 16, padB = 36; var plotW = W - padL - padR; var plotH = H - padT - padB;
    function sx(x) { return padL + (maxX ? x / maxX * plotW : 0); } function sy(y) { return padT + plotH - (Math.min(Number(y) || 0, maxY) / maxY * plotH); }
    function path(points) { var d = ''; var pen = false; points.forEach(function (p) { if (!(typeof p.y === 'number' && Number.isFinite(p.y))) { pen = false; return; } var cmd = pen ? 'L' : 'M'; d += cmd + sx(p.x).toFixed(1) + ' ' + sy(p.y).toFixed(1) + ' '; pen = true; }); return d; }
    var grid = ''; for (var g = 0; g <= 4; g++) { var gy = padT + plotH - g / 4 * plotH; var val = maxY * g / 4; grid += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" class="ttk-grid"/><text x="' + (padL - 7) + '" y="' + (gy + 3) + '" text-anchor="end" class="ttk-axis-text">' + fmt(val, 2) + '</text>'; }
    var body = series.map(function (s) { var confidence = isSim && s.lows.length ? '<path d="' + path(s.lows) + '" fill="none" stroke="' + s.color + '" stroke-opacity=".25" stroke-dasharray="3 4"/><path d="' + path(s.highs) + '" fill="none" stroke="' + s.color + '" stroke-opacity=".25" stroke-dasharray="3 4"/>' : ''; return confidence + '<path d="' + path(s.points) + '" fill="none" stroke="' + s.color + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'; }).join('');
    var currentX = clamp(num(TTK.resultsDistance), 0, maxX || 0);
    var xTicks = [];
    for (var x = 0; x <= 4; x++) {
      var baseX = maxX * x / 4;
      if (Math.abs(baseX - currentX) < 1e-9 || Math.abs(baseX - currentX) >= maxX * .08) xTicks.push(baseX);
    }
    xTicks.push(currentX);
    xTicks = xTicks.filter(function (v, i, arr) { return arr.findIndex(function (w) { return Math.abs(w - v) < .001; }) === i; }).sort(function (a, b) { return a - b; });
    var xLabels = xTicks.map(function (xv) {
      var isCurrent = Math.abs(xv - currentX) < .001;
      return '<text x="' + sx(xv).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" class="ttk-axis-text' + (isCurrent ? ' ttk-axis-current' : '') + '">' + fmt(xv, 0) + 'м.</text>';
    }).join('');
    var markerX = sx(currentX);
    var marker = '<line x1="' + markerX.toFixed(1) + '" y1="' + padT + '" x2="' + markerX.toFixed(1) + '" y2="' + (padT + plotH) + '" class="ttk-chart-current"/>' +
      '<text x="' + clamp(markerX, padL + 12, W - padR - 12).toFixed(1) + '" y="' + (padT - 4) + '" text-anchor="middle" class="ttk-chart-current-label">' + fmt(currentX, 0) + ' м</text>';
    series.forEach(function (s) {
      var best = null; s.points.forEach(function (p) { if (best === null || Math.abs(p.x - currentX) < Math.abs(best.x - currentX)) best = p; });
      if (best && typeof best.y === 'number' && Number.isFinite(best.y) && !best.infinite) marker += '<circle cx="' + sx(best.x).toFixed(1) + '" cy="' + sy(best.y).toFixed(1) + '" r="3.8" fill="' + s.color + '" stroke="#0b0d0e" stroke-width="1.5"/>';
    });
    window.TTK_CHART_MODEL = { series: series, maxX: maxX, maxY: maxY, W: W, H: H, padL: padL, padT: padT, plotW: plotW, plotH: plotH, isSim: isSim };
    var hoverSVG = '<g class="ttk-chart-hover" style="display:none"><line class="ttk-chart-hover-line" y1="' + padT + '" y2="' + (padT + plotH) + '"/><g class="ttk-chart-hover-dots"></g></g>';
    var legend = series.map(function (s) { return '<span><i style="background:' + s.color + '"></i>' + E(s.name) + '</span>'; }).join('');
    var note = sawInfinite ? '<p class="ttk-note">После этой дистанции оружие перестало убивать цель. Бесконечные значения не показаны на линии.</p>' : '';
    var hint = '<div class="ttk-chart-hint">Наведите на график: значения на каждом метре. Между точками 10 м значения интерполируются; ≈ — позиция между расчётными точками.</div>';
    return '<div class="ttk-chart" data-ttk-chart><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="График времени до убийства">' + grid + '<line x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (padT + plotH) + '" class="ttk-grid"/><line x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '" class="ttk-grid"/>' + xLabels + body + marker + hoverSVG + '</svg><div class="ttk-chart-tip" hidden></div><div class="ttk-chart-legend">' + legend + '</div>' + hint + '</div>' + note;
  }

  function bindChartHover() {
    var chart = document.querySelector('[data-ttk-chart]'); if (!chart) return;
    var svg = chart.querySelector('svg'); var tip = chart.querySelector('.ttk-chart-tip'); var model = window.TTK_CHART_MODEL;
    var hover = chart.querySelector('.ttk-chart-hover'); var hoverLine = chart.querySelector('.ttk-chart-hover-line'); var hoverDots = chart.querySelector('.ttk-chart-hover-dots');
    if (!svg || !tip || !model || !model.series || !model.series.length) return;
    var useCTM = typeof svg.getScreenCTM === 'function' && typeof svg.createSVGPoint === 'function';
    var lastX = null, timer = 0, pending = null, lastRun = 0, dotEls = null;
    function finite(v) { return typeof v === 'number' && Number.isFinite(v); }
    function sx(x) { return model.padL + (x / (model.maxX || 1)) * model.plotW; }
    function sy(y) { return model.padT + model.plotH - (Math.min(Number(y) || 0, model.maxY) / (model.maxY || 1) * model.plotH); }
    function hide() { tip.hidden = true; lastX = null; if (hover) hover.style.display = 'none'; }
    function pointerX(ev) {
      if (useCTM) {
        var m = svg.getScreenCTM(); if (m) { var pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(m.inverse()).x; }
      }
      var rect = svg.getBoundingClientRect(); if (!rect.width) return null;
      return (ev.clientX - rect.left) / rect.width * model.W;
    }
    function toScreen(vx, vy) {
      var chartRect = chart.getBoundingClientRect();
      if (useCTM) {
        var m = svg.getScreenCTM();
        if (m) { var pt = svg.createSVGPoint(); pt.x = vx; pt.y = vy; var p = pt.matrixTransform(m); return { x: p.x - chartRect.left, y: p.y - chartRect.top }; }
      }
      var rect = svg.getBoundingClientRect();
      return { x: rect.left - chartRect.left + vx / model.W * rect.width, y: rect.top - chartRect.top + vy / model.H * rect.height };
    }
    function interp(list, x, get) {
      if (!list || !list.length) return { value: null, exact: false };
      var prev = null, next = null;
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        if (p.x === x) return { value: get(p), exact: true };
        if (p.x < x) prev = p; else if (!next) next = p;
      }
      if (prev && next) {
        var a = get(prev), b = get(next);
        if (finite(a) && finite(b)) return { value: a + (b - a) * (x - prev.x) / (next.x - prev.x), exact: false };
        return { value: get((x - prev.x) <= (next.x - x) ? prev : next), exact: false };
      }
      var edge = prev || next;
      return edge ? { value: get(edge), exact: false } : { value: null, exact: false };
    }
    function valueText(v, suffix) { return finite(v) ? fmt(v) + (suffix || '') : (v === Infinity ? '∞' : '—'); }
    function rangeText(a, b) { return (!finite(a) && !finite(b)) ? '—' : valueText(a) + '–' + valueText(b) + ' с'; }
    function sampleAt(x) {
      return model.series.map(function (s) {
        var item = { s: s, selected: interp(s.points, x, function (p) { return p.y; }) };
        if (model.isSim) {
          item.p05 = interp(s.points, x, function (p) { return p.meta ? p.meta.p05 : null; }).value;
          item.p95 = interp(s.points, x, function (p) { return p.meta ? p.meta.p95 : null; }).value;
          item.mean = interp(s.points, x, function (p) { return p.meta ? p.meta.meanFinite : null; }).value;
          item.inf = interp(s.points, x, function (p) { return p.meta ? p.meta.infiniteProportion : null; }).value;
        } else {
          var zp = s.zonePoints || {}; item.zones = {};
          TTK_ZONES.forEach(function (z) { item.zones[z[0]] = interp(zp[z[0]], x, function (p) { return p.y; }).value; });
        }
        return item;
      });
    }
    function tipHTML(x, items, approx) {
      var rows = items.map(function (it) {
        var s = it.s; var metrics = '';
        if (model.isSim) {
          metrics = '<div class="ttk-chart-tip-metrics">' +
            '<span>P05–P95 <b>' + rangeText(it.p05, it.p95) + '</b></span>' +
            '<span>Среднее <b>' + (finite(it.mean) ? fmt(it.mean) + ' с' : '—') + '</b></span>' +
            '<span>Бесконечные <b>' + (finite(it.inf) ? fmt(it.inf * 100, 1) + '%' : '—') + '</b></span></div>';
        } else {
          metrics = '<div class="ttk-chart-tip-metrics">' +
            '<span>Голова <b>' + valueText(it.zones ? it.zones.head : null, ' с') + '</b></span>' +
            '<span>Тело <b>' + valueText(it.zones ? it.zones.body : null, ' с') + '</b></span>' +
            '<span>Конечности <b>' + valueText(it.zones ? it.zones.limbs : null, ' с') + '</b></span></div>';
        }
        return '<div class="ttk-chart-tip-series"><div class="ttk-chart-tip-name"><i style="background:' + s.color + '"></i><span>' + E(s.name) + '</span><b>' + valueText(it.selected.value, ' с') + '</b></div>' + metrics + '</div>';
      }).join('');
      return '<div class="ttk-chart-tip-head">' + (approx ? '≈ ' : '') + fmt(x, 0) + ' м<span>' + (model.isSim ? 'симуляция' : 'идеальная среда') + '</span></div>' + (rows || '<div class="ttk-chart-tip-series"><span>Нет данных</span></div>');
    }
    function now() { return (window.performance && window.performance.now) ? window.performance.now() : Date.now(); }
    function flush() {
      if (!pending) return; var ev = pending; pending = null; lastRun = now();
      if (!model.maxX) { hide(); return; }
      var vx = pointerX(ev); if (vx === null) { hide(); return; }
      var raw = (vx - model.padL) / model.plotW * model.maxX;
      if (raw < -model.maxX * .03 || raw > model.maxX * 1.03) { hide(); return; }
      var x = Math.round(Math.max(0, Math.min(model.maxX, raw)));
      var chartRect = chart.getBoundingClientRect();
      if (x !== lastX) {
        var items = sampleAt(x); var approx = !(items[0] && items[0].selected && items[0].selected.exact);
        if (hoverLine) { hoverLine.setAttribute('x1', sx(x).toFixed(1)); hoverLine.setAttribute('x2', sx(x).toFixed(1)); }
        if (hoverDots) {
          if (!dotEls) {
            hoverDots.innerHTML = model.series.map(function (s) { return '<circle r="3.6" fill="' + s.color + '" stroke="#0b0d0e" stroke-width="1.4"/>'; }).join('');
            dotEls = Array.prototype.slice.call(hoverDots.querySelectorAll('circle'));
          }
          dotEls.forEach(function (el, i) {
            var v = items[i] && items[i].selected ? items[i].selected.value : null;
            if (finite(v)) { el.setAttribute('cx', sx(x).toFixed(1)); el.setAttribute('cy', sy(v).toFixed(1)); el.style.display = ''; }
            else el.style.display = 'none';
          });
        }
        if (hover) hover.style.display = '';
        tip.innerHTML = tipHTML(x, items, approx);
        tip.hidden = false;
        lastX = x;
      }
      var scr = toScreen(sx(x), model.padT);
      var maxLeft = Math.max(8, chartRect.width - tip.offsetWidth - 10);
      tip.style.left = Math.min(Math.max(8, scr.x + 12), maxLeft) + 'px';
      var top = Math.max(8, ev.clientY - chartRect.top + 14);
      tip.style.top = Math.min(top, Math.max(8, chartRect.height - tip.offsetHeight - 8)) + 'px';
    }
    function onMove(ev) {
      pending = ev;
      var wait = 16 - (now() - lastRun);
      if (wait <= 0) { if (timer) { clearTimeout(timer); timer = 0; } flush(); }
      else if (!timer) timer = setTimeout(function () { timer = 0; flush(); }, wait);
    }
    svg.addEventListener('mouseleave', function () { pending = null; if (timer) { clearTimeout(timer); timer = 0; } hide(); });
    svg.addEventListener('mousemove', onMove);
  }

  function renderConditionModal(conditionId, template) {
    var existing = conditionId ? TTK.conditions.find(function (c) { return c.id === conditionId; }) : null;
    var c = existing || template || { id: '', name: 'Условие ' + (TTK.conditions.length + 1), distributedHitChances: { head: 40, body: 20, limbs: 20 }, missChance: 20, bleedingMode: 'off' };
    var d = c.distributedHitChances || {}; var editing = !!existing;
    var bleedingOptions = TTK_BLEEDING.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === (c.bleedingMode || 'off') ? ' selected' : '') + '>' + E(m[1]) + '</option>'; }).join('');
    var html = '<div class="tac-dlg-box ttk-dlg ttk-condition-dlg"><button type="button" class="ttk-close" data-ttk-action="modal-close" aria-label="Закрыть">×</button>' +
      '<h2>' + (editing ? 'Редактировать условие' : 'Добавить условие боя') + '</h2>' +
      '<label class="ttk-field"><span>Название условия</span><input type="text" id="ttkConditionName" value="' + E(c.name || '') + '"></label>' +
      '<h4>Распределение попаданий</h4><div class="ttk-condition-inputs">' +
      conditionNumber('ttkConditionHead', 'Голова', num(d.head)) + conditionNumber('ttkConditionBody', 'Тело', num(d.body)) + conditionNumber('ttkConditionLimbs', 'Конечности', num(d.limbs)) + conditionNumber('ttkConditionMiss', 'Промах', num(c.missChance)) + '</div>' +
      '<div class="ttk-condition-tools"><button type="button" data-ttk-action="condition-random">Случайные значения</button></div><div class="ttk-condition-viz" data-condition-preview></div>' +
      '<label class="ttk-field"><span>Режим наложения кровотечения</span><select id="ttkConditionBleeding">' + bleedingOptions + '</select></label>' +
      '<p class="ttk-note" id="ttkConditionBleedingNote">' + E((TTK_BLEEDING.find(function (m) { return m[0] === (c.bleedingMode || 'off'); }) || TTK_BLEEDING[0])[2]) + '</p>' +
      '<div class="ttk-condition-sum"><span>Сумма</span><b id="ttkConditionSum">' + fmt(conditionSum(c)) + '%</b></div><p class="ttk-error" id="ttkConditionError"></p>' +
      '<div class="ttk-dlg-actions"><button type="button" data-ttk-action="modal-close">Отмена</button><button type="button" class="ttk-primary" data-ttk-action="condition-save" data-id="' + E(conditionId || '') + '">Сохранить</button></div></div>';
    var ov = window.modal(html); updateConditionModal(); return ov;
  }
  function conditionNumber(id, label, value) { return '<label class="ttk-field"><span>' + E(label) + '</span><div class="ttk-input-suffix"><input type="number" id="' + id + '" data-condition-input min="0" max="100" step="0.01" value="' + num(value) + '"><span>%</span></div></label>'; }
  function readConditionModal() {
    function val(id) { var el = document.getElementById(id); return el ? num(el.value) : 0; }
    var name = document.getElementById('ttkConditionName'); var bleeding = document.getElementById('ttkConditionBleeding');
    return { name: name ? name.value.trim() : 'Условие', distributedHitChances: { head: val('ttkConditionHead'), body: val('ttkConditionBody'), limbs: val('ttkConditionLimbs') }, missChance: val('ttkConditionMiss'), bleedingMode: bleeding ? bleeding.value : 'off' };
  }
  function updateConditionModal() {
    if (!document.getElementById('ttkConditionHead')) return; var c = readConditionModal(); var sum = conditionSum(c); var valid = conditionValid(c);
    var sumEl = document.getElementById('ttkConditionSum'); if (sumEl) sumEl.textContent = fmt(sum) + '%'; var err = document.getElementById('ttkConditionError'); if (err) err.textContent = valid ? '' : 'Сумма должна быть 100% (допуск ±0.005).';
    var preview = document.querySelector('[data-condition-preview]'); if (preview) { preview.innerHTML = conditionPie(c); preview.classList.remove('ttk-condition-viz'); }
    var note = document.getElementById('ttkConditionBleedingNote'); if (note) { var bm = TTK_BLEEDING.find(function (m) { return m[0] === c.bleedingMode; }) || TTK_BLEEDING[0]; note.textContent = bm[2]; }
  }

  function renderTargetEdit(id) {
    var t = TTK.targets.find(function (x) { return x.id === id; }) || makeDummy(); var d = t.dummyStats || { bulletDmgFactor: 500, healthBonus: 0, healEfficiency: 0, regenerationBonus: 0 };
    var fields = t.kind === 'dummy' ? '<div class="ttk-condition-inputs">' + numberField('ttkTargetBullet', 'Пулестойкость', num(d.bulletDmgFactor)) + numberField('ttkTargetHealth', 'Живучесть', num(d.healthBonus)) + numberField('ttkTargetHealEfficiency', 'Эффективность лечения', num(d.healEfficiency)) + numberField('ttkTargetRegeneration', 'Регенерация здоровья', num(d.regenerationBonus)) + '</div>' : '<p class="ttk-note">Сборка из Калькулятора. Пластина и медикамент меняются на карточке цели.</p>';
    var suffix = t.kind === 'dummy' ? '<p class="ttk-note">Манекен без снаряжения; выбранные здоровье, защита, лечение и регенерация передаются в движок.</p>' : '';
    var html = '<div class="tac-dlg-box ttk-dlg"><button type="button" class="ttk-close" data-ttk-action="modal-close" aria-label="Закрыть">×</button><h2>Редактировать цель</h2>' +
      '<label class="ttk-field"><span>Имя</span><input type="text" id="ttkTargetName" value="' + E(targetName(t)) + '"></label>' + fields + suffix +
      '<div class="ttk-dlg-actions"><button type="button" data-ttk-action="modal-close">Отмена</button><button type="button" class="ttk-primary" data-ttk-action="target-edit-save" data-id="' + E(id) + '">Сохранить</button></div></div>';
    return window.modal(html);
  }
  function numberField(id, label, value, suffix) { return '<label class="ttk-field"><span>' + E(label) + (suffix ? ' ' + E(suffix) : '') + '</span><input type="number" id="' + id + '" value="' + num(value) + '"></label>'; }
  function valNumber(id) { var el = document.getElementById(id); return el ? num(el.value) : 0; }

  function renderWeaponPicker() {
    TTK.pickerMode = 'weapon';
    var query = String(TTK.pickerQuery || '').toLowerCase(); var list = (data().weapons || []).slice();
    if (TTK.pickerFavoritesOnly) list = list.filter(function (w) { return TTK.favorites.indexOf(w.id) >= 0; });
    if (TTK.pickerCategory !== 'all') list = list.filter(function (w) { return (TTK_CATEGORIES[w.category] || 'Другое') === TTK.pickerCategory; });
    list = list.filter(function (w) { var hay = (weaponName(w) + ' ' + w.id + ' ' + (w.mapped_class && w.mapped_class.ru ? w.mapped_class.ru : '')).toLowerCase(); return !query || hay.indexOf(query) >= 0; });
    var groups = {}; list.forEach(function (w) { var cat = TTK_CATEGORIES[w.category] || 'Другое'; (groups[cat] = groups[cat] || []).push(w); });
    var renderedCats = ['all']; var knownCats = {}; (data().weapons || []).forEach(function (w) { var cat = TTK_CATEGORIES[w.category] || 'Другое'; if (!knownCats[cat]) { knownCats[cat] = true; renderedCats.push(cat); } }); renderedCats.sort(function (a, b) { if (a === 'all') return -1; if (b === 'all') return 1; var ia = TTK_CAT_ORDER.indexOf(a); var ib = TTK_CAT_ORDER.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    var options = renderedCats.map(function (cat) { var label = cat === 'all' ? 'Всё оружие' : cat; return '<option value="' + E(cat) + '"' + (cat === TTK.pickerCategory ? ' selected' : '') + '>' + E(label) + '</option>'; }).join('');
    var body = Object.keys(groups).sort(function (a, b) { var ia = TTK_CAT_ORDER.indexOf(a); var ib = TTK_CAT_ORDER.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); }).map(function (cat) {
      var items = groups[cat].slice().sort(function (a, b) { return weaponName(a).localeCompare(weaponName(b), 'ru'); }).map(function (w) { var fav = TTK.favorites.indexOf(w.id) >= 0; return '<div class="ttk-picker-row"><button type="button" class="ttk-picker-item" data-ttk-action="weapon-add" data-value="' + E(w.id) + '">' + weaponIconHTML(w.id) + '<span><b>' + E(weaponName(w)) + '</b><small>' + E(cat + ' · ' + (w.color || '')) + '</small></span></button><button type="button" class="ttk-icon-btn' + (fav ? ' on' : '') + '" title="Избранное" aria-label="Избранное" data-ttk-action="weapon-favorite" data-value="' + E(w.id) + '">' + (fav ? '★' : '☆') + '</button></div>'; }).join(''); return '<section><h4>' + E(cat) + '</h4>' + items + '</section>'; }).join('');
    var html = '<div class="tac-dlg-box ttk-dlg ttk-picker-dlg"><button type="button" class="ttk-close" data-ttk-action="modal-close" aria-label="Закрыть">×</button><h2>Выбор оружия</h2><div class="ttk-picker-toolbar"><input type="search" id="ttkPickerQuery" placeholder="Поиск оружия" value="' + E(TTK.pickerQuery || '') + '"><select id="ttkPickerCategory" aria-label="Категория">' + options + '</select></div><div class="ttk-segment"><button type="button" class="' + (TTK.pickerFavoritesOnly ? '' : 'on') + '" data-ttk-action="picker-favorites" data-value="0">Всё оружие</button><button type="button" class="' + (TTK.pickerFavoritesOnly ? 'on' : '') + '" data-ttk-action="picker-favorites" data-value="1">Избранное</button></div><div class="ttk-picker-list">' + (body || '<div class="ttk-empty">Оружие не найдено.</div>') + '</div></div>';
    return window.modal(html);
  }
  function renderBuildPicker() {
    TTK.pickerMode = 'build';
    var query = String(TTK.pickerQuery || '').toLowerCase(); var builds = localCalcBuilds().filter(Boolean); var filtered = builds.filter(function (b) { return !query || calcBuildName(b).toLowerCase().indexOf(query) >= 0; });
    var list = filtered.map(function (b) { var id = b.id || ''; var armor = b.armor && b.armor.iconURL; var icon = armor || b.container && b.container.iconURL; return '<button type="button" class="ttk-picker-item ttk-build-pick" data-ttk-action="build-add" data-value="' + E(id) + '">' + imgOrFallback(icon, TTK_ICON.build) + '<span><b>' + E(calcBuildName(b)) + '</b><small>' + E((b.armor && (b.armor.name.ru || b.armor.name.en) || 'Без брони') + ' · ' + (b.container && (b.container.name.ru || b.container.name.en) || 'Без контейнера')) + '</small></span></button>'; }).join('');
    var html = '<div class="tac-dlg-box ttk-dlg ttk-picker-dlg"><button type="button" class="ttk-close" data-ttk-action="modal-close" aria-label="Закрыть">×</button><h2>Добавить сборку</h2><p class="ttk-note">Цели берутся из локального Калькулятора ClanPulse; здоровье, защита, лечение и регенерация рассчитываются локально.</p><input type="search" id="ttkPickerQuery" placeholder="Поиск сборки" value="' + E(TTK.pickerQuery || '') + '"><div class="ttk-picker-list">' + (list || '<div class="ttk-empty">В Калькуляторе пока нет сборок.</div>') + '</div><div class="ttk-dlg-actions"><button type="button" class="ttk-primary" data-ttk-action="open-calc">Настроить сборку ↗</button></div></div>';
    return window.modal(html);
  }

  function renderSettings() {
    var html = '<div class="tac-dlg-box ttk-dlg"><button type="button" class="ttk-close" data-ttk-action="modal-close" aria-label="Закрыть">×</button><h2>Настройки калькулятора ТТК</h2>' +
      '<label class="ttk-field"><span>Количество симуляций боя</span><input type="number" id="ttkSimulationsCount" min="100" max="10000" step="100" value="' + TTK.simulationsCount + '"></label>' +
      '<p class="ttk-note">Чем больше симуляций, тем точнее результат, но выше нагрузка на вкладку браузера. Рекомендуемое значение — 1000.</p>' +
      '<div class="ttk-dlg-actions"><button type="button" data-ttk-action="modal-close">Отмена</button><button type="button" class="ttk-primary" data-ttk-action="settings-save">Сохранить</button></div></div>';
    return window.modal(html);
  }

  function renderCombatLog(weaponId, targetId, conditionId) {
    var weaponCard = TTK.weapons.find(function (w) { return w && w.id === weaponId; }); var target = TTK.targets.find(function (t) { return t && t.id === targetId; });
    var weapon = weaponCard ? weaponObject(weaponCard) : null;
    if (!weaponCard || !target || !weapon || !Engine()) return window.modal('<div class="tac-dlg-box"><button type="button" class="ttk-close" data-ttk-action="modal-close" aria-label="Закрыть">×</button><p>Нет данных боя.</p></div>');
    var targetObj = targetObject(target); var condition = TTK.conditions.find(function (c) { return c && c.id === conditionId; }) || selectedCondition() || { distributedHitChances: { head: 40, body: 20, limbs: 20 }, missChance: 0, bleedingMode: 'off' };
    var clipSize = clamp(weapon.clipSize || 1, 0, 200); var generated = Engine().generateHitPattern(condition.distributedHitChances || {}, clipSize); var misses = Engine().getFixedMisses(clipSize, num(condition.missChance)); var hitPattern = Engine().getHitPatternWithOffset(generated, 0);
    var distance = TTK.resultsDistance; var result = weapon ? Engine().calcTTKForDistanceWithSimulation(weapon, targetObj, distance, misses, hitPattern, condition) : null;
    var log = result && result.combatLog || []; var hpRow = findResult(targetObj.results, 'stalker.artefact_properties.factor.health_bonus'); var maxHp = 100 + num(hpRow && hpRow.value.calculated); var killed = log.some(function (e) { return e.targetHpAfter <= 0; });
    var weaponTitle = weaponName(weaponBase(weaponCard.exboId)); var buildName = targetName(target); var zoneNames = { head: 'Голова', body: 'Тело', limbs: 'Конечности', null: 'Промах' };
    var chronology = log.map(function (e) { var hit = e.type === 'hit'; var damage = num(e.dealtDamage); var raw = num(e.rawDamage); var plate = Number.isFinite(Number(e.plateDurabilityPct)) ? fmt(e.plateDurabilityPct) + '%' : '—'; return '<div class="ttk-log-entry ' + (hit ? 'hit' : 'miss') + '"><div class="ttk-log-time"><b>' + fmt(e.timestamp, 3) + 's</b><span>Выстрел #' + e.shotNumber + '</span></div><div class="ttk-log-main"><b>' + (hit ? 'Попадание: ' + E(zoneNames[e.hitZone] || e.hitZone || '') : 'Промах') + '</b><span>' + (hit ? 'Урон: −' + fmt(damage) + ' HP' + (raw !== damage ? ' · исходный ' + fmt(raw) : '') : 'Без урона') + '</span></div><div class="ttk-log-meta"><span>' + fmt(Math.max(0, num(e.targetHpAfter))) + ' / ' + fmt(maxHp) + '</span><span>Пластина ' + plate + '</span>' + (hit && e.polyhedronTriggered ? '<span class="ttk-log-poly">✦ Многогранник −' + fmt(num(e.polyhedronBlockedDamage)) + ' HP</span>' : '') + (hit ? '<span>Кровотечение ' + fmt(num(e.bleedingDps)) + ' · регенерация ' + fmt(num(e.regenHps)) + '</span>' : '') + '</div></div>'; }).join('');
    var hitCounts = {}; var rawSum = 0; var dealtSum = 0; var missCount = 0; log.forEach(function (e) { if (e.type !== 'hit') { missCount++; return; } var z = e.hitZone || 'other'; hitCounts[z] = (hitCounts[z] || 0) + 1; rawSum += num(e.rawDamage); dealtSum += num(e.dealtDamage); });
    var summary = '<div class="ttk-log-summary"><div><span>Выстрелов</span><b>' + log.length + '</b></div><div><span>Попадания</span><b>' + (log.length - missCount) + '</b></div><div><span>Промахи</span><b>' + missCount + '</b></div><div><span>Исходный урон</span><b>' + fmt(rawSum) + '</b></div><div><span>Нанесённый урон</span><b>' + fmt(dealtSum) + '</b></div><div><span>Голова / тело / конечности</span><b>' + (hitCounts.head || 0) + ' / ' + (hitCounts.body || 0) + ' / ' + (hitCounts.limbs || 0) + '</b></div><div><span>Результат</span><b>' + (killed ? fmt(result.time) + ' с.' : 'Не убита') + '</b></div></div>';
    var intro = '<p class="ttk-note">Показана репрезентативная симуляция с равномерным распределением промахов и попаданий по зонам согласно настройкам боя. Дистанция ' + fmt(distance) + ' м.</p>';
    var html = '<div class="tac-dlg-box ttk-dlg ttk-combat-dlg"><button type="button" class="ttk-close" data-ttk-action="modal-close" aria-label="Закрыть">×</button><header class="ttk-result-head"><h2>' + TTK_ICON.activity + ' Анализ боя</h2></header><h3>Хронология выстрелов ' + E(weaponTitle) + ' против ' + E(buildName) + ' (макс. здоровье: ' + fmt(maxHp) + ' HP)</h3>' + intro + '<div class="ttk-combat-tabs"><button type="button" class="on" data-ttk-action="combat-tab" data-value="timeline">Хронология</button><button type="button" data-ttk-action="combat-tab" data-value="summary">Итоги</button></div><div data-combat-panel="timeline">' + (chronology || '<div class="ttk-empty">Выстрелов нет.</div>') + (killed ? '<div class="ttk-kill">Цель ликвидирована на ' + fmt(result.time) + 's</div>' : '<div class="ttk-kill bad">Цель не убита за текущий магазин.</div>') + '</div><div data-combat-panel="summary" hidden>' + summary + '</div><div class="ttk-dlg-actions"><button type="button" data-ttk-action="modal-close">Закрыть</button></div></div>';
    return window.modal(html);
  }

  function renderResultsSection() { var el = document.querySelector('[data-ttk-results]'); if (el) { el.innerHTML = renderResults(); bindChartHover(); } }
  function renderTTK() {
    var body = document.getElementById('body'); if (!body || !window.TTK_DATA || !Engine()) return;
    if (!TTK.weapons.length) { var first = weaponBase('3gnl1') || (data().weapons || []).find(function (w) { return w.damageVariants && w.damageVariants.startDamageVariants && w.damageVariants.startDamageVariants.length; }) || (data().weapons || [])[0]; if (first) TTK.weapons.push(makeWeapon(first.id)); }
    if (!TTK.targets.length) TTK.targets.push(makeDummy());
    TTK.weapons.forEach(function (w) { var base = weaponBase(w.exboId); if (base) { var list = ammoFor(base); if (w.bulletId && !list.some(function (b) { return b.id === w.bulletId; })) w.bulletId = ''; } w.level = clamp(w.level, 0, 15); w.clipSize = clamp(w.clipSize, 0, 200); w.moduleQuality = clamp(w.moduleQuality === undefined ? 100 : w.moduleQuality, 0, 200); if (w.moduleId && !moduleById(w.moduleId)) w.moduleId = ''; });
    TTK.targets.forEach(function (t) { t.kind = t.kind || (t.isDummy ? 'dummy' : 'build'); if (t.plateId && !plateById(t.plateId)) t.plateId = ''; if (t.medicationId && !medicationById(t.medicationId)) t.medicationId = ''; if (!t.dummyStats) t.dummyStats = { bulletDmgFactor: 500, healthBonus: 0, healEfficiency: 0, regenerationBonus: 0 }; if (!Array.isArray(t.selectedReactionStats)) t.selectedReactionStats = []; });
    var activeCond = conditionsList(); if (TTK.conditions.length && !activeCond.some(function (c) { return c.id === TTK.resultsConditionId; })) TTK.resultsConditionId = activeCond[0] ? activeCond[0].id : ''; else if (!TTK.conditions.length) TTK.resultsConditionId = '';
    persist();
    var conditionsHTML = TTK.conditions.length ? TTK.conditions.map(renderCondition).join('') : '<p class="ttk-note ttk-conditions-empty">Если вы не укажите ни одного условия, все расчёты будут производиться в идеальной среде.</p>';
    body.innerHTML = '<div class="ttk-wrap ttk-full">' +
      '<div class="ttk-hero ttk-hero-compact"><div><span class="ttk-kicker">SC TOOLS · TTK</span><h2>Калькулятор ТТК</h2><p>Идеальная среда и боевые симуляции STALZONE Wiki.</p></div><div class="ttk-actions"><button type="button" class="ghost" data-ttk-action="open-calc">Настроить сборку ↗</button><button type="button" class="ghost" data-ttk-action="settings-open">' + TTK_ICON.settings + ' Настройки</button></div></div>' +
      '<div class="ttk-setup">' +
      '<section class="ttk-card ttk-section ttk-setup-panel ttk-weapons-panel"><div class="ttk-section-head"><h3>' + TTK_ICON.weapon + ' Оружие</h3><button type="button" class="ttk-primary" data-ttk-action="weapon-picker-open">' + TTK_ICON.plus + ' Добавить</button></div><div class="ttk-items">' + TTK.weapons.map(renderWeapon).join('') + '</div></section>' +
      '<section class="ttk-card ttk-section ttk-setup-panel ttk-targets-panel"><div class="ttk-section-head"><h3>' + TTK_ICON.target + ' Цели</h3><div class="ttk-actions"><button type="button" class="ttk-primary" data-ttk-action="target-add-dummy">Манекен</button><button type="button" class="ttk-primary" data-ttk-action="target-add-build-open">Сборка</button></div></div><div class="ttk-items">' + TTK.targets.map(renderTarget).join('') + '</div></section>' +
      '<section class="ttk-card ttk-section ttk-setup-panel ttk-conditions-panel"><div class="ttk-section-head"><h3>' + TTK_ICON.condition + ' Условия</h3><button type="button" class="ttk-primary" data-ttk-action="condition-add-open">' + TTK_ICON.plus + ' Добавить</button></div><div class="ttk-items">' + conditionsHTML + '</div></section>' +
      '</div>' +
      '<section class="ttk-card ttk-section ttk-results-panel" data-ttk-results>' + renderResults() + '</section></div>';
    persist();
    bindChartHover();
  }

  async function viewTTK() {
    var body = document.getElementById('body'); if (!body) return;
    body.innerHTML = '<div class="ttk-wrap"><div class="ttk-card"><div class="mp-loading">Загружаю данные ТТК…</div></div></div>';
    try { await Promise.all([window.ensureTTKData ? window.ensureTTKData() : Promise.resolve(), window.ensureCalcData ? window.ensureCalcData() : Promise.resolve()]); }
    catch (e) { body.innerHTML = '<div class="card err">Не удалось загрузить данные ТТК: ' + E(e.message) + '.</div>'; return; }
    // TTK_DATA inside index is module-local; expose it for this renderer.
    if (window.TTK_DATA == null) { try { window.TTK_DATA = data(); } catch (e) {} }
    if (typeof tab !== 'undefined' ? tab !== 'ttk' : window.tab !== 'ttk') return; restore();
    // `ensureTTKData` stores data in index's lexical TTK_DATA, not window; fetch fallback.
    if (!window.TTK_DATA) {
      try { var r = await fetch('ttk-data.json?v=' + TTK_VERSION); if (!r.ok) throw new Error('HTTP ' + r.status); window.TTK_DATA = await r.json(); } catch (e) { body.innerHTML = '<div class="card err">' + E(e.message) + '</div>'; return; }
    }
    renderTTK();
  }

  // Index's ensureTTKData fills lexical TTK_DATA; we read the shared JSON separately when needed.

  function findWeapon(id) { return TTK.weapons.find(function (w) { return w.id === id; }); }
  function findTarget(id) { return TTK.targets.find(function (t) { return t.id === id; }); }
  function findCondition(id) { return TTK.conditions.find(function (c) { return c.id === id; }); }

  document.addEventListener('click', function (e) {
    var target = e && e.target; if (!target || typeof target.closest !== 'function') return;
    var btn = target.closest('[data-ttk-action]'); if (!btn) return; var action = btn.getAttribute('data-ttk-action'); var id = btn.getAttribute('data-id') || btn.getAttribute('data-value') || '';
    if (action === 'modal-close') { window.closeModal(); return; }
    if (action === 'weapon-picker-open') { TTK.pickerQuery = ''; TTK.pickerFavoritesOnly = false; renderWeaponPicker(); return; }
    if (action === 'picker-favorites') { TTK.pickerFavoritesOnly = id === '1' || id === 'true'; renderWeaponPicker(); return; }
    if (action === 'weapon-add-open') { renderWeaponPicker(); return; }
    if (action === 'weapon-add') { var exboId = id; if (exboId) { TTK.weapons.push(makeWeapon(exboId)); persist(); window.closeModal(); renderTTK(); } return; }
    if (action === 'weapon-favorite') { var value = id; var at = TTK.favorites.indexOf(value); if (at >= 0) TTK.favorites.splice(at, 1); else TTK.favorites.push(value); persist(); renderWeaponPicker(); return; }
    if (action === 'weapon-toggle') { var w = findWeapon(id); if (w) { w.hidden = !w.hidden; persist(); renderTTK(); } return; }
    if (action === 'weapon-copy') { copyWeapon(id); return; }
    if (action === 'weapon-remove') { TTK.weapons = TTK.weapons.filter(function (x) { return x.id !== id; }); persist(); renderTTK(); return; }
    if (action === 'weapon-level-down' || action === 'weapon-level-up') { var wl = findWeapon(id); if (wl) { wl.level = clamp(num(wl.level) + (action.endsWith('up') ? 1 : -1), 0, 15); persist(); renderTTK(); } return; }
    if (action === 'weapon-clip-down' || action === 'weapon-clip-up') { var wc = findWeapon(id); if (wc) { wc.clipSize = clamp(num(wc.clipSize) + (action.endsWith('up') ? 1 : -1), 0, 200); persist(); renderTTK(); } return; }
    if (action === 'weapon-quality-down' || action === 'weapon-quality-up') { var wq = findWeapon(id); if (wq) { wq.moduleQuality = clamp(num(wq.moduleQuality === undefined ? 100 : wq.moduleQuality) + (action.endsWith('up') ? 5 : -5), 0, 200); persist(); renderTTK(); } return; }
    if (action === 'weapon-auto' || action === 'weapon-burst') { var wb = findWeapon(id); if (wb) { wb.isBurstMode = action === 'weapon-burst'; persist(); renderTTK(); } return; }
    if (action === 'weapon-regular' || action === 'weapon-charged') { var wd = findWeapon(id); if (wd) { wd.isChargedMode = action === 'weapon-charged'; persist(); renderTTK(); } return; }
    if (action === 'target-add-dummy') { TTK.targets.push(makeDummy()); persist(); renderTTK(); return; }
    if (action === 'target-add-build-open') { TTK.pickerQuery = ''; renderBuildPicker(); return; }
    if (action === 'build-add') { var sourceId = id; var source = buildSource(sourceId); if (source) { var t = makeBuild(sourceId, calcBuildName(source)); TTK.targets.push(t); persist(); window.closeModal(); renderTTK(); } return; }
    if (action === 'target-toggle') { var t = findTarget(id); if (t) { t.hidden = !t.hidden; persist(); renderTTK(); } return; }
    if (action === 'target-copy') { copyTarget(id); return; }
    if (action === 'target-remove') { TTK.targets = TTK.targets.filter(function (x) { return x.id !== id; }); persist(); renderTTK(); return; }
    if (action === 'target-edit') { renderTargetEdit(id); return; }
    if (action === 'target-edit-save') {
      var target = findTarget(id); var nameEl = document.getElementById('ttkTargetName'); if (target) { target.name = nameEl ? nameEl.value.trim() || targetName(target) : targetName(target); if (target.kind === 'dummy') { target.dummyStats = { bulletDmgFactor: valNumber('ttkTargetBullet'), healthBonus: valNumber('ttkTargetHealth'), healEfficiency: valNumber('ttkTargetHealEfficiency'), regenerationBonus: valNumber('ttkTargetRegeneration') }; } persist(); } window.closeModal(); renderTTK(); return;
    }
    if (action === 'condition-add-open') { renderConditionModal(); return; }
    if (action === 'condition-edit') { renderConditionModal(id); return; }
    if (action === 'condition-copy') { copyCondition(id); return; }
    if (action === 'condition-remove') { TTK.conditions = TTK.conditions.filter(function (x) { return x.id !== id; }); if (TTK.resultsConditionId === id) TTK.resultsConditionId = ''; persist(); renderTTK(); return; }
    if (action === 'condition-save') {
      var patch = readConditionModal(); if (!conditionValid(patch)) { updateConditionModal(); return; } patch.name = patch.name || 'Условие'; if (id) { var existing = findCondition(id); if (existing) { var name = patch.name; patch.id = id; Object.keys(existing).forEach(function (k) { delete existing[k]; }); Object.assign(existing, patch); existing.name = name; } } else { patch.id = uid('c'); TTK.conditions.push(patch); if (!TTK.resultsConditionId) TTK.resultsConditionId = patch.id; } persist(); window.closeModal(); renderTTK(); return;
    }
    if (action === 'condition-random') {
      var cuts = [0, 100 * Math.random(), 100 * Math.random(), 100 * Math.random(), 100].sort(function (a, b) { return a - b; });
      var miss = Number((cuts[1] - cuts[0]).toFixed(2)); var head = Number((cuts[2] - cuts[1]).toFixed(2)); var body = Number((cuts[3] - cuts[2]).toFixed(2)); var limbs = Number((100 - miss - head - body).toFixed(2));
      function setConditionInput(id, value) { var el = document.getElementById(id); if (el) el.value = String(value); }
      setConditionInput('ttkConditionMiss', miss); setConditionInput('ttkConditionHead', head); setConditionInput('ttkConditionBody', body); setConditionInput('ttkConditionLimbs', limbs); updateConditionModal(); return;
    }
    if (action === 'results-help') { window.modal('<div class="tac-dlg-box ttk-dlg"><button type="button" class="ttk-close" data-ttk-action="modal-close">×</button><h2>Перцентили</h2><p><b>P05</b> — значение, ниже которого находится 5% симуляций.</p><p><b>P95</b> — значение, выше которого находится 5% симуляций.</p><p>Отрезок между ними охватывает ~90% измерений, исключая редкие случаи.</p><button type="button" class="ttk-primary" data-ttk-action="modal-close">Понятно</button></div>'); return; }
    if (action === 'results-distance-step') { TTK.resultsDistance = clamp(num(TTK.resultsDistance) + num(id), 0, num(TTK.resultsDistanceMax)); persist(); renderResultsSection(); return; }
    if (action === 'results-distance-set') { TTK.resultsDistance = clamp(num(id), 0, num(TTK.resultsDistanceMax)); persist(); renderResultsSection(); return; }
    if (action === 'results-mode') { TTK.resultsMode = id === 'perBuild' ? 'perBuild' : 'perWeapon'; TTK.resultsSubject = 0; TTK.resultsDistance = 0; persist(); renderResultsSection(); return; }
    if (action === 'results-subject') { TTK.resultsSubject = clamp(id, 0, 999); TTK.resultsDistance = 0; persist(); renderResultsSection(); return; }
    if (action === 'results-condition') { TTK.resultsConditionId = id; TTK.resultsDistance = 0; persist(); renderResultsSection(); return; }
    if (action === 'results-sort') { if (TTK.resultsSortKey === id) TTK.resultsSortDir = TTK.resultsSortDir === 'asc' ? 'desc' : 'asc'; else { TTK.resultsSortKey = id; TTK.resultsSortDir = 'asc'; } persist(); renderResultsSection(); return; }
    if (action === 'results-zone') { TTK.resultsZone = id; persist(); renderResultsSection(); return; }
    if (action === 'combat-log') { var combatConditionId = btn.getAttribute('data-condition-id') || TTK.resultsConditionId; renderCombatLog(id, btn.getAttribute('data-target-id') || '', combatConditionId); return; }
    if (action === 'combat-tab') { var value = id; var dlg = btn.closest('[role=dialog]') || document.querySelector('[role=dialog]'); if (dlg) { var buttons = dlg.querySelectorAll('[data-ttk-action="combat-tab"]'); buttons.forEach(function (x) { x.classList.toggle('on', x === btn); }); var panels = dlg.querySelectorAll('[data-combat-panel]'); panels.forEach(function (p) { p.hidden = p.getAttribute('data-combat-panel') !== value; }); } return; }
    if (action === 'settings-open') { renderSettings(); return; }
    if (action === 'settings-save') { var input = document.getElementById('ttkSimulationsCount'); TTK.simulationsCount = clamp(input ? num(input.value) : 1000, 100, 10000); TTK.simulationsCount = Math.round(TTK.simulationsCount); persist(); window.closeModal(); renderTTK(); return; }
    if (action === 'open-calc') { var nav = document.querySelector('.side-nav [data-t="calc"]'); if (nav) { window.closeModal && window.closeModal(); nav.click(); } else { if (typeof tab !== 'undefined') tab = 'calc'; else window.tab = 'calc'; if (typeof saveTab === 'function') saveTab(); if (window.closeModal) window.closeModal(); if (typeof clan !== 'undefined' && clan) { if (typeof render === 'function') render(); } else if (typeof renderHub === 'function') renderHub(); } return; }
  });

  document.addEventListener('change', function (e) {
    var el = e.target; if (!el || !el.matches) return;
    var id = el.getAttribute('data-id') || '';
    if (el.matches('[data-ttk-weapon-select]')) { var w = findWeapon(id); if (w) { var field = el.getAttribute('data-ttk-weapon-select'); w[field] = el.value; persist(); renderTTK(); } return; }
    if (el.matches('[data-ttk-weapon-number]')) { var kind = el.getAttribute('data-ttk-weapon-number'); var wn = findWeapon(id); if (wn) { if (kind === 'weapon-level') wn.level = clamp(el.value, 0, 15); else if (kind === 'weapon-clip') wn.clipSize = clamp(el.value, 0, 200); else if (kind === 'weapon-quality') wn.moduleQuality = clamp(el.value, 0, 200); persist(); renderTTK(); } return; }
    if (el.matches('[data-ttk-reactions]')) { var reactionTarget = findTarget(id); if (reactionTarget) { reactionTarget.selectedReactionStats = Array.from(el.selectedOptions).map(function (o) { return o.value; }); persist(); renderTTK(); } return; }
    if (el.matches('[data-ttk-target-select]')) { var t = findTarget(id); if (t) { var tfield = el.getAttribute('data-ttk-target-select'); t[tfield] = el.value; persist(); renderTTK(); } return; }
    if (el.matches('[data-ttk-distance-input]')) { TTK.resultsDistance = clamp(el.value, 0, Number(el.max) || 0); persist(); renderResultsSection(); return; }
    if (el.matches('#ttkPickerQuery')) { TTK.pickerQuery = el.value; if (TTK.pickerMode === 'build') renderBuildPicker(); else renderWeaponPicker(); return; }
    if (el.matches('#ttkPickerCategory')) { TTK.pickerCategory = el.value; renderWeaponPicker(); return; }
  });
  document.addEventListener('input', function (e) {
    var el = e.target; if (!el) return;
    if (el.matches && el.matches('[data-condition-input]')) { updateConditionModal(); return; }
    if (el.matches && el.matches('#ttkConditionBleeding')) { updateConditionModal(); return; }
    if (el.matches && el.matches('#ttkConditionName')) { return; }
    if (el.matches && el.matches('#ttkPickerQuery')) { var cursor = el.selectionStart; TTK.pickerQuery = el.value; if (TTK.pickerMode === 'build') renderBuildPicker(); else renderWeaponPicker(); var nextQuery = document.getElementById('ttkPickerQuery'); if (nextQuery) { nextQuery.focus(); try { nextQuery.setSelectionRange(cursor, cursor); } catch (e) {} } return; }
  });
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'ttkConditionBleeding') updateConditionModal(); });

  window.renderTTK = renderTTK;
  window.viewTTK = viewTTK;
  window.TTK_STATE = TTK;
})();
