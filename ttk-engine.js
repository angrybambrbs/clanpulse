// TTK-калькулятор ClanPulse — точный перенос движка STALZONE Wiki (/ttk, module 209357).
// Источник: https://stalzone.wiki/ttk и API /api/ttk-calculator/*.
// Идеальная среда: 100% попаданий, без случайных промахов и кровотечения.
(function () {
  'use strict';

  var LEVEL_BONUS = [0, 0.762, 1.524, 2.287, 3.049, 5.335, 6.479, 7.622, 8.765, 9.909, 13.262, 14.939, 16.616, 18.293, 19.97, 25];
  var BLEEDING_PENALTIES = [[0, 0], [2.5, 30], [17.5, 80], [27.5, 130], [37.5, 180]];
  var BURNING_PENALTIES = { regeneration: 5, efficiency: 65 };
  var IGNORE_PLATE_WEAPONS = ['4q17r', 'knmdv', '4qnyn', '4qn7r'];
  var SPECIAL_AMMO = {
    '4qnyn': ['kr25j'],
    '4q17r': ['kr25j'],
    'knmdv': ['roj5', '0o01', '319k'],
    '969kl': ['roj5', '0o01', '319k'],
    '4qn7r': ['mjr7'],
    '3gnl1': ['mjr7']
  };

  function num(v) {
    var n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }
  function statNumber(s) {
    if (!s) return 0;
    if (s.value && typeof s.value === 'object' && 'calculated' in s.value) return num(s.value.calculated);
    var n = Number(s.value);
    return Number.isFinite(n) ? n : 0;
  }
  function findStat(stats, key) {
    if (!stats) return null;
    for (var i = 0; i < stats.length; i++) {
      var s = stats[i];
      if (s && s.name && s.name.key === key) return s;
    }
    return null;
  }
  function weaponStat(weapon, key) {
    return statNumber(findStat(weapon && weapon.stats, key));
  }
  function bulletStat(weapon, key) {
    return statNumber(findStat(weapon && weapon.bullet && weapon.bullet.stats, key));
  }
  function targetStat(target, key) {
    var list = target && target.results || [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r && r.name && r.name.key === key) return num(r.value && r.value.calculated);
    }
    return 0;
  }
  function targetPolyStat(target, key) {
    var list = target && target.resultsPolyhedron || [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r && r.name && r.name.key === key) return num(r.value && r.value.calculated);
    }
    return 0;
  }

  function isDirectDamageStat(key) {
    return key === 'core.tooltip.stat_name.damage_type.direct';
  }
  function hasChargeMode(weapon) {
    var direct = findStat(weapon && weapon.stats, 'core.tooltip.stat_name.damage_type.direct');
    var byDirect = !!direct && (direct.type === 'range' ||
      (typeof direct.min === 'number' && typeof direct.max === 'number' && direct.min !== direct.max));
    var charge = findStat(weapon && weapon.stats, 'weapon.tooltip.weapon.info.full_charge_time');
    return byDirect || !!charge;
  }
  function getWeaponChargeTime(weapon) {
    var s = findStat(weapon && weapon.stats, 'weapon.tooltip.weapon.info.full_charge_time');
    if (!s) return 0;
    if (typeof s.value === 'number') return s.value;
    if (s.value && s.value.args && s.value.args.value !== undefined) {
      var a = parseFloat(s.value.args.value);
      if (!Number.isNaN(a)) return a;
    }
    if (s.value && s.value.lines && s.value.lines.ru) {
      var b = parseFloat(String(s.value.lines.ru).replace(',', '.'));
      if (!Number.isNaN(b)) return b;
    }
    return 0;
  }
  // Модуль уже развернут в weapon.module; масштабирование качества 0..190.
  function moduleValue(weapon, key) {
    if (!weapon || !weapon.module || !weapon.module.config || !weapon.module.config.stats) return 0;
    var stats = weapon.module.config.stats;
    var value = null;
    for (var i = 0; i < stats.length; i++) {
      if (stats[i] && stats[i].key === key) { value = stats[i].value; break; }
    }
    if (!value || typeof value.min !== 'number' || typeof value.max !== 'number') return 0;
    var quality = Number(weapon.module.quality);
    if (!Number.isFinite(quality)) quality = 0;
    return value.min + (value.max - value.min) * (quality / 190);
  }

  function damageOnDistance(distance, weapon) {
    var variants = weapon && weapon.damageVariants;
    if (!variants || !variants.startDamageVariants || !variants.endDamageVariants ||
        !variants.startDamageVariants.length || !variants.endDamageVariants.length) return 0;
    var chargeBonus = weapon.isChargedMode ? 1 : 0;
    var direct = findStat(weapon.stats, 'core.tooltip.stat_name.damage_type.direct');
    var chargeRatio = chargeBonus && direct && typeof direct.min === 'number' && direct.min > 0 && typeof direct.max === 'number'
      ? direct.max / direct.min : 1;
    var start = variants.startDamageVariants[0] || 0;
    var end = variants.endDamageVariants[0] || 0;
    var startDamage = calcWeaponDamageNumber(start, weapon.level) * chargeRatio;
    var endDamage = calcWeaponDamageNumber(end, weapon.level) * chargeRatio;
    var maxDistance = (variants.maxDistanceVariants || [])[0] || 0;
    var decreaseStart = (variants.damageDecreaseStartVariants || [])[0] || 0;
    var decreaseEnd = (variants.damageDecreaseEndVariants || [])[0] || 0;
    // Модули «Урон» (damage) и «Урон вдали» (damage_distant), качество /190.
    var moduleDamage = moduleValue(weapon, 'damage');
    var moduleDistant = moduleValue(weapon, 'damage_distant');
    if (moduleDamage !== 0) {
      startDamage *= 1 + moduleDamage / 100;
      if (moduleDistant === 0) endDamage *= 1 + moduleDamage / 100;
    }
    if (moduleDistant !== 0) endDamage *= 1 + moduleDistant / 100;
    if (distance > maxDistance) return 0;
    if (distance <= decreaseStart) return startDamage;
    if (distance >= decreaseEnd) return endDamage;
    return startDamage - (distance - decreaseStart) / (decreaseEnd - decreaseStart) * (startDamage - endDamage);
  }

  function buildProps(weapon, target, hitZone, distance) {
    var charged = !!weapon.isChargedMode;
    var direct = findStat(weapon.stats, 'core.tooltip.stat_name.damage_type.direct');
    var baseDamage;
    if (direct && (direct.type === 'range' || (direct.min !== undefined && direct.max !== undefined))) {
      baseDamage = charged ? num(direct.max) : num(direct.min);
    } else {
      baseDamage = direct ? num(direct.value !== undefined ? direct.value : (direct.numericVariants && direct.numericVariants[0])) : 0;
    }
    var baseLevelDamage = calcWeaponDamageNumber(baseDamage, weapon.level);
    var bulletProtection = targetStat(target, 'stalker.artefact_properties.factor.bullet_dmg_factor');
    var tearResistance = targetStat(target, 'stalker.artefact_properties.factor.tear_dmg_factor');
    var healthBonus = targetStat(target, 'stalker.artefact_properties.factor.health_bonus');
    var baseRegen = targetStat(target, 'stalker.artefact_properties.factor.regeneration_bonus');
    var periodHeal = targetStat(target, 'stalker.artefact_properties.factor.artefakt_heal');
    var med = target && target.medication;
    var healDuration = med && med.duration
      ? (typeof med.duration === 'object' ? num(med.duration.value) : num(med.duration))
      : 0;
    var healEfficiency = targetStat(target, 'stalker.artefact_properties.factor.heal_efficiency') / 100 + 1;
    var plate = target && target.plate;
    var absorption = statNumber(findStat(plate && plate.stats, 'stalker.tooltip.armor_plate.stat_name.damage_absorption'));
    var platePenetrating = hasChargeMode(weapon)
      ? (charged ? weaponStat(weapon, 'weapon.tooltip.weapon.info.plate_penetrating') : 0)
      : weaponStat(weapon, 'weapon.tooltip.weapon.info.plate_penetrating');
    var plateProtection = absorption * (1 - Math.min(100, Math.max(0, platePenetrating)) / 100);
    var plateDurability = statNumber(findStat(plate && plate.stats, 'stalker.tooltip.armor_plate.stat_name.armor'));
    var rateOfFire = weaponStat(weapon, 'weapon.tooltip.weapon.info.rate_of_fire') + moduleValue(weapon, 'rate_of_fire');
    var shotInterval = (rateOfFire > 0 ? 60 / rateOfFire : 0) + (charged ? getWeaponChargeTime(weapon) : 0);
    var piercing = bulletStat(weapon, 'weapon.tooltip.bullet.stat_name.piercing');
    var weaponPiercing = weaponStat(weapon, 'weapon.tooltip.weapon.info.piercing');
    var bleeding = bulletStat(weapon, 'weapon.tooltip.bullet.stat_name.bleeding') + weaponStat(weapon, 'weapon.tooltip.weapon.info.bleeding');
    var combustion = bulletStat(weapon, 'weapon.tooltip.bullet.stat_name.combustion');
    var tearDamage = bulletStat(weapon, 'core.tooltip.stat_name.damage_type.tear');
    var burnDamage = bulletStat(weapon, 'core.tooltip.stat_name.damage_type.burn');
    var electroDamage = bulletStat(weapon, 'core.tooltip.stat_name.damage_type.electroshock');
    var chemicalDamage = bulletStat(weapon, 'core.tooltip.stat_name.damage_type.chemical_burn');
    var frostDamage = bulletStat(weapon, 'core.tooltip.stat_name.damage_type.freeze');
    var explosionDamage = bulletStat(weapon, 'core.tooltip.stat_name.damage_type.explosion');
    var burnResistance = targetStat(target, 'stalker.artefact_properties.factor.burn_dmg_factor');
    var electroResistance = targetStat(target, 'stalker.artefact_properties.factor.electra_dmg_factor');
    var chemicalResistance = targetStat(target, 'stalker.artefact_properties.factor.chemical_burn_dmg_factor');
    var frostResistance = targetStat(target, 'stalker.artefact_properties.factor.frost_dmg_factor');
    var explosionResistance = targetStat(target, 'stalker.artefact_properties.factor.explosion_dmg_factor');
    return {
      baseDirectDamageWithLevel: baseLevelDamage,
      bulletProtection: bulletProtection,
      tearDamage: tearDamage,
      tearResistance: tearResistance,
      plateProtection: plateProtection,
      plateDurability: plateDurability,
      additionalHp: healthBonus,
      baseRegen: baseRegen,
      periodHeal: periodHeal,
      baseHealEfficiency: healEfficiency,
      maxHp: 100 + healthBonus,
      rateOfFirePerSecond: shotInterval > 0 ? 1 / shotInterval : 0,
      piercing: piercing,
      weaponPiercing: weaponPiercing,
      bleeding: bleeding,
      combustion: combustion,
      damageModifier: weapon.damageModifiers ? num(weapon.damageModifiers[hitZone]) : 1,
      damageOnDistance: damageOnDistance(distance, weapon),
      ignorePlates: IGNORE_PLATE_WEAPONS.indexOf(weapon && (weapon.exbo_id || weapon.id)) >= 0 || platePenetrating >= 100,
      clipSize: weapon.clipSize,
      healDuration: healDuration,
      damageDistant: moduleValue(weapon, 'damage_distant'),
      headDamageModifier: moduleValue(weapon, 'head_damage_modifier') + weaponStat(weapon, 'core.tooltip.stat_name.head_damage_modifier'),
      limbsDamageModifier: moduleValue(weapon, 'limbs_damage_modifier') + weaponStat(weapon, 'core.tooltip.stat_name.limbs_damage_modifier'),
      platesDamageModifier: moduleValue(weapon, 'plates_damage_modifier'),
      platesPenalty: moduleValue(weapon, 'plates_penalty'),
      first5DamageBonus: moduleValue(weapon, 'first5_damage_bonus'),
      last5DamageBonus: moduleValue(weapon, 'last5_damage_bonus'),
      perMissingHp: moduleValue(weapon, 'per_missing_hp'),
      burstSize: weapon.isBurstMode && weapon.burst ? weapon.burst.size : 1,
      burstDelay: weapon.isBurstMode && weapon.burst ? weapon.burst.delay : 0,
      burstRateOfFire: weapon.isBurstMode && weapon.burst ? weapon.burst.rateOfFire : 0,
      polyhedronTriggerDamage: targetPolyStat(target, 'stalker.tooltip.item.lifesaver_sniper.info.trigger_damage'),
      polyhedronBlockingDamage: targetPolyStat(target, 'stalker.tooltip.item.lifesaver_sniper.info.blocking_damage'),
      polyhedronRecharge: targetPolyStat(target, 'stalker.tooltip.item.lifesaver.info.recharge'),
      burnDamage: burnDamage,
      electroDamage: electroDamage,
      chemicalDamage: chemicalDamage,
      frostDamage: frostDamage,
      explosionDamage: explosionDamage,
      burnResistance: burnResistance,
      electroResistance: electroResistance,
      chemicalResistance: chemicalResistance,
      frostResistance: frostResistance,
      explosionResistance: explosionResistance
    };
  }

  function calcWeaponDamageNumber(value, level) {
    var bonus = LEVEL_BONUS[level] !== undefined ? LEVEL_BONUS[level] : 0;
    return num(value) * (1 + bonus / 100);
  }
  function bulletDamageCoefficient(bulletProtection, piercing, weaponPiercing, additionalHp) {
    return (100 + additionalHp) /
      (((100 + additionalHp) / 100) * (100 + bulletProtection - (piercing + weaponPiercing) / 100 * bulletProtection));
  }
  function secondaryDamage(resistance, damage, distanceDamage, modifier) {
    if (damage <= 0) return 0;
    return distanceDamage * modifier * (100 / (100 + resistance)) * (damage / 100);
  }
  function zoneModifier(modifier, hitZone, props) {
    var value = modifier;
    if (hitZone === 'head' && props.headDamageModifier > 0) value *= 1 + props.headDamageModifier / 100;
    else if (hitZone === 'limbs' && props.limbsDamageModifier > 0) value *= 1 + props.limbsDamageModifier / 100;
    return value;
  }
  function applyPlate(state, props, damage, hitZone) {
    var value = damage;
    if (hitZone === 'body' && state.plateDurability > 0 && !props.ignorePlates) {
      value *= state.plateProtection;
      var durabilityLoss = props.baseDirectDamageWithLevel * (1 - state.plateProtection);
      var plateModifier = (props.platesDamageModifier + props.platesPenalty) / 100;
      if (plateModifier !== 0) durabilityLoss *= 1 + plateModifier;
      state.plateDurability -= durabilityLoss;
    } else if (hitZone === 'body' && state.plateProtection >= 0 && !state.plateUsed) {
      state.plateUsed = true;
    }
    if (props.polyhedronTriggerDamage > 0 && state.polyhedronCooldown <= 0 && value > props.polyhedronTriggerDamage) {
      var before = value;
      value = Math.max(0, value - props.polyhedronBlockingDamage);
      state.polyhedronCooldown = props.polyhedronRecharge;
      state.polyhedronTriggeredThisShot = true;
      state.polyhedronBlockedDamageThisShot = before - value;
    }
    return value;
  }
  function calcBleedingLevel(state, props, damage, mode) {
    if (mode === 'off' || props.bleeding <= 0) return 0;
    var chance = props.bleeding / 100;
    var previous = state.bleedingAccumulator || 0;
    var add = 0;
    if (mode === 'scaled') add = damage / props.maxHp * 100 * chance;
    else if (mode === 'random') { if (Math.random() < chance) add = damage / props.maxHp * 100; }
    else if (mode === 'fixed') {
      var next = (state.bleedingFixedProgress || 0) + chance;
      if (next >= 1) { add = damage / props.maxHp * 100; state.bleedingFixedProgress = next - 1; }
      else state.bleedingFixedProgress = next;
    }
    state.bleedingAccumulator = previous + add;
    var level = state.bleedingAccumulator;
    return level <= 0 ? 0 : level <= 15 ? 1 : level <= 25 ? 2 : level <= 50 ? 3 : 4;
  }
  function applyHealing(state, props, interval, bleedingLevel, combustionPenalty, burningRegenPenalty) {
    var bleeding = BLEEDING_PENALTIES[bleedingLevel] || BLEEDING_PENALTIES[0];
    var healEfficiency = props.baseHealEfficiency - bleeding[1] / 100 - combustionPenalty;
    var regen = props.baseRegen - bleeding[0] - burningRegenPenalty;
    var heal = ((state.timeSinceLastHealStart <= props.healDuration ? props.periodHeal : 0) * healEfficiency + regen / 5) / 100 * props.maxHp * interval;
    var bleedDamage = ([0, 0, 0.01, 0.015, 0.02][bleedingLevel] || 0) * props.maxHp * interval;
    state.hp = Math.max(0, Math.min(state.hp + heal - bleedDamage, props.maxHp));
  }
  function finished(state, props) {
    return !!state.wasDamaged && (
      (state.hp >= props.maxHp - 0.001 && state.plateDurability <= 0 && (state.shots >= 100 || props.clipSize <= 400)) ||
      state.shots >= props.clipSize
    );
  }
  function reloadResult(distance) {
    return { distance: distance, shots: Infinity, time: Infinity, needsReload: true };
  }

  function calcTTKForDistance(weapon, target, hitZone, distance) {
    var props = buildProps(weapon, target, hitZone, distance);
    props.damageModifier = zoneModifier(props.damageModifier, hitZone, props);
    var bulletCoefficient = bulletDamageCoefficient(props.bulletProtection, props.piercing, props.weaponPiercing, props.additionalHp);
    var tear = secondaryDamage(props.tearResistance, props.tearDamage, props.damageOnDistance, props.damageModifier);
    var burn = secondaryDamage(props.burnResistance, props.burnDamage, props.damageOnDistance, props.damageModifier);
    var electro = secondaryDamage(props.electroResistance, props.electroDamage, props.damageOnDistance, props.damageModifier);
    var chemical = secondaryDamage(props.chemicalResistance, props.chemicalDamage, props.damageOnDistance, props.damageModifier);
    var frost = secondaryDamage(props.frostResistance, props.frostDamage, props.damageOnDistance, props.damageModifier);
    var explosion = secondaryDamage(props.explosionResistance, props.explosionDamage, props.damageOnDistance, props.damageModifier);
    var directDamage = props.damageOnDistance * bulletCoefficient * props.damageModifier;
    var shotDamage = directDamage + tear + burn + electro + chemical + frost + explosion;
    var shotInterval = props.rateOfFirePerSecond > 0 ? 1 / props.rateOfFirePerSecond : 0;
    var burstInterval = props.burstRateOfFire > 0 ? 1 / (props.burstRateOfFire / 60) : shotInterval;
    var combustionPenalty = props.combustion > 0 ? BURNING_PENALTIES.efficiency / 100 : 0;
    var burningRegenPenalty = props.combustion > 0 ? BURNING_PENALTIES.regeneration : 0;
    var state = {
      hp: props.maxHp,
      shots: 0,
      intervalsPassed: 0,
      plateDurability: props.plateDurability,
      plateProtection: 1 - (props.plateProtection || 0) / 100,
      plateUsed: false,
      timeSinceLastHealStart: 0,
      healTimeAccumulator: 0,
      wasDamaged: false,
      polyhedronCooldown: 0,
      polyhedronTriggeredThisShot: false,
      polyhedronBlockedDamageThisShot: 0,
      bleedingAccumulator: 0,
      bleedingFixedProgress: 0
    };
    var burstCounter = 0;
    while (state.hp > 0 && state.shots < props.clipSize) {
      var damage = shotDamage;
      var leftInClip = props.clipSize - state.shots;
      if (props.last5DamageBonus > 0 && leftInClip <= 5) damage *= 1 + props.last5DamageBonus / 100;
      if (props.first5DamageBonus > 0 && state.shots < 5) damage *= 1 + props.first5DamageBonus / 100;
      if (props.perMissingHp > 0) {
        var missing = Math.max(0, (props.maxHp - state.hp) / props.maxHp * 100);
        damage *= 1 + props.perMissingHp * missing / 100;
      }
      state.polyhedronTriggeredThisShot = false;
      state.polyhedronBlockedDamageThisShot = 0;
      var dealt = applyPlate(state, props, damage, hitZone);
      state.hp -= dealt;
      state.wasDamaged = true;
      state.shots++;
      burstCounter++;
      if (state.hp <= 0) break;
      // Как в Wiki: счётчик очереди увеличивается до расчёта интервала,
      // поэтому задержка добавляется к каждому N-му выстрелу очереди.
      var interval = shotInterval;
      if (props.burstSize > 1) {
        if (burstCounter >= props.burstSize) { interval = burstInterval + props.burstDelay; burstCounter = 0; }
        else interval = burstInterval;
      }
      var bleedingLevel = calcBleedingLevel(state, props, dealt, 'off');
      applyHealing(state, props, interval, bleedingLevel, combustionPenalty, burningRegenPenalty);
      state.intervalsPassed += interval;
      state.healTimeAccumulator += interval;
      state.polyhedronCooldown = Math.max(0, state.polyhedronCooldown - interval);
      if (state.healTimeAccumulator >= 1) {
        var seconds = Math.floor(state.healTimeAccumulator);
        state.timeSinceLastHealStart += seconds;
        state.healTimeAccumulator -= seconds;
      }
      if (finished(state, props)) return reloadResult(distance);
    }
    // Как в Wiki: если убийство пришлось ровно на последний патрон магазина,
    // движок всё равно помечает результат как «нужна перезарядка» (бесконечность).
    if (state.shots >= props.clipSize) return reloadResult(distance);
    return { distance: distance, shots: state.shots, time: Number(state.intervalsPassed.toFixed(2)), needsReload: false };
  }

  function generateHitPattern(distributedHitChances, clipSize) {
    var chances = distributedHitChances || {};
    var head = num(chances.head);
    var body = num(chances.body);
    var limbs = num(chances.limbs);
    var total = head + body + limbs;
    if (total > 1.01) {
      head /= total;
      body /= total;
      limbs = 1 - head - body;
    }
    var shots = Math.max(0, Math.floor(num(clipSize)));
    var headCount = Math.round(shots * head);
    var bodyCount = Math.round(shots * body);
    var limbsCount = shots - headCount - bodyCount;
    if (headCount < 0 || bodyCount < 0 || limbsCount < 0) throw new Error('Invalid hit pattern counts');
    var out = [];
    var i;
    for (i = 0; i < headCount; i++) out.push('head');
    for (i = 0; i < bodyCount; i++) out.push('body');
    for (i = 0; i < limbsCount; i++) out.push('limbs');
    return out.sort(function () { return Math.random() - 0.5; });
  }

  function getFixedMisses(clipSize, missChance) {
    var size = Math.max(0, Math.floor(num(clipSize)));
    var missCount = Math.round(size * num(missChance) / 100);
    var out = [];
    for (var i = 0; i < size; i++) out.push(true);
    for (var j = 0; j < missCount; j++) out[j] = false;
    return out.sort(function () { return Math.random() - 0.5; });
  }

  function getHitPatternWithOffset(hitPattern, offset) {
    var pattern = hitPattern || [];
    var index = num(offset);
    return function () {
      var value = pattern.length ? pattern[index % pattern.length] : 'body';
      index++;
      return value || 'body';
    };
  }

  function quantile(values, p) {
    var finite = [];
    for (var i = 0; i < values.length; i++) if (Number.isFinite(values[i])) finite.push(values[i]);
    if (!finite.length) return null;
    finite.sort(function (a, b) { return a - b; });
    var at = p / 100 * (finite.length - 1);
    var low = Math.floor(at);
    var high = Math.ceil(at);
    if (low === high) return finite[low];
    return finite[low] + (at - low) * (finite[high] - finite[low]);
  }

  function aggregateSimulationsPerDistance(simulations) {
    var runs = simulations || [];
    if (!runs.length) return [];
    var first = runs[0] || [];
    var distances = [];
    for (var d = 0; d < first.length; d++) distances.push(first[d] ? first[d].distance : d * 10);
    var totalRuns = runs.length;
    return distances.map(function (distance, index) {
      var times = runs.map(function (run) {
        var point = run && run[index];
        return point && typeof point.time === 'number' ? point.time : Infinity;
      });
      var finite = [];
      var infinite = 0;
      for (var i = 0; i < times.length; i++) {
        if (Number.isFinite(times[i])) finite.push(times[i]); else infinite++;
      }
      var meanFinite = finite.length ? finite.reduce(function (a, b) { return a + b; }, 0) / finite.length : null;
      return {
        distance: distance,
        median: quantile(times, 50),
        p05: quantile(times, 5),
        p95: quantile(times, 95),
        meanFinite: meanFinite,
        meanAll: infinite ? Infinity : times.reduce(function (a, b) { return a + b; }, 0) / totalRuns,
        infiniteProportion: totalRuns ? infinite / totalRuns : 0
      };
    });
  }

  function calcTTK(weapon, target, hitZone, maxDistance) {
    var max = maxDistance !== undefined ? maxDistance : (weapon && weapon.maxDistance || 0);
    var count = Math.floor(max / 10) + 1;
    var out = [];
    for (var i = 0; i < count; i++) out.push(calcTTKForDistance(weapon, target, hitZone, i * 10));
    return out;
  }

  function calcTTKForDistanceWithSimulation(weapon, target, distance, fixedMisses, hitPatternWithOffset, condition) {
    var props = buildProps(weapon, target, 'head', distance);
    var bulletCoefficient = bulletDamageCoefficient(props.bulletProtection, props.piercing, props.weaponPiercing, props.additionalHp);
    var shotInterval = props.rateOfFirePerSecond > 0 ? 1 / props.rateOfFirePerSecond : 0;
    var burstInterval = props.burstRateOfFire > 0 ? 1 / (props.burstRateOfFire / 60) : shotInterval;
    var combustionPenalty = props.combustion > 0 ? BURNING_PENALTIES.efficiency / 100 : 0;
    var burningRegenPenalty = props.combustion > 0 ? BURNING_PENALTIES.regeneration : 0;
    var state = {
      hp: props.maxHp, shots: 0, intervalsPassed: 0, plateDurability: props.plateDurability,
      plateProtection: 1 - (props.plateProtection || 0) / 100, plateUsed: false,
      timeSinceLastHealStart: 0, healTimeAccumulator: 0, wasDamaged: false, polyhedronCooldown: 0,
      polyhedronTriggeredThisShot: false, polyhedronBlockedDamageThisShot: 0,
      bleedingAccumulator: 0, bleedingFixedProgress: 0
    };
    var misses = fixedMisses || [];
    var nextHitZone = hitPatternWithOffset || getHitPatternWithOffset([], 0);
    var combatLog = [];
    var burstCounter = 0;

    function intervalFor(shotInBurst) {
      if (props.burstSize > 1) return shotInBurst >= props.burstSize ? burstInterval + props.burstDelay : burstInterval;
      return shotInterval;
    }
    function advance(interval, bleedingLevel) {
      applyHealing(state, props, interval, bleedingLevel, combustionPenalty, burningRegenPenalty);
      state.intervalsPassed += interval;
      state.healTimeAccumulator += interval;
      state.polyhedronCooldown = Math.max(0, state.polyhedronCooldown - interval);
      if (state.healTimeAccumulator >= 1) {
        var seconds = Math.floor(state.healTimeAccumulator);
        state.timeSinceLastHealStart += seconds;
        state.healTimeAccumulator -= seconds;
      }
    }
    function reloadWithLog() { var r = reloadResult(distance); r.combatLog = combatLog; return r; }
    function platePct() { return props.plateDurability > 0 ? state.plateDurability / props.plateDurability * 100 : 0; }

    while (state.hp > 0 && state.shots < props.clipSize) {
      var shotNumber = state.shots + 1;
      var timestamp = Number(state.intervalsPassed.toFixed(3));
      var hpBefore = state.hp;
      var plateBefore = platePct();
      var shotInBurst = burstCounter + 1;
      var interval = intervalFor(shotInBurst);
      var nextBurstCounter = props.burstSize > 1 && shotInBurst >= props.burstSize ? 0 : shotInBurst;

      if (misses[state.shots] === false) {
        advance(interval, 0);
        state.shots++;
        combatLog.push({ shotNumber: shotNumber, timestamp: timestamp, type: 'miss', hitZone: null,
          rawDamage: 0, dealtDamage: 0, targetHpBefore: hpBefore, targetHpAfter: state.hp, plateDurabilityPct: plateBefore });
        burstCounter = nextBurstCounter;
        if (finished(state, props)) return reloadWithLog();
        continue;
      }

      var hitZone = nextHitZone() || 'body';
      var rawZoneModifier = weapon.damageModifiers ? num(weapon.damageModifiers[hitZone]) : 1;
      var zoneMultiplier = zoneModifier(rawZoneModifier, hitZone, props);
      var distanceDamage = props.damageOnDistance;
      var tear = secondaryDamage(props.tearResistance, props.tearDamage, distanceDamage, zoneMultiplier);
      var burn = secondaryDamage(props.burnResistance, props.burnDamage, distanceDamage, zoneMultiplier);
      var electro = secondaryDamage(props.electroResistance, props.electroDamage, distanceDamage, zoneMultiplier);
      var chemical = secondaryDamage(props.chemicalResistance, props.chemicalDamage, distanceDamage, zoneMultiplier);
      var frost = secondaryDamage(props.frostResistance, props.frostDamage, distanceDamage, zoneMultiplier);
      var explosion = secondaryDamage(props.explosionResistance, props.explosionDamage, distanceDamage, zoneMultiplier);
      var rawDamage = distanceDamage * bulletCoefficient * zoneMultiplier + tear + burn + electro + chemical + frost + explosion;
      var leftInClip = props.clipSize - state.shots;
      if (props.last5DamageBonus > 0 && leftInClip <= 5) rawDamage *= 1 + props.last5DamageBonus / 100;
      if (props.first5DamageBonus > 0 && state.shots < 5) rawDamage *= 1 + props.first5DamageBonus / 100;
      if (props.perMissingHp > 0) {
        var missing = Math.max(0, (props.maxHp - state.hp) / props.maxHp * 100);
        rawDamage *= 1 + props.perMissingHp * missing / 100;
      }

      state.polyhedronTriggeredThisShot = false;
      state.polyhedronBlockedDamageThisShot = 0;
      var dealtDamage = applyPlate(state, props, rawDamage, hitZone);
      state.hp -= dealtDamage;
      state.wasDamaged = true;
      state.shots++;
      burstCounter = nextBurstCounter;
      var bleedingLevel = calcBleedingLevel(state, props, dealtDamage, (condition && condition.bleedingMode) || 'off');
      var regenHps = (props.periodHeal + props.baseRegen / 5) / 100 * props.maxHp;
      combatLog.push({
        shotNumber: shotNumber, timestamp: timestamp, type: 'hit', hitZone: hitZone,
        rawDamage: rawDamage, dealtDamage: dealtDamage, targetHpBefore: hpBefore, targetHpAfter: Math.max(0, state.hp),
        plateDurabilityPct: plateBefore, bleedingDps: bleedingLevel, regenHps: regenHps,
        polyhedronTriggered: state.polyhedronTriggeredThisShot, polyhedronBlockedDamage: state.polyhedronBlockedDamageThisShot
      });
      if (state.hp <= 0) break;
      advance(interval, bleedingLevel);
      if (finished(state, props)) return reloadWithLog();
    }

    if (state.shots >= props.clipSize) return reloadWithLog();
    return { distance: distance, shots: state.shots, time: Number(state.intervalsPassed.toFixed(2)), needsReload: false, combatLog: combatLog };
  }

  function calcTTKWithSimulation(weapon, target, maxDistance, fixedMisses, hitPattern, offset, condition) {
    var max = maxDistance !== undefined ? maxDistance : (weapon && weapon.maxDistance || 0);
    var count = Math.floor(max / 10) + 1;
    var out = [];
    for (var i = 0; i < count; i++) out.push(calcTTKForDistanceWithSimulation(weapon, target, i * 10, fixedMisses, getHitPatternWithOffset(hitPattern, offset), condition));
    return out;
  }

  function suitableAmmo(weapon, bullets) {
    var list = bullets || [];
    var itemId = String(weapon && (weapon.exbo_id || weapon.id) || '');
    var ids = SPECIAL_AMMO[itemId];
    if (ids) return list.filter(function (b) { return ids.indexOf(b.id) >= 0; });
    var prefix = String(weapon && weapon.ammoType && weapon.ammoType.en || '').toLowerCase();
    return list.filter(function (b) { return String(b.name && b.name.en || '').toLowerCase().indexOf(prefix) === 0; });
  }
  // Точный перенос findSuitableBullet из Wiki: какой патрон выбирается по умолчанию.
  function recommendedAmmo(weapon, bullets) {
    var list = bullets || [];
    var id = String(weapon && (weapon.exbo_id || weapon.id) || '');
    function byId(bid) { return list.find(function (b) { return b.id === bid; }) || null; }
    if (id === '4qnyn' || id === '4q17r') return byId('kr25j');
    if (id === 'knmdv') return byId('0o01');
    if (id === '4qn7r' || id === '3gnl1') return byId('mjr7');
    var prefix = String(weapon && weapon.ammoType && weapon.ammoType.en || '').toLowerCase();
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      var en = String(b.name && b.name.en || '').toLowerCase();
      var ru = String(b.name && b.name.ru || '');
      if (en.indexOf(prefix) === 0 && (ru.indexOf('бронебойный') >= 0 || ru.indexOf('СП-6') >= 0 || ru.indexOf('ПП') >= 0)) return b;
    }
    return null;
  }

  window.TTK_ENGINE = {
    calcTTK: calcTTK,
    calcTTKForDistance: calcTTKForDistance,
    calcTTKWithSimulation: calcTTKWithSimulation,
    calcTTKForDistanceWithSimulation: calcTTKForDistanceWithSimulation,
    generateHitPattern: generateHitPattern,
    getFixedMisses: getFixedMisses,
    getHitPatternWithOffset: getHitPatternWithOffset,
    aggregateSimulationsPerDistance: aggregateSimulationsPerDistance,
    calcWeaponDamageNumber: calcWeaponDamageNumber,
    damageOnDistance: damageOnDistance,
    suitableAmmo: suitableAmmo,
    recommendedAmmo: recommendedAmmo,
    hasChargeMode: hasChargeMode,
    isDirectDamageStat: isDirectDamageStat,
    moduleValue: moduleValue,
    LEVEL_BONUS: LEVEL_BONUS,
    BLEEDING_PENALTIES: BLEEDING_PENALTIES,
    BURNING_PENALTIES: BURNING_PENALTIES
  };
})();
