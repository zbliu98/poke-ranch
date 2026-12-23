// Auto-Adaptive Bilingual MCP App UI for Antigravity Side Pane (aux_pane) & Global Sidebar
// Detects hostContext.locale / navigator.language / saved state.lang, plus 1-click EN/中文 toggle.
import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import i18n from '../core/i18n.js';
import '../core/vfx-particles.js';
import '../core/sprite-anim.js';
import '../core/vendor/rot-lite.js';
import '../core/tileset-16bit.js';
import '../core/dungeon-gen.js';
import overworld from '../core/overworld-map.js';
import animStage from '../core/anim-stage.js';

const TYPES = {
  normal: { zh: '一般', en: 'Normal', color: '#9FA19F' }, fire: { zh: '火', en: 'Fire', color: '#E62829' },
  water: { zh: '水', en: 'Water', color: '#2980EF' }, electric: { zh: '电', en: 'Electric', color: '#FAC000' },
  grass: { zh: '草', en: 'Grass', color: '#3FA129' }, ice: { zh: '冰', en: 'Ice', color: '#3DCEF3' },
  fighting: { zh: '格斗', en: 'Fighting', color: '#FF8000' }, poison: { zh: '毒', en: 'Poison', color: '#9141CB' },
  ground: { zh: '地面', en: 'Ground', color: '#915121' }, flying: { zh: '飞行', en: 'Flying', color: '#81B9EF' },
  psychic: { zh: '超能', en: 'Psychic', color: '#EF4179' }, bug: { zh: '虫', en: 'Bug', color: '#91A119' },
  rock: { zh: '岩石', en: 'Rock', color: '#AFA981' }, ghost: { zh: '幽灵', en: 'Ghost', color: '#704170' },
  dragon: { zh: '龙', en: 'Dragon', color: '#5060E1' }, dark: { zh: '恶', en: 'Dark', color: '#624D4E' },
  steel: { zh: '钢', en: 'Steel', color: '#60A1B8' }, fairy: { zh: '妖精', en: 'Fairy', color: '#EF70EF' },
};

const appEl = document.getElementById('ranch-app');
const app = new App({ name: 'poke-ranch', version: '1.0.0' }, {});
const ASSET_BASE = 'https://raw.githubusercontent.com/zbliu98/poke-ranch/main/assets';
if (animStage?.preloadBattleBgs) animStage.preloadBattleBgs(ASSET_BASE);

let state = null;
let catalog = null;
let hostLocale = typeof navigator !== 'undefined' ? navigator.language : 'en';
let activeTab = 'wild';
let selectedMonUid = null;
let lastToast = '';
let flashTicker = false;
let modal = null;
let busy = false;
let confirmKoId = null;

function currentLang() {
  return i18n.resolveLang(state?.lang, hostLocale);
}
function isZh() { return currentLang() === 'zh'; }
function L(key, vars) { return i18n.t(currentLang(), key, vars); }
function spName(sp) { return isZh() ? sp.zh : (sp.en || sp.zh); }
function itemName(it) { return isZh() ? it.zh : (it.en || it.zh); }
function itemDesc(it) { return isZh() ? it.desc : (it.descEn || it.desc); }
function zoneName(z) { return isZh() ? z.zh : (z.en || z.zh); }
function zoneDesc(z) { return isZh() ? z.desc : (z.descEn || z.desc); }

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function genderBadge(g) {
  if (g === 'M') return '<span style="color:#2563eb;font-weight:800">♂</span>';
  if (g === 'F') return '<span style="color:#db2777;font-weight:800">♀</span>';
  return '<span style="color:#64748b">⚪</span>';
}
function typePill(t) {
  const info = TYPES[t] || { zh: t, en: t, color: '#666' };
  return `<span class="type-pill" style="background:${info.color}">${isZh() ? info.zh : info.en}</span>`;
}
function formatIvLine(ivs) {
  const labels = isZh()
    ? [['hp', 'HP'], ['atk', '攻'], ['def', '防'], ['spa', '特攻'], ['spd', '特防'], ['spe', '速']]
    : [['hp', 'HP'], ['atk', 'Atk'], ['def', 'Def'], ['spa', 'SpA'], ['spd', 'SpD'], ['spe', 'Spe']];
  return labels.map(([k, z]) => `${z}:${ivs[k] === 31 ? '★31' : ivs[k]}`).join('  ');
}
function logText(l) {
  if (!l) return L('waitToast');
  return isZh() ? l.text : (l.textEn || l.text);
}
function pickMsg(data) { return isZh() ? data.message : (data.messageEn || data.message); }
function pickErr(data) { return isZh() ? data.error : (data.errorEn || data.error); }

function triggerTicker(msg) {
  lastToast = msg;
  flashTicker = true;
  render();
  setTimeout(() => {
    flashTicker = false;
    const el = appEl.querySelector('.ticker');
    if (el) el.classList.remove('flash');
  }, 800);
}

function ingestPayload(sc, silent = false) {
  if (!sc || !sc.state) return;
  const prevPrompts = state?.stats?.totalPrompts;
  state = sc.state;
  if (sc.catalog) catalog = sc.catalog;
  if (sc.initialTab && !prevPrompts) activeTab = sc.initialTab;

  if (prevPrompts !== undefined && state.stats.totalPrompts > prevPrompts && state.logs?.[0]) {
    triggerTicker(logText(state.logs[0]));
    return;
  }
  if (!silent && !lastToast) lastToast = logText(state.logs?.[0]);
  render();
}

async function callAction(args, opts = {}) {
  if (busy) return;
  busy = true;
  try {
    const res = await app.callServerTool({ name: 'ranch_action', arguments: args });
    const data = res?.structuredContent;
    if (!data) return;
    if (data.state) state = data.state;
    if (data.catalog) catalog = data.catalog;

    if (!data.ok && (data.error || data.errorEn)) { triggerTicker(`⚠️ ${pickErr(data)}`); return data; }

    if (opts.inBattle) {
      if (data.message || data.messageEn) triggerTicker(pickMsg(data));
      render();
      return data;
    }

    if (args.type === 'battle_wild') {
      triggerTicker(pickMsg(data) || logText(state.logs?.[0]));
      render();
      return data;
    } else if (args.type === 'throw_ball') {
      if (data.anim) {
        animStage.playCatch(data.anim, { catalog, isZh: isZh() });
      } else if (data.caught && data.pokemon) {
        const sp = catalog.species.find((s) => s.id === data.pokemon.speciesId);
        const nm = spName(sp);
        modal = {
          title: L(data.pokemon.shiny ? 'caughtShinyTitle' : 'caughtTitle', { name: nm }),
          subtitle: `Lv.${data.pokemon.level} · ${L(data.dest === 'party' ? 'destParty' : 'destBox')} · +${data.bonusCoins} ${L('coinsUnit')}`,
          img: data.pokemon.shiny ? sp.artShiny : sp.art,
          details: formatIvLine(data.pokemon.ivs),
        };
      }
      triggerTicker(pickMsg(data) || logText(state.logs?.[0]));
    } else if (args.type === 'feed_berry') {
      if (data.anim) animStage.playBerry(data.anim, { catalog, isZh: isZh() });
      triggerTicker(pickMsg(data) || logText(state.logs?.[0]));
    } else if (args.type === 'hatch_egg' && data.pokemon) {
      animStage.playHatch({ pokemon: data.pokemon, dest: data.dest }, { catalog, isZh: isZh() });
      triggerTicker(pickMsg(data) || logText(state.logs?.[0]));
    } else if (args.type === 'evolve' && data.toId) {
      const newSp = catalog.species.find((s) => s.id === data.toId);
      animStage.playEvolve({
        fromId: data.fromId, toId: data.toId, shiny: data.pokemon.shiny,
        level: data.pokemon.level, bst: newSp?.bst, ivs: data.pokemon.ivs,
      }, { catalog, isZh: isZh() });
      triggerTicker(pickMsg(data) || logText(state.logs?.[0]));
    } else if (args.type === 'simulate_prompt' && data.summary) {
      triggerTicker(isZh() ? data.summary.summaryText : (data.summary.summaryTextEn || data.summary.summaryText));
    } else if (data.message || data.messageEn) {
      triggerTicker(pickMsg(data));
    }
    render();
    return data;
  } catch (err) {
    triggerTicker(`⚠️ ${err?.message || err}`);
    return { ok: false, error: err?.message || String(err) };
  } finally {
    busy = false;
  }
}

async function refreshState() {
  if (busy) return;
  try {
    const res = await app.callServerTool({ name: 'ranch_state', arguments: {} });
    if (res?.structuredContent) ingestPayload(res.structuredContent, true);
  } catch {}
}

function renderPasture() {
  const zone = catalog.zones.find((z) => z.id === state.zoneId) || catalog.zones[0];
  const mons = state.party.map((p) => {
    const sp = p.species;
    return `<div class="pas-mon ${p.shiny ? 'shiny-glow' : ''}" data-pas-uid="${p.uid}" title="${esc(spName(sp))} Lv.${p.level}">
      <span class="pas-emote"></span>
      <span class="pas-shadow"></span>
      <img src="${p.shiny ? sp.gifShiny : sp.gif}" onerror="this.onerror=null;this.src='${p.shiny ? sp.artShiny : sp.art}'" alt="${esc(spName(sp))}" />
      <span class="mini-lv">${p.shiny ? '<span style="color:#fde047">★</span> ' : ''}${esc(spName(sp))} Lv.${p.level}</span>
    </div>`;
  }).join('');
  const eggs = state.eggs.map((e) => `<div class="pasture-egg ${e.ready ? 'ready' : ''}" data-jump="daycare">
    <span>${e.ready ? '🐣' : '🥚'}</span>
    <span class="mini-lv">${e.ready ? L('hatchReadyTag') : `${e.steps}/${e.needSteps}`}</span>
  </div>`).join('');

  return `<div class="pasture pasture-roam-stage" id="pasture-stage" style="background-image:url('https://raw.githubusercontent.com/zbliu98/poke-ranch/main/assets/bg-pasture.jpg')">
    <div class="pasture-head" style="position:relative;z-index:20">
      <span class="zone-tag">${zone.icon} ${esc(zoneName(zone))} (Lv.${zone.minLv}–${zone.maxLv} · EXP ×${zone.expMult || 1})</span>
      <button class="refresh-pill" data-act="refresh">${L('refresh')}</button>
    </div>
    <canvas class="pas-fx-canvas" id="pas-fx-canvas"></canvas>
    <div class="pas-roam-layer">${mons}</div>
    ${eggs ? `<div class="pas-nest">${eggs}</div>` : ''}
  </div>`;
}

function renderStarterBanner() {
  if (state.starterPicked || state.stats.totalPrompts >= 3) return '';
  return `<div class="starter-banner">
    <div style="font-weight:800;font-size:13px">${L('chooseStarter')}</div>
    <div class="starter-grid">${catalog.starters.map((id) => {
      const sp = catalog.species.find((s) => s.id === id);
      return `<button class="starter-card" data-starter="${id}"><img src="${sp.art}" alt="${esc(spName(sp))}" /><b>${esc(spName(sp))}</b></button>`;
    }).join('')}</div>
  </div>`;
}

function renderHealBtn(extraClass = 'act-btn') {
  if (!state.partyNeedsHeal) return '';
  const pc = state.pokeCenter || { freeReady: true, cooldownLeft: 0, urgentCost: 40, canAffordUrgent: true };
  if (pc.freeReady) {
    return `<button class="${extraClass} heal-btn" data-act="heal-party">${L('healFreeBtn')}</button>`;
  }
  const cls = pc.canAffordUrgent ? 'heal-btn urgent' : 'heal-btn locked';
  const label = pc.canAffordUrgent
    ? L('healUrgentBtn', { cost: pc.urgentCost, n: pc.cooldownLeft })
    : L('healCooldownBtn', { cost: pc.urgentCost, n: pc.cooldownLeft });
  return `<button class="${extraClass} ${cls}" data-act="heal-party">${label}</button>`;
}

const SVG_SPOT_TUFT = `<svg class="spot-tuft-svg" viewBox="0 0 64 48" width="60" height="44">
  <path d="M8 46 Q4 24 14 9 Q19 24 20 46 Z" fill="#166534"/>
  <path d="M22 46 Q20 18 32 4 Q40 18 37 46 Z" fill="#15803d"/>
  <path d="M40 46 Q44 22 54 10 Q58 26 52 46 Z" fill="#166534"/>
  <path d="M16 46 Q17 28 25 16 Q28 30 28 46 Z" fill="#22c55e"/>
  <path d="M33 46 Q36 26 44 16 Q46 30 43 46 Z" fill="#4ade80"/>
</svg>`;

function renderWildTab() {
  const zone = catalog.zones.find((z) => z.id === state.zoneId) || catalog.zones[0];
  const lead = state.party[0];
  const leadFainted = Boolean(lead && (lead.hp ?? lead.maxHp ?? 1) <= 0);
  const leadHp = lead ? (lead.hp ?? lead.maxHp ?? 1) : 0;
  const leadMax = lead ? (lead.maxHp || 1) : 1;
  const leadHpPct = Math.max(0, Math.min(100, Math.round((leadHp / leadMax) * 100)));
  const leadHpCls = leadHpPct <= 25 ? 'hp-low' : leadHpPct <= 55 ? 'hp-mid' : '';

  const spotPills = state.wildQueue.slice().reverse().map((w, idx) => {
    const isLeg = w.species?.rarity === 'legendary';
    const cls = w.shiny ? 'shiny' : isLeg ? 'legendary' : '';
    const label = w.shiny ? L('grassShiny') : isLeg ? L('grassLegend') : `${L('grassRustle')} #${idx + 1}`;
    return `<span class="ow-spot-chip ${cls}">
      <button class="ow-spot-go" data-walk-wild="${w.id}">👣 ${label}${w.weakened ? ` (${L('grassWeakened')})` : ''}</button>
      <button class="ow-spot-x" data-flee="${w.id}" title="${L('dismissGrass')}">✕</button>
    </span>`;
  }).join('');

  const mapPickups = state.mapPickups || [];
  const dg = state.dungeon || { floor: 1, maxFloor: 1, seed: 104729, floorCredits: 0 };
  const pickupPills = mapPickups.map((pk) => {
    const cls = pk.kind === 'gold_ball' ? 'pickup-gold' : pk.kind === 'hidden_sparkle' ? 'pickup-sparkle' : 'pickup-ball';
    const label = pk.kind === 'gold_ball'
      ? (isZh() ? '💛 金色道具球' : '💛 Golden Ball')
      : pk.kind === 'hidden_sparkle'
        ? (isZh() ? '✨ 隐藏闪光' : '✨ Hidden Glint')
        : (isZh() ? '🔴 道具球' : '🔴 Item Ball');
    return `<span class="ow-spot-chip ${cls}">
      <button class="ow-spot-go" data-walk-pickup="${pk.id}">${label}</button>
    </span>`;
  }).join('');
  const stairsPill = dg.floorCredits > 0
    ? `<span class="ow-spot-chip pickup-stairs"><button class="ow-spot-go" data-walk-stairs="1">🪜 B${dg.floor + 1}F (×${dg.floorCredits})</button></span>`
    : `<span class="ow-spot-chip pickup-stairs-locked"><button class="ow-spot-go" data-walk-stairs="1">🔒 B${dg.floor + 1}F</button></span>`;
  const allPills = `${pickupPills}${spotPills}${stairsPill}`;
  const zoneSelectOpts = catalog.zones.map((z) => `<option value="${z.id}" ${z.id === state.zoneId ? 'selected' : ''}>${z.icon} ${esc(zoneName(z))} (Lv.${z.minLv}–${z.maxLv})</option>`).join('');
  const dungeonBar = `<div class="dg-toolbar">
    <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
      <span class="dg-floor-pill">🏛️ B${dg.floor}F</span>
      <select class="dg-zone-select" data-zone-select="1" title="${isZh() ? '切换探索地图' : 'Switch Map'}">${zoneSelectOpts}</select>
      <span class="dg-meta-tag">🌿${state.wildQueue.length} 🎁${mapPickups.length}</span>
    </div>
    <span class="dg-credit-pill ${dg.floorCredits > 0 ? 'ready' : 'empty'}">${dg.floorCredits > 0
      ? (isZh() ? `🔑 新层 ×${dg.floorCredits}` : `🔑 Floors ×${dg.floorCredits}`)
      : (isZh() ? '🔒 提问解锁下层' : '🔒 1 Prompt → Next')}</span>
  </div>`;

  const leadFooter = lead
    ? `<div class="grass-lead-bar">
        <div class="grass-lead-info">
          <img src="${lead.shiny ? lead.species.artShiny : lead.species.art}" alt="" />
          <div>
            <div style="font-weight:850;font-size:11.5px">${L('leadReady')}: ${esc(spName(lead.species))} Lv.${lead.level} ${leadFainted ? `<span class="rarity-tag fainted-tag">${L('faintedTag')}</span>` : ''}</div>
            <div class="mon-hp-mini" style="margin-top:2px;width:118px"><span>HP ${leadHp}/${leadMax}</span><div class="hp-track"><div class="hp-fill ${leadHpCls}" style="width:${leadHpPct}%"></div></div></div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
          ${leadFainted ? renderHealBtn('act-btn') : ''}
          <span class="grass-bag-mini">🔴${state.bag.poke_ball || 0} 🔵${state.bag.great_ball || 0} 🟡${state.bag.ultra_ball || 0} 🟣${state.bag.master_ball || 0} 🍓${state.bag.razz_berry || 0}</span>
        </div>
      </div>`
    : '';

  let html = `<div class="section-card">
    <div class="sec-title">
      <span>🏛️ ${isZh() ? '宝可梦不可思议迷宫（每发 1 问句解锁新一层）' : 'Pokémon Mystery Dungeon (1 Prompt = 1 Floor)'}</span>
      <span class="rarity-tag">${isZh() ? `最深 B${dg.maxFloor || dg.floor}F` : `Best B${dg.maxFloor || dg.floor}F`}</span>
    </div>
    ${dungeonBar}
    <div class="ow-map-wrap">
      <canvas id="ow-grass-canvas" class="ow-canvas"></canvas>
    </div>
    <div class="ow-controls-bar">
      <div class="ow-dpad" aria-label="D-pad">
        <button class="dpad-btn up" data-dpad="0,-1">▲</button>
        <button class="dpad-btn left" data-dpad="-1,0">◀</button>
        <button class="dpad-btn down" data-dpad="0,1">▼</button>
        <button class="dpad-btn right" data-dpad="1,0">▶</button>
      </div>
      <div class="ow-controls-right">
        <div class="ow-hint-line">${isZh() ? '🎮 <b>WASD/方向键</b> 或 <b>点击房间/道具/楼梯</b> 探索！' : '🎮 <b>WASD/Arrows</b> or <b>click rooms, items & stairs</b>!'}</div>
        ${allPills ? `<div class="ow-spot-pills">${allPills}</div>` : ''}
      </div>
    </div>
    ${leadFooter}
  </div>`;
  html += `<div class="section-card"><div class="sec-title"><span>${L('zoneTitle')}</span></div><div class="zone-grid">${catalog.zones.map((z) => `<button class="zone-btn" data-zone="${z.id}" aria-pressed="${z.id === state.zoneId}"><div><b>${z.icon} ${esc(zoneName(z))}</b> <span style="font-size:11px;opacity:.75">Lv.${z.minLv}–${z.maxLv}</span> <span class="rarity-tag" style="background:#fef3c7;color:#92400e">EXP ×${z.expMult || 1}</span></div><small>${esc(zoneDesc(z))}</small></button>`).join('')}</div></div>`;
  html += `<div class="section-card"><div class="sec-title"><span>${L('logTitle')}</span></div><div class="log-list">${state.logs.slice(0, 8).map((l) => `<div class="log-item">${esc(logText(l))}</div>`).join('')}</div></div>`;
  return html;
}

function renderDsPartySlot(p, isLead, isSelected) {
  if (!p) {
    return `<div class="ds-slot is-empty"><span class="ds-empty-ball"></span><span class="ds-empty-lbl">${isZh() ? '空位' : 'EMPTY'}</span></div>`;
  }
  const sp = p.species;
  const curHp = p.hp ?? p.maxHp ?? 1;
  const maxHp = p.maxHp || 1;
  const hpPct = Math.max(0, Math.min(100, Math.round((curHp / maxHp) * 100)));
  const hpCls = hpPct <= 25 ? 'hp-low' : hpPct <= 55 ? 'hp-mid' : '';
  const expPct = p.level >= 100 ? 100 : Math.min(100, Math.round((p.exp / p.expNext) * 100));
  const fainted = curHp <= 0;
  const readyEvo = (p.evos || []).some((e) => e.ready);
  return `<button class="ds-slot ${isLead ? 'is-lead' : ''} ${fainted ? 'is-fainted' : ''} ${isSelected ? 'is-selected' : ''}" data-select-mon="${p.uid}">
    ${isSelected ? '<span class="ds-cursor-tri">▶</span>' : ''}
    <div class="ds-slot-ico"><img src="${p.shiny ? sp.gifShiny : sp.gif}" onerror="this.onerror=null;this.src='${p.shiny ? sp.artShiny : sp.art}'" alt="${esc(spName(sp))}" /></div>
    <div class="ds-slot-body">
      <div class="ds-slot-top">
        <span class="ds-slot-name">${p.shiny ? '<span class="ds-star">★</span>' : ''}${esc(spName(sp))} ${genderBadge(p.gender)}</span>
        <span class="ds-slot-lv"><small>Lv.</small>${p.level}</span>
      </div>
      <div class="ds-hp-bar">
        <span class="pk-hp-tag">HP</span>
        <div class="pk-hp-track"><div class="pk-hp-fill ${hpCls}" style="width:${hpPct}%"></div></div>
      </div>
      <div class="ds-slot-foot">
        <span class="ds-slot-tags">
          ${isLead ? `<span class="ds-mini-tag lead">${L('leadBadge')}</span>` : ''}
          ${fainted ? `<span class="ds-mini-tag fnt">${L('faintedTag')}</span>` : ''}
          ${p.status ? `<span class="pk-status-pill" style="background:${p.status === 'BRN' ? '#ea580c' : p.status === 'PAR' ? '#ca8a04' : '#9333ea'}">${p.status}</span>` : ''}
          ${readyEvo ? `<span class="ds-mini-tag evo">EVO!</span>` : ''}
        </span>
        <span class="ds-hp-digits">${curHp}/${maxHp}</span>
      </div>
      <div class="ds-exp-mini"><i style="width:${expPct}%"></i></div>
    </div>
  </button>`;
}

function renderDsSummaryPanel(p, inParty, isLead) {
  if (!p) return '';
  const sp = p.species;
  const curHp = p.hp ?? p.maxHp ?? 1;
  const maxHp = p.maxHp || 1;
  const expPct = p.level >= 100 ? 100 : Math.min(100, Math.round((p.exp / p.expNext) * 100));
  const fainted = curHp <= 0;
  const readyEvos = (p.evos || []).filter((e) => e.ready);
  const nextEvoHint = !readyEvos.length && p.evos?.[0] ? (isZh() ? p.evos[0].label : (p.evos[0].labelEn || p.evos[0].label)) : '';
  const ivRows = (isZh()
    ? [['hp', 'HP'], ['atk', '物攻'], ['def', '物防'], ['spa', '特攻'], ['spd', '特防'], ['spe', '速度']]
    : [['hp', 'HP'], ['atk', 'Atk'], ['def', 'Def'], ['spa', 'SpA'], ['spd', 'SpD'], ['spe', 'Spe']]
  ).map(([k, lbl]) => {
    const v = p.ivs?.[k] ?? 0;
    const pct = Math.round((v / 31) * 100);
    return `<div class="ds-iv-row"><span class="ds-iv-k">${lbl}</span><div class="ds-iv-track"><i class="${v === 31 ? 'max' : ''}" style="width:${pct}%"></i></div><span class="ds-iv-v ${v === 31 ? 'max' : ''}">${v === 31 ? '★31' : v}</span></div>`;
  }).join('');
  const moveCarts = (p.moveDetails || []).map((m) => {
    const tInfo = TYPES[m.type] || { zh: m.type, en: m.type, color: '#64748b' };
    const pwrTxt = m.cat === 'status' ? (isZh() ? '变化' : 'STAT') : m.power;
    return `<div class="ds-move-cart" style="--mv-c:${tInfo.color}">
      <span class="ds-mv-name">${esc(isZh() ? m.zh : m.en)}</span>
      <span class="ds-mv-meta"><span class="ds-mv-type" style="background:${tInfo.color}">${isZh() ? tInfo.zh : tInfo.en}</span><b>${pwrTxt}</b></span>
    </div>`;
  }).join('');
  const heldCatalog = Object.values(catalog.items || {}).filter((it) => it.cat === 'held');
  const heldOpts = heldCatalog
    .filter((it) => it.id === p.heldItem || (state.bag[it.id] || 0) > 0)
    .map((it) => {
      const cnt = state.bag[it.id] || 0;
      const suffix = it.id === p.heldItem ? (isZh() ? ' (已携带)' : ' (Equipped)') : ` ×${cnt}`;
      return `<option value="${it.id}" ${p.heldItem === it.id ? 'selected' : ''}>${it.icon} ${esc(isZh() ? it.zh : it.en)}${suffix}</option>`;
    }).join('');
  const heldRowHtml = `<div class="ds-held-row">
    <span class="ds-held-lbl">🎒 ${isZh() ? '携带道具' : 'HELD'}</span>
    <select class="ds-held-select" data-equip-mon="${p.uid}">
      <option value="">${isZh() ? '— 无（商店可购）—' : '— None (Shop) —'}</option>
      ${heldOpts}
    </select>
  </div>`;

  return `<div class="ds-summary-panel">
    <div class="ds-sum-left">
      <div class="ds-sum-hero">
        <div class="ds-sum-art ${p.shiny ? 'shiny' : ''}"><img src="${p.shiny ? sp.artShiny : sp.art}" alt="${esc(spName(sp))}" /></div>
        <div class="ds-sum-id">
          <div class="ds-sum-title">${p.shiny ? '<span class="ds-star">★</span> ' : ''}${esc(spName(sp))} ${genderBadge(p.gender)} <span class="ds-sum-lv">Lv.${p.level}</span></div>
          <div class="ds-sum-badges">${sp.types.map(typePill).join('')}<span class="ds-meta-chip">${esc(isZh() ? p.natureZh : (p.natureEn || p.natureZh))}</span><span class="ds-meta-chip">${esc(isZh() ? sp.ability.zh : (sp.ability.en || sp.ability.zh))}</span></div>
          <div class="ds-sum-exp"><span>EXP ${p.exp}/${p.expNext}</span><div class="ds-exp-mini lg"><i style="width:${expPct}%"></i></div></div>
          ${nextEvoHint ? `<div class="ds-evo-hint">${L('evoCond')} ${esc(nextEvoHint)}</div>` : ''}
        </div>
      </div>
      <div class="ds-sum-moves">${moveCarts}</div>
      ${heldRowHtml}
    </div>
    <div class="ds-sum-right">
      <div class="ds-iv-box">
        <div class="ds-iv-head"><span>${isZh() ? '个体值 IV' : 'IV STATS'}</span><b>${p.perfectIvs}V · ${p.ivTotal}/186</b></div>
        <div class="ds-iv-grid">${ivRows}</div>
      </div>
      <div class="ds-cmd-actions">
        ${inParty && !isLead ? `<button class="ds-cmd-btn blue" data-lead="${p.uid}">${L('setLead')}</button>` : ''}
        ${fainted && (state.bag.revive || 0) > 0 ? `<button class="ds-cmd-btn gold" data-med="${p.uid}" data-item="revive">${L('useReviveBtn')}(${state.bag.revive})</button>` : ''}
        ${!fainted && (curHp < maxHp || p.status) && (state.bag.potion || 0) > 0 ? `<button class="ds-cmd-btn green" data-med="${p.uid}" data-item="potion">${L('usePotionBtn')}(${state.bag.potion})</button>` : ''}
        ${!fainted && (curHp < maxHp || p.status) && (state.bag.full_restore || 0) > 0 ? `<button class="ds-cmd-btn gold" data-med="${p.uid}" data-item="full_restore">${L('useFullRestoreBtn')}(${state.bag.full_restore})</button>` : ''}
        ${readyEvos.map((e) => `<button class="ds-cmd-btn evo" data-evolve="${p.uid}" data-to="${e.to}">★ ${L('evoBtn')}${esc(isZh() ? e.toZh : (e.toEn || e.toZh))}</button>`).join('')}
        ${(state.bag.rare_candy || 0) > 0 && p.level < 100 ? `<button class="ds-cmd-btn teal" data-candy="${p.uid}">${L('candyBtn')}(${state.bag.rare_candy})</button>` : ''}
        <button class="ds-cmd-btn purple" data-open-tm="${p.uid}">${L('tmBtn')}</button>
        ${inParty && state.party.length > 1 ? `<button class="ds-cmd-btn slate" data-move="${p.uid}" data-to="box">${L('toBox')}</button>` : ''}
        ${!inParty ? `<button class="ds-cmd-btn green" data-move="${p.uid}" data-to="party">${L('toParty')}</button>` : ''}
        ${!inParty ? `<button class="ds-cmd-btn red" data-release="${p.uid}">${L('release')}</button>` : ''}
      </div>
    </div>
  </div>`;
}

function renderPartyTab() {
  const allOwned = [...state.party, ...state.box];
  if (!selectedMonUid || !allOwned.some((m) => m.uid === selectedMonUid)) {
    selectedMonUid = state.party[0]?.uid || state.box[0]?.uid || null;
  }
  const selInPartyIdx = state.party.findIndex((m) => m.uid === selectedMonUid);
  const selMon = selInPartyIdx >= 0 ? state.party[selInPartyIdx] : state.box.find((m) => m.uid === selectedMonUid);
  const slotsHtml = Array.from({ length: 6 }, (_, i) => renderDsPartySlot(state.party[i] || null, i === 0, state.party[i]?.uid === selectedMonUid)).join('');
  const pcCells = state.box.map((p) => {
    const sp = p.species;
    const isSel = p.uid === selectedMonUid;
    return `<button class="ds-pc-cell ${isSel ? 'is-selected' : ''}" data-select-mon="${p.uid}" title="${esc(spName(sp))} Lv.${p.level}">
      ${p.shiny ? '<span class="ds-pc-star">★</span>' : ''}
      <img src="${p.shiny ? sp.gifShiny : sp.gif}" onerror="this.onerror=null;this.src='${p.shiny ? sp.artShiny : sp.art}'" alt="${esc(spName(sp))}" />
      <span class="ds-pc-lv">Lv.${p.level}</span>
    </button>`;
  }).join('');

  return `<div class="ds-party-shell">
    <div class="ds-party-topbar">
      <div class="ds-party-title"><span class="ds-ball-dot"></span><span>${L('partyTitle')} (${state.party.length}/6)</span></div>
      <div class="ds-party-tools">
        ${renderHealBtn('ds-heal-pill')}
        <span class="ds-candy-pill">${isZh() ? '糖果' : 'Candy'} ×${state.bag.rare_candy || 0}</span>
      </div>
    </div>
    <div class="ds-party-grid">${slotsHtml}</div>
    ${renderDsSummaryPanel(selMon, selInPartyIdx >= 0, selInPartyIdx === 0)}
  </div>
  <div class="ds-pc-shell">
    <div class="ds-pc-head">
      <span>💻 ${L('boxTitle')} (${state.box.length})</span>
      <span class="ds-pc-sub">${isZh() ? '点击查看或取出' : 'Click to inspect/withdraw'}</span>
    </div>
    ${state.box.length ? `<div class="ds-pc-grid">${pcCells}</div>` : `<div class="ds-pc-empty">${L('boxEmpty')}</div>`}
  </div>`;
}

function renderDaycareTab() {
  const allOwned = [...state.party, ...state.box];
  const renderSlot = (slotIdx, label) => {
    const uidVal = state.daycare.slots[slotIdx] || '';
    const chosen = allOwned.find((p) => p.uid === uidVal);
    const sp = chosen?.species;
    return `<div class="daycare-slot"><div style="font-size:11.5px;font-weight:800">${label}</div>${
      chosen ? `<img src="${chosen.shiny ? sp.artShiny : sp.art}" style="width:58px;height:58px;object-fit:contain;margin:4px auto" /><div style="font-size:11.5px;font-weight:750">${esc(spName(sp))} ${genderBadge(chosen.gender)} · ${chosen.perfectIvs}V</div>` : `<div style="padding:14px 0;opacity:.6;font-size:11.5px">${L('emptySlot')}</div>`
    }<select data-daycare-slot="${slotIdx}"><option value="">${L('noneOpt')}</option>${allOwned.map((p) => {
      const gStr = p.gender === 'M' ? '♂' : p.gender === 'F' ? '♀' : L('genderNone');
      return `<option value="${p.uid}" ${uidVal === p.uid ? 'selected' : ''}>${esc(spName(p.species))} ${gStr} Lv.${p.level} (${p.perfectIvs}V·${esc(isZh() ? p.natureZh : (p.natureEn || p.natureZh))})</option>`;
    }).join('')}</select></div>`;
  };
  const st = state.daycareStatus;
  const stText = st.ok ? (isZh() ? st.note : (st.noteEn || st.note)) : (isZh() ? st.reason : (st.reasonEn || st.reason));
  return `<div class="section-card">
    <div class="sec-title"><span>${L('daycareTitle')}</span><span style="font-size:11px;color:#0e5f4b">${state.hasFlameBody ? L('flameBodyOn') : L('flameBodyTip')}</span></div>
    <div class="daycare-pair">${renderSlot(0, L('parentA'))}<div style="text-align:center;font-size:18px">💞</div>${renderSlot(1, L('parentB'))}</div>
    <div class="daycare-status ${st.ok ? '' : 'warn'}">${st.ok ? `✅ ${esc(stText)} (${L('breedProgress')} ${state.daycare.breedProgress}/4)` : `ℹ️ ${esc(stText)}`}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
      <button class="act-btn ${state.daycare.useDestinyKnot ? 'gold' : 'ghost'}" data-toggle-breed="destiny_knot" ${(state.bag.destiny_knot || 0) <= 0 ? 'disabled' : ''}>${L('knotLabel')}${(state.bag.destiny_knot || 0) <= 0 ? L('notOwned') : state.daycare.useDestinyKnot ? L('enabled') : L('disabled')}</button>
      <button class="act-btn ${state.daycare.useEverstone ? 'gold' : 'ghost'}" data-toggle-breed="everstone" ${(state.bag.everstone || 0) <= 0 ? 'disabled' : ''}>${L('everstoneLabel')}${(state.bag.everstone || 0) <= 0 ? L('notOwned') : state.daycare.useEverstone ? L('enabled') : L('disabled')}</button>
    </div>
  </div>
  <div class="section-card"><div class="sec-title"><span>${L('eggBoxTitle')} (${state.eggs.length}/4)</span></div>${
    state.eggs.length === 0 ? `<div class="empty-box">${L('eggEmpty')}</div>` : state.eggs.map((e) => {
      const pct = Math.min(100, Math.round((e.steps / e.needSteps) * 100));
      const bName = isZh() ? e.babyZh : (e.babyEn || catalog.species.find((s) => s.id === e.babyId)?.en || e.babyZh);
      return `<div class="egg-card ${e.ready ? 'ready' : ''}"><div style="font-size:28px">${e.ready ? '🐣' : '🥚'}</div><div style="flex:1"><div style="font-weight:800;font-size:13px">${esc(bName)}${L('eggOf')} <span class="rarity-tag">${L('inheritedIvs', { n: e.inheritedCount })}</span></div><div class="exp-bar"><i style="width:${pct}%"></i></div><div style="font-size:11px;opacity:.8;margin-top:2px">${L('eggSteps')} ${e.steps}/${e.needSteps}${e.ready ? L('eggReadyHint') : ''}</div></div>${e.ready ? `<button class="act-btn gold" data-hatch="${e.id}">${L('hatchBtn')}</button>` : `<span class="rarity-tag">${L('hatching')}</span>`}</div>`;
    }).join('')
  }</div>`;
}

function renderShopTab() {
  const candies = state.bag.rare_candy || 0;
  const tms = catalog.tms || [];
  const movesMap = catalog.moves || {};
  return `<div class="section-card"><div class="sec-title"><span>${L('shopTitle')}</span><span style="color:#92400e">🪙 ${state.coins}</span></div><div class="shop-grid">${Object.values(catalog.items).map((it) => {
    const owned = state.bag[it.id] || 0;
    const boughtCharm = it.id === 'shiny_charm' && owned > 0;
    return `<div class="shop-item"><div class="shop-item-head"><span>${it.icon} ${esc(itemName(it))}</span><span class="rarity-tag">${L('owned')} ${owned}</span></div><small>${esc(itemDesc(it))}</small><button class="act-btn ${boughtCharm ? 'ghost' : 'gold'}" data-buy="${it.id}" ${boughtCharm || state.coins < it.price ? 'disabled' : ''}>${boughtCharm ? L('activeCharm') : `🪙 ${it.price} ${L('buy')}`}</button></div>`;
  }).join('')}</div></div>
  <div class="section-card"><div class="sec-title"><span>${L('tmShopTitle')} <small style="font-size:10.5px;opacity:.75">${isZh() ? '(一次性 · 迷宫可捡)' : '(Single-use · Lootable)'}</small></span><span style="color:#0f5d4e">🪙 ${state.coins} · ${L('candyNow')} ${candies}</span></div><div class="shop-grid">${tms.map((tm) => {
    const mv = movesMap[tm.moveId] || { zh: tm.moveId, en: tm.moveId, icon: '💿', type: 'normal', power: 60 };
    const owned = state.bag[tm.id] || 0;
    const partyCan = state.party.filter((p) => tm.learners.includes(p.speciesId)).length;
    const coinPrice = tm.price || 750;
    return `<div class="shop-item"><div class="shop-item-head"><span>${tm.code} ${mv.icon}${esc(isZh() ? mv.zh : mv.en)}</span><span class="rarity-tag">${L('owned')} ${owned}</span></div><div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;margin:2px 0">${typePill(mv.type)}<span class="rarity-tag">${mv.cat === 'status' ? (isZh() ? '变化' : 'STAT') : `${isZh() ? '威力' : 'BP'} ${mv.power}`}</span><span class="rarity-tag" style="background:#e0f2fe;color:#075985">${L('tmPartyCan', { n: partyCan })}</span></div><small>${esc(isZh() ? tm.desc : tm.descEn)}</small><div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:2px"><button class="act-btn gold" data-buy-tm="${tm.id}" ${state.coins < coinPrice ? 'disabled' : ''}>🪙 ${coinPrice}</button><button class="act-btn ghost" data-exchange-tm="${tm.id}" ${candies < tm.candyCost ? 'disabled' : ''}>🍬 ×${tm.candyCost}</button></div></div>`;
  }).join('')}</div></div>`;
}

function renderDexTab() {
  return `<div class="section-card"><div class="sec-title"><span>${L('dexTitle', { c: state.pokedexCount, t: state.totalSpecies })}</span><span>${L('shinyCount')} ${state.stats.shinyCount}</span></div><div class="dex-grid">${catalog.species.map((sp) => {
    const entry = state.pokedex[sp.id];
    const caught = entry && entry.caught > 0;
    const seen = entry && entry.seen > 0;
    const hasShiny = entry && entry.shiny > 0;
    return `<div class="dex-cell ${caught ? 'caught' : ''} ${!seen ? 'unseen' : ''}"><img src="${hasShiny ? sp.artShiny : sp.art}" alt="${esc(spName(sp))}" /><div style="font-weight:750">${seen ? esc(spName(sp)) : '???'}</div><div style="font-size:10px;opacity:.75">#${sp.id} ${hasShiny ? '✨' : caught ? '●' : ''}</div></div>`;
  }).join('')}</div></div>`;
}

function renderModal() {
  if (!modal && Array.isArray(state?.pendingLearns) && state.pendingLearns.length > 0 && !document.querySelector('.anim-backdrop')) {
    const req = state.pendingLearns[0];
    const sp = req.species;
    const mv = req.move;
    const pwrTxt = mv.cat === 'status' ? (isZh() ? '变化' : 'STATUS') : `${isZh() ? '威力' : 'PWR'} ${mv.power}`;
    return `<div class="modal-backdrop"><div class="modal-box" style="max-width:410px;text-align:left">
      <div style="display:flex;align-items:center;gap:9px;margin-bottom:9px">
        <img src="${req.shiny ? sp.artShiny : sp.art}" style="width:56px;height:56px;object-fit:contain;margin:0" alt="" />
        <div>
          <h2 style="margin:0 0 3px;font-size:15.5px">${isZh() ? `${esc(req.pokemonZh)} 升到 Lv.${req.level}！` : `${esc(req.pokemonEn)} reached Lv.${req.level}!`}</h2>
          <div style="font-size:12px;opacity:.9">${isZh() ? `想要学习新招式：` : `Wants to learn:`} <b>${esc(isZh() ? mv.zh : mv.en)}</b> ${typePill(mv.type)} <span class="rarity-tag">${pwrTxt}</span></div>
        </div>
      </div>
      <div style="font-size:11px;opacity:.8;margin-bottom:5px">${isZh() ? '请选择要替换的招式（或放弃学习）：' : 'Pick a move to forget, or skip:'}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:9px">${(req.currentMoves || []).map((cm, i) => {
        const cp = cm.cat === 'status' ? (isZh() ? '变化' : 'STAT') : cm.power;
        return `<button class="tm-slot-btn" data-resolve-learn="${req.id}" data-learn-slot="${i}">${i + 1}. ${esc(isZh() ? cm.zh : cm.en)} <span style="opacity:.7">(${cp})</span></button>`;
      }).join('')}</div>
      <button class="act-btn ghost" style="width:100%" data-resolve-learn="${req.id}" data-learn-slot="-1">${isZh() ? `放弃学习 ${mv.zh}` : `Don't learn ${mv.en}`}</button>
    </div></div>`;
  }
  if (!modal) return '';
  if (modal.kind === 'teach_tm') {
    const allOwned = [...state.party, ...state.box];
    const poke = allOwned.find((p) => p.uid === modal.uid);
    if (!poke) { modal = null; return ''; }
    const sp = poke.species;
    const moves = poke.moveDetails || [];
    const slotIdx = Math.min(modal.slotIndex || 0, Math.max(0, moves.length - 1));
    const ownedTms = (catalog.tms || []).filter((tm) => (state.bag[tm.id] || 0) > 0)
      .sort((a, b) => Number(b.learners.includes(poke.speciesId)) - Number(a.learners.includes(poke.speciesId)));
    const movesMap = catalog.moves || {};
    return `<div class="modal-backdrop" data-close-modal="1"><div class="modal-box" style="max-width:420px;text-align:left">
      <h2 style="margin:0 0 8px;font-size:16px;text-align:center">${L('tmModalTitle', { name: esc(spName(sp)) })}</h2>
      <div style="font-size:11px;opacity:.8;margin-bottom:5px">${L('tmChooseSlot')}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px">${moves.map((m, i) => `<button class="tm-slot-btn" data-tm-slot="${i}" aria-pressed="${i === slotIdx}">${i + 1}. ${m.icon} ${esc(isZh() ? m.zh : m.en)} (${m.power})</button>`).join('')}</div>
      <div style="max-height:210px;overflow-y:auto;display:grid;gap:6px;margin-bottom:10px">${
        ownedTms.length === 0
          ? `<div class="empty-box" style="padding:12px">${L('tmNoOwned')}</div>`
          : ownedTms.map((tm) => {
              const mv = movesMap[tm.moveId] || { zh: tm.moveId, en: tm.moveId, icon: '💿', type: 'normal', power: 60 };
              const compat = tm.learners.includes(poke.speciesId);
              const known = (poke.moves || []).includes(tm.moveId);
              return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:10px;border:1px solid #d2dac7;background:${compat ? '#f4faf5' : '#f8f8f5'}">
                <div style="min-width:0">
                  <div style="font-size:12px;font-weight:800">${tm.code} ${mv.icon}${esc(isZh() ? mv.zh : mv.en)} <span class="rarity-tag">×${state.bag[tm.id]}</span></div>
                  <div style="font-size:10px;color:${compat ? '#0f766e' : '#b91c1c'};margin-top:2px">${known ? L('tmAlreadyKnows') : compat ? L('tmCompatYes') : L('tmCompatNo')} · ${isZh() ? '威力' : 'BP'} ${mv.power}</div>
                </div>
                <button class="act-btn ${compat && !known ? 'gold' : 'ghost'}" data-do-teach="${tm.id}" ${!compat || known ? 'disabled' : ''}>${L('tmTeachBtn')}</button>
              </div>`;
            }).join('')
      }</div>
      <button class="act-btn ghost" style="width:100%" data-close-modal="1">${L('tmClose')}</button>
    </div></div>`;
  }
  if (modal.kind === 'stairs') {
    const dg = state.dungeon || { floor: modal.floor || 1, floorCredits: 0 };
    const credits = dg.floorCredits || 0;
    const wildCnt = state.wildQueue.length;
    const pickCnt = (state.mapPickups || []).length;
    const nextFloor = (dg.floor || 1) + 1;
    const remainText = (wildCnt > 0 || pickCnt > 0)
      ? (isZh()
        ? `本层还有 <b>${wildCnt} 只野生宝可梦</b> · <b>${pickCnt} 个道具</b> 未探索`
        : `${wildCnt} wild Pokémon & ${pickCnt} pickup(s) still unexplored on this floor`)
      : (isZh() ? '本层宝物与野生宝可梦已全部探索完毕！' : 'This floor has been fully explored!');
    return `<div class="modal-backdrop" data-close-modal="1"><div class="modal-box" style="max-width:370px">
      <h2 style="margin:0 0 6px;font-size:16.5px">🪜 ${isZh() ? `通往 B${nextFloor}F 的楼梯` : `Stairs to B${nextFloor}F`}</h2>
      <p style="margin:0 0 10px;font-size:12px;opacity:.88;line-height:1.5">${remainText}</p>
      ${credits <= 0 ? `<div style="font-size:11.5px;color:#9a3412;background:#fef3c7;border:1px solid #fcd34d;border-radius:8px;padding:6px 9px;margin-bottom:9px">🔒 ${isZh() ? `当前可探索新层为 0，再发 1 次提问即可解锁 B${nextFloor}F` : `0 floor credits left — send 1 prompt to unlock B${nextFloor}F`}</div>` : ''}
      <div style="display:grid;gap:7px">
        ${credits > 0
          ? `<button class="act-btn gold" style="width:100%" data-confirm-descend="1">🪜 ${isZh() ? `前往下一层 B${nextFloor}F (余 ${credits} 层)` : `Descend to B${nextFloor}F (${credits} left)`}</button>`
          : `<button class="act-btn gold" style="width:100%" data-unlock-stairs="1">✏️ ${isZh() ? '模拟提问 +1 立刻解锁下层' : 'Simulate Prompt +1 to Unlock'}</button>`}
        <button class="act-btn ghost" style="width:100%" data-close-modal="1">🧭 ${isZh() ? '继续探索本层' : 'Keep Exploring This Floor'}</button>
      </div>
    </div></div>`;
  }
  if (modal.kind === 'sponsor') {
    return `<div class="modal-backdrop" data-close-modal="1"><div class="modal-box" style="max-width:380px">
      <h2 style="margin:0 0 6px;font-size:17px">${L('sponsorTitle')}</h2>
      <p style="margin:0 0 10px;font-size:12px;opacity:.85;line-height:1.5">${L('sponsorDesc')}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
        <div style="background:#f3faf5;border:1.5px solid #bfe6cb;border-radius:10px;padding:6px">
          <img src="https://raw.githubusercontent.com/zbliu98/poke-ranch/main/assets/sponsor-wechat.jpg" alt="WeChat Pay" style="width:100%;height:auto;border-radius:7px;margin:0 0 3px" />
          <div style="font-size:11px;font-weight:800;color:#07c160">${isZh() ? '微信支付' : 'WeChat Pay'}</div>
        </div>
        <div style="background:#f2f7ff;border:1.5px solid #bdd7ff;border-radius:10px;padding:6px">
          <img src="https://raw.githubusercontent.com/zbliu98/poke-ranch/main/assets/sponsor-alipay.jpg" alt="Alipay" style="width:100%;height:auto;border-radius:7px;margin:0 0 3px" />
          <div style="font-size:11px;font-weight:800;color:#1677ff">${isZh() ? '支付宝' : 'Alipay'}</div>
        </div>
      </div>
      <div style="display:grid;gap:7px;margin-bottom:8px">
        <button class="act-btn" style="width:100%;background:linear-gradient(180deg,#f43f5e,#be123c);color:#fff;border-color:#881337" data-open-url="https://github.com/sponsors/zbliu98">💖 ${isZh() ? 'GitHub Sponsors 赞助支持' : 'Sponsor on GitHub'}</button>
        <button class="act-btn gold" style="width:100%" data-open-url="https://github.com/zbliu98/poke-ranch">${L('sponsorStar')}</button>
      </div>
      <button class="act-btn ghost" style="width:100%" data-close-modal="1">${L('sponsorClose')}</button>
    </div></div>`;
  }
  return `<div class="modal-backdrop" data-close-modal="1"><div class="modal-box"><h2 style="margin:0 0 4px;font-size:17px">${esc(modal.title)}</h2><div style="font-size:12px;opacity:.8">${esc(modal.subtitle)}</div><img src="${modal.img}" alt="" /><div style="font-size:11.5px;background:rgba(0,0,0,.05);border-radius:9px;padding:7px;margin-bottom:11px">${esc(modal.details)}</div><button class="act-btn gold" style="width:100%" data-close-modal="1">${L('modalClose')}</button></div></div>`;
}

function render() {
  if (!state || !catalog) {
    appEl.innerHTML = `<div class="shell"><div class="empty-box">${L('connecting')}</div></div>`;
    return;
  }
  const readyEggCount = state.eggs.filter((e) => e.ready).length;
  const readyEvoCount = state.party.filter((p) => (p.evos || []).some((e) => e.ready)).length;
  let body = activeTab === 'wild' ? renderWildTab() : activeTab === 'party' ? renderPartyTab() : activeTab === 'daycare' ? renderDaycareTab() : activeTab === 'shop' ? renderShopTab() : renderDexTab();

  appEl.innerHTML = `<div class="shell">
    <header class="top-bar">
      <div class="brand">🐾 ${L('appTitle')} <span class="rarity-tag" style="background:#d9efe3;color:#0e5f4b">Plugin</span></div>
      <div style="display:flex;align-items:center;gap:5px">
        <span class="live-pill"><i class="live-dot"></i>${L('liveShort')}</span>
        <button class="refresh-pill" style="background:#ffe7c2" data-act="open-sponsor" title="${L('sponsorTitle')}">${L('sponsorBtn')}</button>
        <button class="refresh-pill" data-act="toggle-lang" title="Switch EN / 中文">${L('langSwitch')}</button>
      </div>
    </header>
    <div class="hud-stats">
      <div class="hud-group">
        <span>🪙 <b>${state.coins}</b></span>
        <span>💬 <b>${state.stats.totalPrompts}</b> (Codex ${state.stats.codexPrompts}·Gemini ${state.stats.geminiPrompts})</span>
        <span>📖 <b>${state.pokedexCount}/${state.totalSpecies}</b></span>
      </div>
      <div style="display:flex;gap:5px;align-items:center">
        ${renderHealBtn('test-btn')}
        <button class="test-btn" data-act="simulate-prompt">${L('simShort')}</button>
      </div>
    </div>
    ${renderPasture()}
    <div class="ticker ${flashTicker ? 'flash' : ''}"><span>${esc(lastToast || logText(state.logs?.[0]))}</span></div>
    ${renderStarterBanner()}
    <nav class="tabs">
      <button data-tab="wild" aria-pressed="${activeTab === 'wild'}">${L('tabWild')}${state.wildQueue.length ? `<span class="badge-count">${state.wildQueue.length}</span>` : ''}</button>
      <button data-tab="party" aria-pressed="${activeTab === 'party'}">${L('tabParty')}${readyEvoCount ? `<span class="badge-count">${readyEvoCount}</span>` : ''}</button>
      <button data-tab="daycare" aria-pressed="${activeTab === 'daycare'}">${L('tabDaycare')}${readyEggCount ? `<span class="badge-count">${readyEggCount}</span>` : ''}</button>
      <button data-tab="shop" aria-pressed="${activeTab === 'shop'}">${L('tabShop')}</button>
      <button data-tab="dex" aria-pressed="${activeTab === 'dex'}">${L('tabDex')}</button>
    </nav>
    ${body}
  </div>${renderModal()}`;

  const pasEl = appEl.querySelector('#pasture-stage');
  if (pasEl) {
    overworld.mountLivingPasture(pasEl, {
      party: state.party,
      sfx: animStage?.Sfx,
      onJumpParty: () => { activeTab = 'party'; render(); },
    });
  }
  const owCanvas = appEl.querySelector('#ow-grass-canvas');
  if (owCanvas && activeTab === 'wild') {
    const dg = state.dungeon || { floor: 1, seed: 104729, floorCredits: 0 };
    overworld.mountWalkableGrass(owCanvas, {
      zoneId: state.zoneId,
      wildQueue: state.wildQueue,
      mapPickups: state.mapPickups || [],
      dungeonFloor: dg.floor,
      dungeonSeed: dg.seed,
      floorCredits: dg.floorCredits || 0,
      isZh: isZh(),
      sfx: animStage?.Sfx,
      onEncounter: (wild) => launchEncounterBattle(wild, true),
      onCollectPickup: async (pk) => {
        const res = await callAction({ type: 'collect_pickup', pickupId: pk.id });
        return { ok: Boolean(res?.ok), popText: res?.reward ? (isZh() ? res.reward.popZh : res.reward.popEn) : '' };
      },
      onStairsPrompt: (info) => {
        modal = { kind: 'stairs', ...info };
        render();
      },
      onDescendStairs: async () => {
        await callAction({ type: 'descend_dungeon' });
      },
      onLockedStairs: () => {
        modal = { kind: 'stairs', floor: dg.floor, nextFloor: dg.floor + 1, floorCredits: dg.floorCredits || 0 };
        render();
      },
    });
  }
}

function launchEncounterBattle(wild, fromWalk = false) {
  const lead = state?.party?.[0];
  if (!wild) return;
  if (!lead || (lead.hp ?? lead.maxHp ?? 1) <= 0) {
    triggerTicker(L('leadFaintedWarn'));
    return;
  }
  const battleOpts = {
    catalog,
    isZh: isZh(),
    defaultMode: 'ko',
    assetBase: 'https://raw.githubusercontent.com/zbliu98/poke-ranch/main/assets',
    getState: () => state,
    onTurn: (moveId, mode) => callAction({ type: 'battle_wild', wildId: wild.id, mode, moveId }, { inBattle: true }),
    onCatch: (wId, ballId) => callAction({ type: 'throw_ball', wildId: wId, ballId, inBattle: true }, { inBattle: true }),
    onBerry: (wId) => callAction({ type: 'feed_berry', wildId: wId }, { inBattle: true }),
    onSwitch: (uid) => callAction({ type: 'set_lead', uid }, { inBattle: true }),
    onMedicine: (uid, itemId, wId) => callAction({ type: 'use_medicine', uid, itemId, wildId: wId }, { inBattle: true }),
    onRun: (wId) => callAction({ type: 'flee_wild', wildId: wId }, { inBattle: true }),
    onClose: () => render(),
  };
  try {
    if (fromWalk && typeof animStage.playBattleWipe === 'function') {
      animStage.playBattleWipe(wild, lead, battleOpts);
    } else {
      animStage.playTallGrassEncounter(wild, lead, battleOpts);
    }
  } catch (err) {
    triggerTicker(`⚠️ ${err?.message || err}`);
  }
}

appEl.addEventListener('click', (e) => {
  if (e.target.dataset.closeModal) { modal = null; render(); return; }
  const jump = e.target.closest('[data-jump]');
  if (jump) { activeTab = jump.dataset.jump; render(); return; }
  const btn = e.target.closest('button');
  if (!btn || btn.disabled) return;
  const d = btn.dataset;
  if (d.tab) { activeTab = d.tab; render(); return; }
  if (d.selectMon) { selectedMonUid = d.selectMon; animStage?.Sfx?.blip?.(); render(); return; }
  if (d.openUrl) {
    if (typeof app.openLink === 'function') app.openLink({ url: d.openUrl }).catch(() => window.open(d.openUrl, '_blank'));
    else window.open(d.openUrl, '_blank');
    return;
  }
  if (d.act === 'open-sponsor') { modal = { kind: 'sponsor' }; render(); return; }
  if (d.act === 'heal-party') {
    callAction({ type: 'heal_party' }).then((res) => { if (res?.ok && res.healed > 0) animStage?.Sfx?.heal?.(); });
    return;
  }
  if (d.med) {
    callAction({ type: 'use_medicine', uid: d.med, itemId: d.item }).then((res) => { if (res?.ok) animStage?.Sfx?.heal?.(); });
    return;
  }
  if (d.act === 'refresh') return refreshState();
  if (d.act === 'toggle-lang') return callAction({ type: 'set_lang', lang: isZh() ? 'en' : 'zh' });
  if (d.act === 'simulate-prompt') return callAction({ type: 'simulate_prompt' });
  if (d.starter) return callAction({ type: 'choose_starter', speciesId: Number(d.starter) });
  if (d.zone) return callAction({ type: 'set_zone', zoneId: d.zone });
  if (d.walkPickup) {
    const cv = appEl.querySelector('#ow-grass-canvas');
    if (cv && typeof cv._owWalkToPickup === 'function') { cv._owWalkToPickup(d.walkPickup); return; }
    return callAction({ type: 'collect_pickup', pickupId: d.walkPickup });
  }
  if (d.walkStairs) {
    const cv = appEl.querySelector('#ow-grass-canvas');
    if (cv && typeof cv._owWalkToStairs === 'function') cv._owWalkToStairs();
    return;
  }
  if (d.confirmDescend) {
    modal = null;
    return callAction({ type: 'descend_dungeon' });
  }
  if (d.unlockStairs) {
    return callAction({ type: 'simulate_prompt' });
  }
  if (d.dpad) {
    const [dx, dy] = d.dpad.split(',').map(Number);
    const cv = appEl.querySelector('#ow-grass-canvas');
    if (cv && typeof cv._owMove === 'function') cv._owMove(dx, dy);
    return;
  }
  if (d.walkWild) {
    const cv = appEl.querySelector('#ow-grass-canvas');
    if (cv && typeof cv._owWalkToWild === 'function') { cv._owWalkToWild(d.walkWild); return; }
    const wild = state.wildQueue.find((w) => w.id === d.walkWild);
    if (wild) launchEncounterBattle(wild, false);
    return;
  }
  if (d.catch) return callAction({ type: 'throw_ball', wildId: d.catch, ballId: d.ball });
  if (d.battle) {
    const wild = state.wildQueue.find((w) => w.id === d.battle);
    const lead = state.party[0];
    if (!wild) {
      refreshState();
      return;
    }
    if (!lead || (lead.hp ?? lead.maxHp ?? 1) <= 0) {
      triggerTicker(L('leadFaintedWarn'));
      return;
    }
    const battleOpts = {
      catalog,
      isZh: isZh(),
      defaultMode: d.mode || 'ko',
      assetBase: ASSET_BASE,
      getState: () => state,
      onTurn: (moveId, mode) => callAction({ type: 'battle_wild', wildId: wild.id, mode, moveId }, { inBattle: true }),
      onCatch: (wId, ballId) => callAction({ type: 'throw_ball', wildId: wId, ballId, inBattle: true }, { inBattle: true }),
      onBerry: (wId) => callAction({ type: 'feed_berry', wildId: wId }, { inBattle: true }),
      onSwitch: (uid) => callAction({ type: 'set_lead', uid }, { inBattle: true }),
      onMedicine: (uid, itemId, wId) => callAction({ type: 'use_medicine', uid, itemId, wildId: wId }, { inBattle: true }),
      onRun: (wId) => callAction({ type: 'flee_wild', wildId: wId }, { inBattle: true }),
      onClose: () => render(),
    };
    try {
      if (d.grassWalk && typeof animStage.playTallGrassEncounter === 'function') {
        animStage.playTallGrassEncounter(wild, lead, battleOpts);
      } else {
        animStage.openTurnBattle(wild, lead, battleOpts);
      }
    } catch (err) {
      triggerTicker(`⚠️ ${err?.message || err}`);
    }
    return;
  }
  if (d.openTm) { modal = { kind: 'teach_tm', uid: d.openTm, slotIndex: 0 }; render(); return; }
  if (d.tmSlot !== undefined) { if (modal && modal.kind === 'teach_tm') { modal.slotIndex = Number(d.tmSlot); render(); } return; }
  if (d.doTeach) {
    const uid = modal?.uid;
    const slotIndex = modal?.slotIndex || 0;
    if (uid) return callAction({ type: 'teach_tm', uid, tmId: d.doTeach, slotIndex });
    return;
  }
  if (d.buyTm) return callAction({ type: 'buy_tm', tmId: d.buyTm });
  if (d.exchangeTm) return callAction({ type: 'exchange_tm', tmId: d.exchangeTm });
  if (d.resolveLearn) return callAction({ type: 'resolve_learn', learnId: d.resolveLearn, slotIndex: Number(d.learnSlot) });
  if (d.berry) return callAction({ type: 'feed_berry', wildId: d.berry });
  if (d.flee) return callAction({ type: 'flee_wild', wildId: d.flee });
  if (d.hatch) return callAction({ type: 'hatch_egg', eggId: d.hatch });
  if (d.evolve) return callAction({ type: 'evolve', uid: d.evolve, targetSpeciesId: Number(d.to) });
  if (d.candy) return callAction({ type: 'rare_candy', uid: d.candy });
  if (d.lead) return callAction({ type: 'set_lead', uid: d.lead });
  if (d.move) return callAction({ type: 'move_container', uid: d.move, to: d.to });
  if (d.release) return callAction({ type: 'release', uid: d.release });
  if (d.toggleBreed) return callAction({ type: 'toggle_daycare_item', item: d.toggleBreed });
  if (d.buy) return callAction({ type: 'buy_item', itemId: d.buy });
});

appEl.addEventListener('change', (e) => {
  const zSel = e.target.closest('select[data-zone-select]');
  if (zSel) { callAction({ type: 'set_zone', zoneId: zSel.value }); return; }
  const sel = e.target.closest('select[data-daycare-slot]');
  if (sel) { callAction({ type: 'set_daycare', slot: Number(sel.dataset.daycareSlot), uid: sel.value || '' }); return; }
  const eq = e.target.closest('select[data-equip-mon]');
  if (eq) callAction({ type: 'equip_item', uid: eq.dataset.equipMon, itemId: eq.value || '' });
});

app.ontoolresult = (result) => {
  if (result?.structuredContent) ingestPayload(result.structuredContent);
};
app.onhostcontextchanged = (ctx) => {
  if (ctx?.locale) { hostLocale = ctx.locale; render(); }
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function boot() {
  render();
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.locale) hostLocale = ctx.locale;
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (!state) await refreshState();
  setInterval(refreshState, 3000);
}

boot().catch((err) => {
  appEl.innerHTML = `<div class="shell"><div class="empty-box">${esc(err?.message || err)}</div></div>`;
});
