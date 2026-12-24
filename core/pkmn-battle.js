// Official Pokémon Showdown (@pkmn/sim) Persistent Gen 9 Turn-Based Battle Engine Adapter for PokéRanch
// Executes authentic Gen 9 main-series mechanics with persistent Battle.toJSON() / Battle.fromJSON():
//   - Real Abilities (Huge Power, Disguise, Intimidate, Drizzle, Drought, Sand Stream, Multiscale, Protean, Flame Body, Trace, etc.)
//   - Real Held Items (Leftovers, Life Orb, Focus Sash, Choice Band, Choice Specs, Sitrus Berry)
//   - Real Status / Setup / Recovery / 2-Turn / Multi-Hit / Lock Moves (Solar Beam, Outrage, Sleep Powder, Draining Kiss, Recover, etc.)
//   - Real Weather & Duration Tracking (5-turn Rain/Sun/Sandstorm/Snow fade), Persistent Toxic/Sleep/Confusion/PP/Disable
//   - Authentic Hold Back (1-HP catch safety without premature KO), Wild-Only Counterattacks (Ball throw / Medicine)
const { SPECIES_BY_ID, NATURES, BAG_ITEMS } = require('./species-data.js');
const { MOVES, getMove, getMovesAtLevel } = require('./moves-data.js');
const { getTypeEffectiveness } = require('./type-chart.js');

let sim = null;
try {
  sim = require('./vendor/pkmn-sim.cjs');
} catch {
  try { sim = require('@pkmn/sim'); } catch {}
}

const ABILITY_ZH_MAP = {
  'Huge Power': '大力士',
  Disguise: '画皮',
  Intimidate: '威吓',
  Overgrow: '茂盛',
  Blaze: '猛火',
  Torrent: '激流',
  Static: '静电',
  FlashFire: '引火',
  'Flash Fire': '引火',
  Levitate: '飘浮',
  'Cursed Body': '诅咒之躯',
  Technician: '技术高手',
  'Swift Swim': '悠游自如',
  'Water Absorb': '蓄水',
  'Volt Absorb': '蓄电',
  Synchronize: '同步',
  Pixilate: '妖精皮肤',
  'Thick Fat': '厚脂肪',
  'Shed Skin': '蜕皮',
  Multiscale: '多重鳞片',
  Guts: '毅力',
  'Sand Stream': '扬沙',
  'Speed Boost': '加速',
  Trace: '复制',
  'Clear Body': '恒净之躯',
  'Rough Skin': '粗糙皮肤',
  'Inner Focus': '精神力',
  'Flame Body': '火焰之躯',
  Protean: '变幻自如',
  Pressure: '压迫感',
  'Air Lock': '气闸',
  Imposter: '变身者',
  Adaptability: '适应力',
  Drought: '日照',
  Drizzle: '降雨',
  Chlorophyll: '叶绿素',
  'Lightning Rod': '避雷针',
};

const WEATHER_LABELS = {
  RainDance: { id: 'RainDance', zh: '🌧️ 雨天', en: '🌧️ Rain', cls: 'rain' },
  SunnyDay: { id: 'SunnyDay', zh: '☀️ 晴天', en: '☀️ Sun', cls: 'sun' },
  Sandstorm: { id: 'Sandstorm', zh: '🏜️ 沙暴', en: '🏜️ Sandstorm', cls: 'sand' },
  Snow: { id: 'Snow', zh: '❄️ 雪天', en: '❄️ Snow', cls: 'snow' },
};

const WEATHER_END_TEXT = {
  RainDance: { zh: '🌧️ 雨停了。', en: '🌧️ The rain stopped.' },
  SunnyDay: { zh: '☀️ 强烈日照恢复了正常。', en: '☀️ The harsh sunlight faded.' },
  Sandstorm: { zh: '🏜️ 沙暴平息了。', en: '🏜️ The sandstorm subsided.' },
  Snow: { zh: '❄️ 雪停了。', en: '❄️ The snow stopped.' },
};

const STAT_ZH = { atk: '物攻', def: '物防', spa: '特攻', spd: '特防', spe: '速度', accuracy: '命中', evasion: '闪避' };
const STAT_EN = { atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe', accuracy: 'Acc', evasion: 'Eva' };

const STATUS_TO_SIM = { BRN: 'brn', PAR: 'par', PSN: 'psn', TOX: 'tox', SLP: 'slp', FRZ: 'frz' };
const STATUS_FROM_SIM = { brn: 'BRN', par: 'PAR', psn: 'PSN', tox: 'TOX', slp: 'SLP', frz: 'FRZ' };

const STATUS_ZH_LABEL = { BRN: '灼伤', PAR: '麻痹', PSN: '中毒', TOX: '剧毒', SLP: '睡眠', FRZ: '冰冻' };
const STATUS_EN_LABEL = { BRN: 'burned', PAR: 'paralyzed', PSN: 'poisoned', TOX: 'badly poisoned', SLP: 'asleep', FRZ: 'frozen' };

const STRUGGLE_MOVE = {
  id: 'struggle',
  zh: '挣扎',
  en: 'Struggle',
  type: 'normal',
  cat: 'phys',
  power: 50,
  pp: 1,
  priority: 0,
  contact: true,
  icon: '💢',
  color: '#dc2626',
  vfx: 'orb',
};

const SIM_ID_TO_MOVE_ID = new Map();
for (const mv of Object.values(MOVES)) {
  const norm = String(mv.en || mv.id).toLowerCase().replace(/[^a-z0-9]/g, '');
  SIM_ID_TO_MOVE_ID.set(norm, mv.id);
}

function normSimId(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function cleanAbilityEn(sp, poke = null) {
  let raw = '';
  if (poke) {
    if (poke.abilityEn) raw = poke.abilityEn;
    else if (poke.ability?.en) raw = poke.ability.en;
    else if (Array.isArray(sp?.abilities) && sp.abilities.length) {
      const hit = (poke.abilityId && sp.abilities.find((a) => a.id === poke.abilityId))
        || (poke.abilitySlot && sp.abilities.find((a) => a.slot === poke.abilitySlot));
      if (hit?.en) raw = hit.en;
    }
  }
  if (!raw) raw = sp?.ability?.en || 'Pressure';
  return raw.replace(/\s*\(.*?\)/g, '').trim();
}

function weatherIdFromSim(simWeather) {
  if (!simWeather) return null;
  if (simWeather === 'raindance') return 'RainDance';
  if (simWeather === 'sunnyday') return 'SunnyDay';
  if (simWeather === 'sandstorm') return 'Sandstorm';
  if (simWeather === 'snow' || simWeather === 'hail') return 'Snow';
  return null;
}

function getMoveBySimName(simMoveName) {
  const norm = normSimId(simMoveName);
  if (norm === 'struggle') return { ...STRUGGLE_MOVE };
  const localId = SIM_ID_TO_MOVE_ID.get(norm);
  if (localId) return getMove(localId);
  const dexMv = sim?.Dex?.moves?.get(simMoveName);
  if (dexMv?.exists) {
    return {
      id: dexMv.id,
      zh: dexMv.name,
      en: dexMv.name,
      type: String(dexMv.type || 'normal').toLowerCase(),
      cat: dexMv.category === 'Special' ? 'spec' : dexMv.category === 'Status' ? 'status' : 'phys',
      power: dexMv.basePower || 0,
      priority: dexMv.priority || 0,
      pp: dexMv.pp || 15,
      icon: '⚡',
      color: '#64748b',
      vfx: dexMv.category === 'Physical' ? 'slash' : 'beam',
    };
  }
  return getMove('tackle');
}

function mapSimMoveIdToLocal(simMoveId) {
  const norm = normSimId(simMoveId);
  if (norm === 'recharge') return 'recharge';
  if (norm === 'struggle') return 'struggle';
  return SIM_ID_TO_MOVE_ID.get(norm) || norm;
}

function resolveHeldItemName(heldItemId) {
  if (!heldItemId) return '';
  const it = BAG_ITEMS[heldItemId];
  return it?.heldName || '';
}

function buildSimSet(poke, sp, movesList, isWild = false, alreadyBusted = false) {
  const natObj = NATURES.find((n) => n.id === poke.nature) || NATURES[0];
  const natureName = natObj.en || 'Serious';
  const resolvedMoves = (Array.isArray(movesList) && movesList.length)
    ? movesList
    : (Array.isArray(poke.moves) && poke.moves.length ? poke.moves : getMovesAtLevel(poke.speciesId, poke.level || 5));
  const simMoves = resolvedMoves.slice(0, 4).map((mid) => {
    const mv = getMove(mid);
    return mv.en || 'Tackle';
  });
  let speciesName = sp.en;
  if (alreadyBusted && speciesName === 'Mimikyu') {
    speciesName = 'Mimikyu-Busted';
  }
  return {
    name: sp.en,
    species: speciesName,
    item: isWild ? '' : resolveHeldItemName(poke.heldItem),
    ability: cleanAbilityEn(sp, poke),
    moves: simMoves,
    nature: natureName,
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    ivs: {
      hp: poke.ivs?.hp ?? 15,
      atk: poke.ivs?.atk ?? 15,
      def: poke.ivs?.def ?? 15,
      spa: poke.ivs?.spa ?? 15,
      spd: poke.ivs?.spd ?? 15,
      spe: poke.ivs?.spe ?? 15,
    },
    level: Math.max(1, Math.min(100, Number(poke.level) || 5)),
    gender: poke.gender === 'M' || poke.gender === 'F' ? poke.gender : '',
  };
}

function parseHpToken(tok, fallbackMax) {
  if (!tok) return { hp: fallbackMax, maxHp: fallbackMax, status: null };
  const s = String(tok).trim();
  if (s === '0 fnt' || s.startsWith('0 ')) return { hp: 0, maxHp: fallbackMax, status: null };
  const [frac, st] = s.split(/\s+/);
  const [cur, mx] = frac.split('/').map(Number);
  return {
    hp: Number.isFinite(cur) ? cur : fallbackMax,
    maxHp: Number.isFinite(mx) && mx > 0 ? mx : fallbackMax,
    status: st ? (STATUS_FROM_SIM[st] || null) : null,
  };
}

function applyStatusToSimMon(simMon, ranchStatus) {
  const stId = ranchStatus ? (STATUS_TO_SIM[ranchStatus] || '') : '';
  if (!stId) {
    simMon.status = '';
    simMon.statusState = { id: '' };
    return;
  }
  simMon.status = stId;
  simMon.statusState = { id: stId, target: simMon };
  if (stId === 'slp') {
    const turns = Math.floor(Math.random() * 3) + 2; // 1-3 sleep turns in Gen 9
    simMon.statusState.startTime = turns;
    simMon.statusState.time = turns;
  } else if (stId === 'tox') {
    simMon.statusState.stage = 0;
  }
}

function syncMonBasePp(simMon, movesList) {
  if (!simMon || !Array.isArray(simMon.moveSlots)) return;
  const localIds = Array.isArray(movesList) ? movesList : [];
  for (let i = 0; i < simMon.moveSlots.length; i++) {
    const slot = simMon.moveSlots[i];
    const localId = localIds[i] || mapSimMoveIdToLocal(slot.id);
    const mv = MOVES[localId] ? getMove(localId) : null;
    if (mv && mv.pp) {
      slot.maxpp = mv.pp;
      slot.pp = Math.min(slot.pp, mv.pp);
    }
  }
}

function extractSwitchInEvents(logLines, { leadNameZh, leadNameEn, wildNameZh, wildNameEn, skipWild = false }) {
  const abilityEvents = [];
  for (const line of logLines) {
    const parts = line.split('|');
    const cmd = parts[1];
    if (cmd === '-ability') {
      const side = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      if (side === 'wild' && skipWild) continue;
      const abEn = parts[3] || '';
      const fromPart = parts.find((p) => p.startsWith('[from]')) || '';
      const isTrace = fromPart.includes('ability: Trace');
      const abZh = ABILITY_ZH_MAP[abEn] || abEn;
      const subjZh = side === 'lead' ? leadNameZh : wildNameZh;
      const subjEn = side === 'lead' ? leadNameEn : wildNameEn;
      abilityEvents.push({
        side,
        abilityEn: isTrace ? 'Trace' : abEn,
        abilityZh: isTrace ? '复制' : abZh,
        copiedAbilityEn: isTrace ? abEn : undefined,
        textZh: isTrace ? `${subjZh} 的特性「复制」复制了「${abZh}」！` : `${subjZh} 的特性「${abZh}」发动！`,
        textEn: isTrace ? `${subjEn}'s Trace copied ${abEn}!` : `${subjEn}'s ${abEn} activated!`,
      });
    } else if (cmd === '-weather' && parts[2] && parts[2] !== 'none') {
      const fromMatch = String(parts[3] || '').match(/ability:\s*(.+)/i);
      if (fromMatch) {
        const abEn = fromMatch[1].trim();
        const abZh = ABILITY_ZH_MAP[abEn] || abEn;
        const side = String(parts[4] || '').includes('p1') ? 'lead' : 'wild';
        if (side === 'wild' && skipWild) continue;
        const subjZh = side === 'lead' ? leadNameZh : wildNameZh;
        const subjEn = side === 'lead' ? leadNameEn : wildNameEn;
        abilityEvents.push({
          side,
          abilityEn: abEn,
          abilityZh: abZh,
          textZh: `${subjZh} 的特性「${abZh}」改变了天气！`,
          textEn: `${subjEn}'s ${abEn} changed the weather!`,
        });
      }
    } else if (cmd === '-transform') {
      const side = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      if (side === 'wild' && skipWild) continue;
      const from = parts[4] || '';
      const isImposter = from.includes('ability: Imposter');
      const subjZh = side === 'lead' ? leadNameZh : wildNameZh;
      const subjEn = side === 'lead' ? leadNameEn : wildNameEn;
      const oppZh = side === 'lead' ? wildNameZh : leadNameZh;
      const oppEn = side === 'lead' ? wildNameEn : leadNameEn;
      abilityEvents.push({
        side,
        abilityEn: isImposter ? 'Imposter' : 'Transform',
        abilityZh: isImposter ? '变身者' : '变身',
        textZh: isImposter ? `${subjZh} 的特性「变身者」发动，变身成了 ${oppZh}！` : `${subjZh} 变身成了 ${oppZh}！`,
        textEn: isImposter ? `${subjEn}'s Imposter transformed it into ${oppEn}!` : `${subjEn} transformed into ${oppEn}!`,
      });
    } else if (cmd === '-fail' && parts[3] === 'unboost') {
      const side = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const fromMatch = String(parts[4] || '').match(/ability:\s*([^|\[]+)/i);
      if (fromMatch) {
        const abEn = fromMatch[1].trim();
        const abZh = ABILITY_ZH_MAP[abEn] || abEn;
        const subjZh = side === 'lead' ? leadNameZh : wildNameZh;
        const subjEn = side === 'lead' ? leadNameEn : wildNameEn;
        abilityEvents.push({
          side,
          abilityEn: abEn,
          abilityZh: abZh,
          textZh: `${subjZh} 的特性「${abZh}」阻止了能力下降！`,
          textEn: `${subjEn}'s ${abEn} prevented its stats from being lowered!`,
        });
      }
    }
  }
  return abilityEvents;
}

function buildOrderedPartyList(party, lead) {
  if (!Array.isArray(party) || party.length === 0) return [lead];
  const rest = party.filter((p) => p && p.uid !== lead.uid);
  return [lead, ...rest].slice(0, 6);
}

function getOrInitBattle({ party, lead, leadSp, leadMoves, wild, wildSp, wildMoves, activeBattle, bagEffect = null, preserveSwitchState = false }) {
  const partyList = buildOrderedPartyList(party, lead);
  const leadNameZh = lead.nickname || leadSp.zh;
  const leadNameEn = lead.nickname || leadSp.en;
  const wildNameZh = wildSp.zh;
  const wildNameEn = wildSp.en;
  const initAbilityEvents = [];

  let battle = null;
  let restored = false;

  if (activeBattle?.simState) {
    try {
      const candidate = sim.Battle.fromJSON(activeBattle.simState);
      const hasLeadInTeam = candidate?.p1?.pokemon?.some((p) => p?.m?.uid === lead.uid);
      if (candidate && !candidate.ended && candidate.p1?.active?.[0] && candidate.p2?.active?.[0] && hasLeadInTeam) {
        battle = candidate;
        restored = true;
      }
    } catch {
      battle = null;
      restored = false;
    }
  }

  if (restored && battle) {
    // 1. Sync external HP / status / revives / healed PP across the entire party before any switch or move!
    const skipPpSyncUid = (bagEffect && (bagEffect.type === 'elixir' || bagEffect.type === 'max_elixir'))
      ? bagEffect.uid
      : null;
    let ppChanged = false;
    for (const simMon of battle.p1.pokemon) {
      const poke = partyList.find((p) => p.uid === simMon.m?.uid);
      if (!poke) continue;
      const extHp = poke.hp !== undefined && poke.hp !== null ? Math.round(poke.hp) : simMon.hp;
      if (extHp > 0 && simMon.fainted) {
        simMon.fainted = false;
        simMon.hp = Math.max(1, Math.min(simMon.maxhp, extHp));
        applyStatusToSimMon(simMon, poke.status || null);
      } else if (!simMon.fainted && extHp > simMon.hp) {
        simMon.hp = Math.min(simMon.maxhp, extHp);
      }
      if (!poke.status && simMon.status) {
        applyStatusToSimMon(simMon, null);
      }
      // Sync upward PP if healed externally (e.g., Elixir used out-of-battle while simState persisted)
      if (poke.uid !== skipPpSyncUid && poke.movePp && Array.isArray(simMon.moveSlots) && !simMon.transformed) {
        for (const slot of simMon.moveSlots) {
          const mid = getMoveBySimName(slot.move || slot.id).id;
          if (poke.movePp[mid] !== undefined) {
            const extPp = Math.max(0, Math.min(slot.maxpp, Number(poke.movePp[mid])));
            if (extPp > slot.pp) {
              slot.pp = extPp;
              ppChanged = true;
            }
          }
        }
      }
    }
    const p2Active = battle.p2.active[0];
    if (p2Active && wild?.movePp && Array.isArray(p2Active.moveSlots) && !p2Active.transformed) {
      for (const slot of p2Active.moveSlots) {
        const mid = getMoveBySimName(slot.move || slot.id).id;
        if (wild.movePp[mid] !== undefined) {
          const extPp = Math.max(0, Math.min(slot.maxpp, Number(wild.movePp[mid])));
          if (extPp > slot.pp) {
            slot.pp = extPp;
            ppChanged = true;
          }
        }
      }
    }
    battle.p1.pokemonLeft = battle.p1.pokemon.filter((p) => !p.fainted && p.hp > 0).length;

    if (preserveSwitchState) {
      return { battle, restored: true, initAbilityEvents };
    }

    // 2. Sync external lead switch (forced switch after faint OR voluntary party reorder)
    const activeP1 = battle.p1.active[0];
    if (activeP1.m?.uid !== lead.uid) {
      const targetIdx = battle.p1.pokemon.findIndex((p) => p.m?.uid === lead.uid);
      if (targetIdx >= 0) {
        const targetMon = battle.p1.pokemon[targetIdx];
        if (targetMon.fainted && (lead.hp ?? 1) > 0) {
          targetMon.fainted = false;
          targetMon.hp = Math.max(1, Math.min(targetMon.maxhp, Math.round(lead.hp || targetMon.maxhp)));
          applyStatusToSimMon(targetMon, lead.status || null);
          battle.p1.pokemonLeft = battle.p1.pokemon.filter((p) => !p.fainted && p.hp > 0).length;
        }
        if (battle.requestState === 'switch') {
          const swStart = battle.log.length;
          battle.makeChoices(`switch ${targetIdx + 1}`, '');
          const swEvs = extractSwitchInEvents(battle.log.slice(swStart), {
            leadNameZh, leadNameEn, wildNameZh, wildNameEn, skipWild: true,
          });
          initAbilityEvents.push(...swEvs);
        } else if (battle.requestState === 'move') {
          const swStart = battle.log.length;
          battle.actions.switchIn(targetMon, 0);
          battle.makeRequest('move');
          const swEvs = extractSwitchInEvents(battle.log.slice(swStart), {
            leadNameZh, leadNameEn, wildNameZh, wildNameEn, skipWild: true,
          });
          initAbilityEvents.push(...swEvs);
        }
      }
    } else if (battle.requestState === 'switch') {
      // Edge case: active lead was somehow revived externally while sim waited for a switch (do NOT clobber U-turn switchFlag!)
      if (!activeP1.fainted && activeP1.hp > 0 && !activeP1.switchFlag) {
        battle.makeRequest('move');
      }
    } else if (ppChanged && battle.requestState === 'move') {
      battle.makeRequest('move');
    }

    return { battle, restored: true, initAbilityEvents };
  }

  // Fresh Battle initialization with the full party (up to 6) vs wild Pokémon
  battle = new sim.Battle({ formatid: 'gen9customgame' });
  const p1Team = partyList.map((poke) => {
    const sp = SPECIES_BY_ID.get(poke.speciesId) || leadSp;
    const moves = (poke.uid === lead.uid && Array.isArray(leadMoves) && leadMoves.length)
      ? leadMoves
      : (Array.isArray(poke.moves) && poke.moves.length ? poke.moves : getMovesAtLevel(poke.speciesId, poke.level || 5));
    const alreadyBusted = Boolean(
      (poke.uid === lead.uid && activeBattle?.leadDisguiseBroken) ||
      activeBattle?.brokenLeadUids?.[poke.uid]
    );
    return buildSimSet(poke, sp, moves, false, alreadyBusted);
  });

  const wildAlreadyBusted = Boolean(wild.disguiseBroken || activeBattle?.wildDisguiseBroken);
  const p2Set = buildSimSet(wild, wildSp, wildMoves, true, wildAlreadyBusted);

  battle.setPlayer('p1', { name: 'Trainer', team: p1Team });
  battle.setPlayer('p2', { name: 'Wild', team: [p2Set] });

  // Tag every p1 Pokémon with its persistent uid AND apply pre-existing HP/status/PP BEFORE teampreview!
  // Applying status (e.g. PAR) BEFORE teampreview ensures Turn-1 switch-in abilities resolve in authentic Gen 9 Speed order!
  for (let i = 0; i < battle.p1.pokemon.length && i < partyList.length; i++) {
    const simMon = battle.p1.pokemon[i];
    const poke = partyList[i];
    simMon.m.uid = poke.uid;
    const moves = (poke.uid === lead.uid && Array.isArray(leadMoves) && leadMoves.length)
      ? leadMoves
      : (Array.isArray(poke.moves) && poke.moves.length ? poke.moves : getMovesAtLevel(poke.speciesId, poke.level || 5));
    syncMonBasePp(simMon, moves);
    const isSlot0 = i === 0;
    if (poke.hp !== undefined && poke.hp !== null) {
      const rounded = Math.round(poke.hp);
      if (rounded <= 0 && !isSlot0) {
        simMon.hp = 0;
        simMon.fainted = true;
        applyStatusToSimMon(simMon, null);
      } else {
        simMon.hp = Math.max(1, Math.min(simMon.maxhp, rounded));
      }
    }
    if (!simMon.fainted && poke.status) {
      applyStatusToSimMon(simMon, poke.status);
    }
    const ppByMon = activeBattle?.ppByMon;
    if (Array.isArray(simMon.moveSlots) && !simMon.transformed) {
      for (const slot of simMon.moveSlots) {
        const localId = getMoveBySimName(slot.move || slot.id).id;
        if (poke.movePp && poke.movePp[localId] !== undefined) {
          slot.pp = Math.max(0, Math.min(slot.maxpp, Number(poke.movePp[localId])));
        } else if (ppByMon && ppByMon[`${poke.uid}:${localId}`] !== undefined) {
          slot.pp = Math.max(0, Math.min(slot.maxpp, Number(ppByMon[`${poke.uid}:${localId}`])));
        }
      }
    }
  }
  battle.p1.pokemonLeft = battle.p1.pokemon.filter((p) => !p.fainted && p.hp > 0).length;

  const p2Mon0 = battle.p2.pokemon[0];
  syncMonBasePp(p2Mon0, wildMoves);
  p2Mon0.hp = Math.max(1, Math.min(p2Mon0.maxhp, Math.round(wild.hp ?? p2Mon0.maxhp)));
  if (wild.status) {
    applyStatusToSimMon(p2Mon0, wild.status);
  }
  if (wild.movePp && Array.isArray(p2Mon0.moveSlots) && !p2Mon0.transformed) {
    for (const slot of p2Mon0.moveSlots) {
      const localId = getMoveBySimName(slot.move || slot.id).id;
      if (wild.movePp[localId] !== undefined) {
        slot.pp = Math.max(0, Math.min(slot.maxpp, Number(wild.movePp[localId])));
      }
    }
  }

  if (battle.requestState === 'teampreview') {
    battle.makeChoices('default', 'default');
  }

  const p1 = battle.p1.active[0];
  const p2 = battle.p2.active[0];

  // Collect Turn-1 switch-in abilities (skip wild if already out before a re-init)
  const wildAlreadyOut = Boolean(activeBattle?.wildAlreadyOut);
  const isFirstTurn = !activeBattle || (activeBattle.turn || 0) === 0;
  if (isFirstTurn || !wildAlreadyOut) {
    const swEvs = extractSwitchInEvents(battle.log, {
      leadNameZh, leadNameEn, wildNameZh, wildNameEn, skipWild: wildAlreadyOut,
    });
    initAbilityEvents.push(...swEvs);
  }

  if (activeBattle) {
    if (!isFirstTurn && activeBattle.leadUid === lead.uid && activeBattle.leadBoosts) {
      for (const [k, v] of Object.entries(activeBattle.leadBoosts)) {
        if (p1.boosts[k] !== undefined) p1.boosts[k] = Math.max(-6, Math.min(6, Number(v) || 0));
      }
    }
    if (activeBattle.wildBoosts) {
      for (const [k, v] of Object.entries(activeBattle.wildBoosts)) {
        if (p2.boosts[k] !== undefined) p2.boosts[k] = Math.max(-6, Math.min(6, Number(v) || 0));
      }
    }
    if (activeBattle.weather && battle.field.weather !== sim.toID(activeBattle.weather)) {
      try {
        battle.field.setWeather(activeBattle.weather, p1);
        if (activeBattle.weatherTurns > 0 && battle.field.weatherState) {
          battle.field.weatherState.duration = activeBattle.weatherTurns;
        }
      } catch {}
    }
  }
  if (wildAlreadyBusted && p2.species.id === 'mimikyu') {
    try { p2.formeChange('Mimikyu-Busted', null, true); } catch {}
  }

  // Refresh Showdown move requests so 0-PP moves disable cleanly and all-0-PP becomes Struggle!
  if (battle.requestState === 'move') {
    battle.makeRequest('move');
  }

  return { battle, restored: false, initAbilityEvents };
}

function resolveMoveChoice(side, movesList, requestedMoveId) {
  const activeMon = side?.active?.[0];
  const slots = activeMon?.moveSlots;
  const allZeroPp = Array.isArray(slots) && slots.length > 0 && slots.every((s) => (s.pp ?? 0) <= 0);
  if (requestedMoveId === 'struggle' || allZeroPp) {
    return 'move 1';
  }
  const reqMoves = side?.activeRequest?.active?.[0]?.moves;
  if (!Array.isArray(reqMoves) || reqMoves.length === 0) {
    const idx = Math.max(1, (movesList || []).indexOf(requestedMoveId) + 1);
    return `move ${idx}`;
  }
  // Forced single choice (2-turn Solar Beam / Dig, Hyper Beam recharge, Outrage lock, Struggle)
  if (reqMoves.length === 1 || reqMoves.every((m) => m.disabled)) {
    return 'move 1';
  }
  const reqNorm = requestedMoveId ? normSimId(getMove(requestedMoveId).en) : '';
  let chosenIdx = reqMoves.findIndex((m) => normSimId(m.id || m.move) === reqNorm);
  if (chosenIdx < 0 && Array.isArray(movesList)) {
    const listIdx = movesList.indexOf(requestedMoveId);
    if (listIdx >= 0 && listIdx < reqMoves.length) chosenIdx = listIdx;
  }
  if (chosenIdx < 0) chosenIdx = 0;
  if (reqMoves[chosenIdx]?.disabled) {
    const fallbackIdx = reqMoves.findIndex((m) => !m.disabled);
    if (fallbackIdx >= 0) chosenIdx = fallbackIdx;
    else return 'move 1';
  }
  return `move ${chosenIdx + 1}`;
}

function extractPostTurnMoveState(battle) {
  const p1 = battle.p1?.active?.[0];
  const p2 = battle.p2?.active?.[0] || battle.p2?.pokemon?.[0];
  const reqMoves = battle.p1?.activeRequest?.active?.[0]?.moves;
  let lockedMoveId = null;
  const disabledMoveIds = [];

  if (Array.isArray(reqMoves) && reqMoves.length === 1) {
    const onlyId = mapSimMoveIdToLocal(reqMoves[0].id || reqMoves[0].move);
    if (onlyId && onlyId !== 'struggle') {
      lockedMoveId = onlyId;
    }
  } else if (Array.isArray(reqMoves)) {
    for (const m of reqMoves) {
      if (m.disabled) {
        disabledMoveIds.push(mapSimMoveIdToLocal(m.id || m.move));
      }
    }
  }

  const ppByMoveId = {};
  const p1Slots = p1 && p1.transformed && Array.isArray(p1.baseMoveSlots) ? p1.baseMoveSlots : p1?.moveSlots;
  if (Array.isArray(p1Slots)) {
    for (const slot of p1Slots) {
      const localId = getMoveBySimName(slot.move || slot.id).id;
      ppByMoveId[localId] = Math.max(0, Math.min(slot.maxpp, Number(slot.pp) || 0));
    }
  }

  const partyPpByUid = {};
  for (const simMon of battle.p1?.pokemon || []) {
    const monUid = simMon?.m?.uid;
    const slots = simMon?.transformed && Array.isArray(simMon.baseMoveSlots) ? simMon.baseMoveSlots : simMon?.moveSlots;
    if (!monUid || !Array.isArray(slots)) continue;
    const monMap = {};
    for (const slot of slots) {
      const localId = getMoveBySimName(slot.move || slot.id).id;
      monMap[localId] = Math.max(0, Math.min(slot.maxpp, Number(slot.pp) || 0));
    }
    partyPpByUid[monUid] = monMap;
  }

  const wildPpByMoveId = {};
  const p2Slots = p2 && p2.transformed && Array.isArray(p2.baseMoveSlots) ? p2.baseMoveSlots : p2?.moveSlots;
  if (Array.isArray(p2Slots)) {
    for (const slot of p2Slots) {
      const localId = getMoveBySimName(slot.move || slot.id).id;
      wildPpByMoveId[localId] = Math.max(0, Math.min(slot.maxpp, Number(slot.pp) || 0));
    }
  }

  return { lockedMoveId, disabledMoveIds, ppByMoveId, partyPpByUid, wildPpByMoveId };
}

function parseTurnLog(turnLines, ctx) {
  const {
    leadSp,
    wildSp,
    leadNameZh,
    leadNameEn,
    wildNameZh,
    wildNameEn,
    leadStartHp,
    wildStartHp,
    leadMaxHp,
    wildMaxHp,
    leadStartStatus,
    wildStartStatus,
    prevWeatherId,
    leadMoveId,
    wildMoveId,
    holdBackTriggered = false,
    initAbilityEvents = [],
    initItemEvents = [],
  } = ctx;

  const actions = [];
  const statusTicks = [];
  const abilityEvents = [...initAbilityEvents];
  const itemEvents = [...initItemEvents];

  let curAction = null;
  let leadHpTrack = leadStartHp;
  let wildHpTrack = wildStartHp;
  let leadStatusTrack = leadStartStatus || null;
  let wildStatusTrack = wildStartStatus || null;
  let hasStartedAction = false;
  let inResidual = false;
  let pendingConfusionSide = null;
  let lastAbilityActivated = null;
  let weatherEnded = null;
  const pendingCure = { lead: null, wild: null };
  const skipIndices = new Set();

  const nameZh = (side) => (side === 'lead' ? leadNameZh : wildNameZh);
  const nameEn = (side) => (side === 'lead' ? leadNameEn : wildNameEn);
  const maxHpOf = (side) => (side === 'lead' ? leadMaxHp : wildMaxHp);
  const typesOf = (side) => (side === 'lead' ? (leadSp?.types || []) : (wildSp?.types || []));

  const commitCurAction = () => {
    if (curAction) {
      if (curAction.side === 'lead' && holdBackTriggered && wildHpTrack === 1 && curAction.damage > 0) {
        curAction.heldAt1 = true;
      }
      actions.push(curAction);
      curAction = null;
      lastAbilityActivated = null;
    }
  };

  for (let i = 0; i < turnLines.length; i++) {
    if (skipIndices.has(i)) continue;
    const line = turnLines[i];
    const parts = line.split('|');
    const cmd = parts[1];

    // Generic |split| deduplication: process private exact-HP line (i+1), skip public % line (i+2)
    if (cmd === 'split') {
      skipIndices.add(i + 2);
      continue;
    }

    // Residual phase boundary: blank separator line '|' AFTER at least one action started, OR |upkeep|
    if ((parts.length === 2 && cmd === '') || cmd === 'upkeep') {
      if (hasStartedAction || cmd === 'upkeep') {
        commitCurAction();
        inResidual = true;
        lastAbilityActivated = null;
      }
      continue;
    }

    if (cmd === 'switch' || cmd === 'drag') {
      commitCurAction();
      inResidual = false;
      pendingConfusionSide = null;
      lastAbilityActivated = null;
      const side = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const parsed = parseHpToken(parts[4], maxHpOf(side));
      if (side === 'lead') {
        leadHpTrack = parsed.hp;
        if (parsed.status !== undefined) leadStatusTrack = parsed.status;
      } else {
        wildHpTrack = parsed.hp;
        if (parsed.status !== undefined) wildStatusTrack = parsed.status;
      }
      continue;
    }

    if (cmd === 'cant') {
      commitCurAction();
      hasStartedAction = true;
      inResidual = false;
      pendingConfusionSide = null;
      lastAbilityActivated = null;
      const side = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const why = parts[3] || '';
      const whyMapZh = {
        par: '身体麻痹，无法行动！',
        slp: '正在熟睡中…',
        flinch: '畏缩了，无法行动！',
        frz: '被冻住了，无法行动！',
        recharge: '因反作用力正在蓄力，无法行动！',
        disable: '招式被定身，无法使出！',
      };
      const whyMapEn = {
        par: 'is paralyzed and cannot move!',
        slp: 'is fast asleep…',
        flinch: 'flinched and could not move!',
        frz: 'is frozen solid!',
        recharge: 'must recharge!',
        disable: 'move is disabled!',
      };
      const oppSide = side === 'lead' ? 'wild' : 'lead';
      const oppHp = oppSide === 'lead' ? leadHpTrack : wildHpTrack;
      const attemptedMove = why === 'recharge'
        ? { id: 'recharge', zh: '蓄力中', en: 'Recharge', type: 'normal', cat: 'status', power: 0, priority: 0, icon: '⏳', color: '#64748b' }
        : getMove(side === 'lead' ? (leadMoveId || 'tackle') : (wildMoveId || 'tackle'));
      actions.push({
        side,
        move: attemptedMove,
        priority: attemptedMove.priority || 0,
        damage: 0,
        hitCount: 0,
        eff: 1,
        crit: false,
        missed: false,
        failed: false,
        cant: true,
        cantReason: why,
        cantZh: whyMapZh[why] || '无法使出招式！',
        cantEn: whyMapEn[why] || 'could not move!',
        hpBefore: oppHp,
        hpAfter: oppHp,
        maxHp: maxHpOf(oppSide),
        heldAt1: false,
        inflictedStatus: null,
        attackerInflictedStatus: null,
        contactAbility: null,
        abilityTrigger: null,
        drainHeal: 0,
        attackerHpAfter: null,
        attackerMaxHp: null,
        healAmount: 0,
        healMaxHp: null,
        boostNotesZh: [],
        boostNotesEn: [],
        abilityNoteZh: '',
        abilityNoteEn: '',
      });
      continue;
    }

    if (cmd === '-curestatus') {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const cured = STATUS_FROM_SIM[parts[3]] || String(parts[3] || '').toUpperCase();
      if (targetSide === 'lead') leadStatusTrack = null;
      else wildStatusTrack = null;

      const curedZh = cured === 'SLP'
        ? `${nameZh(targetSide)} 醒过来了！`
        : cured === 'FRZ'
          ? `${nameZh(targetSide)} 身上的冰融化了！`
          : `${nameZh(targetSide)} 从${STATUS_ZH_LABEL[cured] || cured}状态恢复了！`;
      const curedEn = cured === 'SLP'
        ? `${nameEn(targetSide)} woke up!`
        : cured === 'FRZ'
          ? `${nameEn(targetSide)} thawed out!`
          : `${nameEn(targetSide)} was cured of ${cured}!`;

      if (inResidual) {
        statusTicks.push({
          side: targetSide,
          status: 'CURE',
          curedStatus: cured,
          damage: 0,
          hpAfter: targetSide === 'lead' ? leadHpTrack : wildHpTrack,
          maxHp: maxHpOf(targetSide),
          subjectZh: nameZh(targetSide),
          subjectEn: nameEn(targetSide),
          labelZh: curedZh,
          labelEn: curedEn,
        });
      } else {
        pendingCure[targetSide] = {
          ...(pendingCure[targetSide] || {}),
          wokeUp: cured === 'SLP',
          thawed: cured === 'FRZ',
          curedStatus: cured,
          curedZh,
          curedEn,
        };
      }
      continue;
    }

    if (cmd === 'move') {
      commitCurAction();
      hasStartedAction = true;
      inResidual = false;
      pendingConfusionSide = null;
      lastAbilityActivated = null;
      const side = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const mvObj = getMoveBySimName(parts[3]);
      const oppSide = side === 'lead' ? 'wild' : 'lead';
      const oppHp = oppSide === 'lead' ? leadHpTrack : wildHpTrack;
      const cure = pendingCure[side];
      pendingCure[side] = null;

      curAction = {
        side,
        move: mvObj,
        priority: mvObj.priority || 0,
        damage: 0,
        hitCount: 0,
        eff: 1,
        crit: false,
        missed: false,
        failed: false,
        noTarget: parts.includes('[notarget]'),
        charging: false,
        mustRecharge: false,
        hpBefore: oppHp,
        hpAfter: oppHp,
        maxHp: maxHpOf(oppSide),
        heldAt1: false,
        inflictedStatus: null,
        attackerInflictedStatus: null,
        contactAbility: null,
        abilityTrigger: null,
        drainHeal: 0,
        attackerHpAfter: null,
        attackerMaxHp: null,
        healAmount: 0,
        healMaxHp: null,
        boostNotesZh: [],
        boostNotesEn: [],
        abilityNoteZh: '',
        abilityNoteEn: '',
        ...(cure || {}),
      };
      continue;
    }

    if (cmd === '-prepare' && curAction) {
      curAction.charging = true;
      continue;
    }

    if (cmd === '-anim' && curAction) {
      curAction.charging = false;
      continue;
    }

    if (cmd === '-mustrecharge' && curAction) {
      curAction.mustRecharge = true;
      continue;
    }

    if (cmd === '-hitcount' && curAction && parts[3]) {
      const cnt = Number(parts[3]);
      if (Number.isFinite(cnt) && cnt > 0) curAction.hitCount = cnt;
      continue;
    }

    if (cmd === '-supereffective' && curAction) {
      const defSide = curAction.side === 'lead' ? 'wild' : 'lead';
      const exact = getTypeEffectiveness(curAction.move.type, typesOf(defSide));
      curAction.eff = exact >= 2 ? exact : 2;
      continue;
    }

    if (cmd === '-resisted' && curAction) {
      const defSide = curAction.side === 'lead' ? 'wild' : 'lead';
      const exact = getTypeEffectiveness(curAction.move.type, typesOf(defSide));
      curAction.eff = (exact > 0 && exact <= 0.5) ? exact : 0.5;
      continue;
    }

    if (cmd === '-immune') {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const fromPart = parts.slice(3).join('|');
      const fromAbMatch = fromPart.match(/ability:\s*([^|\[]+)/i);

      // Only zero curAction.eff when immunity applies to the defender of this move
      // (NEVER when Synchronize bounces a status back onto the attacker or onto an immune target after damage!)
      if (curAction && targetSide !== curAction.side && curAction.damage === 0 && lastAbilityActivated !== 'Synchronize') {
        curAction.eff = 0;
        curAction.damage = 0;
        if (fromAbMatch) {
          const abEn = fromAbMatch[1].trim();
          const abZh = ABILITY_ZH_MAP[abEn] || abEn;
          const textZh = `${nameZh(targetSide)} 的特性「${abZh}」使招式无效！`;
          const textEn = `${nameEn(targetSide)}'s ${abEn} made the move ineffective!`;
          curAction.abilityTrigger = {
            side: targetSide,
            abilityEn: abEn,
            abilityZh: abZh,
            immune: true,
            textZh,
            textEn,
          };
          curAction.abilityNoteZh = textZh;
          curAction.abilityNoteEn = textEn;
          abilityEvents.push({ side: targetSide, abilityEn: abEn, abilityZh: abZh, textZh, textEn });
        }
      }
      continue;
    }

    if (cmd === '-crit' && curAction) {
      curAction.crit = true;
      continue;
    }

    if (cmd === '-miss' && curAction) {
      curAction.missed = true;
      continue;
    }

    if (cmd === '-fail') {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const reason = parts[3] || '';
      const fromPart = parts.slice(4).join('|');
      if (reason === 'unboost') {
        const fromAbMatch = fromPart.match(/ability:\s*([^|\[]+)/i);
        if (fromAbMatch) {
          const abEn = fromAbMatch[1].trim();
          const abZh = ABILITY_ZH_MAP[abEn] || abEn;
          const textZh = `${nameZh(targetSide)} 的特性「${abZh}」阻止了能力下降！`;
          const textEn = `${nameEn(targetSide)}'s ${abEn} prevented its stats from being lowered!`;
          abilityEvents.push({ side: targetSide, abilityEn: abEn, abilityZh: abZh, textZh, textEn });
          if (curAction) {
            curAction.abilityTrigger = { side: targetSide, abilityEn: abEn, abilityZh: abZh, textZh, textEn };
            curAction.abilityNoteZh = textZh;
            curAction.abilityNoteEn = textEn;
          }
        }
      } else if (curAction) {
        curAction.failed = true;
      }
      continue;
    }

    if (cmd === '-activate') {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const detail = parts[3] || '';
      if (detail === 'confusion') {
        pendingConfusionSide = targetSide;
        continue;
      }
      if (detail.includes('ability:')) {
        const abEn = detail.replace(/.*ability:\s*/i, '').trim();
        const abZh = ABILITY_ZH_MAP[abEn] || abEn;
        lastAbilityActivated = abEn;
        const msgZh = abEn === 'Disguise'
          ? `🎭 ${nameZh(targetSide)} 的「画皮」挡下了攻击！`
          : `${nameZh(targetSide)} 的特性「${abZh}」发动！`;
        const msgEn = abEn === 'Disguise'
          ? `🎭 ${nameEn(targetSide)}'s Disguise served as a decoy!`
          : `${nameEn(targetSide)}'s ${abEn} activated!`;
        abilityEvents.push({ side: targetSide, abilityEn: abEn, abilityZh: abZh, textZh: msgZh, textEn: msgEn });
        if (curAction && !inResidual) {
          curAction.abilityTrigger = {
            ...(curAction.abilityTrigger || {}),
            side: targetSide,
            abilityEn: abEn,
            abilityZh: abZh,
            textZh: msgZh,
            textEn: msgEn,
          };
          curAction.abilityNoteZh = msgZh;
          curAction.abilityNoteEn = msgEn;
        }
      }
      continue;
    }

    if (cmd === '-ability') {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const abEn = parts[3] || '';
      const fromPart = parts.find((p) => p.startsWith('[from]')) || '';
      const isTrace = fromPart.includes('ability: Trace');
      const abZh = ABILITY_ZH_MAP[abEn] || abEn;
      lastAbilityActivated = abEn;

      const textZh = isTrace
        ? `${nameZh(targetSide)} 的特性「复制」复制了「${abZh}」！`
        : abEn === 'Lightning Rod'
          ? `${nameZh(targetSide)} 的特性「避雷针」吸收了电属性攻击！`
          : abEn === 'Speed Boost'
            ? `${nameZh(targetSide)} 的特性「加速」提升了速度！`
            : `${nameZh(targetSide)} 的特性「${abZh}」发动！`;
      const textEn = isTrace
        ? `${nameEn(targetSide)}'s Trace copied ${abEn}!`
        : abEn === 'Lightning Rod'
          ? `${nameEn(targetSide)}'s Lightning Rod absorbed the Electric move!`
          : abEn === 'Speed Boost'
            ? `${nameEn(targetSide)}'s Speed Boost raised its Speed!`
            : `${nameEn(targetSide)}'s ${abEn} activated!`;

      abilityEvents.push({
        side: targetSide,
        abilityEn: isTrace ? 'Trace' : abEn,
        abilityZh: isTrace ? '复制' : abZh,
        copiedAbilityEn: isTrace ? abEn : undefined,
        textZh,
        textEn,
      });

      if (curAction && !inResidual) {
        if (abEn === 'Lightning Rod' && targetSide !== curAction.side) {
          curAction.eff = 0;
          curAction.damage = 0;
          curAction.abilityTrigger = { side: targetSide, abilityEn: abEn, abilityZh: abZh, immune: true, textZh, textEn };
          curAction.abilityNoteZh = textZh;
          curAction.abilityNoteEn = textEn;
        } else if (!curAction.abilityTrigger) {
          curAction.abilityTrigger = { side: targetSide, abilityEn: abEn, abilityZh: abZh, textZh, textEn };
        }
      } else if (inResidual) {
        statusTicks.push({
          side: targetSide,
          status: 'ABILITY',
          abilityEn: abEn,
          abilityZh: abZh,
          damage: 0,
          hpAfter: targetSide === 'lead' ? leadHpTrack : wildHpTrack,
          maxHp: maxHpOf(targetSide),
          subjectZh: nameZh(targetSide),
          subjectEn: nameEn(targetSide),
          labelZh: textZh,
          labelEn: textEn,
        });
      }
      continue;
    }

    if (cmd === '-transform') {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const intoSide = parts[3]?.startsWith('p1') ? 'lead' : 'wild';
      const from = parts[4] || '';
      const isImposter = from.includes('ability: Imposter');
      const textZh = isImposter
        ? `${nameZh(targetSide)} 的特性「变身者」发动，变身成了 ${nameZh(intoSide)}！`
        : `${nameZh(targetSide)} 变身成了 ${nameZh(intoSide)}！`;
      const textEn = isImposter
        ? `${nameEn(targetSide)}'s Imposter transformed it into ${nameEn(intoSide)}!`
        : `${nameEn(targetSide)} transformed into ${nameEn(intoSide)}!`;
      if (isImposter) {
        abilityEvents.push({ side: targetSide, abilityEn: 'Imposter', abilityZh: '变身者', textZh, textEn });
      }
      if (curAction && !inResidual) {
        curAction.abilityNoteZh = textZh;
        curAction.abilityNoteEn = textEn;
        curAction.abilityTrigger = { side: targetSide, abilityEn: isImposter ? 'Imposter' : 'Transform', abilityZh: isImposter ? '变身者' : '变身', textZh, textEn };
      }
      continue;
    }

    if (cmd === '-start') {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const effect = parts[3] || '';
      const detail = parts[4] || '';
      if (effect === 'ability: Flash Fire') {
        const textZh = `${nameZh(targetSide)} 的特性「引火」吸收了火焰，火属性招式威力提升！`;
        const textEn = `${nameEn(targetSide)}'s Flash Fire absorbed the fire and boosted its Fire moves!`;
        abilityEvents.push({ side: targetSide, abilityEn: 'Flash Fire', abilityZh: '引火', textZh, textEn });
        if (curAction && targetSide !== curAction.side) {
          curAction.eff = 0;
          curAction.damage = 0;
          curAction.abilityTrigger = { side: targetSide, abilityEn: 'Flash Fire', abilityZh: '引火', immune: true, textZh, textEn };
          curAction.abilityNoteZh = textZh;
          curAction.abilityNoteEn = textEn;
        }
      } else if (effect === 'typechange') {
        const textZh = `${nameZh(targetSide)} 的特性「变幻自如」将属性变成了 ${detail}！`;
        const textEn = `${nameEn(targetSide)}'s Protean changed its type to ${detail}!`;
        abilityEvents.push({ side: targetSide, abilityEn: 'Protean', abilityZh: '变幻自如', textZh, textEn });
        if (curAction && !curAction.abilityTrigger) {
          curAction.abilityTrigger = { side: targetSide, abilityEn: 'Protean', abilityZh: '变幻自如', newType: detail, textZh, textEn };
        }
      } else if (effect === 'Disable') {
        const defenderSide = targetSide === 'lead' ? 'wild' : 'lead';
        const disMv = getMoveBySimName(detail);
        const textZh = `${nameZh(defenderSide)} 的「诅咒之躯」封住了 ${nameZh(targetSide)} 的${disMv.zh}！`;
        const textEn = `${nameEn(defenderSide)}'s Cursed Body disabled ${nameEn(targetSide)}'s ${disMv.en}!`;
        abilityEvents.push({ side: defenderSide, abilityEn: 'Cursed Body', abilityZh: '诅咒之躯', textZh, textEn });
        if (curAction) {
          curAction.contactAbility = {
            side: defenderSide,
            abilityEn: 'Cursed Body',
            abilityZh: '诅咒之躯',
            disabledMove: disMv.id,
            textZh,
            textEn,
          };
        }
      } else if (effect === 'confusion') {
        const isFatigue = parts.includes('[fatigue]');
        const textZh = isFatigue ? `${nameZh(targetSide)} 因疲劳陷入了混乱！` : `${nameZh(targetSide)} 陷入了混乱！`;
        const textEn = isFatigue ? `${nameEn(targetSide)} became confused due to fatigue!` : `${nameEn(targetSide)} became confused!`;
        if (curAction) {
          if (isFatigue || targetSide === curAction.side) curAction.selfConfused = true;
          else curAction.inflictedConfusion = true;
          curAction.boostNotesZh.push(textZh);
          curAction.boostNotesEn.push(textEn);
        }
      }
      continue;
    }

    if (cmd === '-end') {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const effect = parts[3] || '';
      if (effect === 'confusion') {
        pendingCure[targetSide] = {
          ...(pendingCure[targetSide] || {}),
          snappedOutOfConfusion: true,
          curedZh: `${nameZh(targetSide)} 的混乱解除了！`,
          curedEn: `${nameEn(targetSide)} snapped out of confusion!`,
        };
      }
      continue;
    }

    if (cmd === '-enditem' && parts[3]) {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const itName = parts[3];
      const msgZh = itName === 'Focus Sash'
        ? `🎀 ${nameZh(targetSide)} 靠「气势披带」死撑住了 1 HP！`
        : `🍊 ${nameZh(targetSide)} 消耗了 ${itName}！`;
      const msgEn = itName === 'Focus Sash'
        ? `🎀 ${nameEn(targetSide)} hung on using its Focus Sash!`
        : `🍊 ${nameEn(targetSide)} used ${itName}!`;
      itemEvents.push({ side: targetSide, item: itName, textZh: msgZh, textEn: msgEn });
      if (curAction && itName === 'Focus Sash') curAction.heldAt1 = true;
      continue;
    }

    if ((cmd === '-boost' || cmd === '-unboost') && parts[3]) {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const stat = parts[3];
      const amt = Number(parts[4]) || 1;
      const sign = cmd === '-boost' ? '+' : '-';
      const noteZh = `${nameZh(targetSide)} ${STAT_ZH[stat] || stat}${sign}${amt}`;
      const noteEn = `${nameEn(targetSide)} ${STAT_EN[stat] || stat}${sign}${amt}`;
      if (curAction && !inResidual) {
        curAction.boostNotesZh.push(noteZh);
        curAction.boostNotesEn.push(noteEn);
      } else if (!curAction && !inResidual) {
        const lastAb = abilityEvents[abilityEvents.length - 1];
        if (lastAb) {
          lastAb.textZh = `${lastAb.textZh} (${noteZh})`;
          lastAb.textEn = `${lastAb.textEn} (${noteEn})`;
        }
      } else if (inResidual) {
        const lastTick = statusTicks[statusTicks.length - 1];
        if (lastTick && lastTick.status === 'ABILITY' && lastTick.side === targetSide) {
          lastTick.boostNoteZh = noteZh;
          lastTick.boostNoteEn = noteEn;
        } else {
          statusTicks.push({
            side: targetSide,
            status: 'BOOST',
            damage: 0,
            hpAfter: targetSide === 'lead' ? leadHpTrack : wildHpTrack,
            maxHp: maxHpOf(targetSide),
            subjectZh: nameZh(targetSide),
            subjectEn: nameEn(targetSide),
            labelZh: noteZh,
            labelEn: noteEn,
          });
        }
      }
      continue;
    }

    if (cmd === '-status' && parts[3]) {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const st = STATUS_FROM_SIM[parts[3]] || null;
      const from = parts[4] || '';
      if (st) {
        if (targetSide === 'lead') leadStatusTrack = st;
        else wildStatusTrack = st;
      }
      if (curAction && st && !inResidual) {
        if (targetSide !== curAction.side) {
          // Inflicted on the defender!
          curAction.inflictedStatus = st;
        } else {
          // Inflicted on the attacker (e.g. Flame Body, Static, Synchronize bounce-back)!
          curAction.attackerInflictedStatus = st;
          const fromAbMatch = from.match(/ability:\s*([^|\[]+)/i);
          const abEn = fromAbMatch ? fromAbMatch[1].trim() : (lastAbilityActivated || 'Contact');
          const abZh = ABILITY_ZH_MAP[abEn] || abEn;
          const defenderSide = targetSide === 'lead' ? 'wild' : 'lead';
          const textZh = `对方特性「${abZh}」发动！${nameZh(targetSide)} 陷入了${STATUS_ZH_LABEL[st] || st}！`;
          const textEn = `${nameEn(defenderSide)}'s ${abEn} activated! ${nameEn(targetSide)} was ${STATUS_EN_LABEL[st] || st}!`;
          curAction.contactAbility = {
            side: defenderSide,
            abilityEn: abEn,
            abilityZh: abZh,
            status: st,
            textZh,
            textEn,
          };
          abilityEvents.push({ side: defenderSide, abilityEn: abEn, abilityZh: abZh, textZh, textEn });
        }
      }
      continue;
    }

    if (cmd === '-damage') {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const from = parts[4] || '';
      const parsed = parseHpToken(parts[3], maxHpOf(targetSide));
      const prevHp = targetSide === 'lead' ? leadHpTrack : wildHpTrack;
      const newHp = parsed.hp;
      const dmg = Math.max(0, prevHp - newHp);

      if (targetSide === 'lead') leadHpTrack = newHp;
      else wildHpTrack = newHp;

      // 1. Confusion self-hit -> dedicated selfHit action!
      if (from.includes('[from] confusion') || (pendingConfusionSide === targetSide && from.includes('confusion'))) {
        commitCurAction();
        hasStartedAction = true;
        inResidual = false;
        pendingConfusionSide = null;
        const confAttempted = getMove(targetSide === 'lead' ? (leadMoveId || 'tackle') : (wildMoveId || 'tackle'));
        actions.push({
          side: targetSide,
          selfHit: true,
          selfHitReason: 'confusion',
          selfHitZh: '在混乱中攻击了自己！',
          selfHitEn: 'hurt itself in its confusion!',
          move: confAttempted,
          priority: confAttempted.priority || 0,
          damage: dmg,
          hitCount: 1,
          eff: 1,
          crit: false,
          missed: false,
          failed: false,
          hpBefore: prevHp,
          hpAfter: newHp,
          maxHp: maxHpOf(targetSide),
          heldAt1: false,
          inflictedStatus: null,
          attackerInflictedStatus: null,
          contactAbility: null,
          abilityTrigger: null,
          drainHeal: 0,
          attackerHpAfter: null,
          attackerMaxHp: null,
          healAmount: 0,
          healMaxHp: null,
          boostNotesZh: [],
          boostNotesEn: [],
          abilityNoteZh: '',
          abilityNoteEn: '',
        });
        continue;
      }

      // 2. Gen 9 Disguise bust chip (1/8 HP)
      if (from.includes('pokemon: Mimikyu-Busted')) {
        const labelZh = '🎭 画皮破损';
        const labelEn = '🎭 Disguise busted';
        if (curAction) {
          curAction.disguiseBustDamage = dmg;
          curAction.hpAfter = newHp;
          curAction.abilityTrigger = {
            ...(curAction.abilityTrigger || {}),
            side: targetSide,
            abilityEn: 'Disguise',
            abilityZh: '画皮',
            busted: true,
            bustDamage: dmg,
            hpAfter: newHp,
            maxHp: maxHpOf(targetSide),
            textZh: `🎭 ${nameZh(targetSide)} 的画皮破损了！`,
            textEn: `🎭 ${nameEn(targetSide)}'s Disguise was busted!`,
          };
        }
        if (dmg > 0) {
          statusTicks.push({
            side: targetSide,
            status: 'DISGUISE',
            damage: dmg,
            hpAfter: newHp,
            maxHp: maxHpOf(targetSide),
            subjectZh: nameZh(targetSide),
            subjectEn: nameEn(targetSide),
            labelZh,
            labelEn,
          });
        }
        continue;
      }

      // 3. Contact recoil (Rough Skin) during curAction -> attach directly to curAction.contactAbility
      if (from.includes('ability: Rough Skin') && curAction && !inResidual) {
        const defenderSide = targetSide === 'lead' ? 'wild' : 'lead';
        const textZh = `${nameZh(defenderSide)} 的「粗糙皮肤」划伤了 ${nameZh(targetSide)} (-${dmg} HP)！`;
        const textEn = `${nameEn(defenderSide)}'s Rough Skin hurt ${nameEn(targetSide)} (-${dmg} HP)!`;
        curAction.contactAbility = {
          side: defenderSide,
          abilityEn: 'Rough Skin',
          abilityZh: '粗糙皮肤',
          recoilDamage: dmg,
          attackerHpAfter: newHp,
          attackerMaxHp: maxHpOf(targetSide),
          textZh,
          textEn,
        };
        abilityEvents.push({ side: defenderSide, abilityEn: 'Rough Skin', abilityZh: '粗糙皮肤', textZh, textEn });
        continue;
      }

      // 4. Residual / Life Orb / Recoil damage -> statusTicks with explicit subjectZh / subjectEn
      const isRecoil = /\[from\]\s*recoil/i.test(from);
      if (
        from.includes('[from] brn') ||
        from.includes('[from] psn') ||
        from.includes('[from] Sandstorm') ||
        from.includes('[from] item: Life Orb') ||
        isRecoil ||
        from.includes('[from] ability: Rough Skin')
      ) {
        const curSt = targetSide === 'lead' ? leadStatusTrack : wildStatusTrack;
        const tag = from.includes('[from] brn')
          ? 'BRN'
          : from.includes('[from] psn')
            ? (curSt === 'TOX' ? 'TOX' : 'PSN')
            : from.includes('Life Orb')
              ? 'ORB'
              : from.includes('Rough Skin')
                ? 'ROUGH'
                : isRecoil
                  ? 'RECOIL'
                  : 'SAND';
        if (dmg > 0) {
          statusTicks.push({
            side: targetSide,
            status: tag,
            damage: dmg,
            hpAfter: newHp,
            maxHp: maxHpOf(targetSide),
            subjectZh: nameZh(targetSide),
            subjectEn: nameEn(targetSide),
          });
        }
        continue;
      }

      // 5. Normal move damage onto defender
      if (curAction && !inResidual && targetSide !== curAction.side) {
        curAction.damage += dmg;
        curAction.hpAfter = newHp;
        if (dmg > 0 || newHp < prevHp) {
          curAction.hitCount += 1;
        }
      }
      continue;
    }

    if (cmd === '-heal') {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const from = parts[4] || '';
      const parsed = parseHpToken(parts[3], maxHpOf(targetSide));
      const prevHp = targetSide === 'lead' ? leadHpTrack : wildHpTrack;
      const gained = Math.max(0, parsed.hp - prevHp);

      if (targetSide === 'lead') leadHpTrack = parsed.hp;
      else wildHpTrack = parsed.hp;

      // 1. Drain heal (Draining Kiss, Giga Drain, etc.) — NEVER overwrite curAction.hpAfter (defender's HP)!
      if (from.includes('[from] drain')) {
        if (curAction) {
          curAction.drainHeal = (curAction.drainHeal || 0) + gained;
          curAction.attackerHpAfter = parsed.hp;
          curAction.attackerMaxHp = maxHpOf(targetSide);
        }
        continue;
      }

      // 2. Water Absorb / Volt Absorb
      if (from.includes('ability: Water Absorb') || from.includes('ability: Volt Absorb')) {
        const abEn = from.includes('Water Absorb') ? 'Water Absorb' : 'Volt Absorb';
        const abZh = ABILITY_ZH_MAP[abEn] || abEn;
        const textZh = `${nameZh(targetSide)} 的特性「${abZh}」吸收了攻击，回复 +${gained} HP！`;
        const textEn = `${nameEn(targetSide)}'s ${abEn} absorbed the move (+${gained} HP)!`;
        abilityEvents.push({ side: targetSide, abilityEn: abEn, abilityZh: abZh, textZh, textEn });
        if (curAction) {
          curAction.eff = 0;
          curAction.damage = 0;
          curAction.abilityTrigger = {
            side: targetSide,
            abilityEn: abEn,
            abilityZh: abZh,
            healAmount: gained,
            targetHpAfter: parsed.hp,
            targetMaxHp: maxHpOf(targetSide),
            immune: true,
            textZh,
            textEn,
          };
          curAction.abilityNoteZh = textZh;
          curAction.abilityNoteEn = textEn;
        }
        continue;
      }

      // 3. Leftovers / Sitrus Berry
      if (from.includes('item: Leftovers') || from.includes('item: Sitrus Berry')) {
        const itLabelZh = from.includes('Leftovers') ? '🍎 吃剩的东西' : '🍊 文柚果';
        const itLabelEn = from.includes('Leftovers') ? '🍎 Leftovers' : '🍊 Sitrus Berry';
        if (gained > 0) {
          itemEvents.push({
            side: targetSide,
            item: from,
            hpAfter: parsed.hp,
            maxHp: maxHpOf(targetSide),
            textZh: `${nameZh(targetSide)} 的 ${itLabelZh} 回复了 +${gained} HP！`,
            textEn: `${nameEn(targetSide)}'s ${itLabelEn} restored +${gained} HP!`,
          });
          statusTicks.push({
            side: targetSide,
            status: 'HEAL',
            damage: -gained,
            hpAfter: parsed.hp,
            maxHp: maxHpOf(targetSide),
            subjectZh: nameZh(targetSide),
            subjectEn: nameEn(targetSide),
            labelZh: itLabelZh,
            labelEn: itLabelEn,
          });
        }
        continue;
      }

      // 4. Pure self-heal move (Recover, etc.)
      if (curAction && !inResidual && curAction.side === targetSide) {
        curAction.healAmount += gained;
        curAction.hpAfter = parsed.hp;
        curAction.healMaxHp = maxHpOf(targetSide);
        curAction.maxHp = maxHpOf(targetSide);
      }
      continue;
    }

    if (cmd === '-weather') {
      const wRaw = parts[2] || '';
      if (wRaw === 'none') {
        weatherEnded = prevWeatherId || 'Weather';
        const wEnd = WEATHER_END_TEXT[weatherEnded] || { zh: '天气恢复了正常。', en: 'The weather returned to normal.' };
        statusTicks.push({
          side: 'field',
          status: 'WEATHER_END',
          weatherEnded,
          damage: 0,
          hpAfter: 0,
          maxHp: 0,
          labelZh: wEnd.zh,
          labelEn: wEnd.en,
        });
      } else if (wRaw) {
        const fromMatch = String(parts[3] || '').match(/ability:\s*([^|\[]+)/i);
        if (fromMatch) {
          const abEn = fromMatch[1].trim();
          const abZh = ABILITY_ZH_MAP[abEn] || abEn;
          const side = String(parts[4] || '').includes('p1') ? 'lead' : 'wild';
          const textZh = `${nameZh(side)} 的特性「${abZh}」改变了天气！`;
          const textEn = `${nameEn(side)}'s ${abEn} changed the weather!`;
          abilityEvents.push({ side, abilityEn: abEn, abilityZh: abZh, textZh, textEn });
        }
      }
      continue;
    }
  }

  commitCurAction();

  return {
    actions,
    statusTicks,
    abilityEvents,
    itemEvents,
    weatherEnded,
  };
}

function buildTurnResult(battle, parsed, ctx) {
  const {
    lead, leadSp, wildSp, leadStartHp, wildStartHp, holdBack,
    leadPreSpe = null, wildPreSpe = null,
    pPrio = 0, wPrio = 0, leadMoveObj = null, wildMoveObj = null,
    isCounterattack = false, isSwitchTurn = false, isForcedSwitch = false,
  } = ctx;
  const p1 = battle.p1.active[0];
  const p2 = battle.p2.active[0];
  const leadMaxHp = p1.maxhp;
  const wildMaxHp = p2.maxhp;

  const finalLeadHp = Math.max(0, Math.min(leadMaxHp, p1.fainted ? 0 : p1.hp));
  let finalWildHp = Math.max(0, Math.min(wildMaxHp, p2.fainted ? 0 : p2.hp));
  if (holdBack && finalWildHp < 1) {
    finalWildHp = 1;
    p2.hp = 1;
    p2.fainted = false;
  }

  const weatherId = weatherIdFromSim(battle.field.weather);
  const weatherTurns = weatherId ? (battle.field.weatherState?.duration || 0) : 0;
  const leadHadItem = Boolean(resolveHeldItemName(lead?.heldItem));
  const leadItemConsumed = leadHadItem && !p1.item;
  const { lockedMoveId, disabledMoveIds, ppByMoveId, partyPpByUid, wildPpByMoveId } = extractPostTurnMoveState(battle);

  const needsSwitch = !battle.ended && battle.requestState === 'switch' && Boolean(battle.p1?.activeRequest?.forceSwitch?.[0]);
  const switchReason = !needsSwitch ? null : ((p1.fainted || p1.hp <= 0) ? 'fainted' : 'pivot');
  const trapped = Boolean(battle.p1?.activeRequest?.active?.[0]?.trapped);

  const leadSpe = typeof p1.getStat === 'function' ? p1.getStat('spe') : (leadPreSpe || 20);
  const wildSpe = typeof p2.getStat === 'function' ? p2.getStat('spe') : (wildPreSpe || 20);

  // Clear battle.log before toJSON() so serialized simState stays flat ~10-13 KB forever!
  battle.log = [];
  const simState = battle.toJSON();

  const actions = parsed.actions;
  const playerFirst = actions.length > 0 ? actions[0].side === 'lead' : true;
  const leadNameZh = lead.nickname || leadSp.zh;
  const leadNameEn = lead.nickname || leadSp.en;

  let speedReasonZh;
  let speedReasonEn;
  if (isSwitchTurn) {
    if (!isForcedSwitch) {
      speedReasonZh = `交换上场后，野生 ${wildSp.zh} 趁机发动了攻击！`;
      speedReasonEn = `Wild ${wildSp.en} attacked on the switch!`;
    } else if (actions.length > 0) {
      speedReasonZh = `替补登场后，野生 ${wildSp.zh} 完成了本回合攻击！`;
      speedReasonEn = `Wild ${wildSp.en} finished its turn against ${leadNameEn}!`;
    } else {
      speedReasonZh = `${leadNameZh} 登场准备就绪！`;
      speedReasonEn = `${leadNameEn} entered the battle ready!`;
    }
  } else if (isCounterattack) {
    speedReasonZh = `野生 ${wildSp.zh} 趁机反击！`;
    speedReasonEn = `Wild ${wildSp.en} counterattacked!`;
  } else if (pPrio !== wPrio) {
    const winPrio = playerFirst ? pPrio : wPrio;
    const winMv = playerFirst ? leadMoveObj : wildMoveObj;
    const prioSign = winPrio > 0 ? `+${winPrio}` : `${winPrio}`;
    const mvZh = winMv?.zh ? `(${winMv.zh})` : '';
    const mvEn = winMv?.en ? ` (${winMv.en})` : '';
    speedReasonZh = playerFirst
      ? `⚡ ${leadNameZh} 先制 ${prioSign}${mvZh} 抢先出招！`
      : `⚡ 野生 ${wildSp.zh} 先制 ${prioSign}${mvZh} 抢先出招！`;
    speedReasonEn = playerFirst
      ? `⚡ ${leadNameEn} moved first (Priority ${prioSign}${mvEn})!`
      : `⚡ Wild ${wildSp.en} moved first (Priority ${prioSign}${mvEn})!`;
  } else if (leadPreSpe !== null && wildPreSpe !== null && leadPreSpe !== wildPreSpe) {
    const prioPreZh = pPrio > 0 ? `先制+${pPrio} · ` : '';
    const prioPreEn = pPrio > 0 ? `Priority +${pPrio} · ` : '';
    speedReasonZh = playerFirst
      ? `${prioPreZh}${leadNameZh} 速度更快 (${leadPreSpe} > ${wildPreSpe})！`
      : `${prioPreZh}野生 ${wildSp.zh} 速度更快 (${wildPreSpe} > ${leadPreSpe})！`;
    speedReasonEn = playerFirst
      ? `${prioPreEn}${leadNameEn} was faster (${leadPreSpe} > ${wildPreSpe} Spe)!`
      : `${prioPreEn}Wild ${wildSp.en} was faster (${wildPreSpe} > ${leadPreSpe} Spe)!`;
  } else if (leadPreSpe !== null && wildPreSpe !== null && leadPreSpe === wildPreSpe) {
    speedReasonZh = `同速拼先手 (${leadPreSpe})：${playerFirst ? leadNameZh : `野生 ${wildSp.zh}`} 抢先出招！`;
    speedReasonEn = `Speed tie (${leadPreSpe} Spe): ${playerFirst ? leadNameEn : `Wild ${wildSp.en}`} moved first!`;
  } else {
    speedReasonZh = playerFirst ? `${leadNameZh} 先手出招！` : `野生 ${wildSp.zh} 先手出招！`;
    speedReasonEn = playerFirst ? `${leadNameEn} moved first!` : `Wild ${wildSp.en} moved first!`;
  }

  return {
    ok: true,
    engine: '@pkmn/sim',
    playerFirst,
    speedReasonZh,
    speedReasonEn,
    leadSpe,
    wildSpe,
    leadStartHp,
    leadEndHp: finalLeadHp,
    leadMaxHp,
    wildStartHp,
    wildEndHp: finalWildHp,
    wildMaxHp,
    leadStatus: STATUS_FROM_SIM[p1.status] || null,
    wildStatus: STATUS_FROM_SIM[p2.status] || null,
    leadBoosts: { atk: p1.boosts.atk, def: p1.boosts.def, spa: p1.boosts.spa, spd: p1.boosts.spd, spe: p1.boosts.spe },
    wildBoosts: { atk: p2.boosts.atk, def: p2.boosts.def, spa: p2.boosts.spa, spd: p2.boosts.spd, spe: p2.boosts.spe },
    weather: weatherId,
    weatherInfo: weatherId ? WEATHER_LABELS[weatherId] : null,
    weatherTurns,
    weatherEnded: parsed.weatherEnded || null,
    leadDisguiseBroken: p1.species.id === 'mimikyubusted',
    wildDisguiseBroken: p2.species.id === 'mimikyubusted',
    leadTransformed: Boolean(p1.transformed),
    wildTransformed: Boolean(p2.transformed),
    leadItemConsumed,
    lockedMoveId,
    disabledMoveIds,
    needsSwitch,
    switchReason,
    trapped,
    ppByMoveId,
    partyPpByUid,
    wildPpByMoveId,
    actions: parsed.actions,
    statusTicks: parsed.statusTicks,
    abilityEvents: parsed.abilityEvents,
    itemEvents: parsed.itemEvents,
    simState,
  };
}

function simulateTurn({ party = null, lead, leadSp, leadMoves, leadMoveId, wild, wildSp, wildMoves, wildMoveId, holdBack = false, activeBattle = null }) {
  if (!sim || !sim.Battle) return null;

  const { battle, initAbilityEvents } = getOrInitBattle({
    party,
    lead,
    leadSp,
    leadMoves,
    wild,
    wildSp,
    wildMoves,
    activeBattle,
  });

  const p1 = battle.p1.active[0];
  const p2 = battle.p2.active[0];
  const leadStartHp = p1.hp;
  const wildStartHp = p2.hp;
  const leadStartStatus = STATUS_FROM_SIM[p1.status] || null;
  const wildStartStatus = STATUS_FROM_SIM[p2.status] || null;
  const prevWeatherId = weatherIdFromSim(battle.field.weather);
  const leadPreSpe = typeof p1.getStat === 'function' ? p1.getStat('spe') : null;
  const wildPreSpe = typeof p2.getStat === 'function' ? p2.getStat('spe') : null;

  const p1Choice = resolveMoveChoice(battle.p1, leadMoves, leadMoveId);
  const p2Choice = resolveMoveChoice(battle.p2, wildMoves, wildMoveId);

  const leadMoveObj = leadMoveId === 'struggle' ? STRUGGLE_MOVE : getMove(leadMoveId || 'tackle');
  const wildMoveObj = wildMoveId === 'struggle' ? STRUGGLE_MOVE : getMove(wildMoveId || 'tackle');
  const pPrio = leadMoveObj?.priority || 0;
  const wPrio = wildMoveObj?.priority || 0;

  let holdBackTriggered = false;
  const origSpreadDamage = battle.spreadDamage;
  const logStart = battle.log.length;

  if (holdBack && typeof origSpreadDamage === 'function') {
    battle.spreadDamage = function (damage, targetArray, source, effect, instafaint) {
      const targets = targetArray || [];
      const wildActive = battle.p2?.active?.[0];
      if (Array.isArray(damage)) {
        for (let i = 0; i < damage.length; i++) {
          const t = targets[i];
          if (t && t === wildActive && typeof damage[i] === 'number' && t.hp >= 1 && damage[i] >= t.hp) {
            damage[i] = Math.max(0, t.hp - 1);
            holdBackTriggered = true;
          }
        }
      }
      return origSpreadDamage.call(this, damage, targetArray, source, effect, instafaint);
    };
  }

  try {
    battle.makeChoices(p1Choice, p2Choice);
  } finally {
    if (holdBack && typeof origSpreadDamage === 'function') {
      battle.spreadDamage = origSpreadDamage;
    }
  }

  const turnLines = battle.log.slice(logStart);
  const parsed = parseTurnLog(turnLines, {
    leadSp,
    wildSp,
    leadNameZh: lead.nickname || leadSp.zh,
    leadNameEn: lead.nickname || leadSp.en,
    wildNameZh: wildSp.zh,
    wildNameEn: wildSp.en,
    leadStartHp,
    wildStartHp,
    leadMaxHp: p1.maxhp,
    wildMaxHp: p2.maxhp,
    leadStartStatus,
    wildStartStatus,
    prevWeatherId,
    leadMoveId,
    wildMoveId,
    holdBackTriggered,
    initAbilityEvents,
  });

  return buildTurnResult(battle, parsed, {
    lead,
    leadSp,
    wildSp,
    leadStartHp,
    wildStartHp,
    holdBack,
    leadPreSpe,
    wildPreSpe,
    pPrio,
    wPrio,
    leadMoveObj,
    wildMoveObj,
  });
}

function simulateSwitch({ party = null, oldLead, oldLeadSp, oldLeadMoves, targetLead, targetSp, wild, wildSp, wildMoves, wildMoveId, activeBattle = null }) {
  if (!sim || !sim.Battle) return null;

  const { battle, initAbilityEvents } = getOrInitBattle({
    party,
    lead: oldLead,
    leadSp: oldLeadSp,
    leadMoves: oldLeadMoves,
    wild,
    wildSp,
    wildMoves,
    activeBattle,
    preserveSwitchState: true,
  });

  const targetIdx = battle.p1.pokemon.findIndex((p) => p?.m?.uid === targetLead.uid);
  if (targetIdx < 0) return { ok: false, error: '未找到要替换的宝可梦', errorEn: 'Switch target not found' };
  const targetMon = battle.p1.pokemon[targetIdx];
  if (targetMon.fainted || targetMon.hp <= 0) {
    return { ok: false, error: '濒死的宝可梦无法替换上场！', errorEn: 'A fainted Pokémon cannot switch in!' };
  }

  const isForced = battle.requestState === 'switch';
  const activeP1 = battle.p1.active[0];
  const wasFainted = Boolean(activeP1?.fainted || (activeP1?.hp ?? 0) <= 0);

  if (!isForced) {
    const reqActive = battle.p1.activeRequest?.active?.[0];
    if (reqActive && (reqActive.trapped || reqActive.maybeTrapped)) {
      return { ok: false, trapped: true };
    }
  }

  const p2 = battle.p2.active[0];
  const leadStartHp = targetMon.hp;
  const leadStartMaxHp = targetMon.maxhp;
  const leadStartStatus = STATUS_FROM_SIM[targetMon.status] || null;
  const wildStartHp = p2.hp;
  const wildStartStatus = STATUS_FROM_SIM[p2.status] || null;
  const prevWeatherId = weatherIdFromSim(battle.field.weather);

  const logStart = battle.log.length;
  if (isForced) {
    battle.makeChoices(`switch ${targetIdx + 1}`, '');
  } else {
    const p2Choice = resolveMoveChoice(battle.p2, wildMoves, wildMoveId);
    battle.makeChoices(`switch ${targetIdx + 1}`, p2Choice);
  }

  const turnLines = battle.log.slice(logStart);
  const parsed = parseTurnLog(turnLines, {
    leadSp: targetSp,
    wildSp,
    leadNameZh: targetLead.nickname || targetSp.zh,
    leadNameEn: targetLead.nickname || targetSp.en,
    wildNameZh: wildSp.zh,
    wildNameEn: wildSp.en,
    leadStartHp,
    wildStartHp,
    leadMaxHp: leadStartMaxHp,
    wildMaxHp: p2.maxhp,
    leadStartStatus,
    wildStartStatus,
    prevWeatherId,
    leadMoveId: null,
    wildMoveId,
    holdBackTriggered: false,
    initAbilityEvents: [],
  });

  const res = buildTurnResult(battle, parsed, {
    lead: targetLead,
    leadSp: targetSp,
    wildSp,
    leadStartHp,
    wildStartHp,
    holdBack: false,
    isSwitchTurn: true,
    isForcedSwitch: isForced,
  });

  return {
    ...res,
    isForcedSwitch: isForced,
    switchType: !isForced ? 'voluntary' : (wasFainted ? 'fainted' : 'pivot'),
    leadStartHp,
    leadStartStatus,
    preSwitchInitAbilities: initAbilityEvents,
  };
}

function simulateWildCounterattack({ party = null, lead, leadSp, leadMoves, wild, wildSp, wildMoves, wildMoveId, activeBattle = null, bagEffect = null }) {
  if (!sim || !sim.Battle) return null;

  const { battle, restored, initAbilityEvents } = getOrInitBattle({
    party,
    lead,
    leadSp,
    leadMoves,
    wild,
    wildSp,
    wildMoves,
    activeBattle,
    bagEffect,
  });

  // Apply bagEffect (Potion / Full Restore / Revive / Elixir / Max Elixir) directly onto the matching sim Pokémon!
  if (bagEffect && bagEffect.uid) {
    const targetSimMon = battle.p1.pokemon.find((p) => p?.m?.uid === bagEffect.uid);
    if (targetSimMon) {
      if (bagEffect.type === 'revive') {
        targetSimMon.fainted = false;
        const targetHp = bagEffect.hpAfter ?? Math.max(1, Math.round(targetSimMon.maxhp * 0.5));
        targetSimMon.hp = Math.max(1, Math.min(targetSimMon.maxhp, Math.round(targetHp)));
        applyStatusToSimMon(targetSimMon, null);
        battle.p1.pokemonLeft = battle.p1.pokemon.filter((p) => !p.fainted && p.hp > 0).length;
      } else if (bagEffect.type === 'full_restore') {
        targetSimMon.hp = targetSimMon.maxhp;
        applyStatusToSimMon(targetSimMon, null);
      } else if (bagEffect.type === 'potion') {
        const targetHp = bagEffect.hpAfter ?? targetSimMon.maxhp;
        targetSimMon.hp = Math.max(targetSimMon.hp, Math.min(targetSimMon.maxhp, Math.round(targetHp)));
      } else if (bagEffect.type === 'elixir') {
        const amount = Math.max(0, Number(bagEffect.amount ?? 10));
        if (Array.isArray(targetSimMon.moveSlots) && !targetSimMon.transformed) {
          for (const slot of targetSimMon.moveSlots) {
            const mid = getMoveBySimName(slot.move || slot.id).id;
            if (!restored && bagEffect.movePpAfter && bagEffect.movePpAfter[mid] !== undefined) {
              slot.pp = Math.max(0, Math.min(slot.maxpp, Number(bagEffect.movePpAfter[mid])));
            } else {
              slot.pp = Math.min(slot.maxpp, slot.pp + amount);
            }
          }
        }
        if (battle.requestState === 'move') battle.makeRequest('move');
      } else if (bagEffect.type === 'max_elixir') {
        if (Array.isArray(targetSimMon.moveSlots) && !targetSimMon.transformed) {
          for (const slot of targetSimMon.moveSlots) {
            slot.pp = slot.maxpp;
          }
        }
        if (battle.requestState === 'move') battle.makeRequest('move');
      }
    }
  }

  const p1 = battle.p1.active[0];
  const p2 = battle.p2.active[0];
  const leadStartHp = p1.hp;
  const wildStartHp = p2.hp;
  const leadStartStatus = STATUS_FROM_SIM[p1.status] || null;
  const wildStartStatus = STATUS_FROM_SIM[p2.status] || null;
  const prevWeatherId = weatherIdFromSim(battle.field.weather);

  const p2Choice = resolveMoveChoice(battle.p2, wildMoves, wildMoveId);
  const logStart = battle.log.length;

  battle.p1.clearChoice();
  battle.p1.choice.actions.push({ choice: 'pass' });
  battle.p2.choose(p2Choice);
  battle.commitChoices();

  const turnLines = battle.log.slice(logStart);
  const parsed = parseTurnLog(turnLines, {
    leadSp,
    wildSp,
    leadNameZh: lead.nickname || leadSp.zh,
    leadNameEn: lead.nickname || leadSp.en,
    wildNameZh: wildSp.zh,
    wildNameEn: wildSp.en,
    leadStartHp,
    wildStartHp,
    leadMaxHp: p1.maxhp,
    wildMaxHp: p2.maxhp,
    leadStartStatus,
    wildStartStatus,
    prevWeatherId,
    leadMoveId: null,
    wildMoveId,
    holdBackTriggered: false,
    initAbilityEvents,
  });

  return buildTurnResult(battle, parsed, {
    lead,
    leadSp,
    wildSp,
    leadStartHp,
    wildStartHp,
    holdBack: false,
    isCounterattack: true,
  });
}

module.exports = {
  isAvailable: Boolean(sim && sim.Battle),
  STRUGGLE_MOVE,
  ABILITY_ZH_MAP,
  WEATHER_LABELS,
  STATUS_TO_SIM,
  STATUS_FROM_SIM,
  simulateTurn,
  simulateSwitch,
  simulateWildCounterattack,
};
