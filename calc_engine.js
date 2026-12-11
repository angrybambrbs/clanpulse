// Локальный перенос расчётного модуля SC Tools (calc, module 2031) для ClanPulse.
// Источник: SC Tools /calc; логика приведена к ordinary JS.
(function () {
  var wO = function (n) {
    if (typeof n !== 'number' || !isFinite(n)) return '0';
    var r = Math.round(n * 100) / 100;
    return String(r);
  };
  var ACC_KEYS = [
    ['stalker.artefact_properties.factor.psycho_accumulation', 10],
    ['stalker.artefact_properties.factor.radiation_accumulation', 10],
    ['stalker.artefact_properties.factor.biological_accumulation', 10],
    ['stalker.artefact_properties.factor.thermal_accumulation', 10],
    ['stalker.artefact_properties.factor.frost_accumulation', 20]
  ];
  var QMAP = { 100: ['ordinary', 'unordinary'], 115: ['unordinary', 'special'], 130: ['special', 'rare'], 145: ['rare', 'exclusive'], 160: ['exclusive', 'legend'], 175: ['legend', 'unique'] };
  function suffix(str) {
    str = String(str || '');
    var m = str.match(/[-+]?\d+([.,]\d+)?/);
    if (!m) return str.trim().length > 0 && !/\d/.test(str.trim()) ? str : '';
    var i = m.index + m[0].length;
    var a = str.substring(i);
    var n = a.match(/;/);
    if (n) a = a.substring(0, n.index);
    return a.replace(/[\]]*$/, '');
  }
  function mergeStats(list) {
    var map = new Map();
    for (var st of list) {
      if (st.value == null) continue;
      var good = st.isPositive && st.value >= 0 || !st.isPositive && st.value < 0;
      if (map.has(st.key)) {
        var e = map.get(st.key);
        if (st.key.includes('stalker.tooltip.item.lifesaver')) {
          var base = e.base;
          var up = st.minValue !== undefined && st.maxValue !== undefined ? st.maxValue > st.minValue
            : base.minValue !== undefined && base.maxValue !== undefined ? base.maxValue > base.minValue
            : !!st.key.includes('blocking_damage') || !!st.isPositive;
          if (up) { if ((st.value == null ? -Infinity : st.value) > e.total) { e.total = st.value == null ? -Infinity : st.value; e.base = st; } }
          else { if ((st.value == null ? Infinity : st.value) < e.total) { e.total = st.value == null ? Infinity : st.value; e.base = st; } }
        } else {
          e.total += st.value == null ? 0 : st.value;
          if (!e.hasNeutral) e.hasNeutral = !!st.isNeutral;
        }
      } else {
        map.set(st.key, { base: st, total: st.value == null ? 0 : st.value, hasNeutral: !!st.isNeutral, isPositiveGood: good });
      }
    }
    var out = [];
    for (var [key, v] of map.entries()) {
      var sfx = suffix(v.base.formattedValue && v.base.formattedValue.ru);
      var pos = !v.hasNeutral && (v.isPositiveGood ? v.total > 0 : v.total < 0);
      out.push({ key: key, name: v.base.name, value: v.total,
        formattedValue: { ru: wO(v.total) + sfx, en: wO(v.total) + sfx },
        isPositive: pos, isNeutral: v.hasNeutral });
    }
    return out;
  }
  function artifactStats(a, efficiency) {
    var eff = efficiency || 0;
    function one(st) {
      var n, min = st.minValue, max = st.maxValue;
      var positive = st.isPositive || st.isNeutral;
      var lvl = a.level > 0 ? 2 * a.level : 0;
      if (max === min) n = max;
      else if (positive) {
        if (a.quality < 100 && max < min && a.quality < 0) {
          var t = (a.quality - 85) / 15;
          n = max > min ? min + (max - min) * t : min - (min - max) * t;
        } else n = max > 0 ? (max < min ? min - (min - max) * (a.quality / 100) * 0.87 : max * (a.quality / 100)) : min * (a.quality / 100);
      } else {
        var f = 0;
        if (a.quality > 85) {
          var base = 85 + 15 * Math.floor((a.quality - 85.0001) / 15);
          f = (a.quality - base) / 15;
        }
        if (QMAP[a.quality] && QMAP[a.quality][0] === a.qualityClass) f = 1;
        if (QMAP[a.quality] && QMAP[a.quality][1] === a.qualityClass) f = 0;
        f = Math.max(0, Math.min(f, 1));
        n = max > 0 ? min + (max - min) * f : max - (max - min) * f;
      }
      if (positive && max !== min) {
        if (lvl > 0 && max > min) n *= 1 + lvl / 100;
        else if (lvl > 0 && max < min) n /= (1 + lvl / 100) * 1.1;
      }
      var factor = (eff || 100) / 100;
      if (factor !== 1 && !ACC_KEYS.some(function (pair) { return pair[0] === st.key; }) && !st.key.includes('stalker.tooltip.item.lifesaver') && max !== min) n *= factor;
      return { key: st.key, name: st.name, value: n,
        formattedValue: { ru: wO(n) + suffix(st.formattedValue && st.formattedValue.ru), en: wO(n) + suffix(st.formattedValue && st.formattedValue.en) },
        isPositive: st.isPositive, isNeutral: st.isNeutral, minValue: st.minValue, maxValue: st.maxValue };
    }
    var stats = (a.stats || []).map(one);
    var add = (a.selectedAddStatKeys || []).map(one);
    return mergeStats(stats.concat(add));
  }
  function armorStats(a) {
    return (a.stats || []).map(function (s) {
      if (s.key === 'stalker.artefact_properties.factor.bullet_dmg_factor') {
        var vals = a.protectionVariants || [];
        var v = vals[a.level || 0];
        if (typeof v === 'object' && v) v = v.a + (a.level || 0) * v.b;
        s = Object.assign({}, s, { value: v, formattedValue: { ru: wO(v), en: wO(v) } });
      }
      return s;
    });
  }
  function calcStats(build) {
    var base = [];
    if (build.armor) base.push.apply(base, armorStats(build.armor));
    if (build.container) base.push.apply(base, build.container.stats || []);
    if (build.boostsEnabled !== false) for (var b of (build.boosts || [])) base.push.apply(base, b.stats || []);
    var arts = [];
    for (var a of (build.artifacts || [])) {
      if (!a) continue;
      arts.push.apply(arts, artifactStats(a, build.container ? build.container.efficiency : 0));
    }
    arts = mergeStats(arts);
    if (build.container) {
      var protectKeys = ['stalker.artefact_properties.factor.psycho_accumulation', 'stalker.artefact_properties.factor.radiation_accumulation', 'stalker.artefact_properties.factor.biological_accumulation', 'stalker.artefact_properties.factor.thermal_accumulation'];
      var p = build.container.protection || 0;
      arts = arts.map(function (s) {
        if (protectKeys.indexOf(s.key) >= 0 && !s.isPositive && !s.isNeutral && typeof s.value === 'number') {
          var v = s.value * (1 - p / 100);
          var tail = suffix(s.formattedValue && s.formattedValue.ru);
          return Object.assign({}, s, { value: v, formattedValue: { ru: wO(v) + tail, en: wO(v) + tail } });
        }
        return s;
      });
    }
    // Как в калькуляторе STALZONE Wiki: базовая скорость 100% и общая стойкость.
    var all = base.concat(arts);
    var tear = all.find(function (s) { return s.key === 'stalker.artefact_properties.factor.tear_dmg_factor'; });
    var stop = all.find(function (s) { return s.key === 'stalker.artefact_properties.factor.stopping_protection'; });
    var tv = 100 + (tear ? Number(tear.value) || 0 : 0);
    var sv = stop ? Number(stop.value) || 0 : 0;
    var totalStop = tv <= 0 ? 0 : (1 - 100 / tv * (1 - sv / 100)) * 100;
    var extra = [
      { key: 'stalker.artefact_properties.factor.speed_modifier', name: { ru: 'Скорость передвижения', en: 'Movement speed' },
        value: 100, formattedValue: { ru: '100%', en: '100%' }, isPositive: true, isNeutral: false },
      { key: 'total_stopping_protection', name: { ru: 'Общая стойкость', en: 'Total stopping protection' },
        value: totalStop, formattedValue: { ru: wO(totalStop) + '%', en: wO(totalStop) + '%' }, isPositive: true, isNeutral: false }
    ];
    var stats = mergeStats(all.concat(extra));
    var map = new Map(stats.map(function (s) { return [s.key, s.value || 0]; }));
    var regen = map.get('stalker.artefact_properties.factor.regeneration_bonus') || 0;
    var heal = (regen + 2.5) / 5 + (map.get('stalker.artefact_properties.factor.artefakt_heal') || 0) * (1 + (map.get('stalker.artefact_properties.factor.heal_efficiency') || 0) / 100);
    stats.push({ key: 'health_per_second', name: { ru: 'Лечение в секунду', en: 'Healing per second' }, value: heal,
      formattedValue: { ru: wO(heal) + '%', en: wO(heal) + '%' }, isPositive: true, isNeutral: false, isHighlighted: true });
    var order = ['gear_score', 'health_per_second', 'total_stopping_protection', 'stalker.artefact_properties.factor.bleeding_accumulation',
      'stalker.artefact_properties.factor.health_bonus', 'stalker.artefact_properties.factor.stamina_bonus',
      'stalker.artefact_properties.factor.speed_modifier', 'stalker.artefact_properties.factor.sprint_speed_modifier',
      'stalker.artefact_properties.factor.max_weight_bonus', 'stalker.artefact_properties.factor.regeneration_bonus',
      'stalker.artefact_properties.factor.heal_efficiency', 'stalker.artefact_properties.factor.stamina_regeneration_bonus',
      'stalker.artefact_properties.factor.artefakt_heal', 'stalker.artefact_properties.factor.bullet_dmg_factor',
      'stalker.artefact_properties.factor.tear_dmg_factor', 'stalker.artefact_properties.factor.explosion_protection',
      'stalker.artefact_properties.factor.electric_protection', 'stalker.artefact_properties.factor.burn_protection',
      'stalker.artefact_properties.factor.chemical_protection', 'stalker.artefact_properties.factor.radiation_protection',
      'stalker.artefact_properties.factor.thermal_protection', 'stalker.artefact_properties.factor.biological_protection',
      'stalker.artefact_properties.factor.psy_protection', 'stalker.artefact_properties.factor.bleeding_protection',
      'stalker.artefact_properties.factor.radiation_accumulation', 'stalker.artefact_properties.factor.thermal_accumulation',
      'stalker.artefact_properties.factor.biological_accumulation', 'stalker.artefact_properties.factor.psycho_accumulation'];
    stats.sort(function (a, b) { var ia = order.indexOf(a.key), ib = order.indexOf(b.key); if (ia < 0 && ib < 0) return 0; if (ia < 0) return 1; if (ib < 0) return -1; return ia - ib; });
    var bullet = (stats.find(function (s) { return s.key === 'stalker.artefact_properties.factor.bullet_dmg_factor'; }) || {}).value || 0;
    var hp = (stats.find(function (s) { return s.key === 'stalker.artefact_properties.factor.health_bonus'; }) || {}).value || 0;
    var ehp = (100 + hp) / 100 * (100 + bullet);
    stats.unshift({ key: 'absolute_dmg_hp', name: { ru: 'Приведенка', en: 'Effective health' }, value: ehp,
      formattedValue: { ru: wO(ehp), en: wO(ehp) }, isPositive: false, isNeutral: false, isHighlighted: true });
    return stats;
  }
  function warnings(stats) {
    var out = [];
    for (var st of (stats || [])) {
      if (!st.value) continue;
      var lim = null;
      for (var pair of ACC_KEYS) if (pair[0] === st.key) lim = pair[1];
      if (lim == null) continue;
      var n = Number(st.value);
      var rounded = Math.abs(Math.round(n) - n) < 1e-6 ? Math.round(n)
        : Math.abs(Math.round(2 * n) / 2 - n) < 1e-6 ? Math.round(2 * n) / 2
        : Number(n.toFixed(2));
      if (rounded > lim) out.push(st.key);
    }
    return out;
  }
  var QUALITY_CLASSES = ['ordinary', 'unordinary', 'special', 'rare', 'exclusive', 'legend', 'unique'];
  function qualityClass(quality) {
    var i = Math.max(0, Math.min(Math.floor((quality - 85.0001) / 15), QUALITY_CLASSES.length - 1));
    return QUALITY_CLASSES[i];
  }
  window.CALC_ENGINE = { calcStats: calcStats, artifactStats: artifactStats, armorStats: armorStats, mergeStats: mergeStats, wO: wO, suffix: suffix, warnings: warnings, qualityClass: qualityClass, QUALITY_CLASSES: QUALITY_CLASSES, ACC_KEYS: ACC_KEYS };
})();
