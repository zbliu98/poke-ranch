// Pokémon Ranch Core Game Engine & Atomic Local Save Manager (~/.poke-ranch/save.json)
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { NATURES, SPECIES_BY_ID, ZONES, BAG_ITEMS, STARTER_IDS } = require('./species-data.js');
const { getTypeEffectiveness } = require('./type-chart.js');
const { MOVES, TM_LIST, TM_BY_ID, getMovesAtLevel, getDefaultMoves, getLevelUpMoves, canLearnTm, getMove } = require('./moves-data.js');

// Reverse evolution lookup (childId -> { fromId, level }) for strict evolution-stage legality
const PRE_EVO_MAP = new Map();
for (const sp of SPECIES_BY_ID.values()) {
  if (!sp || !sp.evo) continue;
  const evos = Array.isArray(sp.evo) ? sp.evo : [sp.evo];
  for (const e of evos) {
    if (e && e.to && e.level && SPECIES_BY_ID.has(e.to)) {
      const prev = PRE_EVO_MAP.get(e.to);
      if (!prev || e.level < prev.level) {
        PRE_EVO_MAP.set(e.to, { fromId: sp.id, level: e.level });
      }
    }
  }
}

function enforceEvolutionStageForLevel(speciesId, level) {
  let curId = Number(speciesId);
  const lv = Number(level) || 1;
  for (let step = 0; step < 3; step++) {
    const pre = PRE_EVO_MAP.get(curId);
    if (pre && pre.level && lv < pre.level && SPECIES_BY_ID.has(pre.fromId)) {
      curId = pre.fromId;
    } else {
      break;
    }
  }
  return curId;
}
let _pkmnBattle = null;
function getPkmnBattle() {
  if (_pkmnBattle === null) {
    try { _pkmnBattle = require('./pkmn-battle.js'); } catch { _pkmnBattle = { isAvailable: false }; }
  }
  return _pkmnBattle;
}

let _battleAi = null;
function getBattleAi() {
  if (_battleAi === null) {
    try {
      const mod = require('./battle-ai.js');
      if (mod && typeof mod.chooseWildMove === 'function') _battleAi = mod;
    } catch {
      return null;
    }
  }
  return _battleAi;
}

const STRUGGLE_MOVE = {
  id: 'struggle',
  zh: '挣扎',
  en: 'Struggle',
  type: 'normal',
  cat: 'phys',
  power: 50,
  acc: true,
  pp: 1,
  priority: 0,
  contact: true,
  icon: '💢',
  color: '#dc2626',
  vfx: 'orb',
  desc: '招式 PP 耗尽时拼尽全力冲撞对手，自身也会受到最大 HP 1/4 的反作用力伤害。',
  descEn: 'An attack used only when all PP are exhausted. Also hurts the user by 1/4 max HP.',
};

const TRAINER_ROSTER_BY_ZONE = {
  viridian_forest: [
    { classZh: '捕虫少年', classEn: 'Bug Catcher', names: [['阿良', 'Rick'], ['小武', 'Doug'], ['阿满', 'Sammy']], variant: 'youngster', quoteZh: '眼神对上了！看看我在常磐森林锻炼的搭档！', quoteEn: 'Our eyes met! Meet my pride of Viridian Forest!' },
    { classZh: '短裤小子', classEn: 'Youngster', names: [['阿弘', 'Joey'], ['阿健', 'Calvin'], ['小刚', 'Ben']], variant: 'youngster', quoteZh: '我的宝可梦可是顶尖实力！来一场正面对决吧！', quoteEn: 'My partner is top percentage! Let’s battle!' },
    { classZh: '迷你裙', classEn: 'Lass', names: [['小茜', 'Janice'], ['美咲', 'Sally'], ['小遥', 'Robin']], variant: 'lass', quoteZh: '迷宫探险途中遇到训练家，当然要先切磋一场啦！', quoteEn: 'When Trainers cross paths in a dungeon, we battle!' },
  ],
  cerulean_cave: [
    { classZh: '宝可梦研究员', classEn: 'Scientist', names: [['佐藤', 'Connor'], ['神谷', 'Parker'], ['木下', 'Ted']], variant: 'scientist', quoteZh: '水洞深处的能量读数飙升了…让我测试一下你的队伍！', quoteEn: 'Cave energy readings are spiking — show me your team!' },
    { classZh: '灵异迷', classEn: 'Hex Maniac', names: [['紫苑', 'Helena'], ['小夜', 'Valerie'], ['幽兰', 'Tasha']], variant: 'lass', quoteZh: '嘻嘻…幽暗的迷宫里最适合试胆对战了…', quoteEn: 'Hehehe… the dark dungeon shadows crave a battle…' },
    { classZh: '精英泳者', classEn: 'Ace Swimmer', names: [['海音', 'Diana'], ['苍波', ' Spencer']], variant: 'ace', quoteZh: '华蓝水洞的激流可不会对挑战者手下留情！', quoteEn: 'The currents of Cerulean Cave show no mercy!' },
  ],
  victory_road: [
    { classZh: '精英训练家', classEn: 'Ace Trainer', names: [['龙司', 'Paul'], ['苍真', 'Gaven'], ['剑心', 'Blake']], variant: 'ace', quoteZh: '踏上冠军之路的训练家，绝不会逃避任何一场强敌对决！', quoteEn: 'No one on Victory Road backs down from a real duel!' },
    { classZh: '精英少女', classEn: 'Ace Trainer', names: [['千鹤', 'Reena'], ['凛音', 'Kelly'], ['明日香', 'Beth']], variant: 'lass', quoteZh: '想通往下一层？先击败我精心培育的王牌再说！', quoteEn: 'Want to descend further? Get past my ace first!' },
    { classZh: '登山男', classEn: 'Hiker', names: [['岩藏', 'Marcos'], ['大山', 'Nob'], ['铁平', 'Bruce']], variant: 'hiker', quoteZh: '哈哈哈！像岩石一样坚毅的斗志，放马过来吧！', quoteEn: 'Bwahahaha! Grit as tough as bedrock — bring it on!' },
  ],
  paldea_crater: [
    { classZh: '第零区调查员', classEn: 'Zero Researcher', names: [['零号员', 'Turo-Lab'], ['时渡', 'Sada-Lab'], ['星野', 'Raifort']], variant: 'scientist', quoteZh: '第零区深层警报：唯有顶级训练家才能继续下潜！', quoteEn: 'Area Zero protocol: prove your strength to descend!' },
    { classZh: '龙之使者', classEn: 'Dragon Tamer', names: [['御龙彻', 'Lance-Ace'], ['黑羽', 'Raihan'], ['苍龙', 'Drayton']], variant: 'ace', quoteZh: '在太晶巨坑的龙脉前，展现你与宝可梦的全部羁绊吧！', quoteEn: 'Unleash your full bond in the heart of Area Zero!' },
  ],
};

const SAVE_PATH = process.env.POKE_RANCH_SAVE || path.join(os.homedir(), '.poke-ranch', 'save.json');
const SAVE_DIR = path.dirname(SAVE_PATH);
const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

const TYPE_MOVES = {
  fire:     { zh: '喷射火焰', en: 'Flamethrower', icon: '🔥', color: '#f97316', vfx: 'beam' },
  water:    { zh: '水炮',     en: 'Hydro Pump',   icon: '💧', color: '#3b82f6', vfx: 'beam' },
  grass:    { zh: '飞叶风暴', en: 'Leaf Storm',   icon: '🍃', color: '#22c55e', vfx: 'slash' },
  electric: { zh: '十万伏特', en: 'Thunderbolt',  icon: '⚡', color: '#eab308', vfx: 'bolt' },
  ice:      { zh: '急冻光线', en: 'Ice Beam',     icon: '❄️', color: '#38bdf8', vfx: 'beam' },
  fighting: { zh: '波导弹',   en: 'Aura Sphere',  icon: '🥊', color: '#ea580c', vfx: 'orb' },
  poison:   { zh: '污泥炸弹', en: 'Sludge Bomb',  icon: '☠️', color: '#a855f7', vfx: 'orb' },
  ground:   { zh: '地震',     en: 'Earthquake',   icon: '🌋', color: '#b45309', vfx: 'quake' },
  flying:   { zh: '空气斩',   en: 'Air Slash',    icon: '🌪️', color: '#60a5fa', vfx: 'slash' },
  psychic:  { zh: '精神强念', en: 'Psychic',      icon: '🔮', color: '#ec4899', vfx: 'ring' },
  bug:      { zh: '虫鸣',     en: 'Bug Buzz',     icon: '🪲', color: '#84cc16', vfx: 'slash' },
  rock:     { zh: '尖石攻击', en: 'Stone Edge',   icon: '🪨', color: '#a8a29e', vfx: 'slash' },
  ghost:    { zh: '暗影球',   en: 'Shadow Ball',  icon: '👻', color: '#7e22ce', vfx: 'orb' },
  dragon:   { zh: '龙之波动', en: 'Dragon Pulse', icon: '🐉', color: '#6366f1', vfx: 'orb' },
  dark:     { zh: '恶之波动', en: 'Dark Pulse',   icon: '🌑', color: '#475569', vfx: 'orb' },
  steel:    { zh: '加农光炮', en: 'Flash Cannon', icon: '⚙️', color: '#64748b', vfx: 'beam' },
  fairy:    { zh: '月亮之力', en: 'Moonblast',    icon: '🌙', color: '#f472b6', vfx: 'ring' },
  normal:   { zh: '破坏光线', en: 'Hyper Beam',   icon: '💥', color: '#f59e0b', vfx: 'beam' },
};

function getTypeMove(typeKey) {
  return TYPE_MOVES[typeKey] || TYPE_MOVES.normal;
}

function uid(prefix = 'p') {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickWeighted(list) {
  const total = list.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * total;
  for (const item of list) {
    r -= item.w;
    if (r <= 0) return item;
  }
  return list[list.length - 1];
}

function expToNext(level) {
  if (level >= 100) return 999999;
  return Math.round(75 + level * 22 + level * level * 1.45);
}

function rollIvs(minFloor = 0) {
  const ivs = {};
  for (const k of STAT_KEYS) {
    ivs[k] = randInt(minFloor, 31);
  }
  return ivs;
}

function countPerfectIvs(ivs) {
  return STAT_KEYS.filter((k) => ivs[k] === 31).length;
}

function ivTotal(ivs) {
  return STAT_KEYS.reduce((s, k) => s + (ivs[k] || 0), 0);
}

function rollGender(species) {
  if (species.genderRate === 'genderless') return 'none';
  return Math.random() < 0.5 ? 'M' : 'F';
}

function rollNature() {
  return NATURES[randInt(0, NATURES.length - 1)].id;
}

function getSpeciesAbilities(sp) {
  if (!sp) return [];
  if (Array.isArray(sp.abilities) && sp.abilities.length > 0) return sp.abilities;
  return sp.ability ? [{ ...sp.ability, slot: '0' }] : [];
}

function resolveAbilityBySlot(sp, slot) {
  const list = getSpeciesAbilities(sp);
  if (!list.length) return { id: 'pressure', zh: '压迫感', en: 'Pressure', slot: '0', hidden: false };
  if (slot === 'H') {
    const ha = list.find((a) => a.hidden || a.slot === 'H');
    if (ha) return ha;
  }
  const bySlot = list.find((a) => a.slot === slot);
  return bySlot || list[0];
}

function rollAbilityForSpecies(sp, opts = {}) {
  const list = getSpeciesAbilities(sp);
  if (!list.length) return { abilityId: 'pressure', abilitySlot: '0', isHiddenAbility: false };
  if (opts.abilitySlot) {
    const chosen = resolveAbilityBySlot(sp, opts.abilitySlot);
    return { abilityId: chosen.id, abilitySlot: chosen.slot || (chosen.hidden ? 'H' : '0'), isHiddenAbility: Boolean(chosen.hidden) };
  }
  if (opts.abilityId) {
    const hit = list.find((a) => a.id === opts.abilityId);
    if (hit) return { abilityId: hit.id, abilitySlot: hit.slot || (hit.hidden ? 'H' : '0'), isHiddenAbility: Boolean(hit.hidden) };
  }
  const regulars = list.filter((a) => !a.hidden);
  const ha = list.find((a) => a.hidden);
  const haChance = typeof opts.haChance === 'number'
    ? opts.haChance
    : (opts.shiny || sp.rarity === 'legendary' ? 0.12 : 0.05);
  if (ha && Math.random() < haChance) {
    return { abilityId: ha.id, abilitySlot: 'H', isHiddenAbility: true };
  }
  const pool = regulars.length ? regulars : list;
  const pick = pool[randInt(0, pool.length - 1)];
  return { abilityId: pick.id, abilitySlot: pick.slot || '0', isHiddenAbility: Boolean(pick.hidden) };
}

function getPokemonAbility(mon, sp = null) {
  const species = sp || (mon ? SPECIES_BY_ID.get(mon.speciesId) : null);
  const list = getSpeciesAbilities(species);
  if (!list.length) return { id: 'pressure', zh: '压迫感', en: 'Pressure', slot: '0', hidden: false };
  if (mon?.abilityId) {
    const hit = list.find((a) => a.id === mon.abilityId);
    if (hit) return hit;
  }
  if (mon?.abilitySlot) {
    return resolveAbilityBySlot(species, mon.abilitySlot);
  }
  return list[0];
}

function createPokemonInstance(speciesId, opts = {}) {
  const sp = SPECIES_BY_ID.get(speciesId);
  if (!sp) throw new Error(`Unknown species ${speciesId}`);
  const level = opts.level ?? 5;
  const ivs = opts.ivs || rollIvs(opts.minIv || 0);
  const ab = rollAbilityForSpecies(sp, {
    abilityId: opts.abilityId,
    abilitySlot: opts.abilitySlot,
    shiny: Boolean(opts.shiny),
    haChance: opts.haChance,
  });
  const poke = {
    uid: uid('pk'),
    speciesId: sp.id,
    nickname: opts.nickname || '',
    level,
    exp: 0,
    gender: opts.gender || rollGender(sp),
    nature: opts.nature || rollNature(),
    abilityId: ab.abilityId,
    abilitySlot: ab.abilitySlot,
    isHiddenAbility: ab.isHiddenAbility,
    ivs,
    shiny: Boolean(opts.shiny),
    moves: Array.isArray(opts.moves) && opts.moves.length ? opts.moves.slice(0, 4) : getMovesAtLevel(sp.id, opts.level ?? 5),
    metSource: opts.metSource || 'starter',
    metAt: new Date().toISOString(),
  };
  ensurePokemonPp(poke);
  return poke;
}

function createInitialSave(starterId = 4) {
  const starter = createPokemonInstance(starterId, {
    level: 5,
    minIv: 18,
    metSource: 'starter',
  });
  const init = {
    version: 1,
    lang: 'auto',
    starterPicked: false,
    zoneId: 'viridian_forest',
    coins: 400,
    party: [starter],
    box: [],
    wildQueue: [],
    mapPickups: [],
    dungeon: {
      floor: 1,
      maxFloor: 1,
      seed: 104729,
      floorCredits: 1,
      trainerSeededFloor: 0,
    },
    eggs: [],
    daycare: {
      slots: [null, null], // [uidA, uidB]
      breedProgress: 0,
      useDestinyKnot: false,
      useEverstone: false,
    },
    bag: {
      poke_ball: 12,
      great_ball: 4,
      ultra_ball: 2,
      master_ball: 0,
      razz_berry: 5,
      potion: 2,
      full_restore: 0,
      revive: 1,
      elixir: 0,
      max_elixir: 0,
      rare_candy: 2,
      destiny_knot: 0,
      everstone: 0,
      shiny_charm: 0,
      thunder_stone: 0,
      water_stone: 0,
      fire_stone: 0,
      fairy_stone: 0,
      metal_coat: 0,
    },
    pokedex: {
      [starter.speciesId]: { seen: 1, caught: 1, shiny: starter.shiny ? 1 : 0 },
    },
    stats: {
      totalPrompts: 0,
      codexPrompts: 0,
      geminiPrompts: 0,
      manualPrompts: 0,
      todayDate: todayKey(),
      todayPrompts: 0,
      totalCaught: 1,
      totalHatched: 0,
      totalEvolved: 0,
      shinyCount: starter.shiny ? 1 : 0,
      promptsSinceWild: 0,
      lastCenterHealPrompt: -99,
      lastPromptAt: null,
      lastSource: null,
    },
    logs: [
      {
        id: uid('log'),
        at: new Date().toISOString(),
        source: 'system',
        text: `欢迎来到宝可梦牧场！初始伙伴 ${SPECIES_BY_ID.get(starterId).zh} (Lv.5) 已就位，每次在 Codex / Gemini / Claude 提问都会自动触发冒险！`,
        textEn: `Welcome to PokéRanch! Your starter ${SPECIES_BY_ID.get(starterId).en} (Lv.5) is ready — every prompt in Codex, Gemini, or Claude advances your adventure!`,
      },
    ],
  };
  ensureFloorTrainer(init);
  return init;
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function ensurePokemonMoves(poke) {
  if (!poke) return [];
  if (!Array.isArray(poke.moves) || poke.moves.length === 0) {
    poke.moves = getMovesAtLevel(poke.speciesId, poke.level || 5);
  }
  return poke.moves;
}

function ensurePokemonPp(poke) {
  if (!poke) return {};
  const moves = ensurePokemonMoves(poke);
  const raw = (poke.movePp && typeof poke.movePp === 'object') ? poke.movePp : {};
  const next = {};
  for (const mid of moves) {
    const maxPp = getMove(mid).pp || 15;
    const val = raw[mid];
    next[mid] = (val !== undefined && val !== null && Number.isFinite(Number(val)))
      ? Math.max(0, Math.min(maxPp, Math.floor(Number(val))))
      : maxPp;
  }
  poke.movePp = next;
  return poke.movePp;
}

function restorePokemonPp(poke, amount = Infinity) {
  if (!poke) return 0;
  const moves = ensurePokemonMoves(poke);
  const ppMap = ensurePokemonPp(poke);
  let totalRestored = 0;
  for (const mid of moves) {
    const maxPp = getMove(mid).pp || 15;
    const before = ppMap[mid] ?? maxPp;
    const after = amount === Infinity ? maxPp : Math.min(maxPp, before + Math.max(0, Number(amount) || 0));
    ppMap[mid] = after;
    totalRestored += Math.max(0, after - before);
  }
  return totalRestored;
}

function pokemonNeedsPp(poke) {
  if (!poke) return false;
  const moves = ensurePokemonMoves(poke);
  const ppMap = ensurePokemonPp(poke);
  return moves.some((mid) => {
    const maxPp = getMove(mid).pp || 15;
    return (ppMap[mid] ?? maxPp) < maxPp;
  });
}

function ensureWildPp(wild) {
  if (!wild) return {};
  if (!Array.isArray(wild.moves) || wild.moves.length === 0) {
    wild.moves = getMovesAtLevel(wild.speciesId, wild.level || 5);
  }
  const raw = (wild.movePp && typeof wild.movePp === 'object') ? wild.movePp : {};
  const next = {};
  for (const mid of wild.moves) {
    const maxPp = getMove(mid).pp || 15;
    const val = raw[mid];
    next[mid] = (val !== undefined && val !== null && Number.isFinite(Number(val)))
      ? Math.max(0, Math.min(maxPp, Math.floor(Number(val))))
      : maxPp;
  }
  wild.movePp = next;
  return wild.movePp;
}

function ensurePokemonHp(poke) {
  if (!poke) return 0;
  const stats = calcBattleStats(poke);
  if (poke.maxHp && poke.hp !== undefined && poke.hp !== null) {
    // If maxHp grew from level-up/evolution while alive, add the delta cleanly
    if (stats.maxHp > poke.maxHp && poke.hp > 0) {
      poke.hp += stats.maxHp - poke.maxHp;
    }
    poke.maxHp = stats.maxHp;
    poke.hp = Math.max(0, Math.min(stats.maxHp, Math.round(poke.hp)));
  } else {
    poke.maxHp = stats.maxHp;
    poke.hp = stats.maxHp;
  }
  if (poke.hp === 0) poke.status = null;
  return poke.hp;
}

const POKE_CENTER_COOLDOWN = 3;

function getPokeCenterStatus(state) {
  let faintedCount = 0;
  let injuredCount = 0;
  for (const p of state.party || []) {
    const hp = ensurePokemonHp(p);
    ensurePokemonPp(p);
    if (hp <= 0) faintedCount += 1;
    else if (hp < p.maxHp || p.status || pokemonNeedsPp(p)) injuredCount += 1;
  }
  const needsHeal = faintedCount > 0 || injuredCount > 0;
  const totalPrompts = state.stats?.totalPrompts || 0;
  const lastHeal = state.stats?.lastCenterHealPrompt ?? -99;
  const promptsSince = Math.max(0, totalPrompts - lastHeal);
  const cooldownLeft = Math.max(0, POKE_CENTER_COOLDOWN - promptsSince);
  const freeReady = cooldownLeft === 0;
  const urgentCost = needsHeal ? Math.max(40, Math.min(240, faintedCount * 60 + injuredCount * 25)) : 0;
  return {
    cooldownLeft,
    cooldownMax: POKE_CENTER_COOLDOWN,
    freeReady,
    urgentCost,
    canAffordUrgent: (state.coins || 0) >= urgentCost,
    needsHeal,
    faintedCount,
    injuredCount,
  };
}

function applyWhiteout(state) {
  const lostCoins = state.coins > 0 ? Math.min(state.coins, Math.max(1, Math.floor(state.coins * 0.15))) : 0;
  state.coins = Math.max(0, (state.coins || 0) - lostCoins);
  if (!state.stats) state.stats = {};
  state.stats.lastCenterHealPrompt = state.stats.totalPrompts || 0;
  for (const p of state.party || []) {
    const st = calcBattleStats(p);
    p.maxHp = st.maxHp;
    p.hp = st.maxHp;
    p.status = null;
    restorePokemonPp(p, Infinity);
  }
  for (const w of state.wildQueue || []) {
    if (w.activeBattle) w.activeBattle = null;
  }
  return lostCoins;
}

function healParty(state, opts = {}) {
  const forceFree = Boolean(opts && opts.forceFree);
  const status = getPokeCenterStatus(state);
  if (!status.needsHeal) {
    return {
      ok: true,
      healed: 0,
      cost: 0,
      wasUrgent: false,
      cooldownLeft: status.cooldownLeft,
      message: '🏥 同行队伍已经全部满血健康了！',
      messageEn: '🏥 Your party is already at full health!',
    };
  }

  let cost = 0;
  let wasUrgent = false;
  if (!forceFree && !status.freeReady) {
    if ((state.coins || 0) < status.urgentCost) {
      return {
        ok: false,
        cooldownLeft: status.cooldownLeft,
        urgentCost: status.urgentCost,
        error: `⏳ 精灵中心免费回血冷却中（再提问 ${status.cooldownLeft} 次免费），急诊恢复需 🪙${status.urgentCost} 金币！可先用伤药/活力碎片、切换队友或继续提问充能。`,
        errorEn: `⏳ Free Poké Center on cooldown (${status.cooldownLeft} prompts left) and Urgent Heal costs 🪙${status.urgentCost} Coins! Use Potions/Revives, switch teammates, or send prompts.`,
      };
    }
    state.coins -= status.urgentCost;
    cost = status.urgentCost;
    wasUrgent = true;
  } else {
    if (!state.stats) state.stats = {};
    state.stats.lastCenterHealPrompt = state.stats.totalPrompts || 0;
  }

  let healed = 0;
  for (const p of state.party) {
    const stats = calcBattleStats(p);
    const ppRestored = restorePokemonPp(p, Infinity);
    if (p.hp !== stats.maxHp || p.status || ppRestored > 0) healed += 1;
    p.maxHp = stats.maxHp;
    p.hp = stats.maxHp;
    p.status = null;
  }
  for (const w of state.wildQueue || []) {
    if (w.activeBattle) w.activeBattle = null;
  }

  const nextStatus = getPokeCenterStatus(state);
  const msg = wasUrgent
    ? `🏥 急诊恢复完成（花费 🪙${cost} 金币），同行队伍已满血复活！距下次免费回血还差 ${nextStatus.cooldownLeft} 次提问`
    : `🏥 乔伊小姐为你免费恢复了同行队伍全部体力！叮-叮-叮-叮咚♪（下次免费需再提问 ${POKE_CENTER_COOLDOWN} 次）`;
  const msgEn = wasUrgent
    ? `🏥 Urgent Heal complete (-🪙${cost} Coins)! Party fully restored (${nextStatus.cooldownLeft} prompts until free heal).`
    : `🏥 Nurse Joy restored your party for free! ♪ (Next free heal in ${POKE_CENTER_COOLDOWN} prompts)`;
  pushLog(state, 'system', msg, msgEn);
  return { ok: true, healed, cost, wasUrgent, cooldownLeft: nextStatus.cooldownLeft, message: msg, messageEn: msgEn };
}

function ensureActiveBattleState(wild, lead) {
  if (!wild.brokenLeadUids || typeof wild.brokenLeadUids !== 'object') wild.brokenLeadUids = {};
  if (!wild.activeBattle) {
    const hadPriorBattle = Boolean(wild.disguiseBroken || wild.battleStarted);
    wild.activeBattle = {
      leadUid: lead.uid,
      turn: 0,
      pp: {},
      ppByMon: {},
      leadBoosts: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      wildBoosts: wild.savedWildBoosts || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      weather: wild.savedWeather || null,
      weatherInfo: wild.savedWeatherInfo || null,
      weatherTurns: wild.savedWeatherTurns || 0,
      wildDisguiseBroken: Boolean(wild.disguiseBroken),
      leadDisguiseBroken: Boolean(wild.brokenLeadUids[lead.uid]),
      wildAlreadyOut: hadPriorBattle,
      lockedMoveId: null,
      disabledMoveIds: [],
      simState: null,
    };
  } else if (wild.activeBattle.leadUid !== lead.uid) {
    // Preserve persistent simState, wildBoosts, weather, weatherTurns, ppByMon & turn across switches!
    wild.activeBattle.leadUid = lead.uid;
    wild.activeBattle.leadBoosts = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    wild.activeBattle.leadDisguiseBroken = Boolean(wild.brokenLeadUids[lead.uid]);
    wild.activeBattle.wildAlreadyOut = true;
    wild.activeBattle.lockedMoveId = null;
    wild.activeBattle.disabledMoveIds = [];
    if (!wild.activeBattle.ppByMon) wild.activeBattle.ppByMon = {};
    wild.activeBattle.pp = {};
    const prefix = `${lead.uid}:`;
    for (const [k, v] of Object.entries(wild.activeBattle.ppByMon)) {
      if (k.startsWith(prefix)) wild.activeBattle.pp[k.slice(prefix.length)] = v;
    }
  }
  if (!wild.activeBattle.pp) wild.activeBattle.pp = {};
  if (!wild.activeBattle.ppByMon) wild.activeBattle.ppByMon = {};
  return wild.activeBattle;
}

function calcEffectiveSpeed(baseSpe, speStage = 0, status = null, abilityId = null, effectiveWeather = null) {
  const s = Math.max(-6, Math.min(6, Number(speStage) || 0));
  const spe = Math.floor((Number(baseSpe) || 1) * (s >= 0 ? (2 + s) / 2 : 2 / (2 - s)));
  let mod = 4096;
  if (abilityId === 'swift_swim' && effectiveWeather === 'RainDance') mod = Math.round(mod * 2);
  if (abilityId === 'chlorophyll' && effectiveWeather === 'SunnyDay') mod = Math.round(mod * 2);
  if (status === 'PAR') mod = Math.round(mod * 0.5);
  return Math.max(1, Math.floor((spe * mod) / 4096));
}

function syncSimResultToState(wild, lead, simRes, party = null) {
  lead.hp = simRes.leadEndHp;
  lead.maxHp = simRes.leadMaxHp;
  lead.status = simRes.leadStatus;
  wild.hp = simRes.wildEndHp;
  wild.maxHp = simRes.wildMaxHp;
  wild.status = simRes.wildStatus;
  wild.activeBattle.leadBoosts = simRes.leadBoosts;
  wild.activeBattle.wildBoosts = simRes.wildBoosts;
  wild.activeBattle.weather = simRes.weather;
  wild.activeBattle.weatherInfo = simRes.weatherInfo;
  wild.activeBattle.weatherTurns = simRes.weatherTurns || 0;
  wild.activeBattle.leadDisguiseBroken = Boolean(wild.activeBattle.leadDisguiseBroken || simRes.leadDisguiseBroken);
  wild.activeBattle.wildDisguiseBroken = Boolean(wild.disguiseBroken || wild.activeBattle.wildDisguiseBroken || simRes.wildDisguiseBroken);
  if (simRes.leadTransformed) {
    if (!wild.activeBattle.leadTransformedSpeciesId) wild.activeBattle.leadTransformedSpeciesId = wild.speciesId;
  } else {
    wild.activeBattle.leadTransformedSpeciesId = null;
  }
  if (simRes.wildTransformed) {
    if (!wild.activeBattle.wildTransformedSpeciesId) wild.activeBattle.wildTransformedSpeciesId = lead.speciesId;
  } else {
    wild.activeBattle.wildTransformedSpeciesId = null;
  }
  wild.activeBattle.lockedMoveId = simRes.lockedMoveId || null;
  wild.activeBattle.disabledMoveIds = Array.isArray(simRes.disabledMoveIds) ? simRes.disabledMoveIds : [];
  wild.activeBattle.pendingSwitch = Boolean(simRes.needsSwitch);
  wild.activeBattle.switchReason = simRes.switchReason || null;
  wild.activeBattle.trapped = Boolean(simRes.trapped);
  wild.activeBattle.simState = simRes.simState || null;
  if (simRes.partyPpByUid && typeof simRes.partyPpByUid === 'object') {
    const partyArr = Array.isArray(party) && party.length ? party : [lead];
    for (const p of partyArr) {
      const ppMap = simRes.partyPpByUid[p.uid];
      if (!ppMap) continue;
      const moves = ensurePokemonMoves(p);
      ensurePokemonPp(p);
      for (const mid of moves) {
        if (ppMap[mid] !== undefined) {
          const maxPp = getMove(mid).pp || 15;
          p.movePp[mid] = Math.max(0, Math.min(maxPp, Number(ppMap[mid])));
        }
      }
    }
  } else if (simRes.ppByMoveId && typeof simRes.ppByMoveId === 'object') {
    ensurePokemonPp(lead);
    for (const [mid, ppVal] of Object.entries(simRes.ppByMoveId)) {
      if (lead.movePp[mid] !== undefined) {
        const maxPp = getMove(mid).pp || 15;
        lead.movePp[mid] = Math.max(0, Math.min(maxPp, Number(ppVal)));
      }
    }
  }
  if (simRes.wildPpByMoveId && typeof simRes.wildPpByMoveId === 'object') {
    ensureWildPp(wild);
    for (const mid of wild.moves || []) {
      if (simRes.wildPpByMoveId[mid] !== undefined) {
        const maxPp = getMove(mid).pp || 15;
        wild.movePp[mid] = Math.max(0, Math.min(maxPp, Number(simRes.wildPpByMoveId[mid])));
      }
    }
  }
  if (simRes.ppByMoveId && typeof simRes.ppByMoveId === 'object') {
    if (!wild.activeBattle.pp) wild.activeBattle.pp = {};
    if (!wild.activeBattle.ppByMon) wild.activeBattle.ppByMon = {};
    for (const [mid, ppVal] of Object.entries(simRes.ppByMoveId)) {
      wild.activeBattle.pp[mid] = ppVal;
      wild.activeBattle.ppByMon[`${lead.uid}:${mid}`] = ppVal;
    }
  }
  if (wild.activeBattle.wildDisguiseBroken) wild.disguiseBroken = true;
  if (wild.activeBattle.leadDisguiseBroken) {
    if (!wild.brokenLeadUids || typeof wild.brokenLeadUids !== 'object') wild.brokenLeadUids = {};
    wild.brokenLeadUids[lead.uid] = true;
  }
  wild.savedWildBoosts = simRes.wildBoosts;
  wild.savedWeather = simRes.weather;
  wild.savedWeatherInfo = simRes.weatherInfo;
  wild.savedWeatherTurns = simRes.weatherTurns || 0;
}

function runWildCounterattack(state, wild, bagEffect = null) {
  const lead = state.party[0];
  if (!wild || !lead || ensurePokemonHp(lead) <= 0) {
    return {
      engine: 'local',
      counterAction: null,
      counterAnim: null,
      leadOutcome: 'ongoing',
      leadStatus: lead?.status || null,
      lostCoins: 0,
    };
  }
  const leadSp = SPECIES_BY_ID.get(lead.speciesId);
  const wildSp = SPECIES_BY_ID.get(wild.speciesId);
  const leadStats = calcBattleStats(lead);
  const wildStats = ensureWildBattleState(wild);
  const leadMoves = ensurePokemonMoves(lead);
  ensurePokemonPp(lead);
  ensureWildPp(wild);
  const wildMoves = wild.moves && wild.moves.length ? wild.moves : getMovesAtLevel(wild.speciesId, wild.level || 5);

  ensureActiveBattleState(wild, lead);
  const wildMove = pickWildMove(wild, wildStats, lead, leadStats, {
    activeBattle: wild.activeBattle,
    disguiseBroken: Boolean(wild.disguiseBroken || wild.activeBattle?.wildDisguiseBroken),
    brokenLeadUids: wild.brokenLeadUids || {},
    leadMoves,
  });
  wild.battleStarted = true;
  const prevTurn = wild.activeBattle.turn || 0;
  wild.activeBattle.turn = prevTurn + 1;

  let simRes = null;
  const pkmnBattle = getPkmnBattle();
  if (pkmnBattle.isAvailable && typeof pkmnBattle.simulateWildCounterattack === 'function') {
    try {
      simRes = pkmnBattle.simulateWildCounterattack({
        party: state.party,
        lead,
        leadSp,
        leadMoves,
        wild,
        wildSp,
        wildMoves,
        wildMoveId: wildMove.id,
        activeBattle: { ...wild.activeBattle, turn: prevTurn, brokenLeadUids: wild.brokenLeadUids },
        bagEffect,
      });
    } catch {
      simRes = null;
    }
  }

  let engine = 'local';
  let counterAction = null;
  let counterAnim = null;

  if (simRes) {
    engine = simRes.engine;
    syncSimResultToState(wild, lead, simRes, state.party);
    counterAction = (simRes.actions || []).find((a) => a.side === 'wild') || (simRes.actions || [])[0] || null;
    counterAnim = {
      engine: simRes.engine,
      actions: simRes.actions || [],
      statusTicks: simRes.statusTicks || [],
      abilityEvents: simRes.abilityEvents || [],
      itemEvents: simRes.itemEvents || [],
      weather: simRes.weather,
      weatherInfo: simRes.weatherInfo,
      weatherTurns: simRes.weatherTurns || 0,
      weatherEnded: simRes.weatherEnded || null,
      leadStatus: simRes.leadStatus,
      wildStatus: simRes.wildStatus,
      leadBoosts: simRes.leadBoosts,
      wildBoosts: simRes.wildBoosts,
      leadEndHp: simRes.leadEndHp,
      leadMaxHp: simRes.leadMaxHp,
      wildEndHp: simRes.wildEndHp,
      wildMaxHp: simRes.wildMaxHp,
    };
  } else {
    if (wildMove.id !== 'struggle' && wild.movePp && wild.movePp[wildMove.id] !== undefined) {
      const leadAb = getPokemonAbility(lead, leadSp);
      const leadHasPressure = leadAb?.id === 'pressure' || /pressure/i.test(leadAb?.en || '');
      wild.movePp[wildMove.id] = Math.max(0, wild.movePp[wildMove.id] - (leadHasPressure ? 2 : 1));
    }
    const res = calcTurnDamage(wild, wildStats, lead, leadStats, wildMove);
    const hpBefore = lead.hp;
    const hpAfter = Math.max(0, hpBefore - res.damage);
    lead.hp = hpAfter;
    const inflictedStatus = hpAfter > 0 && res.eff > 0 ? rollMoveStatus(wildMove, leadSp, lead.status) : null;
    if (inflictedStatus) lead.status = inflictedStatus;
    counterAction = {
      side: 'wild',
      move: wildMove,
      damage: hpBefore - hpAfter,
      eff: res.eff,
      stab: res.stab,
      crit: res.crit,
      inflictedStatus,
      hpBefore,
      hpAfter,
      maxHp: lead.maxHp,
      heldAt1: false,
      priority: wildMove.priority || 0,
    };
    counterAnim = {
      engine: 'local',
      actions: [counterAction],
      statusTicks: [],
      abilityEvents: [],
      itemEvents: [],
      weather: wild.activeBattle?.weather || null,
      weatherInfo: wild.activeBattle?.weatherInfo || null,
      weatherTurns: wild.activeBattle?.weatherTurns || 0,
      weatherEnded: null,
      leadStatus: lead.status || null,
      wildStatus: wild.status || null,
      leadBoosts: wild.activeBattle?.leadBoosts || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      wildBoosts: wild.activeBattle?.wildBoosts || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      leadEndHp: lead.hp,
      leadMaxHp: lead.maxHp,
      wildEndHp: wild.hp,
      wildMaxHp: wild.maxHp,
    };
  }

  let leadOutcome = 'ongoing';
  let lostCoins = 0;
  let expGain = 0;
  let coinBonus = 0;
  let levelUps = [];
  if (wild.hp <= 0) {
    leadOutcome = 'ko';
    const wIdx = state.wildQueue.findIndex((w) => w.id === wild.id);
    if (wIdx >= 0) state.wildQueue.splice(wIdx, 1);
    wild.activeBattle = null;
    state.stats.totalDefeated = (state.stats.totalDefeated || 0) + 1;
    const zone = ZONES.find((z) => z.id === (wild.zoneId || state.zoneId)) || ZONES[0];
    expGain = Math.round(calcBaseBattleExp(wild, wildSp, zone) * 1.5);
    coinBonus = Math.round((8 + wild.level * 0.9) * (zone.coinMult || 1.0) * 1.4);
    state.coins += coinBonus;
    const lvRes = awardPartyExp(state, expGain, 0.45);
    levelUps = lvRes.levelUps;
    for (const p of state.party) ensurePokemonHp(p);
  } else if (lead.hp <= 0) {
    lead.hp = 0;
    lead.status = null;
    if (wild.activeBattle) {
      wild.activeBattle.lockedMoveId = null;
      wild.activeBattle.disabledMoveIds = [];
      wild.activeBattle.pendingSwitch = true;
      wild.activeBattle.switchReason = 'fainted';
    }
    const hasHealthy = state.party.some((p) => ensurePokemonHp(p) > 0);
    if (!hasHealthy) {
      leadOutcome = 'whiteout';
      lostCoins = applyWhiteout(state);
    } else {
      leadOutcome = 'fainted';
    }
  }
  if (counterAnim) {
    counterAnim.outcome = leadOutcome;
    counterAnim.expGain = expGain;
    counterAnim.coinBonus = coinBonus;
    counterAnim.lostCoins = lostCoins;
    counterAnim.levelUps = levelUps;
    counterAnim.needsSwitch = Boolean(wild.activeBattle?.pendingSwitch);
    counterAnim.switchReason = wild.activeBattle?.switchReason || null;
  }
  return { engine, counterAction, counterAnim, leadOutcome, leadStatus: lead?.status || null, lostCoins, expGain, coinBonus, levelUps };
}

function useMedicine(state, targetUid, itemId, inBattleWildId = null) {
  if (inBattleWildId) {
    const activeW = state.wildQueue.find((w) => w.id === inBattleWildId);
    if (activeW?.activeBattle?.pendingSwitch && activeW?.activeBattle?.switchReason === 'pivot') {
      return { ok: false, error: '请先选择接棒上场的宝可梦！', errorEn: 'Choose a teammate to switch in first!' };
    }
  }
  const item = BAG_ITEMS[itemId];
  if (!item || item.cat !== 'med') return { ok: false, error: '无效的回复道具', errorEn: 'Invalid medicine item' };
  if ((state.bag[itemId] || 0) <= 0) {
    return { ok: false, error: `${item.zh}数量不足，请去友好商店购买`, errorEn: `Out of ${item.en}s — buy more in the Mart` };
  }
  const found = findOwned(state, targetUid);
  if (!found) return { ok: false, error: '未找到该宝可梦', errorEn: 'Pokémon not found' };
  const poke = found.poke;
  const sp = SPECIES_BY_ID.get(poke.speciesId);
  const hpBefore = ensurePokemonHp(poke);
  const pNameZh = poke.nickname || sp.zh;
  const pNameEn = poke.nickname || sp.en;

  let bagEffect = null;
  let ppRestored = 0;
  if (item.restorePp || item.restoreAllPp) {
    ensurePokemonPp(poke);
    if (!pokemonNeedsPp(poke)) {
      return {
        ok: false,
        error: `${pNameZh} 所有招式的 PP 都已满`,
        errorEn: `${pNameEn}'s move PP is already full`,
      };
    }
    state.bag[itemId] -= 1;
    ppRestored = restorePokemonPp(poke, item.restoreAllPp ? Infinity : item.restorePp);
    bagEffect = {
      type: item.restoreAllPp ? 'max_elixir' : 'elixir',
      uid: poke.uid,
      amount: item.restorePp || 999,
      movePpAfter: { ...poke.movePp },
    };
  } else if (item.revive) {
    if (hpBefore > 0) {
      return { ok: false, error: `${pNameZh} 尚未濒死，无需使用活力碎片`, errorEn: `${pNameEn} hasn't fainted — Revive isn't needed` };
    }
    state.bag[itemId] -= 1;
    poke.hp = Math.max(1, Math.round(poke.maxHp * 0.5));
    poke.status = null;
    bagEffect = { type: 'revive', uid: poke.uid, hpAfter: poke.hp };
  } else {
    if (hpBefore <= 0) {
      return { ok: false, error: `${pNameZh} 已经濒死，请先使用 💎活力碎片 或前往精灵中心！`, errorEn: `${pNameEn} has fainted — use a 💎 Revive or visit Poké Center!` };
    }
    if (hpBefore >= poke.maxHp && !poke.status) {
      return { ok: false, error: `${pNameZh} 已经是满血健康状态了`, errorEn: `${pNameEn} is already at full health` };
    }
    state.bag[itemId] -= 1;
    if (item.fullHeal) {
      poke.hp = poke.maxHp;
      poke.status = null;
      bagEffect = { type: 'full_restore', uid: poke.uid, hpAfter: poke.hp };
    } else {
      const gain = Math.max(item.healHp || 50, Math.round(poke.maxHp * (item.healPct || 0.5)));
      poke.hp = Math.min(poke.maxHp, hpBefore + gain);
      bagEffect = { type: 'potion', uid: poke.uid, hpAfter: poke.hp };
    }
  }

  const healedAmount = poke.hp - hpBefore;
  let engine = null;
  let counterAction = null;
  let counterAnim = null;
  let leadOutcome = 'ongoing';
  let leadStatus = state.party[0]?.status || null;
  let lostCoins = 0;

  if (inBattleWildId) {
    const wild = state.wildQueue.find((w) => w.id === inBattleWildId);
    if (wild) {
      const cRes = runWildCounterattack(state, wild, bagEffect);
      engine = cRes.engine;
      counterAction = cRes.counterAction;
      counterAnim = cRes.counterAnim;
      leadOutcome = cRes.leadOutcome;
      leadStatus = cRes.leadStatus;
      lostCoins = cRes.lostCoins;
    }
  }

  const msg = (item.restorePp || item.restoreAllPp)
    ? `${item.icon} 对 ${pNameZh} 使用了${item.zh}，回复了 ${ppRestored} 点招式 PP！`
    : item.revive
      ? `💎 对 ${pNameZh} 使用了${item.zh}，恢复活力（HP ${poke.hp}/${poke.maxHp}）！`
      : `${item.icon} 对 ${pNameZh} 使用了${item.zh}，回复 +${healedAmount} HP（${poke.hp}/${poke.maxHp}）！`;
  const msgEn = (item.restorePp || item.restoreAllPp)
    ? `${item.icon} Used ${item.en} on ${pNameEn} (restored ${ppRestored} move PP)!`
    : item.revive
      ? `💎 Used ${item.en} on ${pNameEn} (revived with ${poke.hp}/${poke.maxHp} HP)!`
      : `${item.icon} Used ${item.en} on ${pNameEn} (+${healedAmount} HP → ${poke.hp}/${poke.maxHp})!`;
  pushLog(state, 'item', msg, msgEn);
  return {
    ok: true,
    engine,
    pokemon: poke,
    healedAmount,
    ppRestored,
    hpAfterHeal: hpBefore + healedAmount,
    maxHp: poke.maxHp,
    counterAction,
    counterAnim,
    leadOutcome,
    leadStatus,
    lostCoins,
    message: msg,
    messageEn: msgEn,
  };
}

function loadSave(customPath = SAVE_PATH) {
  try {
    if (fs.existsSync(customPath)) {
      const raw = JSON.parse(fs.readFileSync(customPath, 'utf8'));
      if (raw && raw.version === 1 && Array.isArray(raw.party)) {
        for (const p of raw.party) { ensurePokemonMoves(p); ensurePokemonHp(p); ensurePokemonPp(p); }
        if (Array.isArray(raw.box)) for (const p of raw.box) { ensurePokemonMoves(p); ensurePokemonHp(p); ensurePokemonPp(p); }
        if (!Array.isArray(raw.mapPickups)) raw.mapPickups = [];
        if (!raw.dungeon || typeof raw.dungeon !== 'object') {
          raw.dungeon = { floor: 1, maxFloor: 1, seed: 104729, floorCredits: 1 };
        } else {
          raw.dungeon.floor = Math.max(1, Number(raw.dungeon.floor) || 1);
          raw.dungeon.maxFloor = Math.max(raw.dungeon.floor, Number(raw.dungeon.maxFloor) || 1);
          raw.dungeon.seed = (Number(raw.dungeon.seed) >>> 0) || 104729;
          raw.dungeon.floorCredits = Math.max(0, Math.min(10, Number(raw.dungeon.floorCredits ?? 1)));
        }
        ensureFloorTrainer(raw);
        return raw;
      }
    }
  } catch {}
  const init = createInitialSave(4);
  for (const p of init.party) { ensurePokemonHp(p); ensurePokemonPp(p); }
  saveState(init, customPath);
  return init;
}

function saveState(state, customPath = SAVE_PATH) {
  const dir = path.dirname(customPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${customPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, customPath);
}

function markPokedex(state, speciesId, { seen = false, caught = false, shiny = false }) {
  if (!state.pokedex[speciesId]) {
    state.pokedex[speciesId] = { seen: 0, caught: 0, shiny: 0 };
  }
  if (seen) state.pokedex[speciesId].seen += 1;
  if (caught) state.pokedex[speciesId].caught += 1;
  if (shiny) state.pokedex[speciesId].shiny += 1;
}

function pushLog(state, source, text, textEn) {
  state.logs.unshift({
    id: uid('log'),
    at: new Date().toISOString(),
    source,
    text,
    ...(textEn ? { textEn } : {}),
  });
  if (state.logs.length > 45) state.logs.length = 45;
}

function findOwned(state, targetUid) {
  let idx = state.party.findIndex((p) => p.uid === targetUid);
  if (idx >= 0) return { container: 'party', index: idx, poke: state.party[idx] };
  idx = state.box.findIndex((p) => p.uid === targetUid);
  if (idx >= 0) return { container: 'box', index: idx, poke: state.box[idx] };
  return null;
}

function getAllOwned(state) {
  return [...state.party, ...state.box];
}

function getEvoOptions(poke, bag) {
  const sp = SPECIES_BY_ID.get(poke.speciesId);
  if (!sp || !sp.evo) return [];
  const list = Array.isArray(sp.evo) ? sp.evo : [sp.evo];
  const out = [];
  for (const e of list) {
    const target = SPECIES_BY_ID.get(e.to);
    if (!target) continue;
    const stoneItem = e.stone
      ? Object.values(BAG_ITEMS).find((it) => it.stone === e.stone)
      : null;
    const byLevel = e.level ? poke.level >= e.level : false;
    const byStone = stoneItem ? (bag[stoneItem.id] || 0) > 0 : false;
    out.push({
      to: target.id,
      toZh: target.zh,
      toEn: target.en,
      level: e.level || null,
      stoneItemId: stoneItem ? stoneItem.id : null,
      stoneZh: stoneItem ? stoneItem.zh : null,
      stoneEn: stoneItem ? stoneItem.en : null,
      ready: byLevel || byStone,
      useStone: !byLevel && byStone,
      label: e.label || (e.level && stoneItem ? `Lv.${e.level} 或 ${stoneItem.zh} → ${target.zh}` : e.level ? `Lv.${e.level} → ${target.zh}` : `${stoneItem?.zh} → ${target.zh}`),
      labelEn: e.level && stoneItem ? `Lv.${e.level} or ${stoneItem.en} → ${target.en}` : e.level ? `Lv.${e.level} → ${target.en}` : `${stoneItem?.en} → ${target.en}`,
    });
  }
  return out;
}

function canBreedPair(pokeA, pokeB) {
  if (!pokeA || !pokeB || pokeA.uid === pokeB.uid) return { ok: false, reason: '需要两只不同的宝可梦', reasonEn: 'Select two different Pokémon' };
  const spA = SPECIES_BY_ID.get(pokeA.speciesId);
  const spB = SPECIES_BY_ID.get(pokeB.speciesId);
  if (!spA || !spB) return { ok: false, reason: '未知宝可梦', reasonEn: 'Unknown Pokémon' };
  if (spA.eggGroups.includes('undiscovered') || spB.eggGroups.includes('undiscovered')) {
    return { ok: false, reason: '传说/未发现蛋组宝可梦无法生蛋', reasonEn: 'Legendary / Undiscovered group cannot breed' };
  }
  const aDitto = spA.eggGroups.includes('ditto');
  const bDitto = spB.eggGroups.includes('ditto');
  if (aDitto && bDitto) return { ok: false, reason: '两只百变怪之间无法生蛋', reasonEn: 'Two Dittos cannot breed together' };
  if (aDitto || bDitto) {
    const otherSp = aDitto ? spB : spA;
    const baby = SPECIES_BY_ID.get(otherSp.babyId);
    return { ok: true, babyId: otherSp.babyId, note: `百变怪万能配对 → ${baby.zh}蛋`, noteEn: `Ditto universal match → ${baby.en} Egg` };
  }
  const shared = spA.eggGroups.filter((g) => spB.eggGroups.includes(g));
  if (shared.length === 0) return { ok: false, reason: '蛋组不匹配（放入百变怪可万能配对！）', reasonEn: 'Egg Groups do not match (pair with Ditto!)' };
  if (pokeA.gender === 'none' || pokeB.gender === 'none') {
    return { ok: false, reason: '无性别宝可梦只能与百变怪生蛋', reasonEn: 'Genderless Pokémon can only breed with Ditto' };
  }
  if (pokeA.gender === pokeB.gender) {
    return { ok: false, reason: '需要一公(♂)一母(♀)，或搭配百变怪', reasonEn: 'Needs 1 Male (♂) & 1 Female (♀), or a Ditto' };
  }
  const mother = pokeA.gender === 'F' ? spA : spB;
  const baby = SPECIES_BY_ID.get(mother.babyId);
  return { ok: true, babyId: mother.babyId, note: `同蛋组配对成功 → ${baby.zh}蛋`, noteEn: `Compatible Egg Group → ${baby.en} Egg` };
}

function createEggFromParents(state, pokeA, pokeB, babyId) {
  const babySp = SPECIES_BY_ID.get(babyId);
  const useKnot = state.daycare.useDestinyKnot && (state.bag.destiny_knot || 0) > 0;
  const useEver = state.daycare.useEverstone && (state.bag.everstone || 0) > 0;
  const inheritCount = useKnot ? 5 : 3;

  const ivs = rollIvs(0);
  const shuffledStats = STAT_KEYS.slice().sort(() => Math.random() - 0.5);
  for (let i = 0; i < inheritCount; i++) {
    const k = shuffledStats[i];
    const donor = Math.random() < 0.5 ? pokeA : pokeB;
    ivs[k] = donor.ivs[k];
  }

  const nature = useEver ? pokeA.nature : rollNature();
  const shinyCharm = (state.bag.shiny_charm || 0) > 0;
  const shinyRate = shinyCharm ? 0.14 : 0.05; // Egg breeding boosts shiny odds!
  const shiny = Math.random() < shinyRate;
  const needSteps = babySp.rarity === 'epic' || babySp.rarity === 'rare' ? 12 : 8;

  // Authentic Gen 6+ Ability inheritance: species-passing parent (mother, or non-Ditto parent)
  // passes Hidden Ability at 60%, or regular ability slot at 80%!
  const spA = SPECIES_BY_ID.get(pokeA.speciesId);
  const spB = SPECIES_BY_ID.get(pokeB.speciesId);
  const aDitto = Boolean(spA?.eggGroups?.includes('ditto'));
  const bDitto = Boolean(spB?.eggGroups?.includes('ditto'));
  const donorParent = aDitto ? pokeB : bDitto ? pokeA : (pokeA.gender === 'F' ? pokeA : pokeB);
  const donorAb = getPokemonAbility(donorParent);
  let inheritedAbilitySlot = null;
  if (donorAb?.hidden) {
    if (Math.random() < 0.60) inheritedAbilitySlot = 'H';
  } else if (donorAb?.slot) {
    if (Math.random() < 0.80) inheritedAbilitySlot = donorAb.slot;
  }

  return {
    id: uid('egg'),
    babyId,
    babyZh: babySp.zh,
    babyEn: babySp.en,
    steps: 0,
    needSteps,
    ready: false,
    ivs,
    nature,
    shiny,
    inheritedAbilitySlot,
    inheritedCount: inheritCount,
    createdAt: new Date().toISOString(),
  };
}

function spawnWildEncounter(state) {
  const zone = ZONES.find((z) => z.id === state.zoneId) || ZONES[0];
  const pick = pickWeighted(zone.pool);
  const level = randInt(zone.minLv, zone.maxLv);
  const legalSpeciesId = enforceEvolutionStageForLevel(pick.id, level);
  const sp = SPECIES_BY_ID.get(legalSpeciesId) || SPECIES_BY_ID.get(pick.id);
  const shinyCharm = (state.bag.shiny_charm || 0) > 0;
  const shiny = Math.random() < (shinyCharm ? 0.06 : 0.02);
  const minIv = sp.rarity === 'legendary' ? 20 : sp.rarity === 'epic' ? 12 : 0;
  const ivs = rollIvs(minIv);
  // Guarantee at least 3x 31 IVs on Legendaries
  if (sp.rarity === 'legendary') {
    const keys = STAT_KEYS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    for (const k of keys) ivs[k] = 31;
  }

  const ab = rollAbilityForSpecies(sp, { shiny });
  const wild = {
    id: uid('wild'),
    speciesId: sp.id,
    level,
    gender: rollGender(sp),
    nature: rollNature(),
    abilityId: ab.abilityId,
    abilitySlot: ab.abilitySlot,
    isHiddenAbility: ab.isHiddenAbility,
    ivs,
    shiny,
    fedBerry: false,
    weakened: false,
    triedLeads: [],
    throws: 0,
    zoneId: zone.id,
    appearedAt: new Date().toISOString(),
  };

  markPokedex(state, sp.id, { seen: true });

  // Keep up to 3 wild grass encounters independently of Dungeon NPC Trainers; never auto-evict shiny or legendary
  const wildOnlyCount = state.wildQueue.filter((w) => !w.isTrainer).length;
  if (wildOnlyCount >= 3) {
    const evictIdx = state.wildQueue.findIndex((w) => {
      if (w.isTrainer) return false;
      const wsp = SPECIES_BY_ID.get(w.speciesId);
      return !w.shiny && wsp?.rarity !== 'legendary';
    });
    if (evictIdx >= 0) state.wildQueue.splice(evictIdx, 1);
    else {
      const anyWildIdx = state.wildQueue.findIndex((w) => !w.isTrainer);
      if (anyWildIdx >= 0) state.wildQueue.splice(anyWildIdx, 1);
    }
  }
  state.wildQueue.push(wild);
  return wild;
}

function promoteTrainerSpeciesForLevel(baseSpId, level) {
  let curId = enforceEvolutionStageForLevel(baseSpId, level);
  for (let step = 0; step < 2; step++) {
    const sp = SPECIES_BY_ID.get(curId);
    if (!sp || !sp.evo) break;
    const evos = Array.isArray(sp.evo) ? sp.evo : [sp.evo];
    const lvEvo = evos.find((e) => e.level && level >= e.level && SPECIES_BY_ID.has(e.to));
    if (lvEvo) curId = lvEvo.to;
    else break;
  }
  return curId;
}

function calcTrainerTeamSize(state, zone, archetype) {
  const zoneTier = { viridian_forest: 0, cerulean_cave: 1, victory_road: 2, paldea_crater: 3 }[zone.id] ?? 0;
  const floor = Math.max(1, Number(state?.dungeon?.floor) || 1);
  const party = Array.isArray(state?.party) ? state.party : [];
  const partyCount = Math.max(1, party.length);
  const avgLv = party.length
    ? party.reduce((s, p) => s + (Number(p.level) || 5), 0) / party.length
    : zone.minLv;

  // Balanced for 3-floor endurance between free Pokémon Center heals:
  // Gentle team size scaling by zone tier, trainer rank & player party strength
  let size = [1, 2, 2, 3][zoneTier] ?? 1;
  if (archetype?.variant === 'ace' && (zoneTier >= 2 || Math.random() < 0.6)) size += 1;
  if (archetype?.variant === 'youngster' && zoneTier === 0) size = 1;
  if (floor >= 15 && zoneTier === 0 && Math.random() < 0.3) size += 1;
  if (floor >= 25 && zoneTier >= 1 && Math.random() < 0.35) size += 1;
  if (avgLv >= zone.maxLv + 5 && partyCount >= 4 && Math.random() < 0.4) size += 1;
  if (size >= 2 && Math.random() < 0.3) size -= 1;

  // Fairness cap per zone so multi-battle floors stay fun without draining all HP/PP
  const zoneMax = [2, 3, 4, 5][zoneTier] ?? 3;
  const fairnessCap = Math.min(zoneMax, Math.max(1, partyCount <= 1 ? 1 : partyCount));
  const zoneMin = zoneTier >= 3 ? 3 : zoneTier >= 2 ? 2 : 1;
  return Math.max(Math.min(zoneMin, fairnessCap), Math.min(fairnessCap, size));
}

function applyTrainerMemberToEnc(trainerEnc, member) {
  trainerEnc.speciesId = member.speciesId;
  trainerEnc.level = member.level;
  trainerEnc.gender = member.gender;
  trainerEnc.nature = member.nature;
  trainerEnc.abilityId = member.abilityId;
  trainerEnc.abilitySlot = member.abilitySlot;
  trainerEnc.isHiddenAbility = Boolean(member.isHiddenAbility);
  trainerEnc.ivs = member.ivs;
  trainerEnc.moves = Array.isArray(member.moves) ? member.moves.slice() : undefined;
  trainerEnc.shiny = Boolean(member.shiny);
  trainerEnc.hp = member.hp;
  trainerEnc.maxHp = member.maxHp;
  trainerEnc.status = member.status || null;
  trainerEnc.weakened = false;
  trainerEnc.fedBerry = false;
}

function spawnFloorTrainer(state) {
  const zone = ZONES.find((z) => z.id === state.zoneId) || ZONES[0];
  const roster = TRAINER_ROSTER_BY_ZONE[zone.id] || TRAINER_ROSTER_BY_ZONE.viridian_forest;
  const archetype = roster[randInt(0, roster.length - 1)];
  const [nameZh, nameEn] = archetype.names[randInt(0, archetype.names.length - 1)];
  const midTrainerLv = Math.max(zone.minLv, Math.round(zone.minLv * 0.55 + zone.maxLv * 0.45));
  const normalMaxLv = Math.max(zone.minLv, zone.maxLv - 2);

  const validPool = zone.pool.filter((entry) => {
    const sp = SPECIES_BY_ID.get(entry.id);
    return sp && sp.rarity !== 'legendary' && entry.id !== 129 && entry.id !== 132;
  });
  const teamSize = calcTrainerTeamSize(state, zone, archetype);
  const usedSpecies = new Set();
  const trainerParty = [];

  for (let i = 0; i < teamSize; i++) {
    const isAce = i === teamSize - 1 && teamSize >= 2;
    const memberLv = isAce
      ? Math.min(99, randInt(Math.max(zone.minLv + 1, midTrainerLv), zone.maxLv))
      : randInt(zone.minLv, normalMaxLv);
    let picked = pickWeighted(validPool.length ? validPool : zone.pool);
    for (let tries = 0; tries < 8 && usedSpecies.has(picked.id); tries++) {
      picked = pickWeighted(validPool.length ? validPool : zone.pool);
    }
    const speciesId = promoteTrainerSpeciesForLevel(picked.id, memberLv);
    const sp = SPECIES_BY_ID.get(speciesId) || SPECIES_BY_ID.get(picked.id);
    usedSpecies.add(picked.id);
    usedSpecies.add(sp.id);
    const ivs = rollIvs(isAce ? 12 : 6);
    const ab = rollAbilityForSpecies(sp, { haChance: isAce ? 0.08 : 0.03 });
    const member = {
      speciesId: sp.id,
      level: memberLv,
      gender: rollGender(sp),
      nature: rollNature(),
      abilityId: ab.abilityId,
      abilitySlot: ab.abilitySlot,
      isHiddenAbility: ab.isHiddenAbility,
      ivs,
      shiny: false,
      status: null,
    };
    const stStats = calcBattleStats(member);
    member.maxHp = stStats.maxHp;
    member.hp = stStats.maxHp;
    trainerParty.push(member);
  }

  const first = trainerParty[0];
  const trainerEnc = {
    id: uid('trn'),
    isTrainer: true,
    trainer: {
      classZh: archetype.classZh,
      classEn: archetype.classEn,
      nameZh: nameZh.trim(),
      nameEn: nameEn.trim(),
      titleZh: `${archetype.classZh} ${nameZh.trim()}`,
      titleEn: `${archetype.classEn} ${nameEn.trim()}`,
      variant: archetype.variant || 'ace',
      quoteZh: archetype.quoteZh,
      quoteEn: archetype.quoteEn,
    },
    trainerParty,
    trainerIndex: 0,
    triedLeads: [],
    throws: 0,
    zoneId: zone.id,
    appearedAt: new Date().toISOString(),
  };
  applyTrainerMemberToEnc(trainerEnc, first);

  markPokedex(state, first.speciesId, { seen: true });

  const trainerCount = state.wildQueue.filter((w) => w.isTrainer).length;
  if (trainerCount >= 2) {
    const oldIdx = state.wildQueue.findIndex((w) => w.isTrainer);
    if (oldIdx >= 0) state.wildQueue.splice(oldIdx, 1);
  }
  state.wildQueue.push(trainerEnc);
  return trainerEnc;
}

function ensureFloorTrainer(state) {
  const dg = ensureDungeonState(state);
  if (!Array.isArray(state.wildQueue)) state.wildQueue = [];
  if (dg.trainerSeededFloor !== dg.floor) {
    dg.trainerSeededFloor = dg.floor;
    if (!state.wildQueue.some((w) => w.isTrainer)) {
      spawnFloorTrainer(state);
    }
  }
}

function switchZone(state, zoneId) {
  if (!ZONES.some((z) => z.id === zoneId)) {
    return { ok: false, error: '未知区域', errorEn: 'Unknown zone' };
  }
  const changed = state.zoneId !== zoneId;
  state.zoneId = zoneId;
  if (!changed) return { ok: true };

  // Replace unstarted old-zone Trainers and non-shiny/non-legendary old-zone wilds
  // with fresh encounters from the new zone so both species and battle backdrops match immediately!
  let replacedWilds = 0;
  const kept = [];
  for (const w of state.wildQueue || []) {
    if (w.battleStarted) {
      kept.push(w);
      continue;
    }
    if (w.isTrainer) {
      if (w.zoneId === zoneId) kept.push(w);
      continue;
    }
    const sp = SPECIES_BY_ID.get(w.speciesId);
    if (w.zoneId === zoneId || w.shiny || sp?.rarity === 'legendary') {
      kept.push(w);
    } else {
      replacedWilds += 1;
    }
  }
  state.wildQueue = kept;
  for (let i = 0; i < replacedWilds; i++) {
    spawnWildEncounter(state);
  }
  if (!state.wildQueue.some((w) => w.isTrainer)) {
    spawnFloorTrainer(state);
  }
  for (const p of state.mapPickups || []) {
    p.zoneId = zoneId;
  }
  return { ok: true, zoneId, replacedWilds };
}

function rollItemDrop(state) {
  const table = [
    { id: 'poke_ball', qty: 2, w: 38 },
    { id: 'razz_berry', qty: 1, w: 24 },
    { id: 'potion', qty: 1, w: 20 },
    { id: 'great_ball', qty: 1, w: 18 },
    { id: 'ultra_ball', qty: 1, w: 5 },
    { id: 'revive', qty: 1, w: 3 },
    { id: 'rare_candy', qty: 1, w: 2.5 },
    { id: 'thunder_stone', qty: 1, w: 0.8 },
    { id: 'water_stone', qty: 1, w: 0.8 },
    { id: 'fire_stone', qty: 1, w: 0.8 },
    { id: 'fairy_stone', qty: 1, w: 0.6 },
    { id: 'metal_coat', qty: 1, w: 0.6 },
    { id: 'master_ball', qty: 1, w: 0.15 },
  ];
  const drop = pickWeighted(table);
  const qty = Math.max(1, Math.round(drop.qty));
  state.bag[drop.id] = (state.bag[drop.id] || 0) + qty;
  return { itemId: drop.id, qty, item: BAG_ITEMS[drop.id] };
}

function spawnMapPickup(state, forcedKind = null) {
  if (!Array.isArray(state.mapPickups)) state.mapPickups = [];
  const zone = ZONES.find((z) => z.id === state.zoneId) || ZONES[0];
  const kind = forcedKind || pickWeighted([
    { id: 'item_ball', w: 76 },
    { id: 'hidden_sparkle', w: 18 },
    { id: 'gold_ball', w: 6 },
  ]).id;

  const pickup = {
    id: uid('pkp'),
    kind, // 'item_ball' | 'hidden_sparkle' | 'gold_ball'
    zoneId: zone.id,
    createdAt: new Date().toISOString(),
  };

  // Cap at 4 active maze pickups; evict oldest common ball first (preserve rare gold balls!)
  if (state.mapPickups.length >= 4) {
    const evictIdx = state.mapPickups.findIndex((p) => p.kind !== 'gold_ball');
    if (evictIdx >= 0) state.mapPickups.splice(evictIdx, 1);
    else state.mapPickups.shift();
  }
  state.mapPickups.push(pickup);
  return pickup;
}

function collectMapPickup(state, pickupId) {
  if (!Array.isArray(state.mapPickups)) state.mapPickups = [];
  const idx = state.mapPickups.findIndex((p) => p.id === pickupId);
  if (idx < 0) {
    return { ok: false, error: '该道具已经被拾取啦！', errorEn: 'That pickup was already collected!' };
  }
  const [pickup] = state.mapPickups.splice(idx, 1);
  const zone = ZONES.find((z) => z.id === (pickup.zoneId || state.zoneId)) || ZONES[0];
  const coinMult = zone.coinMult || 1.0;
  const highTier = zone.id === 'victory_road' || zone.id === 'paldea_crater';

  let table;
  if (pickup.kind === 'gold_ball') {
    table = [
      { kind: 'tm', w: 10 },
      { kind: 'item', id: 'rare_candy', qty: 1, w: 9 },
      { kind: 'item', id: 'ultra_ball', qty: 2, w: 26 },
      { kind: 'item', id: 'great_ball', qty: 2, w: 20 },
      { kind: 'item', id: 'full_restore', qty: 1, w: 8 },
      { kind: 'item', id: 'revive', qty: 1, w: 10 },
      { kind: 'item', id: 'elixir', qty: 1, w: 6 },
      { kind: 'item', id: 'max_elixir', qty: 1, w: 3 },
      { kind: 'coins', min: 110, max: 190, labelZh: '巨大金珠', labelEn: 'Big Nugget', w: 24 },
      { kind: 'item', id: 'thunder_stone', qty: 1, w: 2 },
      { kind: 'item', id: 'water_stone', qty: 1, w: 2 },
      { kind: 'item', id: 'fire_stone', qty: 1, w: 2 },
      { kind: 'item', id: 'fairy_stone', qty: 1, w: 1.5 },
      { kind: 'item', id: 'metal_coat', qty: 1, w: 1.5 },
      { kind: 'item', id: 'master_ball', qty: 1, w: highTier ? 1.0 : 0.35 },
    ];
  } else if (pickup.kind === 'hidden_sparkle') {
    table = [
      { kind: 'tm', w: 4 },
      { kind: 'coins', min: 45, max: 95, labelZh: '闪亮金珠', labelEn: 'Nugget', w: 36 },
      { kind: 'item', id: 'great_ball', qty: 1, w: 24 },
      { kind: 'item', id: 'razz_berry', qty: 2, w: 18 },
      { kind: 'item', id: 'potion', qty: 1, w: 14 },
      { kind: 'item', id: 'ultra_ball', qty: 1, w: 8 },
      { kind: 'item', id: 'revive', qty: 1, w: 5 },
      { kind: 'item', id: 'rare_candy', qty: 1, w: 5 },
      { kind: 'item', id: 'elixir', qty: 1, w: 4 },
      { kind: 'item', id: 'full_restore', qty: 1, w: 4 },
      { kind: 'item', id: 'thunder_stone', qty: 1, w: 1 },
      { kind: 'item', id: 'water_stone', qty: 1, w: 1 },
      { kind: 'item', id: 'fire_stone', qty: 1, w: 1 },
      { kind: 'item', id: 'fairy_stone', qty: 1, w: 1 },
    ];
  } else {
    table = [
      { kind: 'tm', w: 2 },
      { kind: 'item', id: 'poke_ball', qty: 2, w: 36 },
      { kind: 'item', id: 'great_ball', qty: 2, w: 24 },
      { kind: 'item', id: 'razz_berry', qty: 2, w: 22 },
      { kind: 'item', id: 'potion', qty: 1, w: 20 },
      { kind: 'coins', min: 30, max: 65, labelZh: '失落金币袋', labelEn: 'Coin Pouch', w: 12 },
      { kind: 'item', id: 'ultra_ball', qty: 1, w: 4 },
      { kind: 'item', id: 'elixir', qty: 1, w: 3 },
      { kind: 'item', id: 'revive', qty: 1, w: 3 },
      { kind: 'item', id: 'rare_candy', qty: 1, w: 1.5 },
    ];
  }

  const rolled = pickWeighted(table);
  let reward;
  let msg;
  let msgEn;
  const tagZh = pickup.kind === 'gold_ball' ? '💛 打开金色道具球' : pickup.kind === 'hidden_sparkle' ? '✨ 发现隐藏宝物' : '🔴 拾取地图道具球';
  const tagEn = pickup.kind === 'gold_ball' ? '💛 Opened Golden Item Ball' : pickup.kind === 'hidden_sparkle' ? '✨ Found Hidden Treasure' : '🔴 Picked up Item Ball';

  if (rolled.kind === 'tm') {
    const tm = TM_LIST[Math.floor(Math.random() * TM_LIST.length)];
    const mv = getMove(tm.moveId);
    state.bag[tm.id] = (state.bag[tm.id] || 0) + 1;
    reward = { kind: 'tm', tmId: tm.id, code: tm.code, move: mv, qty: 1, popZh: `💿 ${tm.code} ${mv.zh} ×1!`, popEn: `💿 ${tm.code} ${mv.en} ×1!` };
    msg = `${tagZh}：捡到一次性技能机 💿 ${tm.code} ${mv.zh} ×1！`;
    msgEn = `${tagEn}: Found single-use TM 💿 ${tm.code} ${mv.en} ×1!`;
  } else if (rolled.kind === 'coins') {
    const coins = Math.round(randInt(rolled.min, rolled.max) * coinMult);
    state.coins = (state.coins || 0) + coins;
    reward = { kind: 'coins', coins, labelZh: rolled.labelZh, labelEn: rolled.labelEn, popZh: `+🪙${coins} ${rolled.labelZh}!`, popEn: `+🪙${coins} ${rolled.labelEn}!` };
    msg = `${tagZh}：获得 ${rolled.labelZh}（+🪙${coins} 金币）！`;
    msgEn = `${tagEn}: Found ${rolled.labelEn} (+🪙${coins} Coins)!`;
  } else {
    const item = BAG_ITEMS[rolled.id];
    const qty = rolled.qty || 1;
    state.bag[rolled.id] = (state.bag[rolled.id] || 0) + qty;
    reward = { kind: 'item', itemId: rolled.id, qty, item, popZh: `${item.icon} ${item.zh} ×${qty}!`, popEn: `${item.icon} ${item.en} ×${qty}!` };
    msg = `${tagZh}：获得 ${item.icon}${item.zh} ×${qty}！`;
    msgEn = `${tagEn}: Got ${item.icon}${item.en} ×${qty}!`;
  }

  pushLog(state, 'explore', msg, msgEn);
  return { ok: true, pickup, reward, message: msg, messageEn: msgEn };
}

function ensureDungeonState(state) {
  if (!state.dungeon || typeof state.dungeon !== 'object') {
    state.dungeon = { floor: 1, maxFloor: 1, seed: 104729, floorCredits: 1 };
  }
  return state.dungeon;
}

function descendDungeonFloor(state) {
  const dg = ensureDungeonState(state);
  if ((dg.floorCredits || 0) < 1) {
    return {
      ok: false,
      needPrompt: true,
      floor: dg.floor,
      floorCredits: 0,
      error: `🔒 需要再发起 1 次提问，才能解锁探索下一层迷宫 B${dg.floor + 1}F！`,
      errorEn: `🔒 Send 1 more prompt to unlock exploring Dungeon Floor B${dg.floor + 1}F!`,
    };
  }

  dg.floorCredits = Math.max(0, dg.floorCredits - 1);
  dg.floor = (dg.floor || 1) + 1;
  dg.maxFloor = Math.max(dg.maxFloor || 1, dg.floor);
  dg.seed = ((Math.imul(dg.seed || 104729, 1664525) + 1013904223 + Date.now()) >>> 0) || 2654435761;

  const zone = ZONES.find((z) => z.id === state.zoneId) || ZONES[0];
  const bonusCoins = Math.round(randInt(8, 15) * (zone.coinMult || 1));
  state.coins = (state.coins || 0) + bonusCoins;

  // Populate the brand-new BSP floor with fresh wild Pokémon (preserve any uncaught Shiny/Legendary!)
  const preservedWilds = (state.wildQueue || []).filter((w) => {
    if (w.isTrainer) return false;
    const sp = SPECIES_BY_ID.get(w.speciesId);
    return w.shiny || sp?.rarity === 'legendary';
  });
  state.wildQueue = preservedWilds.slice(0, 2);
  const targetWilds = Math.random() < 0.65 ? 2 : 3;
  const spawnedWilds = [];
  while (state.wildQueue.filter((w) => !w.isTrainer).length < targetWilds) {
    spawnedWilds.push(spawnWildEncounter(state));
  }

  // Spawn 1–2 Dungeon NPC Trainers on EVERY floor (2x EXP battles!)
  const targetTrainers = (dg.floor >= 4 && Math.random() < 0.45) ? 2 : 1;
  const spawnedTrainers = [];
  for (let ti = 0; ti < targetTrainers; ti++) {
    spawnedTrainers.push(spawnFloorTrainer(state));
  }
  dg.trainerSeededFloor = dg.floor;

  // Populate the brand-new BSP floor with 1–2 fresh maze item pickups!
  const preservedGold = (state.mapPickups || []).filter((p) => p.kind === 'gold_ball').slice(0, 1);
  state.mapPickups = preservedGold;
  const targetPickups = Math.random() < 0.65 ? 2 : 1;
  const spawnedPickups = [];
  while (state.mapPickups.length < targetPickups) {
    spawnedPickups.push(spawnMapPickup(state));
  }

  const wildCntNow = state.wildQueue.filter((w) => !w.isTrainer).length;
  const trnCntNow = state.wildQueue.filter((w) => w.isTrainer).length;
  const msg = `🪜 踏入迷宫 B${dg.floor}F！发现 ${trnCntNow} 位地牢训练家(EXP×2) · ${wildCntNow} 处野生草丛 · ${state.mapPickups.length} 个道具（+🪙${bonusCoins}）`;
  const msgEn = `🪜 Entered Dungeon B${dg.floor}F! ${trnCntNow} Dungeon Trainer(s) (2× EXP), ${wildCntNow} wild grass & ${state.mapPickups.length} treasures (+🪙${bonusCoins})`;
  pushLog(state, 'explore', msg, msgEn);
  return {
    ok: true,
    floor: dg.floor,
    seed: dg.seed,
    floorCredits: dg.floorCredits,
    bonusCoins,
    spawnedWilds,
    spawnedTrainers,
    spawnedPickups,
    message: msg,
    messageEn: msgEn,
  };
}

// === MAIN TRIGGER: Fires on every Codex / Gemini user prompt ===
function processPromptTick(state, meta = {}) {
  const source = meta.source || 'gemini';
  const chars = Number(meta.chars) || 20;
  const hasCode = Boolean(meta.hasCode);

  const today = todayKey();
  if (state.stats.todayDate !== today) {
    state.stats.todayDate = today;
    state.stats.todayPrompts = 0;
  }

  state.stats.totalPrompts += 1;
  state.stats.todayPrompts += 1;
  state.stats.lastPromptAt = new Date().toISOString();
  state.stats.lastSource = source;
  if (source === 'codex') state.stats.codexPrompts += 1;
  else if (source === 'gemini' || source === 'gemini-cli') state.stats.geminiPrompts += 1;
  else state.stats.manualPrompts += 1;

  // Coins scaled by current Exploration Zone multiplier (EXP is strictly earned by defeating or catching wild Pokémon!)
  const zone = ZONES.find((z) => z.id === state.zoneId) || ZONES[0];
  const coinMult = zone.coinMult || 1.0;

  const coinGain = Math.round((8 + Math.min(8, Math.floor(chars / 50)) + (hasCode ? 4 : 0)) * coinMult);
  state.coins += coinGain;

  // 1. Cozy walk recovery (no passive EXP — battle or catch wild Pokémon to level up!)
  const levelUps = [];
  const evoAlerts = [];
  let leadSummary = null;

  state.party.forEach((poke, idx) => {
    const sp = SPECIES_BY_ID.get(poke.speciesId);
    if (idx === 0) {
      leadSummary = { zh: poke.nickname || sp.zh, en: poke.nickname || sp.en, level: poke.level, gain: 0 };
    }
    // Cozy walk recovery: non-fainted party Pokémon recover 25% HP per prompt (fainted must visit Pokémon Center!)
    ensurePokemonHp(poke);
    if (poke.hp > 0 && poke.hp < poke.maxHp) {
      poke.hp = Math.min(poke.maxHp, poke.hp + Math.max(2, Math.round(poke.maxHp * 0.25)));
    }
  });

  // 2. Daycare Breeding & Egg Hatching
  let laidEgg = null;
  const pA = state.daycare.slots[0] ? findOwned(state, state.daycare.slots[0])?.poke : null;
  const pB = state.daycare.slots[1] ? findOwned(state, state.daycare.slots[1])?.poke : null;
  const breedCheck = canBreedPair(pA, pB);
  if (breedCheck.ok) {
    state.daycare.breedProgress += 1;
    if (state.daycare.breedProgress >= 4 && state.eggs.length < 4) {
      state.daycare.breedProgress = 0;
      laidEgg = createEggFromParents(state, pA, pB, breedCheck.babyId);
      state.eggs.push(laidEgg);
    }
  }

  const hasFlameBody = state.party.some((p) => Boolean(getPokemonAbility(p)?.flameBody));
  const eggStepGain = hasFlameBody ? 2 : 1;
  const readyEggs = [];
  for (const egg of state.eggs) {
    if (!egg.ready) {
      egg.steps = Math.min(egg.needSteps, egg.steps + eggStepGain);
      if (egg.steps >= egg.needSteps) {
        egg.ready = true;
        readyEggs.push(egg);
      }
    }
  }

  // 3. Every Prompt unlocks +1 New BSP Dungeon Floor to explore (capped at 10 banked)!
  // Wild Pokémon & map item pickups NEVER appear out of thin air on the current floor;
  // they are generated fresh as a fixed set when you descend the stairs into a new BSP floor!
  const dg = ensureDungeonState(state);
  dg.floorCredits = Math.min(10, (dg.floorCredits || 0) + 1);
  const wild = null;
  const spawnedPickup = null;
  const drop = null;

  // Build concise summary line
  const parts = [];
  const srcLabel = source === 'codex' ? 'Codex' : source === 'gemini' || source === 'gemini-cli' ? 'Gemini' : '散步';
  parts.push(`🪜 解锁新层 B${dg.floor + 1}F (余 ${dg.floorCredits} 层)`);
  parts.push(`+🪙${coinGain}`);
  if (laidEgg) {
    parts.push(`🥚 培育屋产下 ${laidEgg.babyZh} 蛋`);
  }
  if (readyEggs.length > 0) {
    parts.push(`🐣 ${readyEggs[0].babyZh} 蛋可破壳！`);
  } else if (state.eggs.length > 0) {
    const e0 = state.eggs[0];
    parts.push(`🥚 蛋 ${e0.steps}/${e0.needSteps}${hasFlameBody ? '(火躯×2)' : ''}`);
  }

  const summaryText = `[${srcLabel} #${state.stats.totalPrompts}] ${parts.join(' · ')}`;
  const enParts = [];
  const srcEn = source === 'codex' ? 'Codex' : source === 'claude' ? 'Claude' : source === 'gemini' || source === 'gemini-cli' ? 'Gemini' : 'Walk';
  enParts.push(`🪜 Unlocked Floor B${dg.floor + 1}F (${dg.floorCredits} left)`);
  enParts.push(`+🪙${coinGain}`);
  if (laidEgg) enParts.push(`🥚 ${laidEgg.babyEn} Egg laid`);
  if (readyEggs.length > 0) enParts.push(`🐣 ${readyEggs[0].babyEn || SPECIES_BY_ID.get(readyEggs[0].babyId)?.en} Egg ready!`);
  else if (state.eggs.length > 0) enParts.push(`🥚 Egg ${state.eggs[0].steps}/${state.eggs[0].needSteps}`);
  if (drop) enParts.push(`🎁 Found ${drop.item.icon}${drop.item.en}×${drop.qty}`);
  const summaryTextEn = `[${srcEn} #${state.stats.totalPrompts}] ${enParts.join(' · ')}`;

  pushLog(state, source, summaryText);
  if (state.logs[0]) state.logs[0].textEn = summaryTextEn;

  return {
    source,
    totalPrompts: state.stats.totalPrompts,
    coinGain,
    leadSummary,
    levelUps,
    evoAlerts,
    wild,
    spawnedPickup,
    laidEgg,
    readyEggs,
    drop,
    summaryText,
    summaryTextEn,
  };
}

function bestTypeMult(attackerTypes, defenderTypes) {
  let best = 0;
  let bestType = attackerTypes[0] || 'normal';
  for (const t of attackerTypes) {
    const m = getTypeEffectiveness(t, defenderTypes);
    if (m > best) {
      best = m;
      bestType = t;
    }
  }
  return { mult: best, bestType };
}

function typeCombatFactor(mult) {
  if (mult >= 4) return 1.95;
  if (mult >= 2) return 1.48;
  if (mult === 1) return 1.0;
  if (mult > 0) return 0.72;
  return 0.45;
}

function evaluateBattleMatchup(lead, wild) {
  if (!lead || !wild) return null;
  const leadSp = SPECIES_BY_ID.get(lead.speciesId);
  const wildSp = SPECIES_BY_ID.get(wild.speciesId);
  if (!leadSp || !wildSp) return null;

  const leadAtk = bestTypeMult(leadSp.types, wildSp.types);
  const wildAtk = bestTypeMult(wildSp.types, leadSp.types);

  const leadPower = (leadSp.bst * 0.45 + 145) * (lead.level + 8) * (1 + ivTotal(lead.ivs) / 600) * typeCombatFactor(leadAtk.mult);
  const wildPower = (wildSp.bst * 0.45 + 145) * (wild.level + 8) * (1 + ivTotal(wild.ivs) / 600) * typeCombatFactor(wildAtk.mult);
  const ratio = Number((leadPower / Math.max(1, wildPower)).toFixed(2));
  const triedKey = `${lead.uid}@${lead.level}`;
  const alreadyTried = Array.isArray(wild.triedLeads) && wild.triedLeads.includes(triedKey);

  return {
    leadUid: lead.uid,
    leadSpId: leadSp.id,
    leadShiny: Boolean(lead.shiny),
    leadZh: lead.nickname || leadSp.zh,
    leadEn: lead.nickname || leadSp.en,
    leadLevel: lead.level,
    leadBestType: leadAtk.bestType,
    wildBestType: wildAtk.bestType,
    leadTypeMult: leadAtk.mult,
    wildTypeMult: wildAtk.mult,
    ratio,
    favored: ratio >= 0.98,
    close: ratio >= 0.85 && ratio < 0.98,
    alreadyTried,
    triedKey,
  };
}

function calcBaseBattleExp(wild, wildSp, zone) {
  const rarityMult = wildSp.rarity === 'legendary' ? 2.0 : wildSp.rarity === 'epic' ? 1.4 : wildSp.rarity === 'rare' ? 1.2 : 1.0;
  return Math.round((20 + wild.level * 2.6) * rarityMult * (zone.expMult || 1.0));
}

function queueLevelUpMoves(state, poke, oldLevel, newLevel) {
  if (!Array.isArray(state.pendingLearns)) state.pendingLearns = [];
  const learned = getLevelUpMoves(poke.speciesId, oldLevel, newLevel);
  if (learned.length === 0) return [];
  const moves = ensurePokemonMoves(poke);
  const sp = SPECIES_BY_ID.get(poke.speciesId);
  const added = [];
  for (const entry of learned) {
    if (moves.includes(entry.moveId)) continue;
    if (state.pendingLearns.some((q) => q.uid === poke.uid && q.moveId === entry.moveId)) continue;
    const mv = getMove(entry.moveId);
    if (moves.length < 4) {
      moves.push(entry.moveId);
      ensurePokemonPp(poke);
      poke.movePp[entry.moveId] = mv.pp || 15;
      const msg = `✨ ${poke.nickname || sp.zh} 升到 Lv.${entry.level}，学会了 ${mv.zh}！`;
      const msgEn = `✨ ${poke.nickname || sp.en} reached Lv.${entry.level} and learned ${mv.en}!`;
      pushLog(state, 'level', msg, msgEn);
      added.push({ auto: true, moveId: entry.moveId, level: entry.level });
    } else {
      const item = { id: uid('lrn'), uid: poke.uid, speciesId: poke.speciesId, moveId: entry.moveId, level: entry.level };
      state.pendingLearns.push(item);
      added.push({ auto: false, ...item });
    }
  }
  return added;
}

function resolvePendingLearn(state, learnId, slotIndex = -1) {
  if (!Array.isArray(state.pendingLearns)) state.pendingLearns = [];
  const idx = state.pendingLearns.findIndex((x) => x.id === learnId);
  if (idx < 0) return { ok: false, error: '该招式学习请求已处理', errorEn: 'That move learn prompt was already resolved' };
  const [req] = state.pendingLearns.splice(idx, 1);
  const found = findOwned(state, req.uid);
  if (!found) return { ok: true };
  const poke = found.poke;
  const sp = SPECIES_BY_ID.get(poke.speciesId);
  const mv = getMove(req.moveId);
  const slot = Number(slotIndex);
  if (!Number.isInteger(slot) || slot < 0 || slot > 3) {
    const msg = `${poke.nickname || sp.zh} 放弃了学习 ${mv.zh}。`;
    const msgEn = `${poke.nickname || sp.en} did not learn ${mv.en}.`;
    pushLog(state, 'level', msg, msgEn);
    return { ok: true, learned: false, message: msg, messageEn: msgEn };
  }
  const moves = ensurePokemonMoves(poke);
  if (moves.includes(req.moveId)) return { ok: true, learned: false };
  const oldMoveId = moves[slot];
  const oldMv = getMove(oldMoveId);
  moves[slot] = req.moveId;
  if (poke.movePp && oldMoveId) delete poke.movePp[oldMoveId];
  ensurePokemonPp(poke);
  poke.movePp[req.moveId] = mv.pp || 15;
  const msg = `✨ ${poke.nickname || sp.zh} 忘记了 ${oldMv.zh}，学会了新招式 ${mv.zh}！`;
  const msgEn = `✨ ${poke.nickname || sp.en} forgot ${oldMv.en} and learned ${mv.en}!`;
  pushLog(state, 'level', msg, msgEn);
  return { ok: true, learned: true, pokemon: poke, message: msg, messageEn: msgEn };
}

function awardPartyExp(state, leadExp, shareRatio = 0.45) {
  const levelUps = [];
  const evoAlerts = [];
  state.party.forEach((poke, idx) => {
    if (ensurePokemonHp(poke) <= 0) return; // Fainted Pokémon do not gain EXP
    const gain = idx === 0 ? leadExp : Math.max(8, Math.round(leadExp * shareRatio));
    const sp = SPECIES_BY_ID.get(poke.speciesId);
    if (poke.level < 100) {
      const oldLevel = poke.level;
      poke.exp += gain;
      let leveled = false;
      while (poke.level < 100 && poke.exp >= expToNext(poke.level)) {
        poke.exp -= expToNext(poke.level);
        poke.level += 1;
        leveled = true;
      }
      if (leveled) {
        ensurePokemonHp(poke);
        queueLevelUpMoves(state, poke, oldLevel, poke.level);
        levelUps.push({ uid: poke.uid, zh: poke.nickname || sp.zh, en: poke.nickname || sp.en, level: poke.level });
        const evos = getEvoOptions(poke, state.bag).filter((e) => e.ready);
        if (evos.length > 0) {
          evoAlerts.push({ uid: poke.uid, zh: poke.nickname || sp.zh, en: poke.nickname || sp.en, toZh: evos[0].toZh, toEn: evos[0].toEn });
        }
      }
    }
  });
  return { levelUps, evoAlerts };
}

function calcBattleStats(mon) {
  const sp = SPECIES_BY_ID.get(mon.speciesId);
  const bs = sp?.baseStats || { hp: 60, atk: 60, def: 60, spa: 60, spd: 60, spe: 60 };
  const iv = mon.ivs || { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 };
  const lv = Math.max(1, Number(mon.level) || 5);
  const nat = NATURES.find((n) => n.id === mon.nature) || NATURES[NATURES.length - 1];
  const statVal = (k) => {
    const raw = Math.floor(((2 * bs[k] + (iv[k] ?? 15)) * lv) / 100) + 5;
    const mult = nat.up === k ? 1.1 : nat.down === k ? 0.9 : 1.0;
    return Math.max(4, Math.floor(raw * mult));
  };
  const maxHp = Math.floor(((2 * bs.hp + (iv.hp ?? 15)) * lv) / 100) + lv + 10;
  return {
    maxHp,
    atk: statVal('atk'),
    def: statVal('def'),
    spa: statVal('spa'),
    spd: statVal('spd'),
    spe: statVal('spe'),
  };
}

function ensureWildBattleState(wild) {
  if (!wild) return null;
  if (!Array.isArray(wild.moves) || wild.moves.length === 0) {
    wild.moves = getMovesAtLevel(wild.speciesId, wild.level || 5);
  }
  const stats = calcBattleStats(wild);
  if (!wild.maxHp || wild.maxHp !== stats.maxHp) {
    const prevRatio = wild.maxHp && wild.hp !== undefined ? wild.hp / wild.maxHp : 1;
    wild.maxHp = stats.maxHp;
    wild.hp = Math.max(1, Math.min(stats.maxHp, Math.round(stats.maxHp * prevRatio)));
  }
  if (wild.hp === undefined || wild.hp === null) {
    wild.hp = wild.maxHp;
  }
  return stats;
}

function hasHugePower(mon, sp) {
  const ab = getPokemonAbility(mon, sp);
  return ab?.id === 'huge_power' || ab?.id === 'pure_power';
}

function calcTurnDamage(attacker, atkStats, defender, defStats, move) {
  if (!move || move.cat === 'status' || !move.power || move.id === 'splash') {
    return { damage: 0, eff: 1, stab: false, crit: false };
  }
  const atkSp = SPECIES_BY_ID.get(attacker.speciesId);
  const defSp = SPECIES_BY_ID.get(defender.speciesId);
  const eff = getTypeEffectiveness(move.type, defSp.types);
  if (eff === 0) {
    return { damage: 0, eff, stab: false, crit: false };
  }
  const isSpec = move.cat === 'spec';
  const crit = Math.random() < 0.0625; // Authentic 1/16 Critical Hit rate!
  let A = isSpec ? atkStats.spa : atkStats.atk;
  if (!isSpec && hasHugePower(attacker, atkSp)) A *= 2;
  if (!isSpec && attacker.status === 'BRN' && !crit) A = Math.max(1, Math.floor(A * 0.5));
  const D = isSpec ? defStats.spd : defStats.def;
  const stab = atkSp.types.includes(move.type) ? 1.5 : 1.0;
  const critMult = crit ? 1.5 : 1.0;
  const rand = 0.85 + Math.random() * 0.15;
  const base = ((((2 * attacker.level) / 5 + 2) * move.power * (A / Math.max(1, D))) / 50 + 2);
  const dmg = Math.max(1, Math.floor(base * stab * eff * critMult * rand));
  return { damage: dmg, eff, stab: stab > 1, crit };
}

function rollMoveStatus(move, targetSp, currentStatus) {
  if (currentStatus) return null;
  if (move.type === 'fire' && !targetSp.types.includes('fire') && Math.random() < 0.14) return 'BRN';
  if (move.type === 'electric' && !targetSp.types.includes('electric') && !targetSp.types.includes('ground') && Math.random() < 0.16) return 'PAR';
  if (move.type === 'poison' && !targetSp.types.includes('poison') && !targetSp.types.includes('steel') && Math.random() < 0.22) return 'PSN';
  return null;
}

function pickWildMove(wild, wildStats, lead, leadStats, ctx = {}) {
  const wildMoves = (wild.moves && wild.moves.length ? wild.moves : getMovesAtLevel(wild.speciesId, wild.level || 5));
  const wildMovePp = ensureWildPp(wild);
  const wildSp = SPECIES_BY_ID.get(wild.speciesId);
  const leadSp = SPECIES_BY_ID.get(lead.speciesId);
  const leadMoves = Array.isArray(ctx.leadMoves) ? ctx.leadMoves : ensurePokemonMoves(lead);
  const ab = ctx.activeBattle || wild.activeBattle || null;
  const isSameLead = Boolean(ab && ab.leadUid === lead.uid);
  const wildBoosts = ab?.wildBoosts || wild.savedWildBoosts || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const leadBoosts = (isSameLead && ab?.leadBoosts) || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  const wildDisguiseBroken = Boolean(ctx.disguiseBroken || wild.disguiseBroken || ab?.wildDisguiseBroken);
  const brokenMap = ctx.brokenLeadUids || wild.brokenLeadUids || {};
  const leadDisguiseBroken = Boolean(brokenMap[lead.uid] || (isSameLead && ab?.leadDisguiseBroken));
  const weather = ab?.weather || wild.savedWeather || null;
  const turn = ab?.turn || 1;

  const battleAi = getBattleAi();
  if (battleAi && typeof battleAi.chooseWildMove === 'function') {
    try {
      const picked = battleAi.chooseWildMove({
        wild,
        wildSp,
        wildStats,
        wildMoves,
        wildMovePp,
        wildBoosts,
        wildDisguiseBroken,
        lead,
        leadSp,
        leadStats,
        leadMoves,
        leadBoosts,
        leadDisguiseBroken,
        weather,
        turn,
      });
      if (picked) {
        if (typeof picked === 'string') {
          return picked === 'struggle' ? { ...STRUGGLE_MOVE } : getMove(picked);
        }
        if (typeof picked === 'object' && picked.id) {
          return picked.id === 'struggle' ? { ...STRUGGLE_MOVE } : (picked.zh ? picked : getMove(picked.id));
        }
        if (typeof picked === 'object' && picked.move) {
          return typeof picked.move === 'string'
            ? (picked.move === 'struggle' ? { ...STRUGGLE_MOVE } : getMove(picked.move))
            : picked.move;
        }
      }
    } catch {}
  }

  const usableMoveIds = wildMoves.filter((mid) => (wildMovePp[mid] ?? 1) > 0);
  if (usableMoveIds.length === 0) return { ...STRUGGLE_MOVE };
  const moves = usableMoveIds.map(getMove);
  const leadTypes = leadSp?.types || [];
  const wildHpRatio = (wild.hp ?? wildStats.maxHp) / Math.max(1, wild.maxHp || wildStats.maxHp);

  // Estimate best attacking damage as baseline so status/recovery/setup moves scale naturally
  let maxEstDmg = 10;
  const dmgById = new Map();
  for (const mv of moves) {
    if (mv.cat !== 'status' && mv.power && mv.id !== 'splash') {
      const sim = calcTurnDamage(wild, wildStats, lead, leadStats, mv);
      dmgById.set(mv.id, sim.damage);
      if (sim.damage > maxEstDmg) maxEstDmg = sim.damage;
    }
  }

  let best = moves[0];
  let bestScore = -1;
  for (const mv of moves) {
    let score = 0;
    if (mv.id === 'splash') {
      score = 0.5;
    } else if (mv.cat === 'status' || !mv.power) {
      if (mv.id === 'recover') {
        score = wildHpRatio < 0.55 ? maxEstDmg * (1.25 + Math.random() * 0.45) : 0;
      } else if (mv.id === 'thunder_wave') {
        const immune = Boolean(lead.status) || leadTypes.includes('electric') || leadTypes.includes('ground');
        score = immune ? 0 : maxEstDmg * (0.65 + Math.random() * 0.6);
      } else if (mv.id === 'will_o_wisp') {
        const immune = Boolean(lead.status) || leadTypes.includes('fire');
        score = immune ? 0 : maxEstDmg * (0.65 + Math.random() * 0.6);
      } else if (mv.id === 'toxic') {
        const immune = Boolean(lead.status) || leadTypes.includes('poison') || leadTypes.includes('steel');
        score = immune ? 0 : maxEstDmg * (0.65 + Math.random() * 0.6);
      } else if (mv.id === 'sleep_powder') {
        const immune = Boolean(lead.status) || leadTypes.includes('grass');
        score = immune ? 0 : maxEstDmg * (0.75 + Math.random() * 0.6);
      } else if (mv.id === 'swords_dance' || mv.id === 'dragon_dance' || mv.id === 'calm_mind') {
        const keyStat = mv.id === 'calm_mind' ? 'spa' : 'atk';
        const curBoost = wildBoosts[keyStat] || 0;
        score = (wildHpRatio > 0.5 && curBoost < 2 && Math.random() < 0.35)
          ? maxEstDmg * (0.9 + Math.random() * 0.45)
          : 0;
      } else {
        score = 1;
      }
    } else {
      const dmg = dmgById.get(mv.id) || 0;
      const jitter = 0.82 + Math.random() * 0.36;
      score = dmg * jitter + (mv.priority ? 4 : 0);
    }

    if (score > bestScore) {
      bestScore = score;
      best = mv;
    }
  }
  return best;
}

function evaluateMoveScore(lead, wild, moveId) {
  const leadSp = SPECIES_BY_ID.get(lead.speciesId);
  const wildSp = SPECIES_BY_ID.get(wild.speciesId);
  const leadStats = calcBattleStats(lead);
  const wildStats = ensureWildBattleState(wild);
  const mv = getMove(moveId);
  if (mv.cat === 'status' || !mv.power) {
    return {
      move: mv,
      eff: 1,
      stab: false,
      estDmg: 0,
      pctOfWild: 0,
      priority: mv.priority || 0,
      favored: false,
      close: false,
      alreadyTried: false,
    };
  }
  const eff = getTypeEffectiveness(mv.type, wildSp.types);
  const stab = leadSp.types.includes(mv.type);
  const isSpec = mv.cat === 'spec';
  let A = isSpec ? leadStats.spa : leadStats.atk;
  if (!isSpec && hasHugePower(lead, leadSp)) A *= 2;
  const D = isSpec ? wildStats.spd : wildStats.def;
  const estDmg = eff === 0 || mv.id === 'splash'
    ? 0
    : Math.max(1, Math.floor(((((2 * lead.level) / 5 + 2) * mv.power * (A / Math.max(1, D))) / 50 + 2) * (stab ? 1.5 : 1) * eff * 0.925));
  const pctOfWild = Number((estDmg / Math.max(1, wild.hp || wildStats.maxHp)).toFixed(2));
  return {
    move: mv,
    eff,
    stab,
    estDmg,
    pctOfWild,
    priority: mv.priority || 0,
    favored: eff > 0 && pctOfWild >= 0.45,
    close: eff > 0 && pctOfWild >= 0.25 && pctOfWild < 0.45,
    alreadyTried: false,
  };
}

// TRUE TURN-BASED POKÉMON BATTLE ROUND (Powered by official @pkmn/sim engine):
//   - Authentic Gen 9 Abilities, Held Items, Stat Boosts, Weather, Status/Setup Moves
//   - Real Speed (Spe) + Move Priority (+1/+2) determines who strikes first
//   - Wild Pokémon keeps persistent HP across turns & catch attempts
//   - False Swipe (点到为止) or holdBack caps wild HP at 1 HP for catching!
function battleWild(state, wildId, mode = 'ko', moveId = null) {
  const wildIdx = state.wildQueue.findIndex((w) => w.id === wildId);
  if (wildIdx < 0) return { ok: false, error: '该野生宝可梦已经离开', errorEn: 'That wild Pokémon already left' };
  const wild = state.wildQueue[wildIdx];
  const lead = state.party[0];
  if (!lead) return { ok: false, error: '队伍里没有可出战的宝可梦', errorEn: 'No lead Pokémon available' };

  const leadMoves = ensurePokemonMoves(lead);
  const leadSp = SPECIES_BY_ID.get(lead.speciesId);
  const wildSp = SPECIES_BY_ID.get(wild.speciesId);
  markPokedex(state, wild.speciesId, { seen: true });
  const leadStats = calcBattleStats(lead);
  ensurePokemonHp(lead);
  if (lead.hp <= 0) {
    return {
      ok: false,
      error: `😵 ${lead.nickname || leadSp.zh} 已经濒死，无法出战！请先切换其他健康宝可梦为首位，或前往「🏥 精灵中心」回复体力！`,
      errorEn: `😵 ${lead.nickname || leadSp.en} has fainted! Switch to a healthy teammate or visit the 🏥 Pokémon Center to heal!`,
    };
  }
  const wildStats = ensureWildBattleState(wild);
  ensurePokemonPp(lead);
  ensureWildPp(wild);

  // Resume or initialize persistent battle state (preserving simState & PP per Pokémon across switches!)
  ensureActiveBattleState(wild, lead);
  if (wild.activeBattle.pendingSwitch && wild.activeBattle.switchReason === 'pivot') {
    return {
      ok: false,
      error: '🔄 急速折返生效中：请先选择要替换上场的同行宝可梦！',
      errorEn: '🔄 U-turn active: choose a teammate to switch in first!',
    };
  }
  wild.battleStarted = true;
  const prevTurn = wild.activeBattle.turn || 0;
  wild.activeBattle.turn = prevTurn + 1;

  // Pick player move (respecting locked 2-turn / recharge / Outrage moves & 0-PP Struggle cleanly)
  const lockedMoveId = wild.activeBattle.lockedMoveId || null;
  const allOutOfPp = leadMoves.every((mid) => (lead.movePp[mid] ?? 0) <= 0);
  let chosenMoveId = null;
  if (lockedMoveId === 'recharge') {
    chosenMoveId = 'recharge';
  } else if (lockedMoveId && leadMoves.includes(lockedMoveId)) {
    chosenMoveId = lockedMoveId;
  } else if (allOutOfPp) {
    chosenMoveId = 'struggle';
  } else {
    chosenMoveId = moveId && leadMoves.includes(moveId) ? moveId : null;
    if (!chosenMoveId) {
      let best = null;
      const usableMoves = leadMoves.filter((mid) => (lead.movePp[mid] ?? 0) > 0);
      const pool = usableMoves.length ? usableMoves : leadMoves;
      for (const mid of pool) {
        const sc = evaluateMoveScore(lead, wild, mid);
        if (!best || sc.estDmg > best.estDmg) best = sc;
      }
      chosenMoveId = best ? best.move.id : leadMoves[0];
    }
  }
  const RECHARGE_MOVE = { id: 'recharge', zh: '蓄力中', en: 'Recharge', type: 'normal', cat: 'status', power: 0, pp: 1, priority: 0, icon: '⏳', color: '#64748b' };
  const playerMove = chosenMoveId === 'struggle'
    ? { ...STRUGGLE_MOVE }
    : chosenMoveId === 'recharge'
      ? RECHARGE_MOVE
      : getMove(chosenMoveId);
  const ppKey = `${lead.uid}:${playerMove.id}`;
  const curPp = (chosenMoveId === 'struggle' || chosenMoveId === 'recharge') ? 1 : (lead.movePp[playerMove.id] ?? playerMove.pp);
  if (!lockedMoveId && chosenMoveId !== 'struggle' && chosenMoveId !== 'recharge' && curPp <= 0) {
    wild.activeBattle.turn = prevTurn;
    return {
      ok: false,
      error: `${playerMove.zh} 的 PP 已用完，请选择其他招式！`,
      errorEn: `${playerMove.en} has no PP left — pick another move!`,
    };
  }
  const holdBack = Boolean(playerMove.falseSwipe || (!wild.isTrainer && mode === 'weaken'));
  const wildMove = pickWildMove(wild, wildStats, lead, leadStats, {
    activeBattle: wild.activeBattle,
    disguiseBroken: Boolean(wild.disguiseBroken || wild.activeBattle?.wildDisguiseBroken),
    brokenLeadUids: wild.brokenLeadUids || {},
    leadMoves,
  });

  const curWeather = wild.activeBattle.weather || null;
  const leadAb = getPokemonAbility(lead, leadSp);
  const wildAb = getPokemonAbility(wild, wildSp);
  const effWeather = (leadAb?.id === 'air_lock' || wildAb?.id === 'air_lock') ? null : curWeather;
  let leadEffSpe = calcEffectiveSpeed(leadStats.spe, wild.activeBattle.leadBoosts?.spe || 0, lead.status, leadAb?.id, effWeather);
  let wildEffSpe = calcEffectiveSpeed(wildStats.spe, wild.activeBattle.wildBoosts?.spe || 0, wild.status, wildAb?.id, effWeather);
  const leadStartHp = lead.hp;
  const wildStartHp = wild.hp;
  const wildStartMaxHp = wild.maxHp;

  // Execute authentic turn via persistent @pkmn/sim engine (lazy-loaded so hooks stay ~15ms fast!)
  let simRes = null;
  const pkmnBattle = getPkmnBattle();
  if (pkmnBattle.isAvailable) {
    try {
      simRes = pkmnBattle.simulateTurn({
        party: state.party,
        lead,
        leadSp,
        leadMoves,
        leadMoveId: playerMove.id,
        wild,
        wildSp,
        wildMoves: wild.moves && wild.moves.length ? wild.moves : getMovesAtLevel(wild.speciesId, wild.level || 5),
        wildMoveId: wildMove.id,
        holdBack,
        activeBattle: { ...wild.activeBattle, turn: prevTurn, brokenLeadUids: wild.brokenLeadUids },
      });
    } catch {
      simRes = null;
    }
  }

  let playerFirst;
  let speedReasonZh;
  let speedReasonEn;
  let actions = [];
  let statusTicks = [];
  let abilityEvents = [];
  let itemEvents = [];
  let weather = wild.activeBattle.weather || null;
  let weatherInfo = wild.activeBattle.weatherInfo || null;
  let weatherTurns = wild.activeBattle.weatherTurns || 0;
  let weatherEnded = null;
  let engineName = 'local';

  if (simRes) {
    engineName = simRes.engine;
    playerFirst = simRes.playerFirst;
    speedReasonZh = simRes.speedReasonZh;
    speedReasonEn = simRes.speedReasonEn;
    if (simRes.leadSpe) leadEffSpe = simRes.leadSpe;
    if (simRes.wildSpe) wildEffSpe = simRes.wildSpe;
    actions = simRes.actions;
    statusTicks = simRes.statusTicks;
    abilityEvents = simRes.abilityEvents || [];
    itemEvents = simRes.itemEvents || [];
    syncSimResultToState(wild, lead, simRes, state.party);
    weather = simRes.weather;
    weatherInfo = simRes.weatherInfo;
    weatherTurns = simRes.weatherTurns || 0;
    weatherEnded = simRes.weatherEnded || null;
  } else {
    // Fallback local turn resolution
    const wildHasPressure = wildAb?.id === 'pressure' || /pressure/i.test(wildAb?.en || '');
    const leadHasPressure = leadAb?.id === 'pressure' || /pressure/i.test(leadAb?.en || '');
    if (playerMove.id !== 'struggle') {
      const nextLeadPp = Math.max(0, curPp - (wildHasPressure ? 2 : 1));
      lead.movePp[playerMove.id] = nextLeadPp;
      wild.activeBattle.pp[playerMove.id] = nextLeadPp;
      wild.activeBattle.ppByMon[ppKey] = nextLeadPp;
    }
    if (wildMove.id !== 'struggle' && wild.movePp && wild.movePp[wildMove.id] !== undefined) {
      wild.movePp[wildMove.id] = Math.max(0, wild.movePp[wildMove.id] - (leadHasPressure ? 2 : 1));
    }
    const pPrio = playerMove.priority || 0;
    const wPrio = wildMove.priority || 0;
    if (pPrio !== wPrio) {
      playerFirst = pPrio > wPrio;
      speedReasonZh = playerFirst ? `先制 +${pPrio}` : `对方先制 +${wPrio}`;
      speedReasonEn = playerFirst ? `Priority +${pPrio}` : `Foe Priority +${wPrio}`;
    } else if (leadEffSpe !== wildEffSpe) {
      playerFirst = leadEffSpe > wildEffSpe;
      speedReasonZh = playerFirst ? `速度先手 (${leadEffSpe} > ${wildEffSpe})` : `对方速度更快 (${wildEffSpe} > ${leadEffSpe})`;
      speedReasonEn = playerFirst ? `Faster (${leadEffSpe} > ${wildEffSpe} Spe)` : `Foe faster (${wildEffSpe} > ${leadEffSpe} Spe)`;
    } else {
      playerFirst = Math.random() < 0.5;
      speedReasonZh = `同速拼先手 (${leadEffSpe})`;
      speedReasonEn = `Speed tie (${leadEffSpe} Spe)`;
    }

    const runLeadAttack = () => {
      const res = calcTurnDamage(lead, leadStats, wild, wildStats, playerMove);
      const hpBefore = wild.hp;
      let rawAfter = Math.max(0, hpBefore - res.damage);
      let heldAt1 = false;
      if (holdBack && rawAfter === 0 && hpBefore >= 1 && res.damage > 0) {
        rawAfter = 1;
        heldAt1 = true;
      }
      const actualDmg = hpBefore - rawAfter;
      wild.hp = rawAfter;
      const inflictedStatus = wild.hp > 0 && res.eff > 0 ? rollMoveStatus(playerMove, wildSp, wild.status) : null;
      if (inflictedStatus) wild.status = inflictedStatus;
      actions.push({
        side: 'lead', move: playerMove, damage: actualDmg, eff: res.eff, stab: res.stab, crit: res.crit,
        inflictedStatus, hpBefore, hpAfter: wild.hp, maxHp: wild.maxHp, heldAt1, priority: pPrio,
      });
    };

    const runWildAttack = () => {
      const res = calcTurnDamage(wild, wildStats, lead, leadStats, wildMove);
      const hpBefore = lead.hp;
      const hpAfter = Math.max(0, hpBefore - res.damage);
      lead.hp = hpAfter;
      const inflictedStatus = hpAfter > 0 && res.eff > 0 ? rollMoveStatus(wildMove, leadSp, lead.status) : null;
      if (inflictedStatus) lead.status = inflictedStatus;
      actions.push({
        side: 'wild', move: wildMove, damage: hpBefore - hpAfter, eff: res.eff, stab: res.stab, crit: res.crit,
        inflictedStatus, hpBefore, hpAfter, maxHp: lead.maxHp, heldAt1: false, priority: wPrio,
      });
    };

    if (playerFirst) {
      runLeadAttack();
      if (wild.hp > 0) runWildAttack();
    } else {
      runWildAttack();
      if (lead.hp > 0) runLeadAttack();
    }

    if (wild.hp > 0 && (wild.status === 'BRN' || wild.status === 'PSN' || wild.status === 'TOX')) {
      const chip = Math.max(1, Math.floor(wild.maxHp / 16));
      const afterChip = holdBack ? Math.max(1, wild.hp - chip) : Math.max(0, wild.hp - chip);
      const dealt = wild.hp - afterChip;
      wild.hp = afterChip;
      if (dealt > 0) statusTicks.push({ side: 'wild', status: wild.status, damage: dealt, hpAfter: wild.hp, maxHp: wild.maxHp, subjectZh: wildSp.zh, subjectEn: wildSp.en });
    }
    if (wild.hp > 0 && lead.hp > 0 && (lead.status === 'BRN' || lead.status === 'PSN' || lead.status === 'TOX')) {
      const chip = Math.max(1, Math.floor(lead.maxHp / 16));
      const afterChip = Math.max(0, lead.hp - chip);
      const dealt = lead.hp - afterChip;
      lead.hp = afterChip;
      if (dealt > 0) statusTicks.push({ side: 'lead', status: lead.status, damage: dealt, hpAfter: lead.hp, maxHp: lead.maxHp, subjectZh: lead.nickname || leadSp.zh, subjectEn: lead.nickname || leadSp.en });
    }
  }

  const zone = ZONES.find((z) => z.id === (wild.zoneId || state.zoneId)) || ZONES[0];
  const baseBattleExp = calcBaseBattleExp(wild, wildSp, zone);
  const baseCoin = Math.round((8 + wild.level * 0.9) * (zone.coinMult || 1.0));
  const wildLevelBeforeKo = wild.level;
  const leadZh = lead.nickname || leadSp.zh;
  const leadEn = lead.nickname || leadSp.en;

  let outcome = 'ongoing'; // 'ko' | 'fainted' | 'whiteout' | 'ongoing'
  let expGain = 0;
  let coinBonus = 0;
  let lostCoins = 0;
  let levelUps = [];
  let evoAlerts = [];
  let msg = '';
  let msgEn = '';

  const newlyWeakened = wild.hp > 0 && wild.hp / wild.maxHp <= 0.35;
  if (newlyWeakened) wild.weakened = true;

  let nextTrainerMon = null;
  if (wild.hp <= 0) {
    // FOE FAINTED -> KO! (Trainer Battle awards authentic 2.0x Wild Grass Battle EXP per defeated Pokémon!)
    const koTurn = wild.activeBattle?.turn || 1;
    const isTrn = Boolean(wild.isTrainer);
    const trnTitleZh = wild.trainer?.titleZh || '地牢训练家';
    const trnTitleEn = wild.trainer?.titleEn || 'Dungeon Trainer';
    const trnParty = isTrn && Array.isArray(wild.trainerParty) && wild.trainerParty.length > 0 ? wild.trainerParty : null;
    const curTrnIdx = Number(wild.trainerIndex) || 0;
    if (trnParty && trnParty[curTrnIdx]) {
      trnParty[curTrnIdx].hp = 0;
      trnParty[curTrnIdx].status = null;
    }

    state.stats.totalDefeated = (state.stats.totalDefeated || 0) + 1;
    expGain = Math.round(baseBattleExp * 1.5) * (isTrn ? 2 : 1);
    const lvRes = awardPartyExp(state, expGain, 0.45);
    levelUps = lvRes.levelUps;
    evoAlerts = lvRes.evoAlerts;
    for (const p of state.party) ensurePokemonHp(p);
    const lvNoteZh = levelUps.length ? ` · 🎉 ${levelUps.map((x) => `${x.zh}→Lv.${x.level}`).join('、')}` : '';
    const lvNoteEn = levelUps.length ? ` · 🎉 ${levelUps.map((x) => `${x.en}→Lv.${x.level}`).join(', ')}` : '';

    if (trnParty && curTrnIdx + 1 < trnParty.length) {
      // Multi-Pokémon Trainer Gauntlet: Trainer sends out their next Pokémon!
      outcome = 'trainer_next';
      wild.trainerIndex = curTrnIdx + 1;
      const nextM = trnParty[wild.trainerIndex];
      wild.activeBattle = null;
      applyTrainerMemberToEnc(wild, nextM);
      markPokedex(state, nextM.speciesId, { seen: true });
      const nextSp = SPECIES_BY_ID.get(nextM.speciesId) || wildSp;
      nextTrainerMon = {
        speciesId: nextSp.id,
        zh: nextSp.zh,
        en: nextSp.en,
        level: nextM.level,
        gender: nextM.gender,
        hp: nextM.hp,
        maxHp: nextM.maxHp,
        index: wild.trainerIndex,
        total: trnParty.length,
        alive: trnParty.length - wild.trainerIndex,
      };
      msg = `⚔️ 第${koTurn}回合：${leadZh} 击败了 ${trnTitleZh} 的 ${wildSp.zh} Lv.${wildLevelBeforeKo}（+${expGain} EXP${lvNoteZh}）！对方派出了 ${nextSp.zh} Lv.${nextM.level}（剩余 ${nextTrainerMon.alive}/${trnParty.length}）！`;
      msgEn = `⚔️ Turn ${koTurn}: ${leadEn} KO'd ${trnTitleEn}'s ${wildSp.en} Lv.${wildLevelBeforeKo} (+${expGain} EXP${lvNoteEn})! Opponent sent out ${nextSp.en} Lv.${nextM.level} (${nextTrainerMon.alive}/${trnParty.length} left)!`;
      pushLog(state, 'battle', msg, msgEn);
    } else {
      // Final Pokémon defeated -> Full Victory!
      outcome = 'ko';
      wild.activeBattle = null;
      state.wildQueue.splice(wildIdx, 1);
      const teamScale = trnParty ? (1 + (trnParty.length - 1) * 0.45) : 1;
      coinBonus = Math.round(baseCoin * (isTrn ? 2.8 * teamScale : 1.4));
      state.coins += coinBonus;
      msg = isTrn
        ? `🏆 第${koTurn}回合：${leadZh} 使出${playerMove.zh}战胜了 ${trnTitleZh}（击败 ${wildSp.zh} Lv.${wild.level}）！获双倍经验 +${expGain} EXP · 赏金 +${coinBonus} 金币${lvNoteZh}`
        : `💥 第${koTurn}回合：${leadZh} 使出${playerMove.zh}击倒了 野生 ${wildSp.zh} Lv.${wild.level}！获 +${expGain} EXP · +${coinBonus} 金币${lvNoteZh}`;
      msgEn = isTrn
        ? `🏆 Turn ${koTurn}: ${leadEn} defeated ${trnTitleEn} (KO'd ${wildSp.en} Lv.${wild.level} with ${playerMove.en})! 2× EXP +${expGain} · Prize +${coinBonus} Coins${lvNoteEn}`
        : `💥 Turn ${koTurn}: ${leadEn} KO'd Wild ${wildSp.en} Lv.${wild.level} with ${playerMove.en}! +${expGain} EXP · +${coinBonus} Coins${lvNoteEn}`;
      pushLog(state, 'battle', msg, msgEn);
    }
  } else if (lead.hp <= 0) {
    // LEAD FAINTED -> Persistent 0 HP, 0 EXP! Keep activeBattle.simState if healthy teammates remain!
    lead.hp = 0;
    lead.status = null;
    const turnNum = wild.activeBattle?.turn || 1;
    if (wild.activeBattle) {
      wild.activeBattle.lockedMoveId = null;
      wild.activeBattle.disabledMoveIds = [];
      wild.activeBattle.pendingSwitch = true;
      wild.activeBattle.switchReason = 'fainted';
    }
    const hasHealthyTeammate = state.party.some((p) => ensurePokemonHp(p) > 0);
    expGain = 0;
    if (!hasHealthyTeammate) {
      // Classic Pokémon Whiteout! Lose 15% Coins & rush to Pokémon Center (clears simState)!
      outcome = 'whiteout';
      lostCoins = applyWhiteout(state);
      const lossZh = lostCoins > 0 ? `慌乱中遗失了 🪙${lostCoins} 金币，` : '';
      const lossEn = lostCoins > 0 ? `Dropped 🪙${lostCoins} Coins in panic and ` : '';
      msg = `😵 眼前一黑！同行队伍全部倒下，${lossZh}匆忙跑回 🏥 宝可梦中心恢复了体力！（野生 ${wildSp.zh} 仍在草丛中）`;
      msgEn = `😵 You whited out! ${lossEn}scurried back to the 🏥 Pokémon Center to heal! (Wild ${wildSp.en} is still in the grass)`;
    } else {
      outcome = 'fainted';
      msg = `😵 第${turnNum}回合：${leadZh} 倒下了（HP 0，需去 🏥 精灵中心恢复）！请选择下一只健康宝可梦出战！`;
      msgEn = `😵 Turn ${turnNum}: ${leadEn} fainted (0 HP — visit 🏥 Pokémon Center to heal)! Send out your next healthy Pokémon!`;
    }
    pushLog(state, 'battle', msg, msgEn);
  } else {
    // ONGOING TURN -> Both survived! No EXP until KO or Capture!
    const leadAct = actions.find((a) => a.side === 'lead');
    const wildAct = actions.find((a) => a.side === 'wild');
    msg = `⚔️ 第${wild.activeBattle.turn}回合（${speedReasonZh}）：${leadZh} ${playerMove.zh} -${leadAct?.damage || 0}HP ｜ ${wildSp.zh} ${wildMove.zh} -${wildAct?.damage || 0}HP${wild.weakened ? ' · 💥已红血虚弱!' : ''}`;
    msgEn = `⚔️ Turn ${wild.activeBattle.turn} (${speedReasonEn}): ${leadEn} ${playerMove.en} -${leadAct?.damage || 0}HP | ${wildSp.en} ${wildMove.en} -${wildAct?.damage || 0}HP${wild.weakened ? ' · 💥Low HP!' : ''}`;
  }

  return {
    ok: true,
    engine: engineName,
    mode: holdBack ? 'weaken' : 'ko',
    outcome,
    needsSwitch: Boolean(wild.activeBattle?.pendingSwitch),
    switchReason: wild.activeBattle?.switchReason || null,
    trapped: Boolean(wild.activeBattle?.trapped),
    won: outcome === 'ko' || (outcome === 'ongoing' && wild.weakened),
    defeated: outcome === 'ko',
    nextTrainerMon,
    hasHealthyTeammate: state.party.some((p) => ensurePokemonHp(p) > 0),
    expGain,
    coinBonus,
    lostCoins,
    levelUps,
    evoAlerts,
    turnAnim: {
      engine: engineName,
      wildId: wild.id,
      turn: wild.activeBattle ? wild.activeBattle.turn : 1,
      playerFirst,
      speedReasonZh,
      speedReasonEn,
      leadSpe: leadEffSpe,
      wildSpe: wildEffSpe,
      leadId: leadSp.id,
      leadShiny: Boolean(lead.shiny),
      leadZh,
      leadEn,
      leadLevel: lead.level,
      leadAbilityZh: leadAb?.zh || '',
      leadAbilityEn: leadAb?.en || '',
      leadHeldItem: lead.heldItem || null,
      leadStartHp,
      leadEndHp: lead.hp,
      leadMaxHp: lead.maxHp,
      wildSpeciesId: wildSp.id,
      wildShiny: Boolean(wild.shiny),
      wildZh: wildSp.zh,
      wildEn: wildSp.en,
      wildLevel: wild.level,
      wildAbilityZh: wildAb?.zh || '',
      wildAbilityEn: wildAb?.en || '',
      wildStartHp,
      wildEndHp: outcome === 'trainer_next' ? 0 : wild.hp,
      wildMaxHp: outcome === 'trainer_next' ? wildStartMaxHp : wild.maxHp,
      nextTrainerMon,
      weakened: Boolean(wild.weakened),
      wildStatus: wild.status || null,
      leadStatus: lead.status || null,
      leadBoosts: wild.activeBattle?.leadBoosts || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      wildBoosts: wild.activeBattle?.wildBoosts || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      weather,
      weatherInfo,
      weatherTurns,
      weatherEnded,
      lockedMoveId: wild.activeBattle?.lockedMoveId || null,
      disabledMoveIds: wild.activeBattle?.disabledMoveIds || [],
      needsSwitch: Boolean(wild.activeBattle?.pendingSwitch),
      switchReason: wild.activeBattle?.switchReason || null,
      trapped: Boolean(wild.activeBattle?.trapped),
      abilityEvents,
      itemEvents,
      actions,
      statusTicks,
      outcome,
      expGain,
      coinBonus,
      lostCoins,
      levelUps,
    },
    message: msg,
    messageEn: msgEn,
  };
}

function calcCatchChance(wild, ballId, lead = null) {
  const sp = SPECIES_BY_ID.get(wild.speciesId);
  const ball = BAG_ITEMS[ballId];
  if (!sp || !ball) return 0;
  if (ballId === 'master_ball') return 1;
  const lvPenalty = Math.max(0.65, 1 - wild.level * 0.005);
  const berryBonus = wild.fedBerry ? 1.28 : 1;
  // Authentic Pokémon HP-scaled catch multiplier: full HP = 1.0x -> red/1 HP = up to 1.45x!
  let hpBonus = 1;
  if (wild.maxHp && wild.hp !== undefined) {
    const missingRatio = Math.max(0, Math.min(1, 1 - wild.hp / wild.maxHp));
    hpBonus = 1 + missingRatio * 0.45;
  } else if (wild.weakened) {
    hpBonus = 1.35;
  }
  const leadBonus = lead && lead.level >= wild.level ? 1.15 : 1;
  // Authentic Gen 9 catch status multipliers: SLP / FRZ = 2.5x, PAR / BRN / PSN / TOX = 1.5x
  const statusBonus = (wild.status === 'SLP' || wild.status === 'FRZ')
    ? 2.5
    : wild.status
      ? 1.5
      : 1;
  const raw = sp.catchRate * ball.mult * berryBonus * hpBonus * leadBonus * statusBonus * lvPenalty;
  return Math.max(0.08, Math.min(0.98, raw));
}

function throwBall(state, wildId, ballId, inBattle = false) {
  const idx = state.wildQueue.findIndex((w) => w.id === wildId);
  if (idx < 0) return { ok: false, error: '该野生宝可梦已经离开', errorEn: 'That wild Pokémon already left' };
  const wildCheck = state.wildQueue[idx];
  if (wildCheck.isTrainer) {
    return {
      ok: false,
      blockedTrainer: true,
      error: '🚫 不能向其他训练家的宝可梦投掷精灵球！',
      errorEn: "🚫 You can't throw a Poké Ball at another Trainer's Pokémon!",
    };
  }
  if (inBattle) {
    const leadCheck = state.party[0];
    if (!leadCheck || ensurePokemonHp(leadCheck) <= 0 || wildCheck.activeBattle?.pendingSwitch) {
      return { ok: false, error: '请先选择接棒出战的健康宝可梦！', errorEn: 'Send out a healthy Pokémon first!' };
    }
  }
  const ball = BAG_ITEMS[ballId];
  if (!ball || ball.cat !== 'ball') return { ok: false, error: '无效的精灵球', errorEn: 'Invalid Poké Ball' };
  if ((state.bag[ballId] || 0) <= 0) return { ok: false, error: `${ball.zh}数量不足，可在商店购买`, errorEn: `Out of ${ball.en}s — buy more in the Shop` };

  state.bag[ballId] -= 1;
  const wild = state.wildQueue[idx];
  const sp = SPECIES_BY_ID.get(wild.speciesId);
  const chance = calcCatchChance(wild, ballId, state.party[0] || null);
  const caught = Math.random() < chance;
  wild.throws += 1;

  if (caught) {
    state.wildQueue.splice(idx, 1);
    const owned = createPokemonInstance(wild.speciesId, {
      level: wild.level,
      gender: wild.gender,
      nature: wild.nature,
      abilityId: wild.abilityId,
      abilitySlot: wild.abilitySlot,
      ivs: wild.ivs,
      shiny: wild.shiny,
      metSource: `wild:${wild.zoneId}`,
    });
    ensurePokemonHp(owned);
    const bonusCoins = sp.rarity === 'legendary' ? 150 : sp.rarity === 'epic' ? 60 : 25;
    state.coins += bonusCoins;
    const zone = ZONES.find((z) => z.id === (wild.zoneId || state.zoneId)) || ZONES[0];
    const catchExp = Math.round(calcBaseBattleExp(wild, sp, zone) * 0.5);
    // Award catch EXP to existing conscious party BEFORE adding the newly caught Pokémon!
    awardPartyExp(state, catchExp, 0.35);
    for (const p of state.party) ensurePokemonHp(p);
    const dest = state.party.length < 6 ? 'party' : 'box';
    state[dest].push(owned);
    state.stats.totalCaught += 1;
    if (owned.shiny) state.stats.shinyCount += 1;
    markPokedex(state, sp.id, { caught: true, shiny: owned.shiny });
    const vCount = countPerfectIvs(owned.ivs);
    const msg = `🎉 用${ball.zh}成功收服 ${owned.shiny ? '✨闪光 ' : ''}${sp.zh} (Lv.${owned.level}, ${vCount}V)！+${catchExp} EXP · +${bonusCoins} 金币`;
    const msgEn = `🎉 Caught ${owned.shiny ? '✨ Shiny ' : ''}${sp.en} (Lv.${owned.level}, ${vCount}V) with ${ball.en}! +${catchExp} EXP · +${bonusCoins} Coins`;
    pushLog(state, 'catch', msg, msgEn);
    return {
      ok: true, caught: true, fled: false, chance, pokemon: owned, dest, bonusCoins, catchExp,
      anim: { wildId: sp.id, wildShiny: owned.shiny, wildZh: sp.zh, wildEn: sp.en, wildLevel: owned.level, ballId, shakes: 3, caught: true, fled: false, chance, dest, bonusCoins, catchExp, ivs: owned.ivs },
      message: msg, messageEn: msgEn,
    };
  }

  // Authentic Pokémon rule: Normal wild Pokémon NEVER flee after breaking out of a Poké Ball!
  // Only canonical Teleport (Abra, Ralts) & Roaming Legendary (Latias, Latios) species can flee,
  // and NEVER while Shiny, asleep (slp), frozen (frz), or trapped.
  const FLEEING_WILD_SPECIES = {
    63:  { minThrows: 1, chance: 0.45, zh: '使出「瞬间移动」逃走了！', en: 'used Teleport and fled!' },
    280: { minThrows: 2, chance: 0.20, zh: '使出「瞬间移动」逃走了！', en: 'used Teleport and fled!' },
    380: { minThrows: 2, chance: 0.30, zh: '展翅高速飞离了战斗！', en: 'flew away at blinding speed!' },
    381: { minThrows: 2, chance: 0.30, zh: '展翅高速飞离了战斗！', en: 'flew away at blinding speed!' },
  };
  const fleeRule = FLEEING_WILD_SPECIES[wild.speciesId] || null;
  const cantFleeStatus = wild.status === 'slp' || wild.status === 'frz' || Boolean(wild.activeBattle?.trapped);
  const fled = Boolean(
    fleeRule
    && !wild.shiny
    && !cantFleeStatus
    && wild.throws >= fleeRule.minThrows
    && Math.random() < fleeRule.chance
  );
  const shakes = fled ? 2 : (Math.random() < 0.5 ? 1 : 2);
  if (fled) {
    state.wildQueue.splice(idx, 1);
    const msg = `💨 ${sp.zh} 挣脱了${ball.zh}，${fleeRule.zh}`;
    const msgEn = `💨 ${sp.en} broke free from the ${ball.en} and ${fleeRule.en}`;
    pushLog(state, 'catch', msg, msgEn);
    return {
      ok: true, caught: false, fled: true, chance,
      anim: { wildId: sp.id, wildShiny: Boolean(wild.shiny), wildZh: sp.zh, wildEn: sp.en, wildLevel: wild.level, ballId, shakes, caught: false, fled: true, chance },
      message: msg, messageEn: msgEn,
    };
  }

  // AUTHENTIC POKÉMON RULE: Throwing a Poké Ball in battle consumes your turn!
  // When the wild Pokémon breaks free, it counterattacks via @pkmn/sim!
  const cRes = inBattle
    ? runWildCounterattack(state, wild, null)
    : { engine: null, counterAction: null, counterAnim: null, leadOutcome: 'ongoing', leadStatus: state.party[0]?.status || null, lostCoins: 0 };
  const { engine, counterAction, counterAnim, leadOutcome, leadStatus, lostCoins } = cRes;

  const pct = Math.round(chance * 100);
  const msg = counterAction
    ? (counterAction.cant
      ? `😅 ${sp.zh} 挣脱了${ball.zh}，但${counterAction.cantZh}`
      : `😅 ${sp.zh} 挣脱了${ball.zh}并反击使出 ${counterAction.move.zh} (-${counterAction.damage} HP)！`)
    : `😅 ${sp.zh} 从${ball.zh}里挣脱了！再丢一颗试试（当前捕获率 ${pct}%）`;
  const msgEn = counterAction
    ? (counterAction.cant
      ? `😅 ${sp.en} broke free, but ${counterAction.cantEn}`
      : `😅 ${sp.en} broke free and countered with ${counterAction.move.en} (-${counterAction.damage} HP)!`)
    : `😅 ${sp.en} broke free from the ${ball.en}! Try again (${pct}% catch rate)`;
  return {
    ok: true, engine, caught: false, fled: false, chance, counterAction, counterAnim, leadOutcome, leadStatus, lostCoins,
    anim: { engine, wildId: sp.id, wildShiny: Boolean(wild.shiny), wildZh: sp.zh, wildEn: sp.en, wildLevel: wild.level, ballId, shakes, caught: false, fled: false, chance, counterAction, counterAnim, leadOutcome, leadStatus, lostCoins },
    message: msg, messageEn: msgEn,
  };
}

function feedBerry(state, wildId, inBattle = false) {
  const wild = state.wildQueue.find((w) => w.id === wildId);
  if (!wild) return { ok: false, error: '目标不存在', errorEn: 'Wild Pokémon not found' };
  if (wild.isTrainer) {
    return {
      ok: false,
      blockedTrainer: true,
      error: '🚫 训练家对战中不能给对方宝可梦喂树果！',
      errorEn: "🚫 Can't feed berries to another Trainer's Pokémon!",
    };
  }
  if (inBattle) {
    const lead = state.party[0];
    if (!lead || ensurePokemonHp(lead) <= 0 || wild.activeBattle?.pendingSwitch) {
      return { ok: false, error: '请先选择接棒出战的健康宝可梦！', errorEn: 'Send out a healthy Pokémon first!' };
    }
  }
  if (wild.fedBerry) return { ok: false, error: '已经喂过蔓莓果了', errorEn: 'Already fed a Razz Berry' };
  if ((state.bag.razz_berry || 0) <= 0) return { ok: false, error: '蔓莓果不足', errorEn: 'Out of Razz Berries' };
  state.bag.razz_berry -= 1;
  wild.fedBerry = true;
  const sp = SPECIES_BY_ID.get(wild.speciesId);
  const cRes = inBattle
    ? runWildCounterattack(state, wild, null)
    : { engine: null, counterAction: null, counterAnim: null, leadOutcome: 'ongoing', leadStatus: state.party[0]?.status || null, lostCoins: 0 };
  return {
    ok: true,
    engine: cRes.engine,
    counterAction: cRes.counterAction,
    counterAnim: cRes.counterAnim,
    leadOutcome: cRes.leadOutcome,
    leadStatus: cRes.leadStatus,
    lostCoins: cRes.lostCoins,
    anim: { wildId: sp.id, wildShiny: Boolean(wild.shiny), wildZh: sp.zh, wildEn: sp.en },
    message: `🍓 喂了蔓莓果，${sp.zh} 变得温顺了（捕捉率 +28%）！`,
    messageEn: `🍓 Fed a Razz Berry! ${sp.en} calmed down (+28% catch rate)!`,
  };
}

function fleeWild(state, wildId, inBattle = false) {
  const idx = state.wildQueue.findIndex((w) => w.id === wildId);
  if (idx >= 0) {
    const w = state.wildQueue[idx];
    if (w.isTrainer && inBattle) {
      return {
        ok: false,
        blockedTrainer: true,
        error: '🚫 在训练家对战中不能逃跑！',
        errorEn: "🚫 No! There's no running from a Trainer battle!",
      };
    }
    markPokedex(state, w.speciesId, { seen: true });
    state.wildQueue.splice(idx, 1);
  }
  return { ok: true };
}

function markSpeciesSeen(state, speciesId) {
  const id = Number(speciesId);
  if (!SPECIES_BY_ID.has(id)) return { ok: false };
  const entry = state.pokedex[id];
  if (!entry || !entry.seen) {
    markPokedex(state, id, { seen: true });
  }
  return { ok: true };
}

function hatchEgg(state, eggId) {
  const idx = state.eggs.findIndex((e) => e.id === eggId);
  if (idx < 0) return { ok: false, error: '未找到该宝可梦蛋', errorEn: 'Egg not found' };
  const egg = state.eggs[idx];
  if (!egg.ready) {
    const left = egg.needSteps - egg.steps;
    return { ok: false, error: `还差 ${left} 次提问才能孵化`, errorEn: `${left} more prompt(s) needed to hatch` };
  }

  state.eggs.splice(idx, 1);
  const baby = createPokemonInstance(egg.babyId, {
    level: 1,
    nature: egg.nature,
    abilitySlot: egg.inheritedAbilitySlot || undefined,
    ivs: egg.ivs,
    shiny: egg.shiny,
    metSource: 'egg',
  });
  const dest = state.party.length < 6 ? 'party' : 'box';
  state[dest].push(baby);
  state.stats.totalHatched += 1;
  if (baby.shiny) state.stats.shinyCount += 1;
  markPokedex(state, baby.speciesId, { seen: true, caught: true, shiny: baby.shiny });

  const sp = SPECIES_BY_ID.get(baby.speciesId);
  const vCount = countPerfectIvs(baby.ivs);
  const totalIv = ivTotal(baby.ivs);
  const msg = `🐣 破壳成功！孵出 ${baby.shiny ? '✨闪光 ' : ''}${sp.zh} (Lv.1 · ${vCount}V · 总个体 ${totalIv}/186)！`;
  const msgEn = `🐣 Hatched ${baby.shiny ? '✨ Shiny ' : ''}${sp.en} (Lv.1 · ${vCount}V · Total IVs ${totalIv}/186)!`;
  pushLog(state, 'hatch', msg, msgEn);
  return { ok: true, pokemon: baby, dest, message: msg, messageEn: msgEn };
}

function evolvePokemon(state, targetUid, targetSpeciesId) {
  const found = findOwned(state, targetUid);
  if (!found) return { ok: false, error: '未找到该宝可梦', errorEn: 'Pokémon not found' };
  const poke = found.poke;
  const opts = getEvoOptions(poke, state.bag);
  const chosen = opts.find((o) => o.to === Number(targetSpeciesId) && o.ready) || opts.find((o) => o.ready);
  if (!chosen) return { ok: false, error: '尚未满足进化等级或缺少进化石', errorEn: 'Evolution level or stone requirement not met' };

  const oldSp = SPECIES_BY_ID.get(poke.speciesId);
  const newSp = SPECIES_BY_ID.get(chosen.to);
  if (chosen.useStone && chosen.stoneItemId) {
    state.bag[chosen.stoneItemId] -= 1;
  }
  poke.speciesId = newSp.id;
  // Preserve ability slot across evolution (official Pokémon rule: slot 0/1/H maps to evolved species' slot)
  const evolvedAb = resolveAbilityBySlot(newSp, poke.abilitySlot || (poke.isHiddenAbility ? 'H' : '0'));
  poke.abilityId = evolvedAb.id;
  poke.abilitySlot = evolvedAb.slot || (evolvedAb.hidden ? 'H' : '0');
  poke.isHiddenAbility = Boolean(evolvedAb.hidden);
  // Upgrade movepool on evolution: keep learned TM moves, refresh starter moves (e.g., Magikarp Splash -> Gyarados Waterfall!)
  const oldMoves = ensurePokemonMoves(poke);
  const newDefaults = getMovesAtLevel(newSp.id, poke.level || 5);
  const tmMoveIds = new Set(TM_LIST.map((t) => t.moveId));
  const keptTms = oldMoves.filter((m) => tmMoveIds.has(m) && !newDefaults.includes(m));
  poke.moves = [...keptTms, ...newDefaults].slice(0, 4);
  ensurePokemonHp(poke);
  ensurePokemonPp(poke);
  state.stats.totalEvolved += 1;
  markPokedex(state, newSp.id, { seen: true, caught: true, shiny: poke.shiny });

  const msg = `✨ 恭喜！${oldSp.zh} 进化成了 ${newSp.zh}！`;
  const msgEn = `✨ Congratulations! ${oldSp.en} evolved into ${newSp.en}!`;
  pushLog(state, 'evolve', msg, msgEn);
  return { ok: true, fromId: oldSp.id, toId: newSp.id, fromZh: oldSp.zh, toZh: newSp.zh, fromEn: oldSp.en, toEn: newSp.en, pokemon: poke, message: msg, messageEn: msgEn };
}

function useRareCandy(state, targetUid) {
  const found = findOwned(state, targetUid);
  if (!found) return { ok: false, error: '未找到该宝可梦', errorEn: 'Pokémon not found' };
  if ((state.bag.rare_candy || 0) <= 0) return { ok: false, error: '神奇糖果不足', errorEn: 'Out of Rare Candies' };
  if (found.poke.level >= 100) return { ok: false, error: '已满级 Lv.100', errorEn: 'Already max level (Lv.100)' };
  state.bag.rare_candy -= 1;
  const oldLevel = found.poke.level;
  found.poke.level += 1;
  found.poke.exp = 0;
  ensurePokemonHp(found.poke);
  queueLevelUpMoves(state, found.poke, oldLevel, found.poke.level);
  const sp = SPECIES_BY_ID.get(found.poke.speciesId);
  const msg = `🍬 喂下神奇糖果！${found.poke.nickname || sp.zh} 升到了 Lv.${found.poke.level}！`;
  const msgEn = `🍬 Used Rare Candy! ${found.poke.nickname || sp.en} leveled up to Lv.${found.poke.level}!`;
  pushLog(state, 'item', msg, msgEn);
  return { ok: true, pokemon: found.poke, message: msg, messageEn: msgEn };
}

function movePokemonContainer(state, targetUid, toContainer) {
  const found = findOwned(state, targetUid);
  if (!found) return { ok: false, error: '未找到该宝可梦', errorEn: 'Pokémon not found' };
  if (found.container === toContainer) return { ok: true };
  if (toContainer === 'party' && state.party.length >= 6) {
    return { ok: false, error: '同行队伍已满 6 只，请先放一只回电脑箱', errorEn: 'Party is full (6/6) — move one to PC Box first' };
  }
  if (toContainer === 'box' && state.party.length <= 1) {
    return { ok: false, error: '同行队伍至少需要保留 1 只宝可梦', errorEn: 'Party must have at least 1 Pokémon' };
  }
  state[found.container].splice(found.index, 1);
  state[toContainer].push(found.poke);
  return { ok: true };
}

function swapPartyBoxPokemon(state, boxUid, partyUid) {
  const boxIdx = (state.box || []).findIndex((p) => p.uid === boxUid);
  const partyIdx = (state.party || []).findIndex((p) => p.uid === partyUid);
  if (boxIdx < 0) return { ok: false, error: '电脑箱中未找到该宝可梦', errorEn: 'Pokémon not found in PC Box' };
  if (partyIdx < 0) return { ok: false, error: '同行队伍中未找到要替换的宝可梦', errorEn: 'Target party Pokémon not found' };
  const incoming = state.box[boxIdx];
  const outgoing = state.party[partyIdx];
  state.party[partyIdx] = incoming;
  state.box[boxIdx] = outgoing;
  ensurePokemonHp(incoming);
  ensurePokemonPp(incoming);
  const inSp = SPECIES_BY_ID.get(incoming.speciesId);
  const outSp = SPECIES_BY_ID.get(outgoing.speciesId);
  const inZh = incoming.nickname || inSp?.zh || `#${incoming.speciesId}`;
  const outZh = outgoing.nickname || outSp?.zh || `#${outgoing.speciesId}`;
  const inEn = incoming.nickname || inSp?.en || `#${incoming.speciesId}`;
  const outEn = outgoing.nickname || outSp?.en || `#${outgoing.speciesId}`;
  return {
    ok: true,
    incomingUid: incoming.uid,
    outgoingUid: outgoing.uid,
    message: `🔄 已将电脑箱的 ${inZh} (Lv.${incoming.level}) 换入队伍，替换了 ${outZh}！`,
    messageEn: `🔄 Swapped ${inEn} (Lv.${incoming.level}) from PC Box into party, replacing ${outEn}!`,
  };
}

function setLeadPokemon(state, targetUid) {
  const idx = state.party.findIndex((p) => p.uid === targetUid);
  if (idx <= 0) return { ok: true };
  const [p] = state.party.splice(idx, 1);
  state.party.unshift(p);
  return { ok: true };
}

// AUTHENTIC GEN 9 IN-BATTLE POKÉMON SWITCH:
//   - Voluntary switch (lead alive & not U-turn pivot): consumes turn (priority +6) ->
//     incoming mon enters & fires switch-in abilities -> WILD POKÉMON ATTACKS IMMEDIATELY + residuals!
//   - Post-faint switch (lead HP == 0): replacement enters & fires switch-in abilities -> NO extra wild attack!
//   - U-turn pivot switch (switchReason === 'pivot'): completes the paused U-turn turn natively in @pkmn/sim!
function switchBattlePokemon(state, wildId, targetUid) {
  const wildIdx = state.wildQueue.findIndex((w) => w.id === wildId);
  if (wildIdx < 0) return { ok: false, error: '该野生宝可梦已经离开', errorEn: 'That wild Pokémon already left' };
  const wild = state.wildQueue[wildIdx];
  const oldLead = state.party[0];
  if (!oldLead) return { ok: false, error: '队伍中没有宝可梦', errorEn: 'No Pokémon in party' };

  const targetIdx = state.party.findIndex((p) => p.uid === targetUid);
  if (targetIdx < 0) return { ok: false, error: '未找到要替换的同行宝可梦', errorEn: 'Teammate not found in party' };
  if (targetIdx === 0) return { ok: false, error: '该宝可梦已经在场上出战了！', errorEn: 'That Pokémon is already in battle!' };
  const targetLead = state.party[targetIdx];
  if (ensurePokemonHp(targetLead) <= 0) {
    return { ok: false, error: '濒死的宝可梦无法替换上场！', errorEn: 'A fainted Pokémon cannot switch in!' };
  }

  const oldLeadSp = SPECIES_BY_ID.get(oldLead.speciesId);
  const targetSp = SPECIES_BY_ID.get(targetLead.speciesId);
  const wildSp = SPECIES_BY_ID.get(wild.speciesId);
  const oldLeadMoves = ensurePokemonMoves(oldLead);
  const targetMoves = ensurePokemonMoves(targetLead);
  ensurePokemonHp(oldLead);
  for (const p of state.party) {
    ensurePokemonHp(p);
    ensurePokemonPp(p);
  }
  const wildStats = ensureWildBattleState(wild);
  ensureWildPp(wild);
  const wildMoves = wild.moves && wild.moves.length ? wild.moves : getMovesAtLevel(wild.speciesId, wild.level || 5);

  if (!wild.activeBattle) {
    ensureActiveBattleState(wild, oldLead);
  }
  const wasFainted = oldLead.hp <= 0;
  const wasPivot = !wasFainted && Boolean(wild.activeBattle.pendingSwitch && wild.activeBattle.switchReason === 'pivot');
  const isForced = wasFainted || wasPivot;

  if (!isForced && wild.activeBattle.trapped) {
    return {
      ok: false,
      trapped: true,
      error: '⚠️ 当前招式蓄力或锁定中，无法替换宝可梦！',
      errorEn: '⚠️ Cannot switch out while locked or trapped!',
    };
  }

  // Wild AI chooses its attack before knowing who switches in (authentic simultaneous turn selection!)
  const oldLeadStats = calcBattleStats(oldLead);
  const wildMove = pickWildMove(wild, wildStats, wasFainted ? targetLead : oldLead, wasFainted ? calcBattleStats(targetLead) : oldLeadStats, {
    activeBattle: wild.activeBattle,
    disguiseBroken: Boolean(wild.disguiseBroken || wild.activeBattle?.wildDisguiseBroken),
    brokenLeadUids: wild.brokenLeadUids || {},
    leadMoves: wasFainted ? targetMoves : oldLeadMoves,
  });

  const leadStartHp = targetLead.hp;
  const leadStartStatus = targetLead.status || null;
  const prevTurn = wild.activeBattle.turn || 0;

  let simRes = null;
  const pkmnBattle = getPkmnBattle();
  if (pkmnBattle.isAvailable && typeof pkmnBattle.simulateSwitch === 'function') {
    try {
      simRes = pkmnBattle.simulateSwitch({
        party: state.party,
        oldLead,
        oldLeadSp,
        oldLeadMoves,
        targetLead,
        targetSp,
        wild,
        wildSp,
        wildMoves,
        wildMoveId: wildMove.id,
        activeBattle: { ...wild.activeBattle, turn: prevTurn, brokenLeadUids: wild.brokenLeadUids },
      });
    } catch {
      simRes = null;
    }
  }

  if (simRes && simRes.trapped && simRes.ok === false) {
    return {
      ok: false,
      trapped: true,
      error: '⚠️ 当前招式蓄力或锁定中，无法替换宝可梦！',
      errorEn: '⚠️ Cannot switch out while locked or trapped!',
    };
  }
  if (simRes && simRes.ok === false) {
    return simRes;
  }

  // Reorder state.party so targetLead becomes the new party[0]!
  const [moved] = state.party.splice(targetIdx, 1);
  state.party.unshift(moved);

  wild.battleStarted = true;
  const switchType = simRes?.switchType || (!isForced ? 'voluntary' : (wasFainted ? 'fainted' : 'pivot'));
  const actualForced = simRes ? Boolean(simRes.isForcedSwitch) : isForced;
  wild.activeBattle.leadUid = targetLead.uid;
  wild.activeBattle.wildAlreadyOut = true;
  if (!actualForced) {
    wild.activeBattle.turn = prevTurn + 1;
  }

  let engine = 'local';
  let actions = [];
  let statusTicks = [];
  let abilityEvents = [];
  let itemEvents = [];

  if (simRes) {
    engine = simRes.engine;
    actions = simRes.actions || [];
    statusTicks = simRes.statusTicks || [];
    abilityEvents = simRes.abilityEvents || [];
    itemEvents = simRes.itemEvents || [];
    syncSimResultToState(wild, targetLead, simRes, state.party);
  } else {
    // Local fallback: reset incoming boosts, and if voluntary switch, wild attacks immediately!
    wild.activeBattle.leadBoosts = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    wild.activeBattle.lockedMoveId = null;
    wild.activeBattle.disabledMoveIds = [];
    wild.activeBattle.pendingSwitch = false;
    wild.activeBattle.switchReason = null;
    wild.activeBattle.trapped = false;
    if (!actualForced) {
      const targetStats = calcBattleStats(targetLead);
      if (wildMove.id !== 'struggle' && wild.movePp && wild.movePp[wildMove.id] !== undefined) {
        const hasPressure = getPokemonAbility(targetMon, targetSp)?.id === 'pressure';
        wild.movePp[wildMove.id] = Math.max(0, wild.movePp[wildMove.id] - (hasPressure ? 2 : 1));
      }
      const res = calcTurnDamage(wild, wildStats, targetLead, targetStats, wildMove);
      const hpBefore = targetLead.hp;
      const hpAfter = Math.max(0, hpBefore - res.damage);
      targetLead.hp = hpAfter;
      const inflictedStatus = hpAfter > 0 && res.eff > 0 ? rollMoveStatus(wildMove, targetSp, targetLead.status) : null;
      if (inflictedStatus) targetLead.status = inflictedStatus;
      actions.push({
        side: 'wild',
        move: wildMove,
        damage: hpBefore - hpAfter,
        eff: res.eff,
        stab: res.stab,
        crit: res.crit,
        inflictedStatus,
        hpBefore,
        hpAfter,
        maxHp: targetLead.maxHp,
        heldAt1: false,
        priority: wildMove.priority || 0,
      });
    }
  }

  let outcome = 'ongoing';
  let expGain = 0;
  let coinBonus = 0;
  let lostCoins = 0;
  let levelUps = [];
  const targetZh = targetLead.nickname || targetSp.zh;
  const targetEn = targetLead.nickname || targetSp.en;

  if (wild.hp <= 0) {
    outcome = 'ko';
    const isTrn = Boolean(wild.isTrainer);
    wild.activeBattle = null;
    const curWIdx = state.wildQueue.findIndex((w) => w.id === wild.id);
    if (curWIdx >= 0) state.wildQueue.splice(curWIdx, 1);
    state.stats.totalDefeated = (state.stats.totalDefeated || 0) + 1;
    const zone = ZONES.find((z) => z.id === (wild.zoneId || state.zoneId)) || ZONES[0];
    expGain = Math.round(calcBaseBattleExp(wild, wildSp, zone) * 1.5) * (isTrn ? 2 : 1);
    coinBonus = Math.round((8 + wild.level * 0.9) * (zone.coinMult || 1.0) * (isTrn ? 2.8 : 1.4));
    state.coins += coinBonus;
    const lvRes = awardPartyExp(state, expGain, 0.45);
    levelUps = lvRes.levelUps;
    for (const p of state.party) ensurePokemonHp(p);
  } else if (targetLead.hp <= 0) {
    targetLead.hp = 0;
    targetLead.status = null;
    if (wild.activeBattle) {
      wild.activeBattle.lockedMoveId = null;
      wild.activeBattle.disabledMoveIds = [];
      wild.activeBattle.pendingSwitch = true;
      wild.activeBattle.switchReason = 'fainted';
    }
    const hasHealthy = state.party.some((p) => ensurePokemonHp(p) > 0);
    if (!hasHealthy) {
      outcome = 'whiteout';
      lostCoins = applyWhiteout(state);
    } else {
      outcome = 'fainted';
    }
  }

  const counterAction = actions.find((a) => a.side === 'wild') || actions[0] || null;
  const counterAnim = {
    engine,
    wildId: wild.id,
    actions,
    statusTicks,
    abilityEvents,
    itemEvents,
    weather: wild.activeBattle?.weather || null,
    weatherInfo: wild.activeBattle?.weatherInfo || null,
    weatherTurns: wild.activeBattle?.weatherTurns || 0,
    weatherEnded: simRes?.weatherEnded || null,
    leadStatus: targetLead.status || null,
    wildStatus: wild.status || null,
    leadBoosts: wild.activeBattle?.leadBoosts || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    wildBoosts: wild.activeBattle?.wildBoosts || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    leadStartHp,
    leadEndHp: targetLead.hp,
    leadMaxHp: targetLead.maxHp,
    wildEndHp: wild.hp,
    wildMaxHp: wild.maxHp,
    outcome,
    needsSwitch: Boolean(wild.activeBattle?.pendingSwitch),
    switchReason: wild.activeBattle?.switchReason || null,
    expGain,
    coinBonus,
    lostCoins,
    levelUps,
  };

  const wildAct = actions.find((a) => a.side === 'wild');
  const msg = !actualForced
    ? `🔄 换上 ${targetZh}！野生 ${wildSp.zh} 趁机使出 ${wildAct?.move?.zh || wildMove.zh} (-${wildAct?.damage || 0} HP)`
    : `🔄 派出了 ${targetZh} 出战！`;
  const msgEn = !actualForced
    ? `🔄 Switched to ${targetEn}! Wild ${wildSp.en} attacked with ${wildAct?.move?.en || wildMove.en} (-${wildAct?.damage || 0} HP)`
    : `🔄 Sent out ${targetEn}!`;

  return {
    ok: true,
    engine,
    switchType,
    isForcedSwitch: actualForced,
    leadStartHp: simRes?.leadStartHp ?? leadStartHp,
    leadMaxHp: targetLead.maxHp,
    leadStartStatus: simRes?.leadStartStatus !== undefined ? simRes.leadStartStatus : leadStartStatus,
    leadEndHp: targetLead.hp,
    leadStatus: targetLead.status || null,
    wildStatus: wild.status || null,
    leadBoosts: counterAnim.leadBoosts,
    wildBoosts: counterAnim.wildBoosts,
    weather: counterAnim.weather,
    weatherInfo: counterAnim.weatherInfo,
    weatherTurns: counterAnim.weatherTurns,
    weatherEnded: counterAnim.weatherEnded,
    abilityEvents,
    counterAction,
    counterAnim,
    leadOutcome: outcome,
    outcome,
    needsSwitch: Boolean(wild.activeBattle?.pendingSwitch),
    switchReason: wild.activeBattle?.switchReason || null,
    expGain,
    coinBonus,
    lostCoins,
    levelUps,
    message: msg,
    messageEn: msgEn,
  };
}

function setDaycareSlot(state, slotIdx, targetUid) {
  if (slotIdx !== 0 && slotIdx !== 1) return { ok: false, error: '无效槽位', errorEn: 'Invalid Daycare slot' };
  if (!targetUid) {
    state.daycare.slots[slotIdx] = null;
    state.daycare.breedProgress = 0;
    return { ok: true };
  }
  const found = findOwned(state, targetUid);
  if (!found) return { ok: false, error: '未找到该宝可梦', errorEn: 'Pokémon not found' };
  // Avoid placing same pokemon in both slots
  const other = 1 - slotIdx;
  if (state.daycare.slots[other] === targetUid) {
    state.daycare.slots[other] = null;
  }
  state.daycare.slots[slotIdx] = targetUid;
  state.daycare.breedProgress = 0;
  return { ok: true };
}

function buyItem(state, itemId) {
  const item = BAG_ITEMS[itemId];
  if (!item) return { ok: false, error: '未知商品', errorEn: 'Unknown item' };
  if (itemId === 'shiny_charm' && (state.bag.shiny_charm || 0) > 0) {
    return { ok: false, error: '已拥有闪耀护符（永久生效）', errorEn: 'Already own Shiny Charm (permanent)' };
  }
  if (state.coins < item.price) {
    return { ok: false, error: `金币不足（需要 ${item.price}，当前 ${state.coins}）`, errorEn: `Not enough Coins (need ${item.price}, have ${state.coins})` };
  }
  state.coins -= item.price;
  state.bag[itemId] = (state.bag[itemId] || 0) + 1;
  const msg = `🛒 购买了 ${item.icon}${item.zh} (-${item.price} 金币)`;
  const msgEn = `🛒 Bought ${item.icon}${item.en} (-${item.price} Coins)`;
  pushLog(state, 'shop', msg, msgEn);
  return { ok: true, message: msg, messageEn: msgEn };
}

function buyTm(state, tmId) {
  const tm = TM_BY_ID.get(tmId);
  if (!tm) return { ok: false, error: '未知技能机', errorEn: 'Unknown TM' };
  const price = tm.price || 750;
  if (state.coins < price) {
    return {
      ok: false,
      error: `金币不足（需要 🪙${price}，当前持有 ${state.coins}）`,
      errorEn: `Not enough Coins (need 🪙${price}, have ${state.coins})`,
    };
  }
  state.coins -= price;
  state.bag[tm.id] = (state.bag[tm.id] || 0) + 1;
  const mv = getMove(tm.moveId);
  const msg = `💿 购买了一次性技能机 ${tm.code} ${mv.zh} (-${price} 金币)`;
  const msgEn = `💿 Bought single-use TM ${tm.code} ${mv.en} (-${price} Coins)`;
  pushLog(state, 'shop', msg, msgEn);
  return { ok: true, message: msg, messageEn: msgEn };
}

function exchangeTm(state, tmId) {
  const tm = TM_BY_ID.get(tmId);
  if (!tm) return { ok: false, error: '未知技能机', errorEn: 'Unknown TM' };
  const haveCandy = state.bag.rare_candy || 0;
  if (haveCandy < tm.candyCost) {
    return {
      ok: false,
      error: `神奇糖果不足（需要 🍬×${tm.candyCost}，当前持有 ${haveCandy}）`,
      errorEn: `Not enough Rare Candies (need 🍬×${tm.candyCost}, have ${haveCandy})`,
    };
  }
  state.bag.rare_candy -= tm.candyCost;
  state.bag[tm.id] = (state.bag[tm.id] || 0) + 1;
  const mv = getMove(tm.moveId);
  const msg = `💿 用 🍬×${tm.candyCost} 兑换了 ${tm.code} ${mv.icon}${mv.zh}！`;
  const msgEn = `💿 Exchanged 🍬×${tm.candyCost} for ${tm.code} ${mv.icon}${mv.en}!`;
  pushLog(state, 'shop', msg, msgEn);
  return { ok: true, message: msg, messageEn: msgEn };
}

function teachTm(state, targetUid, tmId, slotIndex = 0) {
  const found = findOwned(state, targetUid);
  if (!found) return { ok: false, error: '未找到该宝可梦', errorEn: 'Pokémon not found' };
  const tm = TM_BY_ID.get(tmId);
  if (!tm) return { ok: false, error: '未知技能机', errorEn: 'Unknown TM' };
  if ((state.bag[tm.id] || 0) <= 0) {
    return { ok: false, error: `背包中没有 ${tm.code}，请先用神奇糖果兑换`, errorEn: `You don't own ${tm.code} — exchange Rare Candies in the Mart first` };
  }
  const poke = found.poke;
  const sp = SPECIES_BY_ID.get(poke.speciesId);
  const mv = getMove(tm.moveId);
  if (!canLearnTm(poke.speciesId, tm.id)) {
    return {
      ok: false,
      error: `❌ 按照原作规则，${sp.zh} 无法学习 ${tm.code} ${mv.zh}！`,
      errorEn: `❌ In Pokémon games, ${sp.en} cannot learn ${tm.code} ${mv.en}!`,
    };
  }
  const moves = ensurePokemonMoves(poke);
  if (moves.includes(tm.moveId)) {
    return { ok: false, error: `${sp.zh} 已经学会 ${mv.zh} 了`, errorEn: `${sp.en} already knows ${mv.en}` };
  }
  state.bag[tm.id] -= 1;
  let replacedZh = '';
  let replacedEn = '';
  if (moves.length < 4) {
    moves.push(tm.moveId);
  } else {
    const idx = Math.max(0, Math.min(3, Number(slotIndex) || 0));
    const oldMoveId = moves[idx];
    const oldMv = getMove(oldMoveId);
    replacedZh = `（替换了 ${oldMv.zh}）`;
    replacedEn = ` (replaced ${oldMv.en})`;
    moves[idx] = tm.moveId;
    if (poke.movePp && oldMoveId) delete poke.movePp[oldMoveId];
  }
  ensurePokemonPp(poke);
  poke.movePp[tm.moveId] = mv.pp || 15;
  const msg = `💿 ${poke.nickname || sp.zh} 学会了 ${mv.icon}${mv.zh}${replacedZh}！`;
  const msgEn = `💿 ${poke.nickname || sp.en} learned ${mv.icon}${mv.en}${replacedEn}!`;
  pushLog(state, 'item', msg, msgEn);
  return { ok: true, pokemon: poke, message: msg, messageEn: msgEn };
}

function equipHeldItem(state, targetUid, itemId) {
  const found = findOwned(state, targetUid);
  if (!found) return { ok: false, error: '未找到该宝可梦', errorEn: 'Pokémon not found' };
  const poke = found.poke;
  const sp = SPECIES_BY_ID.get(poke.speciesId);

  // Unequip
  if (!itemId) {
    const prev = poke.heldItem;
    if (!prev) return { ok: true, pokemon: poke };
    poke.heldItem = null;
    state.bag[prev] = (state.bag[prev] || 0) + 1;
    const prevItem = BAG_ITEMS[prev];
    const msg = `🎒 ${poke.nickname || sp.zh} 卸下了 ${prevItem?.icon || ''}${prevItem?.zh || prev}`;
    const msgEn = `🎒 ${poke.nickname || sp.en} unequipped ${prevItem?.icon || ''}${prevItem?.en || prev}`;
    pushLog(state, 'item', msg, msgEn);
    return { ok: true, pokemon: poke, message: msg, messageEn: msgEn };
  }

  const item = BAG_ITEMS[itemId];
  if (!item || item.cat !== 'held') {
    return { ok: false, error: '该物品不是可携带的战斗道具', errorEn: 'That item is not a competitive held item' };
  }
  if (poke.heldItem === itemId) return { ok: true, pokemon: poke };
  if ((state.bag[itemId] || 0) <= 0) {
    return { ok: false, error: `背包中没有 ${item.zh}，可在商店购买`, errorEn: `No ${item.en} in Bag — buy one in the Shop` };
  }

  // Return previous held item back to bag before equipping new one
  if (poke.heldItem) {
    state.bag[poke.heldItem] = (state.bag[poke.heldItem] || 0) + 1;
  }
  state.bag[itemId] -= 1;
  poke.heldItem = itemId;
  const msg = `🎒 ${poke.nickname || sp.zh} 携带了 ${item.icon}${item.zh}！`;
  const msgEn = `🎒 ${poke.nickname || sp.en} is now holding ${item.icon}${item.en}!`;
  pushLog(state, 'item', msg, msgEn);
  return { ok: true, pokemon: poke, message: msg, messageEn: msgEn };
}

function chooseStarter(state, speciesId) {
  const id = Number(speciesId);
  if (!STARTER_IDS.includes(id)) return { ok: false, error: '无效御三家', errorEn: 'Invalid starter Pokémon' };
  if (state.starterPicked && state.stats.totalPrompts >= 3) {
    return { ok: false, error: '已开始冒险，无法更换初始御三家', errorEn: 'Adventure already started — cannot change starter' };
  }
  const old = state.party[0];
  const fresh = createPokemonInstance(id, { level: old ? old.level : 5, minIv: 18, metSource: 'starter' });
  fresh.exp = old ? old.exp : 0;
  state.party[0] = fresh;
  state.starterPicked = true;
  markPokedex(state, id, { seen: true, caught: true });
  const sp = SPECIES_BY_ID.get(id);
  pushLog(state, 'system', `🌟 选择了 ${sp.zh} 作为你的初始搭档！`, `🌟 Chose ${sp.en} as your starter partner!`);
  return { ok: true };
}

function releasePokemon(state, targetUid) {
  const found = findOwned(state, targetUid);
  if (!found) return { ok: false, error: '未找到该宝可梦', errorEn: 'Pokémon not found' };
  if (found.container === 'party' && state.party.length <= 1) {
    return { ok: false, error: '至少保留 1 只同行宝可梦', errorEn: 'Must keep at least 1 Pokémon in party' };
  }
  // Remove from daycare if present
  for (let i = 0; i < 2; i++) {
    if (state.daycare.slots[i] === targetUid) state.daycare.slots[i] = null;
  }
  state[found.container].splice(found.index, 1);
  state.coins += 15;
  const sp = SPECIES_BY_ID.get(found.poke.speciesId);
  pushLog(state, 'system', `🍃 放生了 ${sp.zh}，对方留下了 15 金币作纪念`, `🍃 Released ${sp.en} — it left 15 Coins behind`);
  return { ok: true };
}

// Pre-computed slim species map for fast, compact state payloads (omits bulky Pokédex essays & duplicate CDN strings; full lore remains in catalog.species!)
const SLIM_SPECIES_BY_ID = new Map();
for (const [id, sp] of SPECIES_BY_ID.entries()) {
  SLIM_SPECIES_BY_ID.set(id, {
    id: sp.id,
    slug: sp.slug,
    showdownId: sp.showdownId,
    en: sp.en,
    zh: sp.zh,
    types: sp.types,
    bst: sp.bst,
    catchRate: sp.catchRate,
    rarity: sp.rarity,
    eggGroups: sp.eggGroups,
    babyId: sp.babyId,
    genderRate: sp.genderRate,
    evo: sp.evo,
    ability: sp.ability,
    abilities: sp.abilities,
    baseStats: sp.baseStats,
    art: sp.art,
    artShiny: sp.artShiny,
    gif: sp.gif,
    gifShiny: sp.gifShiny,
    backGif: sp.backGif,
    backGifShiny: sp.backGifShiny,
    showdownGif: sp.showdownGif,
    showdownGifShiny: sp.showdownGifShiny,
    showdownBackGif: sp.showdownBackGif,
    showdownBackGifShiny: sp.showdownBackGifShiny,
    cdnGif: sp.cdnGif,
    cdnGifShiny: sp.cdnGifShiny,
    cdnBackGif: sp.cdnBackGif,
    cdnBackGifShiny: sp.cdnBackGifShiny,
    cdnArt: sp.cdnArt,
    cdnArtShiny: sp.cdnArtShiny,
    pixelPng: sp.pixelPng,
    pixelPngShiny: sp.pixelPngShiny,
  });
}

function enrichStateForClient(state) {
  const enrichPoke = (p, isBox = false) => {
    const sp = SLIM_SPECIES_BY_ID.get(p.speciesId) || SPECIES_BY_ID.get(p.speciesId);
    const nat = NATURES.find((n) => n.id === p.nature) || NATURES[0];
    const moveIds = ensurePokemonMoves(p);
    ensurePokemonHp(p);
    const movePp = ensurePokemonPp(p);
    const bStats = calcBattleStats(p);
    const monAbility = getPokemonAbility(p, sp);
    return {
      ...p,
      species: sp,
      ability: monAbility,
      abilityId: monAbility.id,
      abilitySlot: monAbility.slot || (monAbility.hidden ? 'H' : '0'),
      isHiddenAbility: Boolean(monAbility.hidden),
      hp: p.hp,
      maxHp: p.maxHp,
      status: p.status || null,
      heldItem: p.heldItem || null,
      heldItemInfo: p.heldItem ? (BAG_ITEMS[p.heldItem] || null) : null,
      battleStats: bStats,
      moves: moveIds,
      movePp,
      moveDetails: moveIds.map((id) => {
        const mv = getMove(id);
        const maxPp = mv.pp || 15;
        if (isBox) {
          return {
            id: mv.id, zh: mv.zh, en: mv.en, type: mv.type, cat: mv.cat,
            power: mv.power, acc: mv.acc, contact: mv.contact, priority: mv.priority,
            color: mv.color, curPp: movePp[id] ?? maxPp, maxPp,
          };
        }
        return {
          ...mv,
          curPp: movePp[id] ?? maxPp,
          maxPp,
        };
      }),
      natureZh: nat.zh,
      natureEn: nat.en,
      natureUp: nat.up || null,
      natureDown: nat.down || null,
      natureShort: nat.short,
      natureShortEn: nat.shortEn,
      expNext: expToNext(p.level),
      perfectIvs: countPerfectIvs(p.ivs),
      ivTotal: ivTotal(p.ivs),
      evos: getEvoOptions(p, state.bag),
    };
  };

  const pA = state.daycare.slots[0] ? findOwned(state, state.daycare.slots[0])?.poke : null;
  const pB = state.daycare.slots[1] ? findOwned(state, state.daycare.slots[1])?.poke : null;

  const pendingLearns = (Array.isArray(state.pendingLearns) ? state.pendingLearns : [])
    .map((req) => {
      const found = findOwned(state, req.uid);
      if (!found) return null;
      const poke = found.poke;
      const sp = SLIM_SPECIES_BY_ID.get(poke.speciesId) || SPECIES_BY_ID.get(poke.speciesId);
      const mv = getMove(req.moveId);
      const curMoves = ensurePokemonMoves(poke).map((mid) => getMove(mid));
      return {
        ...req,
        pokemonZh: poke.nickname || sp.zh,
        pokemonEn: poke.nickname || sp.en,
        shiny: Boolean(poke.shiny),
        species: sp,
        move: mv,
        currentMoves: curMoves,
      };
    })
    .filter(Boolean);

  return {
    ...state,
    pendingLearns,
    mapPickups: Array.isArray(state.mapPickups) ? state.mapPickups : [],
    dungeon: ensureDungeonState(state),
    party: state.party.map((p) => enrichPoke(p, false)),
    box: state.box.map((p) => enrichPoke(p, true)),
    wildQueue: state.wildQueue.map((w) => {
      const sp = SLIM_SPECIES_BY_ID.get(w.speciesId) || SPECIES_BY_ID.get(w.speciesId);
      const nat = NATURES.find((n) => n.id === w.nature) || NATURES[0];
      const lead = state.party[0] || null;
      const zone = ZONES.find((z) => z.id === (w.zoneId || state.zoneId)) || ZONES[0];
      const baseBattleExp = calcBaseBattleExp(w, sp, zone);
      const wildStats = ensureWildBattleState(w);
      const leadStats = lead ? calcBattleStats(lead) : null;
      const leadMoves = lead ? ensurePokemonMoves(lead) : [];
      const leadPp = lead ? ensurePokemonPp(lead) : {};
      const activeLeadHp = lead ? ensurePokemonHp(lead) : 0;
      const isSameLead = Boolean(w.activeBattle && lead && w.activeBattle.leadUid === lead.uid);
      const lockedMoveId = isSameLead ? (w.activeBattle.lockedMoveId || null) : null;
      const disabledMoveIds = isSameLead && Array.isArray(w.activeBattle.disabledMoveIds) ? w.activeBattle.disabledMoveIds : [];
      const disabledSet = new Set(disabledMoveIds);
      const allOutOfPp = Boolean(lead && leadMoves.length > 0 && leadMoves.every((mid) => (leadPp[mid] ?? 0) <= 0));
      const moveMatchups = lead
        ? leadMoves.map((mid) => {
            const ev = evaluateMoveScore(lead, w, mid);
            const maxPp = ev.move.pp || 15;
            const curPp = leadPp[mid] !== undefined ? leadPp[mid] : maxPp;
            const isDisabled = disabledSet.has(mid) || (lockedMoveId && lockedMoveId !== 'recharge' && lockedMoveId !== mid);
            return {
              id: ev.move.id,
              zh: ev.move.zh,
              en: ev.move.en,
              type: ev.move.type,
              cat: ev.move.cat || 'phys',
              contact: Boolean(ev.move.contact),
              power: ev.move.power,
              acc: ev.move.acc ?? 100,
              desc: ev.move.desc || '',
              descEn: ev.move.descEn || '',
              pp: curPp,
              maxPp,
              disabled: Boolean(isDisabled),
              locked: lockedMoveId === mid,
              priority: ev.priority,
              icon: ev.move.icon,
              color: ev.move.color,
              falseSwipe: Boolean(ev.move.falseSwipe),
              eff: ev.eff,
              stab: ev.stab,
              estDmg: ev.estDmg,
              favored: ev.favored,
              close: ev.close,
              alreadyTried: false,
            };
          })
        : [];
      const { activeBattle: rawActiveBattle, ...wildPublic } = w;
      const curLeadSp = lead ? SPECIES_BY_ID.get(lead.speciesId) : null;
      const curLeadBoosts = (isSameLead && rawActiveBattle?.leadBoosts) || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
      const curWildBoosts = rawActiveBattle?.wildBoosts || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
      const trnParty = w.isTrainer && Array.isArray(w.trainerParty) && w.trainerParty.length > 0 ? w.trainerParty : null;
      const trnIdx = Number(w.trainerIndex) || 0;
      const trainerTeamTotal = w.isTrainer ? (trnParty ? trnParty.length : 1) : 0;
      const trainerTeamAlive = w.isTrainer
        ? (trnParty ? Math.max(0, trnParty.length - trnIdx - (w.hp <= 0 ? 1 : 0)) : (w.hp > 0 ? 1 : 0))
        : 0;
      const curLeadAb = lead ? getPokemonAbility(lead, curLeadSp) : null;
      const curWildAb = getPokemonAbility(w, sp);
      const curWeather = rawActiveBattle?.weather || null;
      const effWeather = (curLeadAb?.id === 'air_lock' || curWildAb?.id === 'air_lock') ? null : curWeather;
      const effWildSpe = calcEffectiveSpeed(wildStats.spe, curWildBoosts.spe, w.status, curWildAb?.id, effWeather);
      const effLeadSpe = leadStats ? calcEffectiveSpeed(leadStats.spe, curLeadBoosts.spe, lead.status, curLeadAb?.id, effWeather) : 0;
      return {
        ...wildPublic,
        species: sp,
        ability: curWildAb,
        isHiddenAbility: Boolean(curWildAb?.hidden),
        inPokedex: Boolean(state.pokedex[w.speciesId]?.caught > 0),
        natureZh: nat.zh,
        natureEn: nat.en,
        perfectIvs: countPerfectIvs(w.ivs),
        hp: w.hp,
        maxHp: w.maxHp,
        status: w.status || null,
        leadStatus: lead ? (lead.status || null) : null,
        wildSpe: effWildSpe,
        leadSpe: effLeadSpe,
        leadHp: activeLeadHp,
        leadMaxHp: lead ? lead.maxHp : 0,
        leadAbilityZh: curLeadAb?.zh || '',
        leadAbilityEn: curLeadAb?.en || '',
        leadHeldItem: lead ? (lead.heldItem || null) : null,
        leadBoosts: curLeadBoosts,
        wildBoosts: curWildBoosts,
        leadTransformedSpeciesId: isSameLead ? (rawActiveBattle?.leadTransformedSpeciesId || null) : null,
        wildTransformedSpeciesId: rawActiveBattle?.wildTransformedSpeciesId || null,
        weather: curWeather,
        weatherInfo: rawActiveBattle?.weatherInfo || null,
        weatherTurns: rawActiveBattle?.weatherTurns || 0,
        lockedMoveId,
        disabledMoveIds,
        pendingSwitch: Boolean(rawActiveBattle?.pendingSwitch),
        switchReason: rawActiveBattle?.switchReason || null,
        trapped: Boolean(isSameLead && rawActiveBattle?.trapped),
        battleTurn: rawActiveBattle?.turn || 0,
        leadLvBonus: Boolean(lead && lead.level >= w.level),
        battlePreview: evaluateBattleMatchup(lead, w),
        moveMatchups,
        allOutOfPp,
        trainerTeamTotal,
        trainerTeamAlive,
        koExpPreview: Math.round(baseBattleExp * 1.5) * (w.isTrainer ? 2 : 1),
        chances: {
          poke_ball: Math.round(calcCatchChance(w, 'poke_ball', lead) * 100),
          great_ball: Math.round(calcCatchChance(w, 'great_ball', lead) * 100),
          ultra_ball: Math.round(calcCatchChance(w, 'ultra_ball', lead) * 100),
          master_ball: 100,
        },
      };
    }),
    daycareStatus: canBreedPair(pA, pB),
    pokeCenter: getPokeCenterStatus(state),
    partyNeedsHeal: state.party.some((p) => ensurePokemonHp(p) < p.maxHp || Boolean(p.status) || pokemonNeedsPp(p)),
    hasFlameBody: state.party.some((p) => Boolean(getPokemonAbility(p)?.flameBody)),
    pokedexCount: Object.values(state.pokedex).filter((x) => x.caught > 0).length,
    pokedexSeenCount: Object.values(state.pokedex).filter((x) => x.seen > 0 || x.caught > 0).length,
    totalSpecies: SPECIES_BY_ID.size,
  };
}

module.exports = {
  SAVE_DIR,
  SAVE_PATH,
  expToNext,
  createPokemonInstance,
  createInitialSave,
  loadSave,
  saveState,
  processPromptTick,
  spawnMapPickup,
  spawnWildEncounter,
  spawnFloorTrainer,
  ensureFloorTrainer,
  switchZone,
  enforceEvolutionStageForLevel,
  getPokemonAbility,
  rollAbilityForSpecies,
  collectMapPickup,
  descendDungeonFloor,
  throwBall,
  feedBerry,
  fleeWild,
  markSpeciesSeen,
  battleWild,
  healParty,
  useMedicine,
  getPokeCenterStatus,
  ensurePokemonHp,
  ensurePokemonPp,
  restorePokemonPp,
  pokemonNeedsPp,
  ensureWildPp,
  STRUGGLE_MOVE,
  pickWildMove,
  calcBattleStats,
  evaluateBattleMatchup,
  hatchEgg,
  evolvePokemon,
  useRareCandy,
  movePokemonContainer,
  swapPartyBoxPokemon,
  setLeadPokemon,
  switchBattlePokemon,
  calcEffectiveSpeed,
  setDaycareSlot,
  buyItem,
  buyTm,
  exchangeTm,
  teachTm,
  resolvePendingLearn,
  equipHeldItem,
  chooseStarter,
  releasePokemon,
  canBreedPair,
  enrichStateForClient,
};
