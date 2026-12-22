// Pokémon Ranch Core Game Engine & Atomic Local Save Manager (~/.poke-ranch/save.json)
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { NATURES, SPECIES_BY_ID, ZONES, BAG_ITEMS, STARTER_IDS } = require('./species-data.js');
const { getTypeEffectiveness } = require('./type-chart.js');
const { MOVES, TM_LIST, TM_BY_ID, getDefaultMoves, canLearnTm, getMove } = require('./moves-data.js');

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
  return Math.round(42 + level * 13 + level * level * 0.42);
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

function createPokemonInstance(speciesId, opts = {}) {
  const sp = SPECIES_BY_ID.get(speciesId);
  if (!sp) throw new Error(`Unknown species ${speciesId}`);
  const level = opts.level ?? 5;
  const ivs = opts.ivs || rollIvs(opts.minIv || 0);
  return {
    uid: uid('pk'),
    speciesId: sp.id,
    nickname: opts.nickname || '',
    level,
    exp: 0,
    gender: opts.gender || rollGender(sp),
    nature: opts.nature || rollNature(),
    ivs,
    shiny: Boolean(opts.shiny),
    moves: Array.isArray(opts.moves) && opts.moves.length ? opts.moves.slice(0, 4) : getDefaultMoves(sp.id),
    metSource: opts.metSource || 'starter',
    metAt: new Date().toISOString(),
  };
}

function createInitialSave(starterId = 4) {
  const starter = createPokemonInstance(starterId, {
    level: 5,
    minIv: 18,
    metSource: 'starter',
  });
  return {
    version: 1,
    lang: 'auto',
    starterPicked: false,
    zoneId: 'viridian_forest',
    coins: 400,
    party: [starter],
    box: [],
    wildQueue: [],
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
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function ensurePokemonMoves(poke) {
  if (!poke) return [];
  if (!Array.isArray(poke.moves) || poke.moves.length === 0) {
    poke.moves = getDefaultMoves(poke.speciesId);
  }
  return poke.moves;
}

function loadSave(customPath = SAVE_PATH) {
  try {
    if (fs.existsSync(customPath)) {
      const raw = JSON.parse(fs.readFileSync(customPath, 'utf8'));
      if (raw && raw.version === 1 && Array.isArray(raw.party)) {
        for (const p of raw.party) ensurePokemonMoves(p);
        if (Array.isArray(raw.box)) for (const p of raw.box) ensurePokemonMoves(p);
        return raw;
      }
    }
  } catch {}
  const init = createInitialSave(4);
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
    inheritedCount: inheritCount,
    createdAt: new Date().toISOString(),
  };
}

function spawnWildEncounter(state) {
  const zone = ZONES.find((z) => z.id === state.zoneId) || ZONES[0];
  const pick = pickWeighted(zone.pool);
  const sp = SPECIES_BY_ID.get(pick.id);
  const level = randInt(zone.minLv, zone.maxLv);
  const shinyCharm = (state.bag.shiny_charm || 0) > 0;
  const shiny = Math.random() < (shinyCharm ? 0.06 : 0.02);
  const minIv = sp.rarity === 'legendary' ? 20 : sp.rarity === 'epic' ? 12 : 0;
  const ivs = rollIvs(minIv);
  // Guarantee at least 3x 31 IVs on Legendaries
  if (sp.rarity === 'legendary') {
    const keys = STAT_KEYS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    for (const k of keys) ivs[k] = 31;
  }

  const wild = {
    id: uid('wild'),
    speciesId: sp.id,
    level,
    gender: rollGender(sp),
    nature: rollNature(),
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

  // Keep up to 3 wild encounters; never auto-evict shiny or legendary
  if (state.wildQueue.length >= 3) {
    const evictIdx = state.wildQueue.findIndex((w) => {
      const wsp = SPECIES_BY_ID.get(w.speciesId);
      return !w.shiny && wsp?.rarity !== 'legendary';
    });
    if (evictIdx >= 0) state.wildQueue.splice(evictIdx, 1);
    else state.wildQueue.shift();
  }
  state.wildQueue.push(wild);
  return wild;
}

function rollItemDrop(state) {
  const table = [
    { id: 'poke_ball', qty: 2, w: 34 },
    { id: 'razz_berry', qty: 1, w: 22 },
    { id: 'great_ball', qty: 1, w: 18 },
    { id: 'ultra_ball', qty: 1, w: 10 },
    { id: 'rare_candy', qty: 1, w: 8 },
    { id: 'thunder_stone', qty: 1, w: 2 },
    { id: 'water_stone', qty: 1, w: 2 },
    { id: 'fire_stone', qty: 1, w: 2 },
    { id: 'fairy_stone', qty: 1, w: 1.5 },
    { id: 'metal_coat', qty: 1, w: 1.5 },
    { id: 'master_ball', qty: 1, w: 0.6 },
  ];
  const drop = pickWeighted(table);
  state.bag[drop.id] = (state.bag[drop.id] || 0) + drop.qty;
  return { itemId: drop.id, qty: drop.qty, item: BAG_ITEMS[drop.id] };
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

  // Coins & EXP scaled by current Exploration Zone multiplier!
  const zone = ZONES.find((z) => z.id === state.zoneId) || ZONES[0];
  const coinMult = zone.coinMult || 1.0;
  const expMult = zone.expMult || 1.0;

  const coinGain = Math.round((25 + Math.min(20, Math.floor(chars / 35)) + (hasCode ? 10 : 0)) * coinMult);
  state.coins += coinGain;

  // 1. Party EXP & Level-Ups
  const baseExp = Math.round((32 + Math.min(26, Math.floor(chars / 25)) + (hasCode ? 8 : 0)) * expMult);
  const levelUps = [];
  const evoAlerts = [];
  let leadSummary = null;

  state.party.forEach((poke, idx) => {
    const gain = idx === 0 ? baseExp : Math.max(12, Math.round(baseExp * 0.6));
    const sp = SPECIES_BY_ID.get(poke.speciesId);
    if (poke.level < 100) {
      poke.exp += gain;
      let leveled = false;
      while (poke.level < 100 && poke.exp >= expToNext(poke.level)) {
        poke.exp -= expToNext(poke.level);
        poke.level += 1;
        leveled = true;
      }
      if (leveled) {
        levelUps.push({ uid: poke.uid, zh: poke.nickname || sp.zh, en: poke.nickname || sp.en, level: poke.level });
        const evos = getEvoOptions(poke, state.bag).filter((e) => e.ready);
        if (evos.length > 0) {
          evoAlerts.push({ uid: poke.uid, zh: poke.nickname || sp.zh, en: poke.nickname || sp.en, toZh: evos[0].toZh, toEn: evos[0].toEn });
        }
      }
    }
    if (idx === 0) {
      leadSummary = { zh: poke.nickname || sp.zh, en: poke.nickname || sp.en, level: poke.level, gain };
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

  const hasFlameBody = state.party.some((p) => SPECIES_BY_ID.get(p.speciesId)?.ability?.flameBody);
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

  // 3. Wild Encounter (65% base, guaranteed if 2 prompts with empty grass)
  let wild = null;
  state.stats.promptsSinceWild = (state.stats.promptsSinceWild || 0) + 1;
  const shouldSpawn = Math.random() < 0.65 || (state.wildQueue.length === 0 && state.stats.promptsSinceWild >= 2);
  if (shouldSpawn) {
    wild = spawnWildEncounter(state);
    state.stats.promptsSinceWild = 0;
  }

  // 4. Item Drop (35% chance)
  let drop = null;
  if (Math.random() < 0.35) {
    drop = rollItemDrop(state);
  }

  // Build concise summary line
  const parts = [];
  const srcLabel = source === 'codex' ? 'Codex' : source === 'gemini' || source === 'gemini-cli' ? 'Gemini' : '散步';
  if (wild) {
    const wsp = SPECIES_BY_ID.get(wild.speciesId);
    parts.push(`${wild.shiny ? '✨闪光 ' : '🌿 野生 '}${wsp.zh} Lv.${wild.level} 出没`);
  }
  if (leadSummary) {
    parts.push(`${leadSummary.zh} +${leadSummary.gain} EXP (Lv.${leadSummary.level})`);
  }
  if (levelUps.length > 0) {
    parts.push(`🎉 ${levelUps.map((x) => `${x.zh}→Lv.${x.level}`).join('、')}`);
  }
  if (evoAlerts.length > 0) {
    parts.push(`✨ ${evoAlerts[0].zh} 可进化为 ${evoAlerts[0].toZh}`);
  }
  if (laidEgg) {
    parts.push(`🥚 培育屋产下 ${laidEgg.babyZh} 蛋`);
  }
  if (readyEggs.length > 0) {
    parts.push(`🐣 ${readyEggs[0].babyZh} 蛋可破壳！`);
  } else if (state.eggs.length > 0) {
    const e0 = state.eggs[0];
    parts.push(`🥚 蛋 ${e0.steps}/${e0.needSteps}${hasFlameBody ? '(火躯×2)' : ''}`);
  }
  if (drop) {
    parts.push(`🎁 捡到 ${drop.item.icon}${drop.item.zh}×${drop.qty}`);
  }

  const summaryText = `[${srcLabel} #${state.stats.totalPrompts}] ${parts.join(' · ')}`;
  const enParts = [];
  const srcEn = source === 'codex' ? 'Codex' : source === 'claude' ? 'Claude' : source === 'gemini' || source === 'gemini-cli' ? 'Gemini' : 'Walk';
  if (wild) {
    const wsp = SPECIES_BY_ID.get(wild.speciesId);
    enParts.push(`${wild.shiny ? '✨ Shiny ' : '🌿 Wild '}${wsp.en} Lv.${wild.level} appeared`);
  }
  if (leadSummary) enParts.push(`${leadSummary.en} +${leadSummary.gain} EXP (Lv.${leadSummary.level})`);
  if (levelUps.length > 0) enParts.push(`🎉 ${levelUps.map((x) => `${x.en}→Lv.${x.level}`).join(', ')}`);
  if (evoAlerts.length > 0) enParts.push(`✨ ${evoAlerts[0].en} can evolve into ${evoAlerts[0].toEn}!`);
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
  const rarityMult = wildSp.rarity === 'legendary' ? 2.2 : wildSp.rarity === 'epic' ? 1.5 : wildSp.rarity === 'rare' ? 1.25 : 1.0;
  return Math.round((34 + wild.level * 4.5) * rarityMult * (zone.expMult || 1.0));
}

function awardPartyExp(state, leadExp, shareRatio = 0.5) {
  const levelUps = [];
  const evoAlerts = [];
  state.party.forEach((poke, idx) => {
    const gain = idx === 0 ? leadExp : Math.max(10, Math.round(leadExp * shareRatio));
    const sp = SPECIES_BY_ID.get(poke.speciesId);
    if (poke.level < 100) {
      poke.exp += gain;
      let leveled = false;
      while (poke.level < 100 && poke.exp >= expToNext(poke.level)) {
        poke.exp -= expToNext(poke.level);
        poke.level += 1;
        leveled = true;
      }
      if (leveled) {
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

function evaluateMoveScore(lead, wild, moveId) {
  const leadSp = SPECIES_BY_ID.get(lead.speciesId);
  const wildSp = SPECIES_BY_ID.get(wild.speciesId);
  const mv = getMove(moveId);
  const eff = getTypeEffectiveness(mv.type, wildSp.types);
  const stab = leadSp.types.includes(mv.type) ? 1.2 : 1.0;
  const powFactor = mv.falseSwipe ? 1.05 : Math.max(0.55, Math.min(1.42, (mv.power || 60) / 80));
  const wildAtk = bestTypeMult(wildSp.types, leadSp.types);

  const leadPower = eff === 0
    ? 0
    : (leadSp.bst * 0.45 + 145) * (lead.level + 8) * (1 + ivTotal(lead.ivs) / 600) * typeCombatFactor(eff) * stab * powFactor;
  const wildPower = (wildSp.bst * 0.45 + 145) * (wild.level + 8) * (1 + ivTotal(wild.ivs) / 600) * typeCombatFactor(wildAtk.mult);
  const ratio = Number((leadPower / Math.max(1, wildPower)).toFixed(2));
  const triedKey = `${lead.uid}@${lead.level}:${mv.id}`;
  const alreadyTried = Array.isArray(wild.triedLeads) && wild.triedLeads.includes(triedKey);
  return {
    move: mv,
    eff,
    stab: stab > 1,
    ratio,
    favored: eff > 0 && ratio >= 0.96,
    close: eff > 0 && ratio >= 0.84 && ratio < 0.96,
    alreadyTried,
    triedKey,
    wildBestType: wildAtk.bestType,
    wildTypeMult: wildAtk.mult,
  };
}

function battleWild(state, wildId, mode = 'weaken', moveId = null) {
  const wildIdx = state.wildQueue.findIndex((w) => w.id === wildId);
  if (wildIdx < 0) return { ok: false, error: '该野生宝可梦已经离开', errorEn: 'That wild Pokémon already left' };
  const wild = state.wildQueue[wildIdx];
  const lead = state.party[0];
  if (!lead) return { ok: false, error: '队伍里没有可出战的宝可梦', errorEn: 'No lead Pokémon available' };

  const leadMoves = ensurePokemonMoves(lead);
  const leadSp = SPECIES_BY_ID.get(lead.speciesId);
  const wildSp = SPECIES_BY_ID.get(wild.speciesId);

  // Pick player-chosen move (validated against lead's 4 moves), or auto-pick best move if omitted
  let chosenMoveId = moveId && leadMoves.includes(moveId) ? moveId : null;
  if (!chosenMoveId) {
    let best = null;
    for (const mid of leadMoves) {
      const sc = evaluateMoveScore(lead, wild, mid);
      if (!best || sc.ratio > best.ratio) best = sc;
    }
    chosenMoveId = best ? best.move.id : leadMoves[0];
  }

  const moveEval = evaluateMoveScore(lead, wild, chosenMoveId);
  const chosenMove = moveEval.move;
  // False Swipe (点到为止) ALWAYS weakens and NEVER KOs, faithfully matching Pokémon games!
  const isKo = chosenMove.falseSwipe ? false : mode === 'ko';

  if (!isKo && wild.weakened) {
    return { ok: false, error: '该野生宝可梦已经进入残血虚弱状态了', errorEn: 'This wild Pokémon is already weakened' };
  }

  // If already weakened and user chooses KO, finishing off a 1-HP wild always succeeds (unless 0x immune!)
  if (moveEval.eff === 0) {
    const msg = `🛡️ ${lead.nickname || leadSp.zh} 的 ${chosenMove.icon}${chosenMove.zh} 对 ${wildSp.zh} 完全无效 (0×)！请换一个其他属性的招式！`;
    const msgEn = `🛡️ ${lead.nickname || leadSp.en}'s ${chosenMove.icon}${chosenMove.en} has NO EFFECT (0×) on ${wildSp.en}! Pick another move!`;
    return { ok: false, error: msg, errorEn: msgEn };
  }

  if (!(isKo && wild.weakened) && moveEval.alreadyTried) {
    return {
      ok: false,
      error: `${lead.nickname || leadSp.zh} 刚用过 ${chosenMove.zh} 没打过，试试切换其他招式、换克制首位或升级后再战！`,
      errorEn: `${lead.nickname || leadSp.en} already tried ${chosenMove.en}! Pick another move, switch lead, or level up.`,
    };
  }

  const zone = ZONES.find((z) => z.id === (wild.zoneId || state.zoneId)) || ZONES[0];
  const variance = 0.96 + Math.random() * 0.08;
  const effectiveScore = moveEval.ratio * variance;
  const won = (isKo && wild.weakened) || effectiveScore >= 0.95;
  const wildMove = getTypeMove(moveEval.wildBestType);
  const leadZh = lead.nickname || leadSp.zh;
  const leadEn = lead.nickname || leadSp.en;
  const baseAnim = {
    leadId: leadSp.id,
    leadShiny: Boolean(lead.shiny),
    leadZh,
    leadEn,
    leadLevel: lead.level,
    wildId: wildSp.id,
    wildShiny: Boolean(wild.shiny),
    wildZh: wildSp.zh,
    wildEn: wildSp.en,
    wildLevel: wild.level,
    move: chosenMove,
    counterMove: wildMove,
    leadEff: moveEval.eff,
    wildEff: moveEval.wildTypeMult,
    mode: isKo ? 'ko' : 'weaken',
  };

  if (won) {
    const baseBattleExp = calcBaseBattleExp(wild, wildSp, zone);
    const baseCoin = Math.round((16 + wild.level * 1.8) * (zone.coinMult || 1.0));

    if (isKo) {
      const wasWeakened = Boolean(wild.weakened);
      state.wildQueue.splice(wildIdx, 1);
      state.stats.totalDefeated = (state.stats.totalDefeated || 0) + 1;
      const winExp = Math.round(baseBattleExp * (wasWeakened ? 1.2 : 2.2));
      const coinBonus = Math.round(baseCoin * (wasWeakened ? 0.8 : 1.8));
      state.coins += coinBonus;
      const { levelUps, evoAlerts } = awardPartyExp(state, winExp, 0.6);

      const effTagZh = moveEval.eff >= 2 ? ` (${moveEval.eff}×克制!)` : '';
      const effTagEn = moveEval.eff >= 2 ? ` (${moveEval.eff}× Super Effective!)` : '';
      const lvNoteZh = levelUps.length ? ` · 🎉 ${levelUps.map((x) => `${x.zh}→Lv.${x.level}`).join('、')}` : '';
      const lvNoteEn = levelUps.length ? ` · 🎉 ${levelUps.map((x) => `${x.en}→Lv.${x.level}`).join(', ')}` : '';
      const msg = `💥 ${leadZh}${effTagZh} 使出${chosenMove.zh}击倒了 野生 ${wildSp.zh} Lv.${wild.level}！获 +${winExp} EXP · +${coinBonus} 金币${lvNoteZh}`;
      const msgEn = `💥 ${leadEn}${effTagEn} used ${chosenMove.en} & defeated Wild ${wildSp.en} Lv.${wild.level}! +${winExp} EXP · +${coinBonus} Coins${lvNoteEn}`;
      pushLog(state, 'battle', msg, msgEn);
      return {
        ok: true, mode: 'ko', won: true, defeated: true, expGain: winExp, coinBonus, levelUps, evoAlerts,
        anim: { ...baseAnim, won: true, defeated: true, expGain: winExp, coinBonus, levelUps },
        message: msg, messageEn: msgEn,
      };
    }

    wild.weakened = true;
    const winExp = baseBattleExp;
    const coinBonus = baseCoin;
    state.coins += coinBonus;
    const { levelUps, evoAlerts } = awardPartyExp(state, winExp, 0.5);

    const effTagZh = moveEval.eff >= 2 ? ` (${moveEval.eff}×克制!)` : '';
    const effTagEn = moveEval.eff >= 2 ? ` (${moveEval.eff}× Super Effective!)` : '';
    const lvNoteZh = levelUps.length ? ` · 🎉 ${levelUps.map((x) => `${x.zh}→Lv.${x.level}`).join('、')}` : '';
    const lvNoteEn = levelUps.length ? ` · 🎉 ${levelUps.map((x) => `${x.en}→Lv.${x.level}`).join(', ')}` : '';
    const msg = `⚔️ ${leadZh}${effTagZh} 使出${chosenMove.zh}削弱了 野生 ${wildSp.zh} Lv.${wild.level}！捕捉率 +35%，获 +${winExp} EXP · +${coinBonus} 金币${lvNoteZh}`;
    const msgEn = `⚔️ ${leadEn}${effTagEn} used ${chosenMove.en} & weakened Wild ${wildSp.en} Lv.${wild.level}! Catch rate +35%, +${winExp} EXP · +${coinBonus} Coins${lvNoteEn}`;
    pushLog(state, 'battle', msg, msgEn);
    return {
      ok: true, mode: 'weaken', won: true, defeated: false, expGain: winExp, coinBonus, levelUps, evoAlerts,
      anim: { ...baseAnim, won: true, defeated: false, expGain: winExp, coinBonus, levelUps },
      message: msg, messageEn: msgEn,
    };
  }

  // Defeat: no Pokémon lost! Give small consolation EXP and mark lead@level:move tried
  if (!Array.isArray(wild.triedLeads)) wild.triedLeads = [];
  wild.triedLeads.push(moveEval.triedKey);
  const consolationExp = 12;
  if (lead.level < 100) {
    lead.exp += consolationExp;
    while (lead.level < 100 && lead.exp >= expToNext(lead.level)) {
      lead.exp -= expToNext(lead.level);
      lead.level += 1;
    }
  }
  const gap = Math.max(1.1, Number((1 / Math.max(0.1, moveEval.ratio)).toFixed(1)));
  const msg = `🛡️ ${leadZh} 使出${chosenMove.zh}暂未打过 ${wildSp.zh} Lv.${wild.level}（对方反击 ${wildMove.zh}，战力约 ${gap}×）！获 +${consolationExp} 实战经验；可换克制技能/首位再战`;
  const msgEn = `🛡️ ${leadEn}'s ${chosenMove.en} couldn't beat ${wildSp.en} Lv.${wild.level} (countered w/ ${wildMove.en}, ~${gap}× stronger)! +${consolationExp} EXP; try a stronger move or switch lead`;
  pushLog(state, 'battle', msg, msgEn);
  return {
    ok: true, mode: isKo ? 'ko' : 'weaken', won: false, defeated: false, expGain: consolationExp,
    anim: { ...baseAnim, won: false, defeated: false, expGain: consolationExp, coinBonus: 0, gap },
    message: msg, messageEn: msgEn,
  };
}

function calcCatchChance(wild, ballId, lead = null) {
  const sp = SPECIES_BY_ID.get(wild.speciesId);
  const ball = BAG_ITEMS[ballId];
  if (!sp || !ball) return 0;
  if (ballId === 'master_ball') return 1;
  const lvPenalty = Math.max(0.65, 1 - wild.level * 0.005);
  const berryBonus = wild.fedBerry ? 1.28 : 1;
  const weakBonus = wild.weakened ? 1.35 : 1;
  const leadBonus = lead && lead.level >= wild.level ? 1.15 : 1;
  const raw = sp.catchRate * ball.mult * berryBonus * weakBonus * leadBonus * lvPenalty;
  return Math.max(0.08, Math.min(0.98, raw));
}

function throwBall(state, wildId, ballId) {
  const idx = state.wildQueue.findIndex((w) => w.id === wildId);
  if (idx < 0) return { ok: false, error: '该野生宝可梦已经离开', errorEn: 'That wild Pokémon already left' };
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
      ivs: wild.ivs,
      shiny: wild.shiny,
      metSource: `wild:${wild.zoneId}`,
    });
    const dest = state.party.length < 6 ? 'party' : 'box';
    state[dest].push(owned);
    state.stats.totalCaught += 1;
    if (owned.shiny) state.stats.shinyCount += 1;
    markPokedex(state, sp.id, { caught: true, shiny: owned.shiny });
    const bonusCoins = sp.rarity === 'legendary' ? 300 : sp.rarity === 'epic' ? 140 : 60;
    state.coins += bonusCoins;
    const zone = ZONES.find((z) => z.id === (wild.zoneId || state.zoneId)) || ZONES[0];
    const catchExp = Math.round(calcBaseBattleExp(wild, sp, zone) * 0.6);
    awardPartyExp(state, catchExp, 0.4);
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

  // Broke out: Shiny never flees; normal only has small flee chance after 3 throws
  const fled = !wild.shiny && wild.throws >= 3 && Math.random() < 0.25;
  const shakes = fled ? 2 : (Math.random() < 0.5 ? 1 : 2);
  if (fled) {
    state.wildQueue.splice(idx, 1);
    const msg = `💨 ${sp.zh} 挣脱了${ball.zh}并逃进了草丛…`;
    const msgEn = `💨 ${sp.en} broke free from the ${ball.en} and fled…`;
    pushLog(state, 'catch', msg, msgEn);
    return {
      ok: true, caught: false, fled: true, chance,
      anim: { wildId: sp.id, wildShiny: Boolean(wild.shiny), wildZh: sp.zh, wildEn: sp.en, wildLevel: wild.level, ballId, shakes, caught: false, fled: true, chance },
      message: msg, messageEn: msgEn,
    };
  }
  const pct = Math.round(chance * 100);
  const msg = `😅 ${sp.zh} 从${ball.zh}里挣脱了！再丢一颗试试（当前捕获率 ${pct}%）`;
  const msgEn = `😅 ${sp.en} broke free from the ${ball.en}! Try again (${pct}% catch rate)`;
  return {
    ok: true, caught: false, fled: false, chance,
    anim: { wildId: sp.id, wildShiny: Boolean(wild.shiny), wildZh: sp.zh, wildEn: sp.en, wildLevel: wild.level, ballId, shakes, caught: false, fled: false, chance },
    message: msg, messageEn: msgEn,
  };
}

function feedBerry(state, wildId) {
  const wild = state.wildQueue.find((w) => w.id === wildId);
  if (!wild) return { ok: false, error: '目标不存在', errorEn: 'Wild Pokémon not found' };
  if (wild.fedBerry) return { ok: false, error: '已经喂过蔓莓果了', errorEn: 'Already fed a Razz Berry' };
  if ((state.bag.razz_berry || 0) <= 0) return { ok: false, error: '蔓莓果不足', errorEn: 'Out of Razz Berries' };
  state.bag.razz_berry -= 1;
  wild.fedBerry = true;
  const sp = SPECIES_BY_ID.get(wild.speciesId);
  return {
    ok: true,
    anim: { wildId: sp.id, wildShiny: Boolean(wild.shiny), wildZh: sp.zh, wildEn: sp.en },
    message: `🍓 喂了蔓莓果，${sp.zh} 变得温顺了（捕捉率 +28%）！`,
    messageEn: `🍓 Fed a Razz Berry! ${sp.en} calmed down (+28% catch rate)!`,
  };
}

function fleeWild(state, wildId) {
  const idx = state.wildQueue.findIndex((w) => w.id === wildId);
  if (idx >= 0) state.wildQueue.splice(idx, 1);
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
  // Upgrade movepool on evolution: keep learned TM moves, refresh starter moves (e.g., Magikarp Splash -> Gyarados Waterfall!)
  const oldMoves = ensurePokemonMoves(poke);
  const newDefaults = getDefaultMoves(newSp.id);
  const tmMoveIds = new Set(TM_LIST.map((t) => t.moveId));
  const keptTms = oldMoves.filter((m) => tmMoveIds.has(m) && !newDefaults.includes(m));
  poke.moves = [...keptTms, ...newDefaults].slice(0, 4);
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
  found.poke.level += 1;
  found.poke.exp = 0;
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

function setLeadPokemon(state, targetUid) {
  const idx = state.party.findIndex((p) => p.uid === targetUid);
  if (idx <= 0) return { ok: true };
  const [p] = state.party.splice(idx, 1);
  state.party.unshift(p);
  return { ok: true };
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
    const oldMv = getMove(moves[idx]);
    replacedZh = `（替换了 ${oldMv.zh}）`;
    replacedEn = ` (replaced ${oldMv.en})`;
    moves[idx] = tm.moveId;
  }
  const msg = `💿 ${poke.nickname || sp.zh} 学会了 ${mv.icon}${mv.zh}${replacedZh}！`;
  const msgEn = `💿 ${poke.nickname || sp.en} learned ${mv.icon}${mv.en}${replacedEn}!`;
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
  state.coins += 30;
  const sp = SPECIES_BY_ID.get(found.poke.speciesId);
  pushLog(state, 'system', `🍃 放生了 ${sp.zh}，对方留下了 30 金币作纪念`, `🍃 Released ${sp.en} — it left 30 Coins behind`);
  return { ok: true };
}

function enrichStateForClient(state) {
  const enrichPoke = (p) => {
    const sp = SPECIES_BY_ID.get(p.speciesId);
    const nat = NATURES.find((n) => n.id === p.nature) || NATURES[0];
    const moveIds = ensurePokemonMoves(p);
    return {
      ...p,
      species: sp,
      moves: moveIds,
      moveDetails: moveIds.map((id) => getMove(id)),
      natureZh: nat.zh,
      natureEn: nat.en,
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

  return {
    ...state,
    party: state.party.map(enrichPoke),
    box: state.box.map(enrichPoke),
    wildQueue: state.wildQueue.map((w) => {
      const sp = SPECIES_BY_ID.get(w.speciesId);
      const nat = NATURES.find((n) => n.id === w.nature) || NATURES[0];
      const lead = state.party[0] || null;
      const zone = ZONES.find((z) => z.id === (w.zoneId || state.zoneId)) || ZONES[0];
      const baseBattleExp = calcBaseBattleExp(w, sp, zone);
      const leadMoves = lead ? ensurePokemonMoves(lead) : [];
      const moveMatchups = lead
        ? leadMoves.map((mid) => {
            const ev = evaluateMoveScore(lead, w, mid);
            return {
              id: ev.move.id,
              zh: ev.move.zh,
              en: ev.move.en,
              type: ev.move.type,
              power: ev.move.power,
              icon: ev.move.icon,
              color: ev.move.color,
              falseSwipe: Boolean(ev.move.falseSwipe),
              eff: ev.eff,
              stab: ev.stab,
              favored: ev.favored,
              close: ev.close,
              alreadyTried: ev.alreadyTried,
            };
          })
        : [];
      return {
        ...w,
        species: sp,
        natureZh: nat.zh,
        natureEn: nat.en,
        perfectIvs: countPerfectIvs(w.ivs),
        leadLvBonus: Boolean(lead && lead.level >= w.level),
        battlePreview: evaluateBattleMatchup(lead, w),
        moveMatchups,
        koExpPreview: Math.round(baseBattleExp * (w.weakened ? 1.2 : 2.2)),
        chances: {
          poke_ball: Math.round(calcCatchChance(w, 'poke_ball', lead) * 100),
          great_ball: Math.round(calcCatchChance(w, 'great_ball', lead) * 100),
          ultra_ball: Math.round(calcCatchChance(w, 'ultra_ball', lead) * 100),
          master_ball: 100,
        },
      };
    }),
    daycareStatus: canBreedPair(pA, pB),
    hasFlameBody: state.party.some((p) => SPECIES_BY_ID.get(p.speciesId)?.ability?.flameBody),
    pokedexCount: Object.values(state.pokedex).filter((x) => x.caught > 0).length,
    totalSpecies: SPECIES_BY_ID.size,
  };
}

module.exports = {
  SAVE_DIR,
  SAVE_PATH,
  expToNext,
  createInitialSave,
  loadSave,
  saveState,
  processPromptTick,
  throwBall,
  feedBerry,
  fleeWild,
  battleWild,
  evaluateBattleMatchup,
  hatchEgg,
  evolvePokemon,
  useRareCandy,
  movePokemonContainer,
  setLeadPokemon,
  setDaycareSlot,
  buyItem,
  exchangeTm,
  teachTm,
  chooseStarter,
  releasePokemon,
  canBreedPair,
  enrichStateForClient,
};
