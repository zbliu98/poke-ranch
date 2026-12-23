// Official Pokémon Showdown (@pkmn/sim) Turn-Based Battle Engine Adapter for PokéRanch
// Executes authentic Gen 9 main-series mechanics in ~10–20ms per turn:
//   - Real Abilities (Huge Power, Disguise, Intimidate, Drizzle, Drought, Sand Stream, Multiscale, Protean, etc.)
//   - Real Held Items (Leftovers, Life Orb, Focus Sash, Choice Band, Choice Specs, Sitrus Berry)
//   - Real Status / Setup / Recovery Moves (Swords Dance, Dragon Dance, Calm Mind, Thunder Wave, Will-O-Wisp, Toxic, Sleep Powder, Recover)
//   - Real Weather & Terrain (Rain, Sun, Sandstorm, Electric/Grassy/Psychic/Misty Terrain)
//   - Exact HP persistence, Hold Back (1-HP catch safety), and rich structured animation events!
const { SPECIES_BY_ID, NATURES, BAG_ITEMS } = require('./species-data.js');
const { MOVES, getMove } = require('./moves-data.js');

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
};

const WEATHER_LABELS = {
  RainDance: { id: 'RainDance', zh: '🌧️ 雨天', en: '🌧️ Rain', cls: 'rain' },
  SunnyDay: { id: 'SunnyDay', zh: '☀️ 晴天', en: '☀️ Sun', cls: 'sun' },
  Sandstorm: { id: 'Sandstorm', zh: '🏜️ 沙暴', en: '🏜️ Sandstorm', cls: 'sand' },
  Snow: { id: 'Snow', zh: '❄️ 雪天', en: '❄️ Snow', cls: 'snow' },
};

const STAT_ZH = { atk: '物攻', def: '物防', spa: '特攻', spd: '特防', spe: '速度' };
const STAT_EN = { atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' };

const STATUS_TO_SIM = { BRN: 'brn', PAR: 'par', PSN: 'psn', TOX: 'tox', SLP: 'slp' };
const STATUS_FROM_SIM = { brn: 'BRN', par: 'PAR', psn: 'PSN', tox: 'PSN', slp: 'SLP' };

function cleanAbilityEn(sp) {
  const raw = sp?.ability?.en || 'Pressure';
  return raw.replace(/\s*\(.*?\)/g, '').trim();
}

function getMoveBySimName(simMoveName) {
  const norm = String(simMoveName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const mv of Object.values(MOVES)) {
    const mNorm = String(mv.en || mv.id).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (mNorm === norm) return getMove(mv.id);
  }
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
      icon: '⚡',
      color: '#64748b',
      vfx: dexMv.category === 'Physical' ? 'slash' : 'beam',
    };
  }
  return getMove('tackle');
}

function resolveHeldItemName(heldItemId) {
  if (!heldItemId) return '';
  const it = BAG_ITEMS[heldItemId];
  return it?.heldName || '';
}

function buildSimSet(poke, sp, movesList, isWild = false) {
  const natObj = NATURES.find((n) => n.id === poke.nature) || NATURES[0];
  const natureName = natObj.en || 'Serious';
  const simMoves = (movesList || ['tackle']).slice(0, 4).map((mid) => {
    const mv = getMove(mid);
    return mv.en || 'Tackle';
  });
  return {
    name: sp.en,
    species: sp.en,
    item: isWild ? '' : resolveHeldItemName(poke.heldItem),
    ability: cleanAbilityEn(sp),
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

function simulateTurn({ lead, leadSp, leadMoves, leadMoveId, wild, wildSp, wildMoves, wildMoveId, holdBack = false, activeBattle = null }) {
  if (!sim || !sim.Battle) return null;

  const isFirstTurn = !activeBattle || (activeBattle.turn || 0) === 0;
  const battle = new sim.Battle({ formatid: 'gen9customgame' });
  const p1Set = buildSimSet(lead, leadSp, leadMoves, false);
  const p2Set = buildSimSet(wild, wildSp, wildMoves, true);
  const wildAlreadyBusted = Boolean(wild.disguiseBroken || activeBattle?.wildDisguiseBroken);
  const leadAlreadyBusted = Boolean(activeBattle?.leadDisguiseBroken);
  if (wildAlreadyBusted && p2Set.species === 'Mimikyu') {
    p2Set.species = 'Mimikyu-Busted';
  }
  if (leadAlreadyBusted && p1Set.species === 'Mimikyu') {
    p1Set.species = 'Mimikyu-Busted';
  }

  battle.setPlayer('p1', { name: 'Trainer', team: [p1Set] });
  battle.setPlayer('p2', { name: 'Wild', team: [p2Set] });
  if (battle.requestState === 'teampreview') {
    battle.makeChoices('default', 'default');
  }

  const p1 = battle.p1.active[0];
  const p2 = battle.p2.active[0];

  // Capture switch-in abilities & weather fired on Turn 1 (wild only triggers on encounter start, not on player switch!)
  const abilityEvents = [];
  const wildAlreadyOut = Boolean(activeBattle?.wildAlreadyOut);
  if (isFirstTurn) {
    for (const line of battle.log) {
      const parts = line.split('|');
      if (parts[1] === '-ability') {
        const side = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
        if (side === 'wild' && wildAlreadyOut) continue;
        const abEn = parts[3] || '';
        const abZh = ABILITY_ZH_MAP[abEn] || abEn;
        abilityEvents.push({
          side,
          abilityEn: abEn,
          abilityZh: abZh,
          textZh: `${side === 'lead' ? leadSp.zh : wildSp.zh} 的特性「${abZh}」发动！`,
          textEn: `${side === 'lead' ? leadSp.en : wildSp.en}'s ${abEn} activated!`,
        });
      }
      if (parts[1] === '-weather' && parts[2] && parts[2] !== 'none') {
        const fromMatch = String(parts[3] || '').match(/ability:\s*(.+)/i);
        if (fromMatch) {
          const abEn = fromMatch[1].trim();
          const abZh = ABILITY_ZH_MAP[abEn] || abEn;
          const side = String(parts[4] || '').includes('p1') ? 'lead' : 'wild';
          if (side === 'wild' && wildAlreadyOut) continue;
          abilityEvents.push({
            side,
            abilityEn: abEn,
            abilityZh: abZh,
            textZh: `${side === 'lead' ? leadSp.zh : wildSp.zh} 的特性「${abZh}」改变了天气！`,
            textEn: `${side === 'lead' ? leadSp.en : wildSp.en}'s ${abEn} changed the weather!`,
          });
        }
      }
    }
  }

  // ALWAYS restore persistent wild/field state & busted Disguise (even right after switching Pokémon!)
  if (activeBattle) {
    if (!isFirstTurn && activeBattle.leadBoosts) {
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
      try { battle.field.setWeather(activeBattle.weather); } catch {}
    }
  }
  if (wildAlreadyBusted && p2.species.id === 'mimikyu') {
    try { p2.formeChange('Mimikyu-Busted', null, true); } catch {}
  }
  if (leadAlreadyBusted && p1.species.id === 'mimikyu') {
    try { p1.formeChange('Mimikyu-Busted', null, true); } catch {}
  }

  // Restore exact persistent HP & status onto both sides!
  const leadMaxHp = p1.maxhp;
  const wildMaxHp = p2.maxhp;
  const leadStartHp = Math.max(1, Math.min(leadMaxHp, Math.round(lead.hp ?? leadMaxHp)));
  const wildStartHp = Math.max(1, Math.min(wildMaxHp, Math.round(wild.hp ?? wildMaxHp)));
  p1.hp = leadStartHp;
  p2.hp = wildStartHp;
  if (lead.status && STATUS_TO_SIM[lead.status]) {
    p1.status = STATUS_TO_SIM[lead.status];
    p1.statusState = { id: p1.status, target: p1 };
  }
  if (wild.status && STATUS_TO_SIM[wild.status]) {
    p2.status = STATUS_TO_SIM[wild.status];
    p2.statusState = { id: p2.status, target: p2 };
  }

  // Resolve move indices (1-based for Showdown!)
  const p1MoveIdx = Math.max(1, (leadMoves || []).indexOf(leadMoveId) + 1);
  const p2MoveIdx = Math.max(1, (wildMoves || []).indexOf(wildMoveId) + 1);

  const logStart = battle.log.length;
  battle.makeChoices(`move ${p1MoveIdx}`, `move ${p2MoveIdx}`);
  const turnLines = battle.log.slice(logStart);

  // Parse official Showdown turn protocol into rich animated actions + status ticks + ability/item events!
  const actions = [];
  const statusTicks = [];
  const itemEvents = [];
  let curAction = null;
  let leadHpTrack = leadStartHp;
  let wildHpTrack = wildStartHp;
  let inUpkeep = false;

  const commitCurAction = () => {
    if (curAction) {
      actions.push(curAction);
      curAction = null;
    }
  };

  for (let i = 0; i < turnLines.length; i++) {
    const line = turnLines[i];
    const parts = line.split('|');
    const cmd = parts[1];

    if (cmd === 'split') {
      // Skip duplicate private split line; keep the next line!
      continue;
    }
    if (cmd === 'upkeep') {
      commitCurAction();
      inUpkeep = true;
      continue;
    }
    if (cmd === 'cant') {
      commitCurAction();
      const side = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const why = parts[3] || '';
      const whyZh = why === 'par' ? '身体麻痹，无法行动！' : why === 'slp' ? '正在熟睡中…' : '无法使出招式！';
      const whyEn = why === 'par' ? 'is paralyzed and cannot move!' : why === 'slp' ? 'is fast asleep…' : 'could not move!';
      actions.push({
        side,
        move: getMove(side === 'lead' ? leadMoveId : wildMoveId),
        priority: 0,
        damage: 0,
        eff: 1,
        crit: false,
        missed: false,
        cant: true,
        cantZh: whyZh,
        cantEn: whyEn,
        hpBefore: side === 'lead' ? wildHpTrack : leadHpTrack,
        hpAfter: side === 'lead' ? wildHpTrack : leadHpTrack,
        maxHp: side === 'lead' ? wildMaxHp : leadMaxHp,
        heldAt1: false,
        inflictedStatus: null,
        boostNotesZh: [],
        boostNotesEn: [],
        abilityNoteZh: '',
        abilityNoteEn: '',
        healAmount: 0,
      });
      continue;
    }
    if (cmd === 'move') {
      commitCurAction();
      const side = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const mvObj = getMoveBySimName(parts[3]);
      curAction = {
        side,
        move: mvObj,
        priority: mvObj.priority || 0,
        damage: 0,
        eff: mvObj.cat === 'status' ? 1 : 1,
        crit: false,
        missed: false,
        hpBefore: side === 'lead' ? wildHpTrack : leadHpTrack,
        hpAfter: side === 'lead' ? wildHpTrack : leadHpTrack,
        maxHp: side === 'lead' ? wildMaxHp : leadMaxHp,
        heldAt1: false,
        inflictedStatus: null,
        boostNotesZh: [],
        boostNotesEn: [],
        abilityNoteZh: '',
        abilityNoteEn: '',
        healAmount: 0,
      };
      continue;
    }
    if (cmd === '-supereffective' && curAction) {
      curAction.eff = Math.max(2, curAction.eff);
      continue;
    }
    if (cmd === '-resisted' && curAction) {
      curAction.eff = 0.5;
      continue;
    }
    if (cmd === '-immune' && curAction) {
      curAction.eff = 0;
      curAction.damage = 0;
      continue;
    }
    if (cmd === '-crit' && curAction) {
      curAction.crit = true;
      continue;
    }
    if ((cmd === '-miss' || cmd === '-fail') && curAction) {
      curAction.missed = true;
      continue;
    }
    if (cmd === '-activate' && parts[3]?.includes('ability:')) {
      const abEn = parts[3].replace(/.*ability:\s*/i, '').trim();
      const abZh = ABILITY_ZH_MAP[abEn] || abEn;
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const msgZh = abEn === 'Disguise'
        ? `🎭 ${targetSide === 'lead' ? leadSp.zh : wildSp.zh} 的「画皮」挡下了攻击！`
        : `${targetSide === 'lead' ? leadSp.zh : wildSp.zh} 的「${abZh}」发动！`;
      const msgEn = abEn === 'Disguise'
        ? `🎭 ${targetSide === 'lead' ? leadSp.en : wildSp.en}'s Disguise served as a decoy!`
        : `${targetSide === 'lead' ? leadSp.en : wildSp.en}'s ${abEn} activated!`;
      abilityEvents.push({ side: targetSide, abilityEn: abEn, abilityZh: abZh, textZh: msgZh, textEn: msgEn });
      if (curAction) {
        curAction.abilityNoteZh = msgZh;
        curAction.abilityNoteEn = msgEn;
      }
      continue;
    }
    if (cmd === '-enditem' && parts[3]) {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const itName = parts[3];
      const msgZh = itName === 'Focus Sash'
        ? `🎀 ${targetSide === 'lead' ? leadSp.zh : wildSp.zh} 靠「气势披带」死撑住了 1 HP！`
        : `🍊 ${targetSide === 'lead' ? leadSp.zh : wildSp.zh} 消耗了 ${itName}！`;
      const msgEn = itName === 'Focus Sash'
        ? `🎀 ${targetSide === 'lead' ? leadSp.en : wildSp.en} hung on using its Focus Sash!`
        : `🍊 ${targetSide === 'lead' ? leadSp.en : wildSp.en} used ${itName}!`;
      itemEvents.push({ side: targetSide, item: itName, textZh: msgZh, textEn: msgEn });
      if (curAction && itName === 'Focus Sash') curAction.heldAt1 = true;
      continue;
    }
    if ((cmd === '-boost' || cmd === '-unboost') && parts[3]) {
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const stat = parts[3];
      const amt = Number(parts[4]) || 1;
      const sign = cmd === '-boost' ? '+' : '-';
      const noteZh = `${targetSide === 'lead' ? leadSp.zh : wildSp.zh} ${STAT_ZH[stat] || stat}${sign}${amt}`;
      const noteEn = `${targetSide === 'lead' ? leadSp.en : wildSp.en} ${STAT_EN[stat] || stat}${sign}${amt}`;
      if (curAction) {
        curAction.boostNotesZh.push(noteZh);
        curAction.boostNotesEn.push(noteEn);
      }
      continue;
    }
    if (cmd === '-status' && parts[3]) {
      const st = STATUS_FROM_SIM[parts[3]] || null;
      if (curAction && st) curAction.inflictedStatus = st;
      continue;
    }
    if (cmd === '-damage') {
      // Deduplicate split pair (Showdown logs private then public line right after |split|)
      if (i > 0 && turnLines[i - 1].startsWith('|-damage|') && turnLines[i - 1].split('|')[2] === parts[2]) continue;
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const from = parts[4] || '';
      const parsed = parseHpToken(parts[3], targetSide === 'lead' ? leadMaxHp : wildMaxHp);
      const prevHp = targetSide === 'lead' ? leadHpTrack : wildHpTrack;
      let newHp = parsed.hp;

      // Respect Hold Back (1-HP safe catch toggle) on wild damage!
      if (holdBack && targetSide === 'wild' && newHp < 1) {
        newHp = 1;
        p2.hp = 1;
        p2.fainted = false;
        if (curAction) curAction.heldAt1 = true;
      }

      const dmg = Math.max(0, prevHp - newHp);
      if (targetSide === 'lead') leadHpTrack = newHp;
      else wildHpTrack = newHp;

      if (from.includes('[from] brn') || from.includes('[from] psn') || from.includes('[from] Sandstorm') || from.includes('[from] item: Life Orb') || from.includes('[from] Recoil') || from.includes('[from] ability: Rough Skin')) {
        const tag = from.includes('brn') ? 'BRN' : from.includes('psn') ? 'PSN' : from.includes('Life Orb') ? 'ORB' : from.includes('Rough Skin') ? 'ROUGH' : from.includes('Recoil') ? 'RECOIL' : 'SAND';
        if (dmg > 0) {
          statusTicks.push({ side: targetSide, status: tag, damage: dmg, hpAfter: newHp, maxHp: targetSide === 'lead' ? leadMaxHp : wildMaxHp });
        }
      } else if (curAction && ((curAction.side === 'lead' && targetSide === 'wild') || (curAction.side === 'wild' && targetSide === 'lead'))) {
        curAction.damage += dmg;
        curAction.hpAfter = newHp;
      }
      continue;
    }
    if (cmd === '-heal') {
      if (i > 0 && turnLines[i - 1].startsWith('|-heal|') && turnLines[i - 1].split('|')[2] === parts[2]) continue;
      const targetSide = parts[2]?.startsWith('p1') ? 'lead' : 'wild';
      const from = parts[4] || '';
      const parsed = parseHpToken(parts[3], targetSide === 'lead' ? leadMaxHp : wildMaxHp);
      const prevHp = targetSide === 'lead' ? leadHpTrack : wildHpTrack;
      const gained = Math.max(0, parsed.hp - prevHp);
      if (targetSide === 'lead') leadHpTrack = parsed.hp;
      else wildHpTrack = parsed.hp;
      if (from.includes('item: Leftovers') || from.includes('item: Sitrus Berry')) {
        const itLabelZh = from.includes('Leftovers') ? '🍎 吃剩的东西' : '🍊 文柚果';
        const itLabelEn = from.includes('Leftovers') ? '🍎 Leftovers' : '🍊 Sitrus Berry';
        if (gained > 0) {
          itemEvents.push({
            side: targetSide,
            item: from,
            hpAfter: parsed.hp,
            maxHp: targetSide === 'lead' ? leadMaxHp : wildMaxHp,
            textZh: `${itLabelZh} 回复了 +${gained} HP！`,
            textEn: `${itLabelEn} restored +${gained} HP!`,
          });
          statusTicks.push({
            side: targetSide,
            status: 'HEAL',
            damage: -gained,
            hpAfter: parsed.hp,
            maxHp: targetSide === 'lead' ? leadMaxHp : wildMaxHp,
            labelZh: itLabelZh,
            labelEn: itLabelEn,
          });
        }
      } else if (curAction && curAction.side === targetSide) {
        curAction.healAmount += gained;
        curAction.hpAfter = parsed.hp;
      }
      continue;
    }
  }
  commitCurAction();

  // Final authoritative state from @pkmn/sim (respecting Hold Back 1-HP cap!)
  const finalLeadHp = Math.max(0, Math.min(leadMaxHp, p1.fainted ? 0 : p1.hp));
  let finalWildHp = Math.max(0, Math.min(wildMaxHp, p2.fainted ? 0 : p2.hp));
  if (holdBack && finalWildHp < 1) finalWildHp = 1;

  const weatherId = battle.field.weather ? (
    battle.field.weather === 'raindance' ? 'RainDance'
      : battle.field.weather === 'sunnyday' ? 'SunnyDay'
        : battle.field.weather === 'sandstorm' ? 'Sandstorm'
          : battle.field.weather === 'snow' ? 'Snow' : null
  ) : null;

  const playerFirst = actions.length > 0 ? actions[0].side === 'lead' : true;
  const speedReasonZh = playerFirst
    ? `${leadSp.zh} 先手出招！(特性: ${leadSp.ability.zh})`
    : `野生 ${wildSp.zh} 先手出招！`;
  const speedReasonEn = playerFirst
    ? `${leadSp.en} moved first! (${cleanAbilityEn(leadSp)})`
    : `Wild ${wildSp.en} moved first!`;

  return {
    engine: '@pkmn/sim',
    playerFirst,
    speedReasonZh,
    speedReasonEn,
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
    leadDisguiseBroken: p1.species.id === 'mimikyubusted',
    wildDisguiseBroken: p2.species.id === 'mimikyubusted',
    actions,
    statusTicks,
    abilityEvents,
    itemEvents,
  };
}

module.exports = {
  isAvailable: Boolean(sim && sim.Battle),
  ABILITY_ZH_MAP,
  WEATHER_LABELS,
  simulateTurn,
};
