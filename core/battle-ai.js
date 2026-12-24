// Authentic Gen 9 Tactical Wild Pokémon Battle AI (Zero external dependencies)
// Factors: Abilities, Type/Ability Immunities, Weather, Stat Stages, Status Immunities,
// Disguise, Priority KO-Securing, Recovery Timing, Setup Timing, Accuracy/Multi-Hit, and Wild PP.
(function (global) {
  const { SPECIES_BY_ID } = require('./species-data.js');
  const { MOVES, getMove, getMovesAtLevel } = require('./moves-data.js');
  const { getTypeEffectiveness } = require('./type-chart.js');

  const STRUGGLE_MOVE = {
    id: 'struggle', zh: '挣扎', en: 'Struggle', type: 'normal', cat: 'phys',
    power: 50, pp: 1, priority: 0, contact: true, icon: '💢', color: '#dc2626', vfx: 'orb',
  };

  // Authentic Gen 9 move accuracies (omitted = 100% or bypasses accuracy)
  const MOVE_ACCURACY = {
    thunder: 0.70,
    hurricane: 0.70,
    iron_tail: 0.75,
    dragon_rush: 0.75,
    hydro_pump: 0.80,
    stone_edge: 0.80,
    fire_blast: 0.85,
    take_down: 0.85,
    will_o_wisp: 0.85,
    sleep_powder: 0.75,
    play_rough: 0.90,
    rock_slide: 0.90,
    zen_headbutt: 0.90,
    aqua_tail: 0.90,
    meteor_mash: 0.90,
    hyper_beam: 0.90,
    draco_meteor: 0.90,
    rock_throw: 0.90,
    thunder_wave: 0.90,
    toxic: 0.90,
    air_slash: 0.95,
    mud_shot: 0.95,
    razor_leaf: 0.95,
    fire_fang: 0.95,
    ice_fang: 0.95,
    thunder_fang: 0.95,
  };

  const RECOIL_HEAVY = new Set(['flare_blitz', 'double_edge']);
  const RECOIL_LIGHT = new Set(['take_down']);
  const DISGUISE_NUKE_PENALTY = new Set([
    'draco_meteor', 'close_combat', 'hyper_beam', 'flare_blitz',
    'outrage', 'dragon_ascent', 'double_edge',
  ]);
  const PURE_STAT_DROP_MOVES = new Set([
    'growl', 'leer', 'tail_whip', 'screech', 'string_shot',
    'charm', 'scary_face', 'fake_tears', 'metal_sound',
  ]);
  const STAT_DROP_SECONDARY = new Set([
    'crunch', 'shadow_ball', 'psychic', 'moonblast', 'energy_ball',
    'flash_cannon', 'mud_shot', 'bug_buzz', 'play_rough', 'razor_leaf',
  ]);
  const STATUS_OR_FLINCH_SECONDARY = new Set([
    'body_slam', 'discharge', 'thunderbolt', 'flamethrower', 'sludge_bomb',
    'ice_beam', 'air_slash', 'rock_slide', 'waterfall', 'zen_headbutt',
    'bite', 'dark_pulse', 'fire_fang', 'ice_fang', 'thunder_fang',
  ]);

  function stageMult(stage) {
    const s = Math.max(-6, Math.min(6, Number(stage) || 0));
    return s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
  }

  function getAbilityId(sp) {
    if (!sp || !sp.ability) return '';
    return typeof sp.ability === 'string' ? sp.ability : (sp.ability.id || '');
  }

  function normStatus(st) {
    return st ? String(st).toUpperCase() : '';
  }

  function normWeather(w) {
    if (!w) return null;
    const s = String(w).toLowerCase();
    if (s === 'sunnyday' || s === 'sun') return 'SunnyDay';
    if (s === 'raindance' || s === 'rain') return 'RainDance';
    if (s === 'sandstorm' || s === 'sand') return 'Sandstorm';
    if (s === 'snow' || s === 'hail') return 'Snow';
    return null;
  }

  function getEffectiveWeather(ctx) {
    const wildAb = getAbilityId(ctx.wildSp);
    const leadAb = getAbilityId(ctx.leadSp);
    if (wildAb === 'air_lock' || leadAb === 'air_lock') return null;
    return normWeather(ctx.weather);
  }

  function resolveMoveObj(moveId) {
    if (!moveId) return getMove('tackle');
    if (typeof moveId === 'object') return moveId;
    if (moveId === 'struggle') return STRUGGLE_MOVE;
    return getMove(moveId);
  }

  function resolveContext(rawCtx) {
    const ctx = rawCtx || {};
    const wild = ctx.wild || {};
    const lead = ctx.lead || {};
    const wildSp = ctx.wildSp || SPECIES_BY_ID.get(wild.speciesId) || { id: wild.speciesId || 0, types: ['normal'], rarity: 'common', ability: { id: '' } };
    const leadSp = ctx.leadSp || SPECIES_BY_ID.get(lead.speciesId) || { id: lead.speciesId || 0, types: ['normal'], rarity: 'common', ability: { id: '' } };
    const wildStats = ctx.wildStats || { maxHp: wild.maxHp || 100, atk: 50, def: 50, spa: 50, spd: 50, spe: 50 };
    const leadStats = ctx.leadStats || { maxHp: lead.maxHp || 100, atk: 50, def: 50, spa: 50, spd: 50, spe: 50 };
    const wildMaxHp = Math.max(1, Number(wild.maxHp || wildStats.maxHp) || 100);
    const wildHp = Math.max(0, wild.hp !== undefined && wild.hp !== null ? Number(wild.hp) : wildMaxHp);
    const leadMaxHp = Math.max(1, Number(lead.maxHp || leadStats.maxHp) || 100);
    const leadHp = Math.max(0, lead.hp !== undefined && lead.hp !== null ? Number(lead.hp) : leadMaxHp);
    const wildMoves = Array.isArray(ctx.wildMoves) && ctx.wildMoves.length
      ? ctx.wildMoves
      : (Array.isArray(wild.moves) && wild.moves.length
        ? wild.moves
        : getMovesAtLevel(wild.speciesId || wildSp.id, wild.level || 5));
    const wildBoosts = ctx.wildBoosts || {};
    const leadBoosts = ctx.leadBoosts || {};
    const weather = getEffectiveWeather({ wildSp, leadSp, weather: ctx.weather });
    const turn = Math.max(1, Number(ctx.turn) || 1);

    return {
      ...ctx,
      wild,
      wildSp,
      wildStats,
      wildMaxHp,
      wildHp,
      wildHpRatio: wildHp / wildMaxHp,
      wildMoves,
      wildMovePp: ctx.wildMovePp || null,
      wildBoosts,
      wildDisguiseBroken: Boolean(ctx.wildDisguiseBroken),
      lead,
      leadSp,
      leadStats,
      leadMaxHp,
      leadHp,
      leadHpRatio: leadHp / leadMaxHp,
      leadMoves: Array.isArray(ctx.leadMoves) ? ctx.leadMoves : null,
      leadBoosts,
      leadDisguiseBroken: Boolean(ctx.leadDisguiseBroken),
      weather,
      turn,
      wildAb: getAbilityId(wildSp),
      leadAb: getAbilityId(leadSp),
      wildStatus: normStatus(wild.status),
      leadStatus: normStatus(lead.status),
    };
  }

  function calcEffectiveSpeed(stats, boosts, status, abilityId, weather) {
    let spe = (Number(stats?.spe) || 50) * stageMult(boosts?.spe || 0);
    if (status === 'PAR') spe *= 0.5;
    if (abilityId === 'swift_swim' && weather === 'RainDance') spe *= 2.0;
    if (abilityId === 'chlorophyll' && weather === 'SunnyDay') spe *= 2.0;
    return Math.max(1, Math.floor(spe));
  }

  function getAiTier(wild, wildSp) {
    const sp = wildSp || SPECIES_BY_ID.get(wild?.speciesId);
    const lv = Number(wild?.level) || 1;
    if (sp?.rarity === 'legendary' || sp?.rarity === 'epic' || lv >= 35) return 'ace';
    if (lv >= 15 || sp?.rarity === 'rare') return 'tactical';
    return 'novice';
  }

  function isMoveUsablePp(wildMovePp, moveId) {
    if (!wildMovePp || wildMovePp[moveId] === undefined) return true;
    return Number(wildMovePp[moveId]) > 0;
  }

  // Computes exact Gen 9 expected damage & immunity metadata for a damaging move from attacker -> defender.
  function estimateAttackOutcome(attacker, atkSp, atkStats, atkBoosts, atkStatus, atkHp, atkMaxHp,
                                 defender, defSp, defStats, defBoosts, defStatus, defHp, defMaxHp,
                                 defDisguiseBroken, weather, turn, move) {
    const atkAb = getAbilityId(atkSp);
    const defAb = getAbilityId(defSp);
    const defTypes = defSp?.types || [];
    const atkTypes = atkSp?.types || [];

    if (!move || move.cat === 'status' || !move.power || move.id === 'splash') {
      return { estDmg: 0, eff: 1, moveType: move?.type || 'normal', blockedByAbility: null, blockedByType: false, hitsDisguise: false };
    }

    let moveType = move.type || 'normal';
    let abilityBpMult = 1.0;

    // Pixilate: Normal moves become Fairy with 1.2x power (Struggle is typeless/unchanged)
    if (atkAb === 'pixilate' && moveType === 'normal' && move.id !== 'struggle') {
      moveType = 'fairy';
      abilityBpMult *= 1.2;
    }

    // Defender Ability Immunities (checked BEFORE damage / Disguise)
    if (move.id !== 'struggle') {
      if (defAb === 'levitate' && moveType === 'ground') {
        return {
          estDmg: 0, eff: 0, moveType,
          blockedByAbility: 'levitate', penaltyScore: -200,
          reasonZh: '对手特性「飘浮」免疫地面属性招式',
          reasonEn: 'Foe Levitate grants immunity to Ground moves',
        };
      }
      if (defAb === 'water_absorb' && moveType === 'water') {
        return {
          estDmg: 0, eff: 0, moveType,
          blockedByAbility: 'water_absorb', penaltyScore: -250,
          reasonZh: '对手特性「蓄水」会吸收水属性并回复体力',
          reasonEn: 'Foe Water Absorb heals from Water moves',
        };
      }
      if (defAb === 'volt_absorb' && moveType === 'electric') {
        return {
          estDmg: 0, eff: 0, moveType,
          blockedByAbility: 'volt_absorb', penaltyScore: -250,
          reasonZh: '对手特性「蓄电」会吸收电属性并回复体力',
          reasonEn: 'Foe Volt Absorb heals from Electric moves',
        };
      }
      if (defAb === 'lightning_rod' && moveType === 'electric') {
        return {
          estDmg: 0, eff: 0, moveType,
          blockedByAbility: 'lightning_rod', penaltyScore: -250,
          reasonZh: '对手特性「避雷针」会吸收电属性并提升特攻',
          reasonEn: 'Foe Lightning Rod absorbs Electric moves & boosts SpA',
        };
      }
      if (defAb === 'flash_fire' && moveType === 'fire') {
        return {
          estDmg: 0, eff: 0, moveType,
          blockedByAbility: 'flash_fire', penaltyScore: -250,
          reasonZh: '对手特性「引火」会吸收火属性并强化火系招式',
          reasonEn: 'Foe Flash Fire absorbs Fire moves & powers up Fire attacks',
        };
      }
    }

    // Type Chart Immunity
    const eff = move.id === 'struggle' ? 1 : getTypeEffectiveness(moveType, defTypes);
    if (eff === 0) {
      return {
        estDmg: 0, eff: 0, moveType,
        blockedByAbility: null, blockedByType: true, penaltyScore: -200,
        reasonZh: '属性无效 (0×)，无法造成伤害',
        reasonEn: 'Target is immune to this type (0×)',
      };
    }

    // Disguise (Mimikyu): intact Disguise absorbs direct hit damage
    if (defSp?.id === 778 && !defDisguiseBroken) {
      return {
        estDmg: 0, eff, moveType,
        blockedByAbility: null, blockedByType: false, hitsDisguise: true,
      };
    }

    // Base Power & Authentic Gen 9 Multi-Hit / Conditional BP
    let rawBp = Number(move.power) || 0;
    let effectiveBp = rawBp;
    if (move.id === 'water_shuriken') {
      effectiveBp = 15 * 3.167; // ~47.5 effective BP across 2-5 hits
    } else if (move.id === 'dragon_darts') {
      effectiveBp = 50 * 2; // 100 effective BP across 2 hits
    } else if (move.id === 'hex' && defStatus) {
      effectiveBp = 130; // 2x BP when foe has a status condition
    }

    // Technician applies to moves with raw base power <= 60 (including per-hit multi-hit moves)
    if (atkAb === 'technician' && rawBp > 0 && rawBp <= 60) {
      effectiveBp *= 1.5;
    }

    effectiveBp *= abilityBpMult;

    // Solar Beam deals 0.5x power in Rain, Sandstorm, or Snow
    if (move.id === 'solar_beam' && (weather === 'RainDance' || weather === 'Sandstorm' || weather === 'Snow')) {
      effectiveBp *= 0.5;
    }

    // Pinch Starter Abilities (<= 1/3 HP)
    if (atkHp <= atkMaxHp / 3) {
      if ((atkAb === 'overgrow' && moveType === 'grass') ||
          (atkAb === 'blaze' && moveType === 'fire') ||
          (atkAb === 'torrent' && moveType === 'water')) {
        effectiveBp *= 1.5;
      }
    }

    // Offensive & Defensive Stats
    const isSpec = move.cat === 'spec';
    const atkStage = isSpec ? (atkBoosts?.spa || 0) : (atkBoosts?.atk || 0);
    let A = (Number(isSpec ? atkStats?.spa : atkStats?.atk) || 50) * stageMult(atkStage);

    if (!isSpec) {
      if (atkAb === 'huge_power') A *= 2.0;
      if (atkAb === 'guts' && atkStatus) {
        // Guts ignores Burn's 0.5x penalty and boosts physical Attack by 1.5x
        A *= 1.5;
      } else if (atkStatus === 'BRN') {
        A *= 0.5;
      }
    }

    // Psystrike targets physical Defense even though it is a Special move
    const hitsPhysDef = !isSpec || move.id === 'psystrike';
    const defStage = hitsPhysDef ? (defBoosts?.def || 0) : (defBoosts?.spd || 0);
    let D = (Number(hitsPhysDef ? defStats?.def : defStats?.spd) || 50) * stageMult(defStage);

    // Weather Defense Boosts (Gen 9)
    if (weather === 'Sandstorm' && !hitsPhysDef && defTypes.includes('rock')) {
      D *= 1.5;
    }
    if (weather === 'Snow' && hitsPhysDef && defTypes.includes('ice')) {
      D *= 1.5;
    }

    // STAB (including Adaptability & Turn-1 Protean)
    const hasNaturalStab = move.id !== 'struggle' && atkTypes.includes(moveType);
    const hasProteanStab = move.id !== 'struggle' && atkAb === 'protean' && turn <= 1;
    const isStab = hasNaturalStab || hasProteanStab;
    const stabMult = isStab ? (atkAb === 'adaptability' ? 2.0 : 1.5) : 1.0;

    // Weather Damage Modifiers
    let weatherMult = 1.0;
    if (weather === 'SunnyDay') {
      if (moveType === 'fire') weatherMult = 1.5;
      else if (moveType === 'water') weatherMult = 0.5;
    } else if (weather === 'RainDance') {
      if (moveType === 'water') weatherMult = 1.5;
      else if (moveType === 'fire') weatherMult = 0.5;
    }

    // Defender Damage Reduction Abilities
    let defAbMult = 1.0;
    if (defAb === 'thick_fat' && (moveType === 'fire' || moveType === 'ice')) {
      defAbMult *= 0.5;
    }
    if (defAb === 'multiscale' && defHp >= defMaxHp) {
      defAbMult *= 0.5;
    }

    const lv = Math.max(1, Number(attacker?.level) || 5);
    const base = ((((2 * lv) / 5 + 2) * effectiveBp * (A / Math.max(1, D))) / 50) + 2;
    let estDmg = Math.max(1, Math.floor(base * stabMult * eff * weatherMult * defAbMult * 0.925));

    if (move.falseSwipe) {
      estDmg = Math.max(0, Math.min(estDmg, Math.max(0, defHp - 1)));
    }

    return {
      estDmg,
      eff,
      moveType,
      isStab,
      blockedByAbility: null,
      blockedByType: false,
      hitsDisguise: false,
    };
  }

  function summarizeWildOffense(c) {
    let bestDmg = 0;
    let bestFastDmg = 0;
    let hasPhysAtk = false;
    let hasSpecAtk = false;
    let hasHex = false;

    for (const mid of c.wildMoves) {
      if (!isMoveUsablePp(c.wildMovePp, mid)) continue;
      const mv = resolveMoveObj(mid);
      if (mv.id === 'hex') hasHex = true;
      if (mv.cat === 'status' || !mv.power || mv.id === 'splash') continue;

      const out = estimateAttackOutcome(
        c.wild, c.wildSp, c.wildStats, c.wildBoosts, c.wildStatus, c.wildHp, c.wildMaxHp,
        c.lead, c.leadSp, c.leadStats, c.leadBoosts, c.leadStatus, c.leadHp, c.leadMaxHp,
        c.leadDisguiseBroken, c.weather, c.turn, mv
      );
      if (out.blockedByAbility || out.blockedByType) continue;

      if (mv.cat === 'phys') hasPhysAtk = true;
      if (mv.cat === 'spec') hasSpecAtk = true;

      const isTwoTurn = (mv.id === 'solar_beam' && c.weather !== 'SunnyDay') || mv.id === 'dig';
      if (out.estDmg > bestDmg) bestDmg = out.estDmg;
      if (!isTwoTurn && out.estDmg > bestFastDmg) bestFastDmg = out.estDmg;
    }

    return {
      bestDmg,
      bestFastDmg,
      canOhko: bestFastDmg >= c.leadHp * 0.95,
      can2hko: bestDmg * 2 >= c.leadHp * 0.95,
      hasPhysAtk,
      hasSpecAtk,
      hasHex,
    };
  }

  function estimateLeadThreat(c) {
    if (c.leadMoves && c.leadMoves.length) {
      let maxThreat = 0;
      for (const mid of c.leadMoves) {
        const mv = resolveMoveObj(mid);
        if (mv.cat === 'status' || !mv.power || mv.id === 'splash') continue;
        const out = estimateAttackOutcome(
          c.lead, c.leadSp, c.leadStats, c.leadBoosts, c.leadStatus, c.leadHp, c.leadMaxHp,
          c.wild, c.wildSp, c.wildStats, c.wildBoosts, c.wildStatus, c.wildHp, c.wildMaxHp,
          c.wildDisguiseBroken, c.weather, c.turn, mv
        );
        if (out.estDmg > maxThreat) maxThreat = out.estDmg;
      }
      return maxThreat;
    }

    // Fallback conservative threat estimate when leadMoves aren't provided:
    // assume a neutral 80 BP STAB attack using the lead's stronger offensive stat.
    const leadAtk = (Number(c.leadStats.atk) || 50) * stageMult(c.leadBoosts.atk || 0) * (c.leadAb === 'huge_power' ? 2 : 1);
    const leadSpa = (Number(c.leadStats.spa) || 50) * stageMult(c.leadBoosts.spa || 0);
    const useSpec = leadSpa > leadAtk;
    const A = useSpec ? leadSpa : (c.leadStatus === 'BRN' && c.leadAb !== 'guts' ? leadAtk * 0.5 : leadAtk);
    const D = useSpec
      ? (Number(c.wildStats.spd) || 50) * stageMult(c.wildBoosts.spd || 0)
      : (Number(c.wildStats.def) || 50) * stageMult(c.wildBoosts.def || 0);
    const lv = Math.max(1, Number(c.lead.level) || 5);
    const base = ((((2 * lv) / 5 + 2) * 80 * (A / Math.max(1, D))) / 50) + 2;
    return Math.max(1, Math.floor(base * 1.5 * 0.925));
  }

  function scoreDisguiseBreaker(c, move) {
    let score = 62;
    const prio = move.priority || 0;
    const pp = move.pp || 15;
    const bp = move.power || 0;
    const acc = MOVE_ACCURACY[move.id] || 1.0;

    if (prio > 0) score += 28 + Math.min(8, prio * 4);
    if (pp >= 20 || (bp > 0 && bp <= 60)) score += 10;

    // Strongly penalize drawback / recoil / recharge / lock / low-PP nukes into intact Disguise
    if (DISGUISE_NUKE_PENALTY.has(move.id)) {
      score -= 52;
    } else if (pp <= 5) {
      score -= 22;
    }

    if ((move.id === 'solar_beam' && c.weather !== 'SunnyDay') || move.id === 'dig') {
      score -= 35;
    }

    if (acc < 0.95) {
      score -= Math.round((1 - acc) * 50);
    }

    const isSafe = score >= 65;
    return {
      moveId: move.id,
      move,
      score: Math.round(score * 10) / 10,
      usable: true,
      estDmg: 0,
      reasonZh: isSafe ? '安全先手/低耗破除对手「画皮」' : '画皮未破，避免浪费高代价大招',
      reasonEn: isSafe ? 'Safe move to pop foe Disguise' : 'Avoid wasting high-cost nuke into intact Disguise',
    };
  }

  function scoreStatusMove(c, move, offense, wildEffSpe, leadEffSpe) {
    const id = move.id;
    const leadTypes = c.leadSp?.types || [];

    if (id === 'splash') {
      return {
        moveId: id, move, score: -100, usable: true, estDmg: 0,
        reasonZh: '跃起没有任何效果', reasonEn: 'Splash has no effect',
      };
    }

    if (id === 'transform') {
      const score = c.wildSp?.id === 132 ? 90 : 40;
      return {
        moveId: id, move, score, usable: true, estDmg: 0,
        reasonZh: '变身复制对手形态与招式', reasonEn: 'Transform into the opposing Pokémon',
      };
    }

    if (id === 'recover') {
      if (c.wildHpRatio >= 0.85) {
        return {
          moveId: id, move, score: -80, usable: true, estDmg: 0,
          reasonZh: '体力充沛，无需自我再生', reasonEn: 'HP already high — skip Recover',
        };
      }
      const threat = estimateLeadThreat(c);
      const wildFaster = wildEffSpe > leadEffSpe;
      const hpAfterHeal = Math.min(c.wildMaxHp, c.wildHp + Math.floor(c.wildMaxHp * 0.5));

      if (c.wildHpRatio <= 0.52) {
        // High priority recovery band (+75 to +105)
        let score = 78 + ((0.52 - c.wildHpRatio) / 0.52) * 27;

        // Check survivability: can wild actually live to benefit from healing?
        if (wildFaster) {
          if (hpAfterHeal <= threat * 0.95) {
            score -= 48; // Guaranteed to die even after healing
          } else {
            score += 6;
          }
        } else {
          // Slower: must survive the incoming hit BEFORE Recover fires
          if (c.wildHp <= threat * 0.95) {
            score -= 50;
          } else if (hpAfterHeal <= threat * 1.05) {
            score -= 18;
          }
        }

        // If wild can finish off the lead immediately and outspeeds, favor the KO
        if (offense.canOhko && wildFaster) {
          score -= 22;
        }

        score = Math.max(-20, Math.min(105, score));
        return {
          moveId: id, move, score: Math.round(score * 10) / 10, usable: true, estDmg: 0,
          reasonZh: score >= 60 ? '体力偏低，使用自我再生稳住战局' : '回复难以挽回致命威胁',
          reasonEn: score >= 60 ? 'Low HP — Recover to stay healthy' : 'Healing cannot save from incoming KO',
        };
      }

      // Mid HP band (0.52 < ratio < 0.85): modest +15 to +35
      const frac = (0.85 - c.wildHpRatio) / (0.85 - 0.52);
      const score = 15 + frac * 20;
      return {
        moveId: id, move, score: Math.round(score * 10) / 10, usable: true, estDmg: 0,
        reasonZh: '体力尚可，择机回复', reasonEn: 'Moderate HP — optional recovery',
      };
    }

    if (id === 'will_o_wisp') {
      if (c.leadStatus || leadTypes.includes('fire') || c.leadAb === 'flash_fire') {
        return {
          moveId: id, move, score: -150, usable: true, estDmg: 0,
          reasonZh: '对手免疫灼伤或已有异常状态', reasonEn: 'Foe is immune to Burn or already statused',
        };
      }
      if (c.leadAb === 'guts') {
        return {
          moveId: id, move, score: -120, usable: true, estDmg: 0,
          reasonZh: '避免灼伤触发对手「毅力」物攻强化', reasonEn: 'Avoid triggering foe Guts (+50% Atk)',
        };
      }
      const isPhysicalThreat = (Number(c.leadStats.atk) || 50) >= (Number(c.leadStats.spa) || 50);
      let score = isPhysicalThreat ? 72 : 42;
      if (offense.hasHex) score += 6;
      if (offense.canOhko) score *= 0.3;
      else if (c.leadHpRatio < 0.25) score *= 0.45;
      return {
        moveId: id, move, score: Math.round(score * 10) / 10, usable: true, estDmg: 0,
        reasonZh: isPhysicalThreat ? '灼伤削弱对手物攻手火力' : '施加灼伤持续消耗体力',
        reasonEn: isPhysicalThreat ? 'Burn cripples physical attacker' : 'Burn inflicts chip damage',
      };
    }

    if (id === 'thunder_wave') {
      if (c.leadStatus || leadTypes.includes('electric') || leadTypes.includes('ground') ||
          c.leadAb === 'volt_absorb' || c.leadAb === 'lightning_rod') {
        return {
          moveId: id, move, score: -150, usable: true, estDmg: 0,
          reasonZh: '对手免疫麻痹或已有异常状态', reasonEn: 'Foe is immune to Paralysis or already statused',
        };
      }
      if (c.leadAb === 'guts') {
        return {
          moveId: id, move, score: -115, usable: true, estDmg: 0,
          reasonZh: '避免麻痹触发对手「毅力」物攻强化', reasonEn: 'Avoid triggering foe Guts (+50% Atk)',
        };
      }
      const leadFaster = leadEffSpe > wildEffSpe;
      let score = leadFaster ? 76 : 46;
      if (offense.hasHex) score += 6;
      if (offense.canOhko) score *= 0.3;
      else if (c.leadHpRatio < 0.25) score *= 0.45;
      return {
        moveId: id, move, score: Math.round(score * 10) / 10, usable: true, estDmg: 0,
        reasonZh: leadFaster ? '麻痹对手高速威胁夺取先手' : '施加麻痹干扰对手行动',
        reasonEn: leadFaster ? 'Paralyze faster foe to seize speed control' : 'Paralyze foe to disrupt turns',
      };
    }

    if (id === 'toxic') {
      if (c.leadStatus || leadTypes.includes('poison') || leadTypes.includes('steel')) {
        return {
          moveId: id, move, score: -150, usable: true, estDmg: 0,
          reasonZh: '对手免疫剧毒或已有异常状态', reasonEn: 'Foe is immune to Poison or already statused',
        };
      }
      if (c.leadAb === 'guts') {
        return {
          moveId: id, move, score: -120, usable: true, estDmg: 0,
          reasonZh: '避免剧毒触发对手「毅力」物攻强化', reasonEn: 'Avoid triggering foe Guts (+50% Atk)',
        };
      }
      let score;
      if (offense.canOhko) {
        score = 16;
      } else if (!offense.can2hko && c.leadHpRatio >= 0.5) {
        score = 68;
      } else {
        score = 42;
      }
      if (offense.hasHex && !offense.canOhko) score += 6;
      return {
        moveId: id, move, score: Math.round(score * 10) / 10, usable: true, estDmg: 0,
        reasonZh: '用剧毒持续瓦解高耐久对手', reasonEn: 'Badly poison bulky foe for escalating damage',
      };
    }

    if (id === 'sleep_powder') {
      if (c.leadStatus || leadTypes.includes('grass')) {
        return {
          moveId: id, move, score: -150, usable: true, estDmg: 0,
          reasonZh: '对手免疫催眠粉或已有异常状态', reasonEn: 'Foe is immune to Sleep Powder or already statused',
        };
      }
      let score = offense.canOhko ? 22 : (c.leadHpRatio >= 0.5 ? 82 : 58);
      if (offense.hasHex && !offense.canOhko) score += 4;
      return {
        moveId: id, move, score: Math.round(score * 10) / 10, usable: true, estDmg: 0,
        reasonZh: '催眠粉使健康对手陷入睡眠', reasonEn: 'Put healthy foe to sleep',
      };
    }

    if (id === 'swords_dance' || id === 'dragon_dance' || id === 'calm_mind') {
      const isCalmMind = id === 'calm_mind';
      const curBoost = isCalmMind ? (c.wildBoosts.spa || 0) : (c.wildBoosts.atk || 0);
      if (curBoost >= 4) {
        return {
          moveId: id, move, score: -100, usable: true, estDmg: 0,
          reasonZh: '能力强化已足够，直接进攻更佳', reasonEn: 'Offense already heavily boosted',
        };
      }
      const hasMatchingAttacks = isCalmMind ? offense.hasSpecAtk : offense.hasPhysAtk;
      if (!hasMatchingAttacks) {
        return {
          moveId: id, move, score: -80, usable: true, estDmg: 0,
          reasonZh: '缺少匹配类型的攻击招式，放弃强化', reasonEn: 'No matching attacking moves to benefit from setup',
        };
      }
      if (c.wildHpRatio < 0.45) {
        return {
          moveId: id, move, score: -40, usable: true, estDmg: 0,
          reasonZh: '体力过低，不宜冒险强化', reasonEn: 'HP too low to safely set up',
        };
      }
      if (offense.canOhko) {
        return {
          moveId: id, move, score: 15, usable: true, estDmg: 0,
          reasonZh: '已可一击击倒，无需继续强化', reasonEn: 'Already in OHKO range — no need to set up',
        };
      }

      let score;
      if (c.wildHpRatio >= 0.65) {
        score = id === 'swords_dance' ? 72 : 68;
        if (id === 'dragon_dance' && wildEffSpe < leadEffSpe) score += 10;
      } else {
        score = id === 'swords_dance' ? 42 : 38;
        if (id === 'dragon_dance' && wildEffSpe < leadEffSpe) score += 8;
      }

      // Intact Disguise gives a safe setup turn
      if (c.wildSp?.id === 778 && !c.wildDisguiseBroken) {
        score += 12;
      }

      // Diminishing returns when already boosted
      if (curBoost >= 2) score -= 18;
      else if (curBoost === 1) score -= 8;

      return {
        moveId: id, move, score: Math.round(score * 10) / 10, usable: true, estDmg: 0,
        reasonZh: '体力充裕，强化能力准备推队', reasonEn: 'Healthy HP — set up stats to sweep',
      };
    }

    // Pure stat-drop moves vs Clear Body
    if (PURE_STAT_DROP_MOVES.has(id) && c.leadAb === 'clear_body') {
      return {
        moveId: id, move, score: -150, usable: true, estDmg: 0,
        reasonZh: '对手特性「恒净之躯」免疫能力下降', reasonEn: 'Foe Clear Body prevents stat drops',
      };
    }

    return {
      moveId: id, move, score: 20, usable: true, estDmg: 0,
      reasonZh: '辅助变化招式', reasonEn: 'Utility status move',
    };
  }

  function scoreMove(rawCtx, moveId) {
    const c = resolveContext(rawCtx);
    const move = resolveMoveObj(moveId);
    const resolvedId = move.id;

    // 1. PP Check
    if (!isMoveUsablePp(c.wildMovePp, resolvedId)) {
      return {
        moveId: resolvedId,
        move,
        score: -9999,
        usable: false,
        estDmg: 0,
        reasonZh: 'PP 已耗尽',
        reasonEn: 'Out of PP',
      };
    }

    const wildEffSpe = calcEffectiveSpeed(c.wildStats, c.wildBoosts, c.wildStatus, c.wildAb, c.weather);
    const leadEffSpe = calcEffectiveSpeed(c.leadStats, c.leadBoosts, c.leadStatus, c.leadAb, c.weather);

    // 2. Status / Recovery / Setup Moves
    if (move.cat === 'status' || !move.power || resolvedId === 'splash') {
      const offense = summarizeWildOffense(c);
      return scoreStatusMove(c, move, offense, wildEffSpe, leadEffSpe);
    }

    // 3. Damaging Move Evaluation (Immunities, Disguise, Gen 9 Damage Formula)
    const out = estimateAttackOutcome(
      c.wild, c.wildSp, c.wildStats, c.wildBoosts, c.wildStatus, c.wildHp, c.wildMaxHp,
      c.lead, c.leadSp, c.leadStats, c.leadBoosts, c.leadStatus, c.leadHp, c.leadMaxHp,
      c.leadDisguiseBroken, c.weather, c.turn, move
    );

    if (out.blockedByAbility || out.blockedByType) {
      return {
        moveId: resolvedId,
        move,
        score: out.penaltyScore,
        usable: true,
        estDmg: 0,
        reasonZh: out.reasonZh,
        reasonEn: out.reasonEn,
      };
    }

    if (out.hitsDisguise) {
      return scoreDisguiseBreaker(c, move);
    }

    const estDmg = out.estDmg;
    const leadHp = Math.max(1, c.leadHp);
    let score = Math.min(1.15, estDmg / leadHp) * 100;

    // Accuracy & Weather-Dependent Move Modifiers
    let accFactor = 1.0;
    let twoTurnMove = false;
    const baseAcc = MOVE_ACCURACY[resolvedId] || 1.0;

    if (resolvedId === 'solar_beam') {
      if (c.weather === 'SunnyDay') {
        accFactor = 1.0;
      } else {
        twoTurnMove = true;
        accFactor = 0.55;
      }
    } else if (resolvedId === 'dig') {
      twoTurnMove = true;
      accFactor = c.wildHpRatio >= 0.75 ? 0.85 : (c.wildHpRatio < 0.35 ? 0.55 : 0.72);
    } else if (resolvedId === 'hyper_beam') {
      accFactor = estDmg >= leadHp ? 0.96 : 0.78;
    } else if (resolvedId === 'thunder' || resolvedId === 'hurricane') {
      if (c.weather === 'RainDance') {
        accFactor = 1.15;
      } else if (c.weather === 'SunnyDay') {
        accFactor = 0.55;
      } else {
        accFactor = 0.78;
      }
    } else if (baseAcc < 1.0) {
      // Gentle accuracy scaling so reliable moves win close ties
      accFactor = 0.6 + 0.4 * baseAcc;
    }

    score *= accFactor;

    // Avoid 2-turn Solar Beam charge when wild HP < 45% outside Sun
    if (resolvedId === 'solar_beam' && c.weather !== 'SunnyDay' && c.wildHpRatio < 0.45) {
      score -= 35;
    }

    // Lethal KO & Priority KO Bonuses (only for immediate 1-turn moves, never False Swipe)
    const prio = move.priority || 0;
    const canImmediateKo = !twoTurnMove && !move.falseSwipe;
    const isPriorityKo = canImmediateKo && prio > 0 && estDmg >= leadHp * 0.92 && wildEffSpe <= leadEffSpe * 1.15;
    const isLethalKo = canImmediateKo && (estDmg >= leadHp * 0.95 || isPriorityKo);

    let reasonZh = out.eff >= 2 ? '效果拔群的高伤害进攻' : '稳定输出招式';
    let reasonEn = out.eff >= 2 ? 'Super-effective high-damage attack' : 'Solid damaging attack';

    if (isLethalKo) {
      const effectiveAcc = (resolvedId === 'thunder' || resolvedId === 'hurricane')
        ? (c.weather === 'RainDance' ? 1.0 : c.weather === 'SunnyDay' ? 0.5 : 0.7)
        : baseAcc;
      score += 65 * (0.8 + 0.2 * effectiveAcc);
      reasonZh = '可一击击倒对手！';
      reasonEn = 'Secures the KO!';
      if (isPriorityKo) {
        score += 45;
        reasonZh = '先制招式收割残血对手！';
        reasonEn = 'Priority finisher secures the KO before foe acts!';
      }
    }

    // Drain Bonus (Draining Kiss heals 75% of damage dealt)
    if (resolvedId === 'draining_kiss' && c.wildHpRatio < 0.75) {
      const healAmt = Math.min(c.wildMaxHp - c.wildHp, Math.floor(Math.min(estDmg, leadHp) * 0.75));
      const drainBonus = Math.min(35, (healAmt / c.wildMaxHp) * 85);
      score += drainBonus;
      if (drainBonus >= 10 && !isLethalKo) {
        reasonZh = '吸取体力同时造成伤害';
        reasonEn = 'Drains HP while dealing damage';
      }
    }

    // Recoil Risk Penalty when HP < 35% unless securing KO
    if (!isLethalKo && c.wildHpRatio < 0.35) {
      if (RECOIL_HEAVY.has(resolvedId)) {
        const recoil = Math.floor(Math.min(estDmg, leadHp) / 3);
        score -= recoil >= c.wildHp ? 35 : 22;
      } else if (RECOIL_LIGHT.has(resolvedId)) {
        const recoil = Math.floor(Math.min(estDmg, leadHp) / 4);
        score -= recoil >= c.wildHp ? 25 : 12;
      }
    }

    // Minor self-drop / lock penalty when not KOing so clean equivalent STAB is preferred
    if (!isLethalKo) {
      if (resolvedId === 'draco_meteor') score -= 8;
      else if (resolvedId === 'close_combat' || resolvedId === 'dragon_ascent' || resolvedId === 'outrage') score -= 5;
    }

    // False Swipe is useless if foe is already at 1 HP
    if (move.falseSwipe && leadHp <= 1) {
      score = -50;
    }

    // Small Secondary Effect Bonuses
    if (resolvedId === 'fiery_dance' && (c.wildBoosts.spa || 0) < 6) {
      score += 7;
    } else if (resolvedId === 'meteor_mash' && (c.wildBoosts.atk || 0) < 6) {
      score += 4;
    } else if (STAT_DROP_SECONDARY.has(resolvedId) && c.leadAb !== 'clear_body') {
      score += 2;
    } else if (STATUS_OR_FLINCH_SECONDARY.has(resolvedId)) {
      score += 2;
    }

    // Weather-specific explanatory reason tags
    if (resolvedId === 'solar_beam' && c.weather === 'SunnyDay' && !isLethalKo) {
      reasonZh = '晴天下免蓄力瞬发日光束！';
      reasonEn = 'Instant 1-turn Solar Beam in Sun!';
    } else if ((resolvedId === 'thunder' || resolvedId === 'hurricane') && c.weather === 'RainDance' && !isLethalKo) {
      reasonZh = '雨天下必中强力大招！';
      reasonEn = '100% accurate high-power move in Rain!';
    } else if (resolvedId === 'hex' && c.leadStatus && !isLethalKo) {
      reasonZh = '对手处于异常状态，祸不单行威力翻倍！';
      reasonEn = 'Double-power Hex against statused foe!';
    }

    return {
      moveId: resolvedId,
      move,
      score: Math.round(score * 10) / 10,
      usable: true,
      estDmg,
      reasonZh,
      reasonEn,
    };
  }

  function softmaxPick(candidates, temperature) {
    if (candidates.length === 1) return candidates[0];
    const maxScore = candidates[0].score;
    const weights = candidates.map((item) => Math.exp((item.score - maxScore) / Math.max(0.5, temperature)));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < candidates.length; i++) {
      r -= weights[i];
      if (r <= 0) return candidates[i];
    }
    return candidates[0];
  }

  function chooseWildMove(rawCtx) {
    const c = resolveContext(rawCtx);
    const tier = getAiTier(c.wild, c.wildSp);
    const moveIds = c.wildMoves.length ? c.wildMoves : ['tackle'];

    const scored = moveIds.map((mid) => scoreMove(c, mid));
    const usable = scored.filter((item) => item.usable);

    // All moves out of PP -> forced to Struggle!
    if (usable.length === 0) {
      return {
        moveId: 'struggle',
        move: STRUGGLE_MOVE,
        score: 0,
        estDmg: 0,
        usable: true,
        tier,
        allOutOfPp: true,
        reasonZh: '招式 PP 耗尽，被迫挣扎！',
        reasonEn: 'Out of PP — forced to Struggle!',
        candidates: scored,
      };
    }

    // Sort descending by score, breaking ties by higher estDmg then higher priority
    usable.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.estDmg !== a.estDmg) return b.estDmg - a.estDmg;
      return (b.move.priority || 0) - (a.move.priority || 0);
    });

    if (c.deterministic || usable.length === 1) {
      const top = usable[0];
      return {
        ...top,
        tier,
        allOutOfPp: false,
        candidates: scored,
      };
    }

    // Always filter out negative-score immune/pointless moves whenever ANY positive-score move exists
    const positive = usable.filter((item) => item.score > 0);
    const pool = positive.length > 0 ? positive : [usable[0]];
    const top = pool[0];

    let picked = top;
    if (pool.length > 1) {
      if (tier === 'ace') {
        // Ace AI: ~88% top / ~12% close 2nd move via low-temperature softmax; strictly top if clear gap
        const close = pool.slice(0, 2).filter((item) => top.score - item.score <= 12);
        picked = close.length > 1 ? softmaxPick(close, 2.5) : top;
      } else if (tier === 'tactical') {
        // Tactical AI: medium-temperature softmax across competitive moves
        const competitive = pool.filter((item) => top.score - item.score <= 35);
        picked = competitive.length > 1 ? softmaxPick(competitive, 15.0) : top;
      } else {
        // Novice AI: wider natural variance across positive-score moves only
        picked = softmaxPick(pool, 35.0);
      }
    }

    return {
      ...picked,
      tier,
      allOutOfPp: false,
      candidates: scored,
    };
  }

  const api = {
    chooseWildMove,
    scoreMove,
    getAiTier,
    STRUGGLE_MOVE,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.PokeBattleAI = api;
})(typeof window !== 'undefined' ? window : globalThis);
