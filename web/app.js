// Auto-Adaptive Bilingual Local Web Ranch Frontend (Live SSE Sync)
(function () {
  const { TYPES } = window.PokeTypes;
  const i18n = window.RanchI18n;
  const animStage = window.RanchAnim;
  const overworld = window.RanchOverworld;
  const appEl = document.getElementById('ranch-app');
  const ASSET_BASE = '/assets';
  if (animStage?.preloadBattleBgs) animStage.preloadBattleBgs(ASSET_BASE);
  if (animStage?.Sfx?.preloadZoneBgms) animStage.Sfx.preloadZoneBgms(ASSET_BASE);

  const TYPES_EN = {
    normal: 'Normal', fire: 'Fire', water: 'Water', electric: 'Electric', grass: 'Grass', ice: 'Ice',
    fighting: 'Fighting', poison: 'Poison', ground: 'Ground', flying: 'Flying', psychic: 'Psychic', bug: 'Bug',
    rock: 'Rock', ghost: 'Ghost', dragon: 'Dragon', dark: 'Dark', steel: 'Steel', fairy: 'Fairy',
  };

  let state = null;
  let catalog = null;
  let sseConnected = false;
  let activeTab = 'wild';
  let bagPocket = 'all'; // 'all' | 'balls' | 'med' | 'tm' | 'gear'
  let shopPocket = 'supply'; // 'supply' | 'held' | 'tm'
  let dexFilter = 'all'; // 'all' | 'caught' | 'seen' | 'unseen'
  let selectedMonUid = null;
  let selectedMoveId = null;
  let lastToast = '';
  let flashTicker = false;
  let modal = null;
  let confirmKoId = null;

  const urlParams = new URLSearchParams(window.location.search);
  const urlLang = urlParams.get('lang');
  const screenshotMode = urlParams.get('screenshot') === '1';
  function currentLang() {
    if (urlLang === 'en' || urlLang === 'zh') return urlLang;
    return i18n.resolveLang(state?.lang, navigator.language);
  }
  function isZh() { return currentLang() === 'zh'; }
  function L(key, vars) { return i18n.t(currentLang(), key, vars); }
  function spName(sp) { return isZh() ? sp.zh : (sp.en || sp.zh); }
  function spGifUrl(sp, shiny) {
    if (!sp) return '';
    const stage = window.RanchAnim || animStage;
    if (stage?.spriteUrl) return stage.spriteUrl(sp, shiny, true);
    return shiny ? (sp.cdnGifShiny || sp.gifShiny) : (sp.cdnGif || sp.gif);
  }
  function spArtUrl(sp, shiny) {
    if (!sp) return '';
    const stage = window.RanchAnim || animStage;
    if (stage?.artUrl) return stage.artUrl(sp, shiny);
    return shiny ? (sp.cdnArtShiny || sp.artShiny) : (sp.cdnArt || sp.art);
  }
  function hydrateSprites(rootEl) {
    const stage = window.RanchAnim || animStage;
    if (!rootEl || !stage?.attachSpriteFallback || !catalog?.species) return;
    rootEl.querySelectorAll('img[data-sp-id]').forEach((imgEl) => {
      const sid = Number(imgEl.dataset.spId);
      const shiny = imgEl.dataset.spShiny === '1';
      const mode = imgEl.dataset.spMode || 'gif';
      const sp = catalog.species.find((s) => s.id === sid);
      if (!sp) return;
      const chain = mode === 'art' ? stage.artSpriteChain(sp, shiny) : stage.frontSpriteChain(sp, shiny);
      stage.attachSpriteFallback(imgEl, chain);
    });
  }
  function itemName(it) { return isZh() ? it.zh : (it.en || it.zh); }
  function itemDesc(it) { return isZh() ? it.desc : (it.descEn || it.desc); }
  function zoneName(z) { return isZh() ? z.zh : (z.en || z.zh); }
  function zoneDesc(z) { return isZh() ? z.desc : (z.descEn || z.desc); }
  function logText(l) { return l ? (isZh() ? l.text : (l.textEn || l.text)) : L('waitToast'); }
  function pickMsg(d) { return isZh() ? d.message : (d.messageEn || d.message); }
  function pickErr(d) { return isZh() ? d.error : (d.errorEn || d.error); }

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function genderBadge(g) {
    if (g === 'M') return '<span style="color:#2563eb;font-weight:800">♂</span>';
    if (g === 'F') return '<span style="color:#db2777;font-weight:800">♀</span>';
    return '<span style="color:#64748b">⚪</span>';
  }
  function typePill(t) {
    const info = TYPES[t] || { zh: t, color: '#666' };
    return `<span class="type-pill" style="background:${info.color}">${isZh() ? info.zh : (TYPES_EN[t] || t)}</span>`;
  }
  function formatIvLine(ivs) {
    const labels = isZh()
      ? [['hp', 'HP'], ['atk', '攻'], ['def', '防'], ['spa', '特攻'], ['spd', '特防'], ['spe', '速']]
      : [['hp', 'HP'], ['atk', 'Atk'], ['def', 'Def'], ['spa', 'SpA'], ['spd', 'SpD'], ['spe', 'Spe']];
    return labels.map(([k, z]) => `${z}:${ivs[k] === 31 ? '★31' : ivs[k]}`).join('  ');
  }

  async function apiGet(url) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tid = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
    try {
      const res = await fetch(url, ctrl ? { signal: ctrl.signal, cache: 'no-store' } : { cache: 'no-store' });
      return await res.json();
    } finally {
      if (tid) clearTimeout(tid);
    }
  }
  async function apiPost(url, body) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tid = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        cache: 'no-store',
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
      return await res.json();
    } finally {
      if (tid) clearTimeout(tid);
    }
  }

  function triggerTicker(msg) {
    lastToast = msg;
    flashTicker = true;
    render();
    setTimeout(() => {
      flashTicker = false;
      const el = appEl.querySelector('.ticker');
      if (el) el.classList.remove('flash');
    }, 900);
  }

  async function sendAction(payload, opts = {}) {
    const data = await apiPost('/api/action', payload);
    if (data.state) {
      state = data.state;
      if (syncChannel) try { syncChannel.postMessage({ state }); } catch {}
    }
    if (!data.ok && (data.error || data.errorEn)) { triggerTicker(`⚠️ ${pickErr(data)}`); return data; }

    if (opts.inBattle) {
      if (data.message || data.messageEn) triggerTicker(pickMsg(data));
      render();
      return data;
    }

    if (payload.type === 'battle_wild') {
      triggerTicker(pickMsg(data) || logText(state.logs?.[0]));
      render();
      return data;
    } else if (payload.type === 'throw_ball') {
      if (data.anim && animStage) {
        animStage.playCatch(data.anim, { catalog, isZh: isZh() });
      } else if (data.caught && data.pokemon) {
        const sp = catalog.species.find((s) => s.id === data.pokemon.speciesId);
        modal = {
          title: L(data.pokemon.shiny ? 'caughtShinyTitle' : 'caughtTitle', { name: spName(sp) }),
          subtitle: `Lv.${data.pokemon.level} · ${L(data.dest === 'party' ? 'destParty' : 'destBox')} · +${data.bonusCoins} ${L('coinsUnit')}`,
          img: data.pokemon.shiny ? sp.artShiny : sp.art,
          details: formatIvLine(data.pokemon.ivs),
        };
      }
      triggerTicker(pickMsg(data) || logText(state.logs?.[0]));
    } else if (payload.type === 'feed_berry') {
      if (data.anim && animStage) animStage.playBerry(data.anim, { catalog, isZh: isZh() });
      triggerTicker(pickMsg(data) || logText(state.logs?.[0]));
    } else if (payload.type === 'hatch_egg' && data.pokemon) {
      if (animStage) {
        animStage.playHatch({ pokemon: data.pokemon, dest: data.dest }, { catalog, isZh: isZh() });
      } else {
        const sp = catalog.species.find((s) => s.id === data.pokemon.speciesId);
        modal = {
          title: L(data.pokemon.shiny ? 'hatchShinyTitle' : 'hatchTitle', { name: spName(sp) }),
          subtitle: `Lv.1 · ${L(data.dest === 'party' ? 'destParty' : 'destBox')}`,
          img: data.pokemon.shiny ? sp.artShiny : sp.art,
          details: formatIvLine(data.pokemon.ivs),
        };
      }
      triggerTicker(pickMsg(data) || logText(state.logs?.[0]));
    } else if (payload.type === 'evolve' && data.toId) {
      const newSp = catalog.species.find((s) => s.id === data.toId);
      if (animStage) {
        animStage.playEvolve({
          fromId: data.fromId, toId: data.toId, shiny: data.pokemon.shiny,
          level: data.pokemon.level, bst: newSp?.bst, ivs: data.pokemon.ivs,
        }, { catalog, isZh: isZh() });
      } else {
        const oldSp = catalog.species.find((s) => s.id === data.fromId);
        modal = {
          title: L('evolveTitle', { from: spName(oldSp), to: spName(newSp) }),
          subtitle: `Lv.${data.pokemon.level} · ${L('bstJump', { bst: newSp.bst })}`,
          img: data.pokemon.shiny ? newSp.artShiny : newSp.art,
          details: formatIvLine(data.pokemon.ivs),
        };
      }
      triggerTicker(pickMsg(data) || logText(state.logs?.[0]));
    } else if (data.message || data.messageEn) {
      triggerTicker(pickMsg(data));
    }
    render();
    return data;
  }

  async function init() {
    const data = await apiGet('/api/state');
    state = data.state;
    catalog = data.catalog;
    lastToast = logText(state.logs?.[0]);
    if (screenshotMode) {
      sseConnected = true;
      if (urlParams.get('tab')) activeTab = urlParams.get('tab');
      render();
      const ob = urlParams.get('openBattle');
      if (ob && state.wildQueue?.[0] && state.party?.[0] && animStage) {
        animStage.openTurnBattle(state.wildQueue[0], state.party[0], {
          catalog, isZh: isZh(), defaultMode: 'ko', assetBase: '/assets', getState: () => state,
        });
        if (ob === 'fight' || ob === 'party' || ob === 'bag') {
          const fBtn = document.querySelector(`[data-pk-menu="${ob}"]`);
          if (fBtn) fBtn.click();
        }
      }
      return;
    }
    render();
    connectSSE();
  }

  let serverBootId = null;
  let lastPollSig = '';
  let pollTimer = null;
  const syncChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('pokeranch_sync') : null;
  if (syncChannel) {
    syncChannel.onmessage = (ev) => {
      if (ev?.data?.state) { state = ev.data.state; render(); }
    };
  }

  // Zero-persistent-socket live sync (immune to Chrome's 6-connection HTTP/1.1 pool exhaustion!)
  function connectSSE() {
    sseConnected = true;
    const runPoll = async () => {
      try {
        const res = await apiGet(`/api/poll?since=${encodeURIComponent(lastPollSig)}`);
        if (!res?.ok) throw new Error('poll failed');
        if (res.bootId) {
          if (serverBootId && serverBootId !== res.bootId) {
            const nextUrl = new URL(window.location.href);
            nextUrl.searchParams.set('_v', res.bootId);
            window.location.replace(nextUrl.toString());
            return;
          }
          serverBootId = res.bootId;
          if (window.location.search.includes('_v=')) {
            const clean = new URL(window.location.href);
            clean.searchParams.delete('_v');
            window.history.replaceState({}, '', clean.pathname + clean.search);
          }
        }
        sseConnected = true;
        if (res.sig) lastPollSig = res.sig;
        if (res.changed && res.state) {
          const prevPrompts = state?.stats?.totalPrompts ?? 0;
          state = res.state;
          if (state.stats?.totalPrompts > prevPrompts && state.logs?.[0]) {
            triggerTicker(logText(state.logs[0]));
          } else if (!document.querySelector('.anim-backdrop')) {
            render();
          }
        }
      } catch {
        sseConnected = false;
      } finally {
        const delay = document.hidden ? 4500 : 1400;
        pollTimer = setTimeout(runPoll, delay);
      }
    };
    runPoll();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && pollTimer) {
        clearTimeout(pollTimer);
        runPoll();
      }
    });
  }

  function renderPasture() {
    const zone = catalog.zones.find((z) => z.id === state.zoneId) || catalog.zones[0];
    const mons = state.party.map((p) => {
      const sp = p.species;
      return `<div class="pas-mon ${p.shiny ? 'shiny-glow' : ''}" data-pas-uid="${p.uid}" title="${esc(spName(sp))} Lv.${p.level} (${isZh() ? '点击摸头互动 · 双击进队伍' : 'Click to pet · Double-click for Party'})">
        <span class="pas-emote"></span>
        <span class="pas-shadow"></span>
        <img data-sp-id="${sp.id}" data-sp-shiny="${p.shiny ? 1 : 0}" data-sp-mode="gif" src="${spGifUrl(sp, p.shiny)}" alt="${esc(spName(sp))}" />
        <span class="mini-lv">${p.shiny ? '<span style="color:#fde047">★</span> ' : ''}${esc(spName(sp))} Lv.${p.level}</span>
      </div>`;
    }).join('');
    const eggs = state.eggs.map((e) => `<div class="pasture-egg ${e.ready ? 'ready' : ''}" data-jump="daycare" title="${isZh() ? '查看培育屋' : 'View Daycare'}">
      <span>${e.ready ? '🐣' : '🥚'}</span>
      <span class="mini-lv" style="font-size:10px;background:#fffdf4;border-radius:99px;padding:0 5px;border:1px solid #182f39">${e.ready ? L('hatchReadyTag') : `${e.steps}/${e.needSteps}`}</span>
    </div>`).join('');

    return `<div class="pasture pasture-roam-stage" id="pasture-stage" style="background-image:url('/assets/bg-pasture.jpg')" title="${isZh() ? '点击草地呼唤宝可梦跑过来！' : 'Click lawn to call Pokémon over!'}">
      <div class="pasture-head" style="position:relative;z-index:20">
        <span class="zone-tag">🏡 ${isZh() ? '同行牧场' : 'Pasture'} · ${zone.icon}${esc(zoneName(zone))} ×${zone.expMult || 1}</span>
        <span class="arena-link" style="cursor:default">${isZh() ? '摸头互动 / 呼唤' : 'Pet / Call'}</span>
      </div>
      <canvas class="pas-fx-canvas" id="pas-fx-canvas"></canvas>
      <div class="pas-roam-layer">${mons}</div>
      ${eggs ? `<div class="pas-nest">${eggs}</div>` : ''}
    </div>`;
  }

  function renderStarterBanner() {
    if (state.starterPicked || state.stats.totalPrompts >= 3) return '';
    return `<div class="starter-banner">
      <div style="font-weight:800;font-size:13.5px">${L('chooseStarter')}</div>
      <div class="starter-grid">${catalog.starters.map((id) => {
        const sp = catalog.species.find((s) => s.id === id);
        return `<button class="starter-card" data-starter="${id}"><img data-sp-id="${sp.id}" data-sp-shiny="0" data-sp-mode="art" src="${spArtUrl(sp, false)}" alt="${esc(spName(sp))}" /><b>${esc(spName(sp))}</b></button>`;
      }).join('')}</div>
    </div>`;
  }

  function renderHealBtn(extraClass = 'act-btn', compact = false) {
    if (!state.partyNeedsHeal) return '';
    const pc = state.pokeCenter || { freeReady: true, cooldownLeft: 0, urgentCost: 40, canAffordUrgent: true };
    if (pc.freeReady) {
      const lbl = compact ? (isZh() ? '🏥 回血' : '🏥 Heal') : L('healFreeBtn');
      return `<button class="${extraClass} heal-btn" data-act="heal-party" title="${esc(L('healFreeBtn'))}">${lbl}</button>`;
    }
    const cls = pc.canAffordUrgent ? 'heal-btn urgent' : 'heal-btn locked';
    const fullLbl = pc.canAffordUrgent
      ? L('healUrgentBtn', { cost: pc.urgentCost, n: pc.cooldownLeft })
      : L('healCooldownBtn', { cost: pc.urgentCost, n: pc.cooldownLeft });
    const lbl = compact ? (pc.canAffordUrgent ? `🏥 ${pc.urgentCost}🪙` : `🏥 ${pc.cooldownLeft}问`) : fullLbl;
    return `<button class="${extraClass} ${cls}" data-act="heal-party" title="${esc(fullLbl)}">${lbl}</button>`;
  }

  const SVG_SPOT_TUFT = `<svg class="spot-tuft-svg" viewBox="0 0 64 48" width="64" height="48">
    <path d="M8 46 Q4 24 14 9 Q19 24 20 46 Z" fill="#166534"/>
    <path d="M22 46 Q20 18 32 4 Q40 18 37 46 Z" fill="#15803d"/>
    <path d="M40 46 Q44 22 54 10 Q58 26 52 46 Z" fill="#166534"/>
    <path d="M16 46 Q17 28 25 16 Q28 30 28 46 Z" fill="#22c55e"/>
    <path d="M33 46 Q36 26 44 16 Q46 30 43 46 Z" fill="#4ade80"/>
  </svg>`;

  const OW_ICONS = {
    trainer: `<svg class="ow-ico" viewBox="0 0 12 12" width="14" height="14" shape-rendering="crispEdges"><path d="M9 1h2v2H9zM8 2h2v2H8zM7 3h2v2H7zM5 5h2v2H5zM4 6h2v2H4zM1 1h2v2H1zm1 1h2v2H2zm1 1h2v2H3zm4 4h2v2H7zm1 1h2v2H8z" fill="#fef08a"/><path d="M2 8h2v2H2zM1 9h2v2H1zm7-1h2v2H8zm1 1h2v2H9z" fill="#f97316"/><rect x="5" y="5" width="2" height="2" fill="#ffffff"/></svg>`,
    grass: `<svg class="ow-ico" viewBox="0 0 12 12" width="14" height="14" shape-rendering="crispEdges"><path d="M1 2h1v2H1zm9 0h1v2h-1zM2 1h1v1H2zm7 0h1v1H9z" fill="#bbf7d0"/><path d="M5 2h2v3H5zM2 4h2v3H2zm6 0h2v3H8zM1 6h10v4H1z" fill="#14532d"/><path d="M5 3h2v4H5zM2 5h2v3H2zm6 0h2v3H8zM3 7h6v3H3z" fill="#22c55e"/><path d="M5 2h1v2H5zM2 4h1v2H2zm7 0h1v2H9z" fill="#86efac"/></svg>`,
    shiny: `<svg class="ow-ico" viewBox="0 0 12 12" width="14" height="14" shape-rendering="crispEdges"><path d="M6 0h1v1H6zm0 6h1v1H6zM3 3h1v1H3zm6 0h1v1H9zM5 2h1v1H5zm2 0h1v1H7zM5 4h1v1H5zm2 0h1v1H7z" fill="#f59e0b"/><path d="M6 1h1v5H6zM4 3h5v1H4z" fill="#fef08a"/><rect x="6" y="3" width="1" height="1" fill="#ffffff"/><path d="M1 8h10v3H1z" fill="#15803d"/><path d="M2 7h2v3H2zm3 1h3v3H5zm4-1h2v3H9z" fill="#84cc16"/><path d="M2 7h1v1H2zm8 0h1v1h-1z" fill="#fde047"/></svg>`,
    legend: `<svg class="ow-ico" viewBox="0 0 12 12" width="14" height="14" shape-rendering="crispEdges"><path d="M5 0h2v1H5zm0 10h2v1H5zM0 5h1v2H0zm11 0h1v2h-1zM3 3h6v5H3z" fill="#a855f7"/><path d="M5 1h2v9H5zM1 5h10v2H1z" fill="#e9d5ff"/><rect x="5" y="5" width="2" height="2" fill="#ffffff"/></svg>`,
    ball: `<svg class="ow-ico" viewBox="0 0 11 11" width="13" height="13" shape-rendering="crispEdges"><path d="M3 0h5v1h2v2h1v5h-1v2H8v1H3v-1H1V8H0V3h1V1h2z" fill="#161926"/><path d="M3 1h5v1h2v3H1V2h2z" fill="#ef4444"/><path d="M1 6h9v3H8v1H3V9H1z" fill="#f8fafc"/><rect x="1" y="5" width="9" height="1" fill="#161926"/><rect x="4" y="4" width="3" height="3" fill="#161926"/><rect x="5" y="5" width="1" height="1" fill="#ffffff"/><rect x="3" y="2" width="1" height="1" fill="#fecaca"/></svg>`,
    goldBall: `<svg class="ow-ico" viewBox="0 0 11 11" width="13" height="13" shape-rendering="crispEdges"><path d="M3 0h5v1h2v2h1v5h-1v2H8v1H3v-1H1V8H0V3h1V1h2z" fill="#161926"/><path d="M3 1h5v1h2v3H1V2h2z" fill="#f59e0b"/><path d="M1 6h9v3H8v1H3V9H1z" fill="#fef9c3"/><rect x="1" y="5" width="9" height="1" fill="#161926"/><rect x="4" y="4" width="3" height="3" fill="#161926"/><rect x="5" y="5" width="1" height="1" fill="#fef08a"/><rect x="3" y="2" width="2" height="1" fill="#ffffff"/></svg>`,
    sparkle: `<svg class="ow-ico" viewBox="0 0 11 11" width="13" height="13" shape-rendering="crispEdges"><path d="M5 0h1v2H5zm0 9h1v2H5zM0 5h2v1H0zm9 0h2v1H9zM3 3h1v1H3zm4 0h1v1H7zM3 7h1v1H3zm4 0h1v1H7z" fill="#38bdf8"/><path d="M5 2h1v7H5zM2 5h7v1H2z" fill="#fef08a"/><rect x="5" y="5" width="1" height="1" fill="#ffffff"/></svg>`,
    stairs: `<svg class="ow-ico" viewBox="0 0 12 12" width="13" height="13" shape-rendering="crispEdges"><rect x="1" y="1" width="10" height="10" fill="#1e1b4b"/><path d="M0 0h12v12H0V0zm1 1v10h10V1H1z" fill="#fde047"/><rect x="2" y="2" width="8" height="2" fill="#e2e8f0"/><rect x="3" y="5" width="6" height="2" fill="#cbd5e1"/><rect x="4" y="8" width="4" height="2" fill="#94a3b8"/></svg>`,
    lock: `<svg class="ow-ico" viewBox="0 0 11 12" width="12" height="13" shape-rendering="crispEdges"><path d="M3 1h5v1h1v3H7V2H4v3H2V2h1z" fill="#94a3b8"/><rect x="1" y="5" width="9" height="6" fill="#475569"/><rect x="2" y="6" width="7" height="4" fill="#64748b"/><rect x="5" y="7" width="1" height="2" fill="#0f172a"/></svg>`,
  };

  function renderWildTab() {
    const zone = catalog.zones.find((z) => z.id === state.zoneId) || catalog.zones[0];
    const lead = state.party[0];
    const leadFainted = Boolean(lead && (lead.hp ?? lead.maxHp ?? 1) <= 0);
    const leadHp = lead ? (lead.hp ?? lead.maxHp ?? 1) : 0;
    const leadMax = lead ? (lead.maxHp || 1) : 1;
    const leadHpPct = Math.max(0, Math.min(100, Math.round((leadHp / leadMax) * 100)));
    const leadHpCls = leadHpPct <= 25 ? 'hp-low' : leadHpPct <= 55 ? 'hp-mid' : '';

    const floorTrainers = state.wildQueue.filter((w) => w.isTrainer);
    const wildMons = state.wildQueue.filter((w) => !w.isTrainer);

    const trainerPills = floorTrainers.map((w) => {
      const tName = isZh() ? (w.trainer?.titleZh || '地牢训练家') : (w.trainer?.titleEn || 'Dungeon Trainer');
      return `<span class="ow-spot-chip trainer">
        <button class="ow-spot-go" data-walk-wild="${w.id}">${OW_ICONS.trainer}<span>${esc(tName)} (EXP×2)</span></button>
      </span>`;
    }).join('');

    const spotPills = wildMons.slice().reverse().map((w, idx) => {
      const isLeg = w.species?.rarity === 'legendary';
      const cls = w.shiny ? 'shiny' : isLeg ? 'legendary' : '';
      const ico = w.shiny ? OW_ICONS.shiny : isLeg ? OW_ICONS.legend : OW_ICONS.grass;
      const label = w.shiny ? L('grassShiny') : isLeg ? L('grassLegend') : `${L('grassRustle')} #${idx + 1}`;
      return `<span class="ow-spot-chip ${cls}">
        <button class="ow-spot-go" data-walk-wild="${w.id}">${ico}<span>${label}${w.weakened ? ` (${L('grassWeakened')})` : ''}</span></button>
        <button class="ow-spot-x" data-flee="${w.id}" title="${L('dismissGrass')}">✕</button>
      </span>`;
    }).join('');

    const mapPickups = state.mapPickups || [];
    const dg = state.dungeon || { floor: 1, maxFloor: 1, seed: 104729, floorCredits: 0 };
    const pickupPills = mapPickups.map((pk) => {
      const cls = pk.kind === 'gold_ball' ? 'pickup-gold' : pk.kind === 'hidden_sparkle' ? 'pickup-sparkle' : 'pickup-ball';
      const ico = pk.kind === 'gold_ball' ? OW_ICONS.goldBall : pk.kind === 'hidden_sparkle' ? OW_ICONS.sparkle : OW_ICONS.ball;
      const label = pk.kind === 'gold_ball'
        ? (isZh() ? '金色道具球' : 'Golden Ball')
        : pk.kind === 'hidden_sparkle'
          ? (isZh() ? '隐藏闪光' : 'Hidden Glint')
          : (isZh() ? '道具球' : 'Item Ball');
      return `<span class="ow-spot-chip ${cls}">
        <button class="ow-spot-go" data-walk-pickup="${pk.id}">${ico}<span>${label}</span></button>
      </span>`;
    }).join('');
    const stairsPill = dg.floorCredits > 0
      ? `<span class="ow-spot-chip pickup-stairs"><button class="ow-spot-go" data-walk-stairs="1">${OW_ICONS.stairs}<span>${isZh() ? `探索新层 B${dg.floor + 1}F (余${dg.floorCredits})` : `Explore B${dg.floor + 1}F (${dg.floorCredits} left)`}</span></button></span>`
      : `<span class="ow-spot-chip pickup-stairs-locked"><button class="ow-spot-go" data-walk-stairs="1">${OW_ICONS.lock}<span>${isZh() ? `提问 +1 解锁 B${dg.floor + 1}F` : `1 Prompt → B${dg.floor + 1}F`}</span></button></span>`;
    const allPills = `${trainerPills}${pickupPills}${spotPills}${stairsPill}`;
    const zoneSelectOpts = catalog.zones.map((z) => `<option value="${z.id}" ${z.id === state.zoneId ? 'selected' : ''}>${z.icon} ${esc(zoneName(z))} (Lv.${z.minLv}–${z.maxLv})</option>`).join('');
    const dungeonBar = `<div class="dg-toolbar">
      <div class="dg-toolbar-left">
        <span class="dg-floor-pill">🏛️ B${dg.floor}F</span>
        <select class="dg-zone-select" data-zone-select="1" title="${isZh() ? '切换探索地图' : 'Switch Dungeon Map'}">${zoneSelectOpts}</select>
      </div>
      <div class="dg-toolbar-right">
        <span class="dg-meta-tag">⚔️${floorTrainers.length} · 🌿${wildMons.length} · 🎁${mapPickups.length}</span>
        <button class="dg-credit-pill ${dg.floorCredits > 0 ? 'ready' : 'empty'}" data-walk-stairs="1">${dg.floorCredits > 0
          ? (isZh() ? `🔑 新层 ×${dg.floorCredits}` : `🔑 Next ×${dg.floorCredits}`)
          : (isZh() ? '🔒 提问+1解锁' : '🔒 +1 Prompt')}</button>
      </div>
    </div>`;

    const leadFooter = lead
      ? `<div class="grass-lead-bar">
          <div class="grass-lead-info">
            <img data-sp-id="${lead.species.id}" data-sp-shiny="${lead.shiny ? 1 : 0}" data-sp-mode="art" src="${spArtUrl(lead.species, lead.shiny)}" alt="" />
            <div>
              <div style="font-weight:850;font-size:12px">${L('leadReady')}: ${esc(spName(lead.species))} Lv.${lead.level} ${leadFainted ? `<span class="rarity-tag fainted-tag">${L('faintedTag')}</span>` : ''}</div>
              <div class="mon-hp-mini" style="margin-top:2px;width:130px"><span>HP ${leadHp}/${leadMax}</span><div class="hp-track"><div class="hp-fill ${leadHpCls}" style="width:${leadHpPct}%"></div></div></div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            ${leadFainted ? renderHealBtn('act-btn') : ''}
            <span class="grass-bag-mini">🔴${state.bag.poke_ball || 0} 🔵${state.bag.great_ball || 0} 🟡${state.bag.ultra_ball || 0} 🟣${state.bag.master_ball || 0} 🍓${state.bag.razz_berry || 0}</span>
          </div>
        </div>`
      : '';

    return `<div class="section-card">
      <div class="sec-title">
        <span>🏛️ ${isZh() ? '宝可梦不可思议迷宫' : 'Pokémon Mystery Dungeon'}</span>
        <span class="rarity-tag">${isZh() ? `最深 B${dg.maxFloor || dg.floor}F · 每问+1层` : `Best B${dg.maxFloor || dg.floor}F · 1 Prompt/Floor`}</span>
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
          <div class="ow-hint-line">${isZh() ? '🎮 <b>WASD / 方向键</b> 或 <b>点击房间/道具/楼梯</b>' : '🎮 <b>WASD / Arrows</b> or <b>click map targets</b>'}</div>
          ${allPills ? `<div class="ow-spot-pills">${allPills}</div>` : ''}
        </div>
      </div>
      ${leadFooter}
    </div>`;
  }

  function renderSecondaryFooter() {
    const zonesHtml = `<details class="ranch-fold-card">
      <summary><span>${L('zoneTitle')}</span></summary>
      <div class="ranch-fold-body"><div class="zone-grid">${catalog.zones.map((z) => `<button class="zone-btn" data-zone="${z.id}" aria-pressed="${z.id === state.zoneId}"><div><b>${z.icon} ${esc(zoneName(z))}</b> <span style="font-size:11px;color:#476164">Lv.${z.minLv}–${z.maxLv}</span> <span class="rarity-tag" style="background:#fef3c7;color:#92400e">EXP ×${z.expMult || 1}</span></div><small>${esc(zoneDesc(z))}</small></button>`).join('')}</div></div>
    </details>`;
    const logHtml = `<details class="ranch-fold-card">
      <summary><span>${L('logTitle')}</span><span class="rarity-tag">${state.logs.length}</span></summary>
      <div class="ranch-fold-body"><div class="log-list">${state.logs.slice(0, 10).map((l) => `<div class="log-item">${esc(logText(l))}</div>`).join('')}</div></div>
    </details>`;
    return `${zonesHtml}${logHtml}`;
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
      <div class="ds-slot-ico"><img data-sp-id="${sp.id}" data-sp-shiny="${p.shiny ? 1 : 0}" data-sp-mode="gif" src="${spGifUrl(sp, p.shiny)}" alt="" /></div>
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
            ${p.heldItemInfo ? `<span class="ds-mini-tag held" title="${esc(isZh() ? p.heldItemInfo.zh : p.heldItemInfo.en)}">${p.heldItemInfo.icon}</span>` : ''}
            ${readyEvo ? `<span class="ds-mini-tag evo">EVO!</span>` : ''}
          </span>
          <span class="ds-hp-digits">${curHp} / ${maxHp}</span>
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
    const bSt = p.battleStats || { maxHp, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 };
    const statVals = { hp: bSt.maxHp || maxHp, atk: bSt.atk || 15, def: bSt.def || 15, spa: bSt.spa || 15, spd: bSt.spd || 15, spe: bSt.spe || 15 };
    const statSum = statVals.hp + statVals.atk + statVals.def + statVals.spa + statVals.spd + statVals.spe;
    const statScale = Math.max(85, Math.round(p.level * 3.4), ...Object.values(statVals));
    const statRows = (isZh()
      ? [['hp', 'HP'], ['atk', '攻击'], ['def', '防御'], ['spa', '特攻'], ['spd', '特防'], ['spe', '速度']]
      : [['hp', 'HP'], ['atk', 'Atk'], ['def', 'Def'], ['spa', 'SpA'], ['spd', 'SpD'], ['spe', 'Spe']]
    ).map(([k, lbl]) => {
      const v = statVals[k] ?? 10;
      const pct = Math.max(8, Math.min(100, Math.round((v / statScale) * 100)));
      const isUp = p.natureUp === k;
      const isDown = p.natureDown === k;
      const modCls = isUp ? 'nat-up' : isDown ? 'nat-down' : '';
      const arrow = isUp ? '▲' : isDown ? '▼' : '';
      return `<div class="ds-iv-row ${modCls}"><span class="ds-iv-k">${lbl}${arrow ? `<em class="ds-nat-arr">${arrow}</em>` : ''}</span><div class="ds-iv-track"><i class="${modCls}" style="width:${pct}%"></i></div><span class="ds-iv-v ${modCls}">${v}</span></div>`;
    }).join('');
    const catText = (cat) => cat === 'status' ? (isZh() ? '变化' : 'Status') : cat === 'spec' ? (isZh() ? '特殊' : 'Special') : (isZh() ? '物理' : 'Physical');
    const mList = p.moveDetails || [];
    const activeMv = mList.find((m) => m.id === selectedMoveId) || mList[0] || null;
    const moveCarts = mList.map((m) => {
      const tInfo = TYPES[m.type] || { zh: m.type, color: '#64748b' };
      const pwrTxt = m.cat === 'status' ? (isZh() ? '变化' : 'STAT') : `${isZh() ? '威力' : 'BP'} ${m.power}`;
      const curPp = m.curPp ?? p.movePp?.[m.id] ?? m.maxPp ?? m.pp ?? 15;
      const maxPp = m.maxPp ?? m.pp ?? 15;
      const ppCls = curPp <= 0 ? 'pp-zero' : (curPp > 0 && curPp <= Math.ceil(maxPp * 0.25) ? 'pp-low' : '');
      const isSelMv = Boolean(activeMv && activeMv.id === m.id);
      return `<button type="button" class="ds-move-cart ${isSelMv ? 'is-selected' : ''}" style="--mv-c:${tInfo.color}" data-inspect-move="${m.id}">
        <div class="ds-mv-r1">
          <span class="ds-mv-name">${esc(isZh() ? m.zh : m.en)}</span>
          <span class="ds-mv-pp ${ppCls}">PP ${curPp}/${maxPp}</span>
        </div>
        <div class="ds-mv-r2">
          <span class="ds-mv-type" style="background:${tInfo.color}">${isZh() ? tInfo.zh : (TYPES_EN[m.type] || m.type)}</span>
          <span class="ds-mv-cat">${catText(m.cat)}</span>
          <b>${pwrTxt}</b>
        </div>
      </button>`;
    }).join('');
    const fullActiveMv = activeMv ? (catalog.moves?.[activeMv.id] || activeMv) : null;
    const activeMvDesc = fullActiveMv ? (isZh() ? (fullActiveMv.desc || '运用招式攻击对手。') : (fullActiveMv.descEn || fullActiveMv.desc || 'Attacks the target.')) : '';
    const activeMvAcc = activeMv ? (activeMv.acc === true ? (isZh() ? '必中' : '—') : `${activeMv.acc ?? 100}%`) : '';
    const moveDescDrawer = activeMv
      ? `<div class="ds-move-desc-box">
          <div class="ds-md-head">
            <b>${esc(isZh() ? activeMv.zh : activeMv.en)}</b>
            <span>${catText(activeMv.cat)} · ${activeMv.cat === 'status' ? (isZh() ? '变化技' : 'Status') : `${isZh() ? '威力' : 'PWR'} ${activeMv.power}`} · ${isZh() ? '命中' : 'ACC'} ${activeMvAcc}${activeMv.priority ? ` · ${isZh() ? `先制+${activeMv.priority}` : `Prio+${activeMv.priority}`}` : ''}${activeMv.cat !== 'status' ? ` · ${activeMv.contact ? (isZh() ? '接触' : 'Contact') : (isZh() ? '非接触' : 'Non-contact')}` : ''}</span>
          </div>
          <div class="ds-md-text">${esc(activeMvDesc)}</div>
        </div>`
      : '';
    const needsPp = (p.moveDetails || []).some((m) => (m.curPp ?? p.movePp?.[m.id] ?? m.maxPp ?? m.pp ?? 15) < (m.maxPp ?? m.pp ?? 15));
    const heldCatalog = Object.values(catalog.items || {}).filter((it) => it.cat === 'held');
    const heldOpts = heldCatalog
      .filter((it) => it.id === p.heldItem || (state.bag[it.id] || 0) > 0)
      .map((it) => {
        const cnt = state.bag[it.id] || 0;
        const suffix = it.id === p.heldItem ? (isZh() ? ' (已携带)' : ' (Equipped)') : ` ×${cnt}`;
        return `<option value="${it.id}" ${p.heldItem === it.id ? 'selected' : ''}>${it.icon} ${esc(isZh() ? it.zh : it.en)}${suffix}</option>`;
      }).join('');
    const heldRowHtml = `<div class="ds-held-row">
      <span class="ds-held-lbl">🎒 ${isZh() ? '携带道具' : 'HELD ITEM'}</span>
      <select class="ds-held-select" data-equip-mon="${p.uid}">
        <option value="">${isZh() ? '— 无（商店可购对战道具）—' : '— None (Buy in Shop) —'}</option>
        ${heldOpts}
      </select>
    </div>`;

    return `<div class="ds-summary-panel">
      <div class="ds-sum-left">
        <div class="ds-sum-hero">
          <div class="ds-sum-art ${p.shiny ? 'shiny' : ''}"><img data-sp-id="${sp.id}" data-sp-shiny="${p.shiny ? 1 : 0}" data-sp-mode="art" src="${spArtUrl(sp, p.shiny)}" alt="${esc(spName(sp))}" /></div>
          <div class="ds-sum-id">
            <div class="ds-sum-title">${p.shiny ? '<span class="ds-star">★</span> ' : ''}${esc(spName(sp))} ${genderBadge(p.gender)} <span class="ds-sum-lv">Lv.${p.level}</span></div>
            <div class="ds-sum-badges">${sp.types.map(typePill).join('')}<span class="ds-meta-chip">${esc(isZh() ? p.natureZh : (p.natureEn || p.natureZh))}</span><span class="ds-meta-chip ${p.isHiddenAbility ? 'ha-chip' : ''}" title="${p.isHiddenAbility ? (isZh() ? '梦特性（隐藏特性）' : 'Hidden Ability') : (isZh() ? '特性' : 'Ability')}">${p.isHiddenAbility ? (isZh() ? '✨梦·' : '✨HA·') : ''}${esc(isZh() ? (p.ability?.zh || sp.ability?.zh) : (p.ability?.en || sp.ability?.en || sp.ability?.zh))}</span></div>
            <div class="ds-sum-exp"><span>EXP ${p.exp} / ${p.expNext}</span><div class="ds-exp-mini lg"><i style="width:${expPct}%"></i></div></div>
            ${nextEvoHint ? `<div class="ds-evo-hint">${L('evoCond')} ${esc(nextEvoHint)}</div>` : ''}
          </div>
        </div>
        <div class="ds-sum-moves">${moveCarts}</div>
        ${moveDescDrawer}
        ${heldRowHtml}
      </div>
      <div class="ds-sum-right">
        <div class="ds-iv-box">
          <div class="ds-iv-head"><span>${isZh() ? '能力值 · 六维' : 'BATTLE STATS'}</span><b>${isZh() ? `总和 ${statSum}` : `TOT ${statSum}`}</b></div>
          <div class="ds-iv-grid">${statRows}</div>
        </div>
        <div class="ds-cmd-actions">
          ${inParty && !isLead ? `<button class="ds-cmd-btn blue" data-lead="${p.uid}">${L('setLead')}</button>` : ''}
          ${fainted && (state.bag.revive || 0) > 0 ? `<button class="ds-cmd-btn gold" data-med="${p.uid}" data-item="revive">${L('useReviveBtn')} (${state.bag.revive})</button>` : ''}
          ${!fainted && (curHp < maxHp || p.status) && (state.bag.potion || 0) > 0 ? `<button class="ds-cmd-btn green" data-med="${p.uid}" data-item="potion">${L('usePotionBtn')} (${state.bag.potion})</button>` : ''}
          ${!fainted && (curHp < maxHp || p.status) && (state.bag.full_restore || 0) > 0 ? `<button class="ds-cmd-btn gold" data-med="${p.uid}" data-item="full_restore">${L('useFullRestoreBtn')} (${state.bag.full_restore})</button>` : ''}
          ${needsPp && (state.bag.elixir || 0) > 0 ? `<button class="ds-cmd-btn purple" data-med="${p.uid}" data-item="elixir">💧 ${isZh() ? 'PP小补' : 'Elixir'}(${state.bag.elixir})</button>` : ''}
          ${needsPp && (state.bag.max_elixir || 0) > 0 ? `<button class="ds-cmd-btn purple" data-med="${p.uid}" data-item="max_elixir">✨ ${isZh() ? 'PP全补' : 'MaxElx'}(${state.bag.max_elixir})</button>` : ''}
          ${readyEvos.map((e) => `<button class="ds-cmd-btn evo" data-evolve="${p.uid}" data-to="${e.to}">★ ${L('evoBtn')}${esc(isZh() ? e.toZh : (e.toEn || e.toZh))}</button>`).join('')}
          ${(state.bag.rare_candy || 0) > 0 && p.level < 100 ? `<button class="ds-cmd-btn teal" data-candy="${p.uid}">${L('candyBtn')} (${state.bag.rare_candy})</button>` : ''}
          <button class="ds-cmd-btn purple" data-open-tm="${p.uid}">${L('tmBtn')}</button>
          ${inParty && state.party.length > 1 ? `<button class="ds-cmd-btn slate" data-move="${p.uid}" data-to="box">${L('toBox')}</button>` : ''}
          ${!inParty ? `<button class="ds-cmd-btn green" data-move="${p.uid}" data-to="party">${state.party.length >= 6 ? (isZh() ? '🔄 替换队伍成员' : '🔄 Swap into Party') : L('toParty')}</button>` : ''}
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
        <img loading="lazy" decoding="async" data-sp-id="${sp.id}" data-sp-shiny="${p.shiny ? 1 : 0}" data-sp-mode="gif" src="${spGifUrl(sp, p.shiny)}" alt="${esc(spName(sp))}" />
        <span class="ds-pc-lv">Lv.${p.level}</span>
      </button>`;
    }).join('');

    return `<div class="ds-party-shell">
      <div class="ds-party-topbar">
        <div class="ds-party-title"><span class="ds-ball-dot"></span><span>${L('partyTitle')} (${state.party.length}/6)</span></div>
        <div class="ds-party-tools">
          ${renderHealBtn('ds-heal-pill')}
          <span class="ds-candy-pill">${isZh() ? '神奇糖果' : 'Rare Candy'} ×${state.bag.rare_candy || 0}</span>
        </div>
      </div>
      <div class="ds-party-grid">${slotsHtml}</div>
      ${renderDsSummaryPanel(selMon, selInPartyIdx >= 0, selInPartyIdx === 0)}
    </div>
    <div class="ds-pc-shell">
      <div class="ds-pc-head">
        <span>💻 ${L('boxTitle')} (${state.box.length})</span>
        <span class="ds-pc-sub">${isZh() ? '点击精灵查看详情、取出入队或放生' : 'Click any Pokémon to inspect, withdraw or release'}</span>
      </div>
      ${state.box.length ? `<div class="ds-pc-grid">${pcCells}</div>` : `<div class="ds-pc-empty">${L('boxEmpty')}</div>`}
    </div>`;
  }

  // Crisp Game-Grade SVG Icons for NDS Nursery & Poké Mart (zero clunky system emojis!)
  function renderDsEggSvg(ready = false) {
    return `<svg class="ds-egg-svg ${ready ? 'is-ready' : ''}" viewBox="0 0 36 42" width="36" height="42" aria-hidden="true">
      <ellipse cx="18" cy="39" rx="11" ry="2.6" fill="rgba(8,14,22,0.45)"/>
      <path d="M18 4C11.5 4 6 14 6 24c0 8.2 5.2 13 12 13s12-4.8 12-13C30 14 24.5 4 18 4z" fill="#fefce8" stroke="#18222d" stroke-width="2.4"/>
      <path d="M23.5 10c2.6 4.2 4 9.2 4 14 0 6.5-3.6 10.6-8.8 11.4 3.4-.3 9-3.8 9-11.4 0-5.4-1.6-10.4-4.2-14z" fill="#e5dec5"/>
      <circle cx="13" cy="18" r="3.1" fill="#4ade80" stroke="#15803d" stroke-width="1.2"/>
      <circle cx="22.5" cy="24.5" r="3.6" fill="#4ade80" stroke="#15803d" stroke-width="1.2"/>
      <circle cx="14.5" cy="29" r="2.2" fill="#86efac" stroke="#15803d" stroke-width="1"/>
      <ellipse cx="14" cy="11" rx="2" ry="3.4" transform="rotate(-18 14 11)" fill="#ffffff" opacity="0.85"/>
    </svg>`;
  }
  function renderDsHeartSvg(active) {
    const fill = active ? '#fb7185' : '#475569';
    const stroke = active ? '#881337' : '#1e293b';
    return `<svg class="ds-heart-svg ${active ? 'is-active' : ''}" viewBox="0 0 24 22" width="24" height="22" aria-hidden="true">
      <path d="M12 20.2S2.5 14 2.5 7.2A5 5 0 0 1 12 4.8a5 5 0 0 1 9.5 2.4c0 6.8-9.5 13-9.5 13z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      ${active ? '<circle cx="8" cy="7.5" r="1.7" fill="#ffe4e6"/>' : ''}
    </svg>`;
  }
  function renderDsTmDiscSvg(color = '#3b82f6') {
    return `<svg class="ds-tm-disc" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
      <circle cx="16" cy="16" r="13.2" fill="${color}" stroke="#0f172a" stroke-width="2.2"/>
      <path d="M7 10a11 11 0 0 1 14-4.5" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" opacity="0.55"/>
      <path d="M10 25a11 11 0 0 0 15-8" fill="none" stroke="#0f172a" stroke-width="2" stroke-linecap="round" opacity="0.28"/>
      <circle cx="16" cy="16" r="5.2" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.8"/>
      <circle cx="16" cy="16" r="2.2" fill="#0f172a"/>
    </svg>`;
  }
  function renderDsItemSvg(it) {
    const id = it.id;
    if (it.cat === 'ball') {
      const top = id === 'great_ball' ? '#2563eb' : id === 'ultra_ball' ? '#1e293b' : id === 'master_ball' ? '#7c3aed' : '#e11d48';
      const accent = id === 'great_ball'
        ? '<path d="M5.5 9.5l5.5 3.6-1.8 2.4-5-3zM26.5 9.5l-5.5 3.6 1.8 2.4 5-3z" fill="#ef4444"/>'
        : id === 'ultra_ball'
          ? '<path d="M10.5 4.2h3v8.5h-3zM18.5 4.2h3v8.5h-3zM11 4.2h10v2.6H11z" fill="#facc15"/>'
          : id === 'master_ball'
            ? '<circle cx="9.5" cy="9.5" r="2.8" fill="#f472b6"/><circle cx="22.5" cy="9.5" r="2.8" fill="#f472b6"/><path d="M13 12V8l3 2.5L19 8v4" fill="none" stroke="#fff" stroke-width="1.6"/>'
            : '<path d="M6.5 11.5a9.5 9.5 0 0 1 9.5-6.2" fill="none" stroke="#fda4af" stroke-width="2" stroke-linecap="round"/>';
      return `<svg viewBox="0 0 32 32" width="28" height="28"><circle cx="16" cy="16" r="12.8" fill="#f8fafc"/><path d="M3.2 16a12.8 12.8 0 0 1 25.6 0z" fill="${top}"/>${accent}<line x1="3.2" y1="16" x2="28.8" y2="16" stroke="#0f172a" stroke-width="2.6"/><circle cx="16" cy="16" r="12.8" fill="none" stroke="#0f172a" stroke-width="2.2"/><circle cx="16" cy="16" r="4.2" fill="#fff" stroke="#0f172a" stroke-width="2"/></svg>`;
    }
    if (it.cat === 'med' || id === 'rare_candy') {
      const col = id === 'revive' ? '#facc15' : id === 'full_restore' ? '#38bdf8' : id === 'rare_candy' ? '#60a5fa' : '#4ade80';
      if (id === 'revive') return `<svg viewBox="0 0 32 32" width="28" height="28"><polygon points="16,3 25,16 16,29 7,16" fill="#fde047" stroke="#0f172a" stroke-width="2.2"/><polygon points="16,7 21,16 16,25 11,16" fill="#fef9c3"/></svg>`;
      if (id === 'rare_candy') return `<svg viewBox="0 0 32 32" width="28" height="28"><path d="M5 10l6 6-6 6V10zm22 0l-6 6 6 6V10z" fill="#38bdf8" stroke="#0f172a" stroke-width="2"/><circle cx="16" cy="16" r="7.5" fill="#60a5fa" stroke="#0f172a" stroke-width="2"/><path d="M12.5 13.5a4.5 4.5 0 0 1 5.5-1" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;
      if (id === 'elixir') return `<svg viewBox="0 0 32 32" width="28" height="28"><rect x="12" y="3.5" width="8" height="4.5" rx="1.5" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/><path d="M13 8h6v3.5l5.8 7.6A5.6 5.6 0 0 1 20.3 28H11.7a5.6 5.6 0 0 1-4.5-8.9L13 11.5V8z" fill="#e0f2fe" stroke="#0f172a" stroke-width="2.2" stroke-linejoin="round"/><path d="M9.6 18.2h12.8l1.2 1.6A4.2 4.2 0 0 1 20.2 26.5H11.8a4.2 4.2 0 0 1-3.4-6.7l1.2-1.6z" fill="#a855f7"/><path d="M10.5 18.2h11" stroke="#22d3ee" stroke-width="2" stroke-linecap="round"/><circle cx="13.5" cy="22.5" r="1.4" fill="#67e8f9"/><path d="M12 13.5l-2.5 3.4" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/></svg>`;
      if (id === 'max_elixir') return `<svg viewBox="0 0 32 32" width="28" height="28"><rect x="11.5" y="3" width="9" height="4.5" rx="1.6" fill="#fde047" stroke="#0f172a" stroke-width="2"/><path d="M12.5 7.5h7v3.2l5.6 6.8a5.8 5.8 0 0 1-4.5 9.5H11.4a5.8 5.8 0 0 1-4.5-9.5l5.6-6.8V7.5z" fill="#7c3aed" stroke="#0f172a" stroke-width="2.2" stroke-linejoin="round"/><path d="M9.2 18.6h13.6l1 1.3a4.3 4.3 0 0 1-3.4 6.9H11.6a4.3 4.3 0 0 1-3.4-6.9l1-1.3z" fill="#c084fc"/><path d="M10.2 18.6h11.6" stroke="#facc15" stroke-width="2.2" stroke-linecap="round"/><path d="M16 14.5l1.2 2.8 2.8 1.2-2.8 1.2L16 22.5l-1.2-2.8-2.8-1.2 2.8-1.2z" fill="#fef08a"/><circle cx="6" cy="9" r="1.3" fill="#fde047"/><circle cx="26.5" cy="10.5" r="1.5" fill="#fde047"/></svg>`;
      return `<svg viewBox="0 0 32 32" width="28" height="28"><rect x="11" y="5" width="10" height="5" rx="2" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/><rect x="8" y="10" width="16" height="17" rx="4" fill="${col}" stroke="#0f172a" stroke-width="2.2"/><path d="M16 14v9M11.5 18.5h9" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/></svg>`;
    }
    if (it.cat === 'stone') {
      const col = id === 'fire_stone' ? '#f97316' : id === 'water_stone' ? '#38bdf8' : id === 'thunder_stone' ? '#facc15' : id === 'fairy_stone' ? '#f472b6' : '#94a3b8';
      return `<svg viewBox="0 0 32 32" width="28" height="28"><polygon points="16,3 27,11 23,28 9,28 5,11" fill="${col}" stroke="#0f172a" stroke-width="2.2"/><polygon points="16,7 22,12 19,23 13,23 10,12" fill="#ffffff" opacity="0.38"/></svg>`;
    }
    if (it.cat === 'held') {
      const col = id === 'leftovers' ? '#4ade80' : id === 'life_orb' ? '#a855f7' : id === 'focus_sash' ? '#f43f5e' : id === 'choice_band' ? '#ef4444' : id === 'choice_specs' ? '#38bdf8' : '#fb923c';
      return `<svg viewBox="0 0 32 32" width="28" height="28"><circle cx="16" cy="16" r="12" fill="${col}" stroke="#0f172a" stroke-width="2.2"/><circle cx="12.5" cy="12" r="3.5" fill="#fff" opacity="0.45"/><path d="M11 20l4-8 4 8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }
    // Berry / Breed / Charm
    const col = id === 'razz_berry' ? '#fb7185' : id === 'destiny_knot' ? '#ef4444' : id === 'shiny_charm' ? '#facc15' : '#94a3b8';
    return `<svg viewBox="0 0 32 32" width="28" height="28"><circle cx="16" cy="17" r="10.5" fill="${col}" stroke="#0f172a" stroke-width="2.2"/><path d="M16 4l3 4h-6z" fill="#4ade80" stroke="#0f172a" stroke-width="1.5"/><circle cx="12.5" cy="14" r="2.6" fill="#fff" opacity="0.55"/></svg>`;
  }

  function renderDaycareTab() {
    const allOwned = [...state.party, ...state.box];
    const egDict = isZh() ? catalog.eggGroups : (catalog.eggGroupsEn || catalog.eggGroups);
    const renderParentPen = (slotIdx, label, tagTxt) => {
      const uidVal = state.daycare.slots[slotIdx] || '';
      const chosen = allOwned.find((p) => p.uid === uidVal);
      const sp = chosen?.species;
      return `<div class="ds-nursery-slot ${chosen ? 'is-filled' : ''}">
        <div class="ds-ns-head"><span>${label}</span><small>${tagTxt}</small></div>
        <div class="ds-ns-stage">
          ${chosen
            ? `<span class="ds-ns-shadow"></span>
               <img class="ds-ns-sprite ${slotIdx === 0 ? 'face-r' : ''}" data-sp-id="${sp.id}" data-sp-shiny="${chosen.shiny ? 1 : 0}" data-sp-mode="gif" src="${spGifUrl(sp, chosen.shiny)}" alt="${esc(spName(sp))}" />`
            : `<div class="ds-ns-empty">${isZh() ? '空槽位' : 'EMPTY'}</div>`}
        </div>
        ${chosen
          ? `<div class="ds-ns-meta"><b>${chosen.shiny ? '<span class="ds-star">★</span> ' : ''}${esc(spName(sp))} ${genderBadge(chosen.gender)}</b><span>Lv.${chosen.level} · ${chosen.perfectIvs}V</span></div>
             <div class="ds-ns-eg">${sp.eggGroups.map((g) => `<span class="ds-eg-chip">${esc(egDict[g] || g)}</span>`).join('')}</div>`
          : `<div class="ds-ns-meta muted">${isZh() ? '点击下方下拉栏寄放宝可梦' : 'Pick a Pokémon below'}</div>`}
        <select class="ds-ns-select" data-daycare-slot="${slotIdx}"><option value="">${L('noneOpt')}</option>${allOwned.map((p) => {
          const gStr = p.gender === 'M' ? '♂' : p.gender === 'F' ? '♀' : L('genderNone');
          return `<option value="${p.uid}" ${uidVal === p.uid ? 'selected' : ''}>${esc(spName(p.species))} ${gStr} Lv.${p.level} (${p.perfectIvs}V·${esc(isZh() ? p.natureZh : (p.natureEn || p.natureZh))})</option>`;
        }).join('')}</select>
      </div>`;
    };
    const st = state.daycareStatus;
    const stText = st.ok ? (isZh() ? st.note : (st.noteEn || st.note)) : (isZh() ? st.reason : (st.reasonEn || st.reason));
    const prog = state.daycare.breedProgress || 0;
    const pipHtml = Array.from({ length: 4 }, (_, i) => `<i class="${i < prog ? 'lit' : ''}"></i>`).join('');

    const eggBays = Array.from({ length: 4 }, (_, i) => {
      const e = state.eggs[i];
      if (!e) {
        return `<div class="ds-egg-bay is-empty"><div class="ds-egg-cradle"></div><span>${isZh() ? `孵蛋槽 #${i + 1} · 空` : `Bay #${i + 1} · Empty`}</span></div>`;
      }
      const pct = Math.min(100, Math.round((e.steps / e.needSteps) * 100));
      const bName = isZh() ? e.babyZh : (e.babyEn || catalog.species.find((s) => s.id === e.babyId)?.en || e.babyZh);
      return `<div class="ds-egg-bay ${e.ready ? 'is-ready' : ''}">
        <div class="ds-egg-art">${renderDsEggSvg(e.ready)}</div>
        <div class="ds-egg-info">
          <div class="ds-egg-name">${esc(bName)}${L('eggOf')} <span class="ds-egg-iv">${L('inheritedIvs', { n: e.inheritedCount })}</span></div>
          <div class="ds-egg-track"><i style="width:${pct}%"></i></div>
          <div class="ds-egg-foot">
            <span>${e.steps} / ${e.needSteps} ${isZh() ? '步' : 'steps'}</span>
            ${e.ready
              ? `<button class="ds-cmd-btn gold sm" data-hatch="${e.id}">${L('hatchBtn')}</button>`
              : `<span class="ds-egg-tag">${L('hatching')}</span>`}
          </div>
        </div>
      </div>`;
    }).join('');

    return `<div class="ds-nursery-shell">
      <div class="ds-nursery-topbar">
        <div class="ds-nursery-title"><span class="ds-nursery-dot"></span><span>${isZh() ? '宝可梦培育屋 · 每 4 次提问产 1 颗蛋' : 'POKÉMON NURSERY · 1 EGG PER 4 PROMPTS'}</span></div>
        <span class="ds-flame-pill ${state.hasFlameBody ? 'on' : ''}">${state.hasFlameBody ? (isZh() ? '火焰之躯 ×2 生效中' : 'Flame Body 2× ON') : (isZh() ? '带燃烧虫/火神蛾可×2孵蛋' : 'Flame Body = 2× Hatch')}</span>
      </div>
      <div class="ds-nursery-yard">
        ${renderParentPen(0, isZh() ? '亲代 A' : 'PARENT A', isZh() ? '不变之石位' : 'Everstone')}
        <div class="ds-nursery-center">
          ${renderDsHeartSvg(st.ok)}
          <div class="ds-breed-pips">${pipHtml}</div>
          <span class="ds-breed-frac">${prog}/4</span>
        </div>
        ${renderParentPen(1, isZh() ? '亲代 B' : 'PARENT B', isZh() ? '百变怪通用' : 'Ditto OK')}
      </div>
      <div class="ds-nursery-dial ${st.ok ? 'ok' : ''}">
        <span class="ds-dial-speaker">${isZh() ? '培育屋老爷爷' : 'NURSERY MAN'}</span>
        <span>${esc(stText)}${st.ok ? (isZh() ? `（产蛋进度 ${prog}/4）` : ` (Egg progress ${prog}/4)`) : ''}</span>
      </div>
      <div class="ds-gear-bar">
        <button class="ds-gear-btn ${state.daycare.useDestinyKnot ? 'active' : ''}" data-toggle-breed="destiny_knot" ${(state.bag.destiny_knot || 0) <= 0 ? 'disabled' : ''}>
          <span class="ds-gear-dot knot"></span>
          <span>${isZh() ? '红线 · 遗传5V' : 'Destiny Knot (5IV)'}</span>
          <b>${(state.bag.destiny_knot || 0) <= 0 ? (isZh() ? '未购买' : 'Shop') : state.daycare.useDestinyKnot ? 'ON' : 'OFF'}</b>
        </button>
        <button class="ds-gear-btn ${state.daycare.useEverstone ? 'active' : ''}" data-toggle-breed="everstone" ${(state.bag.everstone || 0) <= 0 ? 'disabled' : ''}>
          <span class="ds-gear-dot stone"></span>
          <span>${isZh() ? '不变之石 · 传性格' : 'Everstone (Nature)'}</span>
          <b>${(state.bag.everstone || 0) <= 0 ? (isZh() ? '未购买' : 'Shop') : state.daycare.useEverstone ? 'ON' : 'OFF'}</b>
        </button>
      </div>
    </div>
    <div class="ds-incubator-shell">
      <div class="ds-pc-head">
        <span>${isZh() ? '孵蛋保育舱' : 'EGG INCUBATOR'} (${state.eggs.length}/4)</span>
        <span class="ds-pc-sub">${isZh() ? '每次手动提问累计步数，满步点击即可破壳' : 'Prompts advance egg steps — hatch when full'}</span>
      </div>
      <div class="ds-egg-grid">${eggBays}</div>
    </div>`;
  }

  function renderBagTab() {
    const allItems = Object.values(catalog.items || {});
    const tms = catalog.tms || [];
    const movesMap = catalog.moves || {};
    const allMons = [...(state.party || []), ...(state.box || [])];
    const equippedMap = {};
    for (const m of allMons) {
      if (m.heldItem) {
        const sp = catalog.species.find((s) => s.id === m.speciesId);
        const nm = sp ? spName(sp) : `#${m.speciesId}`;
        if (!equippedMap[m.heldItem]) equippedMap[m.heldItem] = [];
        equippedMap[m.heldItem].push(nm);
      }
    }

    const ownedItems = allItems
      .map((it) => ({ it, qty: Number(state.bag?.[it.id] || 0), holders: equippedMap[it.id] || [] }))
      .filter((x) => x.qty > 0 || x.holders.length > 0);
    const ownedTms = tms
      .map((tm) => ({ tm, qty: Number(state.bag?.[tm.id] || 0) }))
      .filter((x) => x.qty > 0);

    const ballItems = ownedItems.filter((x) => x.it.cat === 'ball' || x.it.cat === 'berry');
    const medItems = ownedItems.filter((x) => x.it.cat === 'med' || x.it.cat === 'boost');
    const gearItems = ownedItems.filter((x) => x.it.cat === 'stone' || x.it.cat === 'held' || x.it.cat === 'breed' || x.it.cat === 'charm');

    const totalKinds = ownedItems.length + ownedTms.length;
    const totalCount = ownedItems.reduce((s, x) => s + x.qty, 0) + ownedTms.reduce((s, x) => s + x.qty, 0);

    const renderItemCard = ({ it, qty, holders }) => {
      const catLabelMap = isZh()
        ? { ball: '精灵球', berry: '树果', med: '药剂', boost: '糖果', stone: '进化石', held: '携带道具', breed: '培育道具', charm: '重要道具' }
        : { ball: 'Ball', berry: 'Berry', med: 'Medicine', boost: 'Candy', stone: 'Evo Stone', held: 'Held Item', breed: 'Breeding', charm: 'Key Item' };
      const catTag = catLabelMap[it.cat] || it.cat;
      let actionHtml = '';
      if (it.cat === 'med' || it.cat === 'boost') {
        actionHtml = `<button class="ds-buy-btn bag-act" data-jump="party">${isZh() ? '去队伍使用 →' : 'Use in Party →'}</button>`;
      } else if (it.cat === 'stone') {
        actionHtml = `<button class="ds-buy-btn bag-act" data-jump="party">${isZh() ? '去队伍进化 →' : 'Evolve in Party →'}</button>`;
      } else if (it.cat === 'held') {
        actionHtml = `<button class="ds-buy-btn bag-act" data-jump="party">${isZh() ? '去队伍装备 →' : 'Equip in Party →'}</button>`;
      } else if (it.cat === 'breed') {
        actionHtml = `<button class="ds-buy-btn bag-act" data-jump="daycare">${isZh() ? '去培育屋开启 →' : 'Use in Daycare →'}</button>`;
      } else if (it.cat === 'ball' || it.cat === 'berry') {
        actionHtml = `<button class="ds-buy-btn bag-muted" data-jump="wild">${isZh() ? '遭遇战中投掷 →' : 'Use in Battle →'}</button>`;
      } else if (it.cat === 'charm') {
        actionHtml = `<span class="ds-bag-passive">✨ ${isZh() ? '被动生效中' : 'Passive Active'}</span>`;
      }
      const holderChip = holders.length
        ? `<span class="ds-mc-chip ok">${isZh() ? `已装备: ${holders.slice(0, 2).join('、')}${holders.length > 2 ? '…' : ''}` : `Held: ${holders.slice(0, 2).join(', ')}`}</span>`
        : '';
      return `<div class="ds-mart-card">
        <div class="ds-mc-top">
          <div class="ds-mc-ico">${renderDsItemSvg(it)}</div>
          <div class="ds-mc-title">
            <div class="ds-mc-name">${esc(itemName(it))}</div>
            <div class="ds-mc-tags">
              <span class="ds-mc-chip">${esc(catTag)}</span>
              ${holderChip}
            </div>
          </div>
          <span class="ds-mc-bag">×${qty}</span>
        </div>
        <div class="ds-mc-desc">${esc(itemDesc(it))}</div>
        <div class="ds-mc-actions">${actionHtml}</div>
      </div>`;
    };

    const renderTmCard = ({ tm, qty }) => {
      const mv = movesMap[tm.moveId] || { zh: tm.moveId, en: tm.moveId, type: 'normal', power: 60 };
      const tColor = (TYPES[mv.type] && TYPES[mv.type].color) || '#3b82f6';
      const learners = (state.party || []).filter((p) => (tm.learners || []).includes(p.speciesId));
      const targetUid = learners[0]?.uid || state.party?.[0]?.uid || '';
      return `<div class="ds-mart-card is-tm" style="--tm-c:${tColor}">
        <div class="ds-mc-top">
          <div class="ds-mc-ico">${renderDsTmDiscSvg(tColor)}</div>
          <div class="ds-mc-title">
            <div class="ds-mc-name"><span class="ds-tm-code">${tm.code}</span> ${esc(isZh() ? mv.zh : mv.en)}</div>
            <div class="ds-mc-tags">
              ${typePill(mv.type)}
              <span class="ds-mc-chip">${mv.cat === 'status' ? (isZh() ? '变化' : 'STAT') : `${isZh() ? '威力' : 'BP'} ${mv.power}`}</span>
              <span class="ds-mc-chip ${learners.length ? 'ok' : ''}">${isZh() ? `队伍 ${learners.length} 可学` : `${learners.length} can learn`}</span>
            </div>
          </div>
          <span class="ds-mc-bag">×${qty}</span>
        </div>
        <div class="ds-mc-desc">${esc(isZh() ? (mv.desc || tm.desc) : (mv.descEn || tm.descEn))}</div>
        <div class="ds-mc-actions">
          ${targetUid
            ? `<button class="ds-buy-btn candy" data-open-tm="${targetUid}">${isZh() ? '💿 选择宝可梦学习' : '💿 Teach Pokémon'}</button>`
            : `<span class="ds-bag-passive">${isZh() ? '需先拥有同行宝可梦' : 'Need a party Pokémon'}</span>`}
        </div>
      </div>`;
    };

    let cardsHtml = '';
    if (bagPocket === 'balls') cardsHtml = ballItems.map(renderItemCard).join('');
    else if (bagPocket === 'med') cardsHtml = medItems.map(renderItemCard).join('');
    else if (bagPocket === 'tm') cardsHtml = ownedTms.map(renderTmCard).join('');
    else if (bagPocket === 'gear') cardsHtml = gearItems.map(renderItemCard).join('');
    else cardsHtml = [...ownedItems.map(renderItemCard), ...ownedTms.map(renderTmCard)].join('');

    const emptyHtml = `<div class="ds-pc-empty">${isZh()
      ? '这个口袋里还没有道具，去迷宫里捡精灵球宝箱或去友好商店补货吧！'
      : 'This pocket is empty. Pick up item balls in the dungeon or visit Poké Mart!'}</div>`;

    return `<div class="ds-mart-shell ds-bag-shell">
      <div class="ds-mart-awning bag-awning"></div>
      <div class="ds-mart-header bag-header">
        <div class="ds-mart-brand">
          <span class="ds-mart-badge bag-badge">BAG</span>
          <div>
            <div class="ds-mart-title">${isZh() ? '训练家背包' : 'TRAINER BAG'}</div>
            <div class="ds-mart-sub">${isZh() ? `共 ${totalKinds} 种 · ${totalCount} 件（迷宫拾取与商店购入均在此查看）` : `${totalKinds} kinds · ${totalCount} items total`}</div>
          </div>
        </div>
        <div class="ds-mart-wallet">
          <span>🪙 <b>${state.coins}</b></span>
          <button class="ds-bag-shop-link" data-jump="shop">${isZh() ? '🛒 去商店' : '🛒 Mart'}</button>
        </div>
      </div>
      <div class="ds-mart-pockets ds-bag-pockets">
        <button class="ds-pocket-btn" data-bag-pocket="all" aria-pressed="${bagPocket === 'all'}">${isZh() ? '全部' : 'All'} <small>${totalKinds}</small></button>
        <button class="ds-pocket-btn" data-bag-pocket="balls" aria-pressed="${bagPocket === 'balls'}">${isZh() ? '球/树果' : 'Balls'} <small>${ballItems.length}</small></button>
        <button class="ds-pocket-btn" data-bag-pocket="med" aria-pressed="${bagPocket === 'med'}">${isZh() ? '药剂/糖' : 'Meds'} <small>${medItems.length}</small></button>
        <button class="ds-pocket-btn" data-bag-pocket="tm" aria-pressed="${bagPocket === 'tm'}">${isZh() ? '技能机' : 'TMs'} <small>${ownedTms.length}</small></button>
        <button class="ds-pocket-btn" data-bag-pocket="gear" aria-pressed="${bagPocket === 'gear'}">${isZh() ? '进化/携带' : 'Gear'} <small>${gearItems.length}</small></button>
      </div>
      ${cardsHtml ? `<div class="ds-mart-grid">${cardsHtml}</div>` : emptyHtml}
    </div>`;
  }

  function renderShopTab() {
    const candies = state.bag.rare_candy || 0;
    const tms = catalog.tms || [];
    const movesMap = catalog.moves || {};
    const allItems = Object.values(catalog.items);
    const supplyItems = allItems.filter((it) => it.cat !== 'held');
    const heldItems = allItems.filter((it) => it.cat === 'held');

    let shelfHtml = '';
    if (shopPocket === 'tm') {
      shelfHtml = `<div class="ds-mart-grid">${tms.map((tm) => {
        const mv = movesMap[tm.moveId] || { zh: tm.moveId, en: tm.moveId, type: 'normal', power: 60 };
        const tColor = (TYPES[mv.type] && TYPES[mv.type].color) || '#3b82f6';
        const owned = state.bag[tm.id] || 0;
        const partyCan = state.party.filter((p) => tm.learners.includes(p.speciesId)).length;
        const coinPrice = tm.price || 750;
        return `<div class="ds-mart-card is-tm" style="--tm-c:${tColor}">
          <div class="ds-mc-top">
            <div class="ds-mc-ico">${renderDsTmDiscSvg(tColor)}</div>
            <div class="ds-mc-title">
              <div class="ds-mc-name"><span class="ds-tm-code">${tm.code}</span> ${esc(isZh() ? mv.zh : mv.en)}</div>
              <div class="ds-mc-tags">
                ${typePill(mv.type)}
                <span class="ds-mc-chip">${mv.cat === 'status' ? (isZh() ? '变化' : 'STAT') : `${isZh() ? '威力' : 'BP'} ${mv.power}`}</span>
                <span class="ds-mc-chip ok">${isZh() ? `队伍 ${partyCan} 可学` : `${partyCan} can learn`}</span>
              </div>
            </div>
            <span class="ds-mc-bag">×${owned}</span>
          </div>
          <div class="ds-mc-desc">${esc(isZh() ? (mv.desc || tm.desc) : (mv.descEn || tm.descEn))}</div>
          <div class="ds-mc-actions dual">
            <button class="ds-buy-btn coin" data-buy-tm="${tm.id}" ${state.coins < coinPrice ? 'disabled' : ''}>🪙 ${coinPrice}</button>
            <button class="ds-buy-btn candy" data-exchange-tm="${tm.id}" ${candies < tm.candyCost ? 'disabled' : ''}>🍬 ×${tm.candyCost}</button>
          </div>
        </div>`;
      }).join('')}</div>`;
    } else {
      const list = shopPocket === 'held' ? heldItems : supplyItems;
      shelfHtml = `<div class="ds-mart-grid">${list.map((it) => {
        const owned = state.bag[it.id] || 0;
        const boughtCharm = it.id === 'shiny_charm' && owned > 0;
        return `<div class="ds-mart-card">
          <div class="ds-mc-top">
            <div class="ds-mc-ico">${renderDsItemSvg(it)}</div>
            <div class="ds-mc-title">
              <div class="ds-mc-name">${esc(itemName(it))}</div>
              <div class="ds-mc-desc">${esc(itemDesc(it))}</div>
            </div>
            <span class="ds-mc-bag">×${owned}</span>
          </div>
          <div class="ds-mc-actions">
            <button class="ds-buy-btn ${boughtCharm ? 'owned' : 'coin'}" data-buy="${it.id}" ${boughtCharm || state.coins < it.price ? 'disabled' : ''}>${boughtCharm ? L('activeCharm') : `🪙 ${it.price} · ${L('buy')}`}</button>
          </div>
        </div>`;
      }).join('')}</div>`;
    }

    return `<div class="ds-mart-shell">
      <div class="ds-mart-awning"></div>
      <div class="ds-mart-header">
        <div class="ds-mart-brand">
          <span class="ds-mart-badge">MART</span>
          <div>
            <div class="ds-mart-title">${isZh() ? '宝可梦友好商店' : 'POKÉ MART'}</div>
            <div class="ds-mart-sub">${isZh() ? '一次性技能机可购可捡 · 对战道具在队伍页装备' : 'Single-use TMs & Held Items for Battle'}</div>
          </div>
        </div>
        <div class="ds-mart-wallet">
          <span>🪙 <b>${state.coins}</b></span>
          <span>🍬 <b>${candies}</b></span>
        </div>
      </div>
      <div class="ds-mart-pockets">
        <button class="ds-pocket-btn" data-shop-pocket="supply" aria-pressed="${shopPocket === 'supply'}">${isZh() ? '精灵球与补给' : 'Balls & Meds'}</button>
        <button class="ds-pocket-btn" data-shop-pocket="held" aria-pressed="${shopPocket === 'held'}">${isZh() ? '对战携带道具' : 'Held Items'} <small>${heldItems.length}</small></button>
        <button class="ds-pocket-btn" data-shop-pocket="tm" aria-pressed="${shopPocket === 'tm'}">${isZh() ? '技能机专柜 TM' : 'TM Dept.'} <small>${tms.length}</small></button>
      </div>
      ${shelfHtml}
    </div>`;
  }

  function renderDexTab() {
    const seenTotal = state.pokedexSeenCount ?? Object.values(state.pokedex || {}).filter((x) => x.seen > 0 || x.caught > 0).length;
    const seenOnlyTotal = Math.max(0, seenTotal - state.pokedexCount);
    const list = catalog.species.filter((sp) => {
      const entry = state.pokedex[sp.id];
      const caught = Boolean(entry && entry.caught > 0);
      const seen = Boolean(caught || (entry && entry.seen > 0));
      if (dexFilter === 'caught') return caught;
      if (dexFilter === 'seen') return seen && !caught;
      if (dexFilter === 'unseen') return !seen;
      return true;
    });

    const cells = list.map((sp) => {
      const entry = state.pokedex[sp.id];
      const caught = Boolean(entry && entry.caught > 0);
      const seen = Boolean(caught || (entry && entry.seen > 0));
      const hasShiny = Boolean(entry && entry.shiny > 0);
      const cls = caught ? 'is-caught' : seen ? 'is-seen' : 'is-unseen';
      const statusBadge = caught
        ? (hasShiny
          ? `<span class="ds-dex-badge shiny">★</span>`
          : `<svg class="ds-dex-ball" viewBox="0 0 20 20" width="12" height="12"><circle cx="10" cy="10" r="8.2" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/><path d="M1.8 10a8.2 8.2 0 0 1 16.4 0z" fill="#ef4444"/><line x1="1.8" y1="10" x2="18.2" y2="10" stroke="#0f172a" stroke-width="2"/><circle cx="10" cy="10" r="2.6" fill="#fff" stroke="#0f172a" stroke-width="1.6"/></svg>`)
        : seen
          ? `<span class="ds-dex-badge seen">${isZh() ? '已遇' : 'SEEN'}</span>`
          : '';
      return `<button type="button" class="ds-dex-cell ${cls}" data-open-dex="${sp.id}" title="${seen ? `${esc(spName(sp))} #${sp.id} · ${isZh() ? '点击查看图鉴介绍' : 'Click for Pokédex entry'}` : `#${sp.id} ??? · ${isZh() ? '点击查看栖息线索' : 'Click for habitat clue'}`}">
        <div class="ds-dex-top"><span class="ds-dex-num">#${String(sp.id).padStart(3, '0')}</span>${statusBadge}</div>
        <img loading="lazy" decoding="async" src="${spArtUrl(sp, hasShiny)}" onerror="this.onerror=null;this.src='${hasShiny ? (sp.cdnArtShiny || sp.ghArtShiny || sp.pixelPngShiny) : (sp.cdnArt || sp.ghArt || sp.pixelPng)}'" alt="" />
        <div class="ds-dex-name">${seen ? esc(spName(sp)) : '???'}</div>
      </button>`;
    }).join('');

    return `<div class="ds-dex-shell">
      <div class="ds-dex-header">
        <div class="ds-dex-brand">
          <span class="ds-dex-lens"></span>
          <div>
            <div class="ds-dex-title">${isZh() ? '宝可梦图鉴 · POKÉDEX' : 'POKÉDEX'}</div>
            <div class="ds-dex-sub">${isZh() ? `已收服 ${state.pokedexCount}/${state.totalSpecies} · 已遇见 ${seenTotal}/${state.totalSpecies} · 闪光 ${state.stats.shinyCount}` : `Caught ${state.pokedexCount}/${state.totalSpecies} · Seen ${seenTotal}/${state.totalSpecies} · Shiny ${state.stats.shinyCount}`}</div>
          </div>
        </div>
      </div>
      <div class="ds-dex-filters">
        <button class="ds-dex-fbtn" data-dex-filter="all" aria-pressed="${dexFilter === 'all'}">${isZh() ? '全部' : 'All'} <small>${state.totalSpecies}</small></button>
        <button class="ds-dex-fbtn" data-dex-filter="caught" aria-pressed="${dexFilter === 'caught'}">${isZh() ? '已收服' : 'Caught'} <small>${state.pokedexCount}</small></button>
        <button class="ds-dex-fbtn" data-dex-filter="seen" aria-pressed="${dexFilter === 'seen'}">${isZh() ? '已遇见未抓' : 'Seen Only'} <small>${seenOnlyTotal}</small></button>
        <button class="ds-dex-fbtn" data-dex-filter="unseen" aria-pressed="${dexFilter === 'unseen'}">${isZh() ? '未发现' : 'Unseen'} <small>${Math.max(0, state.totalSpecies - seenTotal)}</small></button>
      </div>
      ${list.length ? `<div class="ds-dex-grid">${cells}</div>` : `<div class="ds-pc-empty">${isZh() ? '当前分类下暂无宝可梦记录' : 'No Pokémon in this filter yet'}</div>`}
    </div>`;
  }

  function moveCatLabel(cat) {
    return cat === 'status' ? (isZh() ? '变化' : 'Status') : cat === 'spec' ? (isZh() ? '特殊' : 'Special') : (isZh() ? '物理' : 'Physical');
  }
  function moveDescText(mv, fallbackZh = '', fallbackEn = '') {
    if (!mv) return '';
    return isZh() ? (mv.desc || fallbackZh || '运用招式进行攻击。') : (mv.descEn || mv.desc || fallbackEn || 'Attacks with this move.');
  }

  function renderDexDetailModal(speciesId, showShiny = false) {
    const sp = (catalog.species || []).find((s) => s.id === Number(speciesId));
    if (!sp) return '';
    const entry = state.pokedex?.[sp.id];
    const caught = Boolean(entry && entry.caught > 0);
    const seen = Boolean(caught || (entry && entry.seen > 0));
    const hasShiny = Boolean(entry && entry.shiny > 0);
    const useShinyArt = Boolean(showShiny && (hasShiny || caught));
    const habitats = (catalog.zones || []).filter((z) => (z.pool || []).some((p) => p.id === sp.id));
    const habitatHtml = habitats.length
      ? habitats.map((z) => `<span class="dex-hab-chip">${z.icon} ${esc(zoneName(z))}</span>`).join('')
      : `<span class="dex-hab-chip">${isZh() ? '🌟 进化 / 孵蛋获得' : '🌟 Evolution / Breeding'}</span>`;

    if (!seen) {
      return `<div class="modal-backdrop" data-close-modal="1"><div class="modal-box dex-modal-box" style="max-width:420px;text-align:left">
        <div class="dex-m-head">
          <span class="dex-m-num">#${String(sp.id).padStart(3, '0')}</span>
          <b>??? · ${isZh() ? '未发现的宝可梦' : 'Unseen Pokémon'}</b>
        </div>
        <div style="display:flex;align-items:center;gap:14px;padding:10px 0">
          <div class="dex-m-art unseen"><img data-sp-id="${sp.id}" data-sp-shiny="0" data-sp-mode="art" src="${spArtUrl(sp, false)}" alt="???" /></div>
          <div style="font-size:12px;color:#334155;line-height:1.6">
            <div style="margin-bottom:6px">${isZh() ? '尚未在迷宫草丛或训练家对战中遇见该宝可梦。' : 'You have not encountered this Pokémon yet.'}</div>
            <div><b>${isZh() ? '🗺️ 栖息线索：' : '🗺️ Habitat Clue: '}</b>${habitatHtml}</div>
          </div>
        </div>
        <button class="act-btn gold" style="width:100%" data-close-modal="1">${L('modalClose')}</button>
      </div></div>`;
    }

    const genus = isZh() ? (sp.genusZh || '宝可梦') : (sp.genusEn || 'Pokémon');
    const lore = isZh()
      ? (sp.dexZh || `${sp.zh}栖息在自然秘境之中，拥有独特的属性与战斗潜能。`)
      : (sp.dexEn || `${sp.en || sp.zh} inhabits wild habitats and possesses distinctive battle traits.`);
    const bs = sp.baseStats || { hp: 60, atk: 60, def: 60, spa: 60, spd: 60, spe: 60 };
    const bsRows = (isZh()
      ? [['hp', 'HP'], ['atk', '攻击'], ['def', '防御'], ['spa', '特攻'], ['spd', '特防'], ['spe', '速度']]
      : [['hp', 'HP'], ['atk', 'Atk'], ['def', 'Def'], ['spa', 'SpA'], ['spd', 'SpD'], ['spe', 'Spe']]
    ).map(([k, lbl]) => {
      const val = bs[k] || 50;
      const pct = Math.min(100, Math.round((val / 160) * 100));
      const tier = val >= 110 ? 'hi' : val >= 75 ? 'mid' : 'lo';
      return `<div class="dex-bs-row"><span>${lbl}</span><b>${val}</b><div class="dex-bs-bar"><i class="${tier}" style="width:${pct}%"></i></div></div>`;
    }).join('');

    // Build family evolution chain
    const rootId = sp.babyId || sp.id;
    const chainIds = [];
    const visit = (cid) => {
      if (!cid || chainIds.includes(cid)) return;
      const csp = (catalog.species || []).find((x) => x.id === cid);
      if (!csp) return;
      chainIds.push(cid);
      const evs = csp.evo ? (Array.isArray(csp.evo) ? csp.evo : [csp.evo]) : [];
      evs.forEach((e) => visit(e.to));
    };
    visit(rootId);
    const evoChainHtml = chainIds.length > 1
      ? `<div class="dex-evo-strip">${chainIds.map((cid) => {
          const csp = catalog.species.find((x) => x.id === cid);
          const cSeen = Boolean(state.pokedex?.[cid]?.seen > 0 || state.pokedex?.[cid]?.caught > 0);
          return `<button type="button" class="dex-evo-node ${cid === sp.id ? 'current' : ''}" data-open-dex="${cid}">
            <img class="${cSeen ? '' : 'unseen'}" data-sp-id="${csp.id}" data-sp-shiny="0" data-sp-mode="art" src="${spArtUrl(csp, false)}" alt="" />
            <span>${cSeen ? esc(spName(csp)) : '???'}</span>
          </button>`;
        }).join('<span class="dex-evo-arr">→</span>')}</div>`
      : '';

    return `<div class="modal-backdrop" data-close-modal="1"><div class="modal-box dex-modal-box" style="max-width:455px;text-align:left">
      <div class="dex-m-head">
        <div>
          <span class="dex-m-num">#${String(sp.id).padStart(3, '0')}</span>
          <b class="dex-m-title">${esc(spName(sp))}</b>
          <small class="dex-m-genus">${esc(genus)}</small>
        </div>
        <div style="display:flex;gap:5px;align-items:center">
          ${caught ? `<button type="button" class="dex-shiny-toggle ${useShinyArt ? 'on' : ''}" data-dex-shiny="1">★ ${isZh() ? '闪光图鉴' : 'Shiny'}</button>` : ''}
          <span class="dex-m-status ${caught ? 'caught' : 'seen'}">${caught ? (isZh() ? `已收服 ×${entry.caught}` : `Caught ×${entry.caught}`) : (isZh() ? '已遇见' : 'Seen')}</span>
        </div>
      </div>
      <div class="dex-m-hero">
        <div class="dex-m-art ${useShinyArt ? 'shiny' : ''}"><img data-sp-id="${sp.id}" data-sp-shiny="${useShinyArt ? 1 : 0}" data-sp-mode="art" src="${spArtUrl(sp, useShinyArt)}" alt="${esc(spName(sp))}" /></div>
        <div class="dex-m-meta">
          <div style="display:flex;gap:4px;flex-wrap:wrap">${sp.types.map(typePill).join('')}</div>
          <div class="dex-m-kv"><span>${isZh() ? '身高 / 体重' : 'HT / WT'}</span><b>${sp.heightM ?? '—'} m · ${sp.weightKg ?? '—'} kg</b></div>
          <div class="dex-m-kv"><span>${isZh() ? '特性 / 梦特性' : 'Abilities'}</span><div class="dex-ab-list">${(() => {
            const abs = Array.isArray(sp.abilities) && sp.abilities.length ? sp.abilities : (sp.ability ? [sp.ability] : []);
            const regs = abs.filter((a) => !a.hidden);
            const ha = abs.find((a) => a.hidden);
            const regHtml = regs.map((a) => `<span class="dex-ab-tag">${esc(isZh() ? a.zh : a.en)}</span>`).join('');
            const haHtml = ha ? `<span class="dex-ab-tag ha">✨${isZh() ? '梦·' : 'HA·'}${esc(isZh() ? ha.zh : ha.en)}</span>` : '';
            return regHtml + haHtml;
          })()}</div></div>
          <div class="dex-m-kv"><span>${isZh() ? '栖息地图' : 'Habitat'}</span><div style="display:flex;gap:4px;flex-wrap:wrap">${habitatHtml}</div></div>
        </div>
      </div>
      <div class="dex-m-lore">
        <div class="dex-m-lore-tag">📖 ${isZh() ? '图鉴介绍' : 'POKÉDEX ENTRY'}</div>
        <p>${esc(lore)}</p>
      </div>
      <div class="dex-m-stats">
        <div class="dex-m-st-head"><span>${isZh() ? '种族值分布' : 'BASE STATS'}</span><b>${isZh() ? `总和 ${sp.bst}` : `BST ${sp.bst}`}</b></div>
        ${bsRows}
      </div>
      ${evoChainHtml}
      <button class="act-btn gold" style="width:100%;margin-top:8px" data-close-modal="1">${L('modalClose')}</button>
    </div></div>`;
  }

  function renderModal() {
    if (!modal && Array.isArray(state?.pendingLearns) && state.pendingLearns.length > 0 && !document.querySelector('.anim-backdrop')) {
      const req = state.pendingLearns[0];
      const sp = req.species;
      const mv = req.move;
      const pwrTxt = mv.cat === 'status' ? (isZh() ? '变化' : 'STATUS') : `${isZh() ? '威力' : 'PWR'} ${mv.power}`;
      const accTxt = mv.acc === true ? (isZh() ? '必中' : '—') : `${mv.acc ?? 100}%`;
      return `<div class="modal-backdrop"><div class="modal-box" style="max-width:455px;text-align:left">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
          <img data-sp-id="${sp.id}" data-sp-shiny="${req.shiny ? 1 : 0}" data-sp-mode="art" src="${spArtUrl(sp, req.shiny)}" style="width:58px;height:58px;object-fit:contain;margin:0" alt="" />
          <div>
            <h2 style="margin:0 0 3px;font-size:16px">${isZh() ? `${esc(req.pokemonZh)} 升到 Lv.${req.level}！` : `${esc(req.pokemonEn)} reached Lv.${req.level}!`}</h2>
            <div style="font-size:12px;color:#334155">${isZh() ? '想要学习新招式：' : 'Wants to learn:'} <b>${esc(isZh() ? mv.zh : mv.en)}</b></div>
          </div>
        </div>
        <div class="learn-new-card">
          <div class="learn-mv-top">
            <b>✨ ${esc(isZh() ? mv.zh : mv.en)}</b>
            <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap">
              ${typePill(mv.type)}
              <span class="rarity-tag">${moveCatLabel(mv.cat)}</span>
              <span class="rarity-tag">${pwrTxt}</span>
              <span class="rarity-tag">${isZh() ? '命中' : 'ACC'} ${accTxt}</span>
              <span class="rarity-tag">PP ${mv.pp || 15}</span>
            </div>
          </div>
          <div class="learn-mv-desc">${esc(moveDescText(mv))}</div>
        </div>
        <div style="font-size:11.5px;font-weight:700;color:#475569;margin:8px 0 6px">${isZh() ? '已学会 4 个招式，点击下方任一旧招式将其遗忘并替换：' : 'Already knows 4 moves — click an old move below to replace it:'}</div>
        <div class="learn-old-grid">${(req.currentMoves || []).map((cm, i) => {
          const cp = cm.cat === 'status' ? (isZh() ? '变化' : 'STAT') : `${isZh() ? '威力' : 'BP'} ${cm.power}`;
          const ca = cm.acc === true ? (isZh() ? '必中' : '—') : `${cm.acc ?? 100}%`;
          return `<button class="tm-slot-btn rich" data-resolve-learn="${req.id}" data-learn-slot="${i}">
            <div class="tm-sb-r1"><b>${i + 1}. ${esc(isZh() ? cm.zh : cm.en)}</b>${typePill(cm.type)}</div>
            <div class="tm-sb-meta">${moveCatLabel(cm.cat)} · ${cp} · ${isZh() ? '命中' : 'ACC'} ${ca} · PP ${cm.pp || 15}</div>
            <div class="tm-sb-desc">${esc(moveDescText(cm))}</div>
          </button>`;
        }).join('')}</div>
        <button class="act-btn ghost" style="width:100%;margin-top:8px" data-resolve-learn="${req.id}" data-learn-slot="-1">${isZh() ? `放弃学习 ${mv.zh}` : `Don't learn ${mv.en}`}</button>
      </div></div>`;
    }
    if (!modal) return '';
    if (modal.kind === 'dex_detail') {
      return renderDexDetailModal(modal.speciesId, Boolean(modal.showShiny));
    }
    if (modal.kind === 'teach_tm') {
      const allOwned = [...state.party, ...state.box];
      const poke = allOwned.find((p) => p.uid === modal.uid);
      if (!poke) { modal = null; return ''; }
      const sp = poke.species;
      const moves = poke.moveDetails || [];
      const slotIdx = Math.min(modal.slotIndex || 0, Math.max(0, moves.length - 1));
      const selOldMv = moves[slotIdx] || null;
      const ownedTms = (catalog.tms || []).filter((tm) => (state.bag[tm.id] || 0) > 0)
        .sort((a, b) => Number(b.learners.includes(poke.speciesId)) - Number(a.learners.includes(poke.speciesId)));
      const movesMap = catalog.moves || {};
      return `<div class="modal-backdrop" data-close-modal="1"><div class="modal-box" style="max-width:460px;text-align:left">
        <h2 style="margin:0 0 8px;font-size:16.5px;text-align:center">${L('tmModalTitle', { name: esc(spName(sp)) })}</h2>
        <div style="font-size:11.5px;color:#456064;margin-bottom:5px">${L('tmChooseSlot')}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px">${moves.map((m, i) => {
          const mp = m.cat === 'status' ? (isZh() ? '变化' : 'STAT') : `${isZh() ? '威力' : 'BP'} ${m.power}`;
          return `<button class="tm-slot-btn" data-tm-slot="${i}" aria-pressed="${i === slotIdx}">${i + 1}. ${esc(isZh() ? m.zh : m.en)} <span style="opacity:.75">(${mp})</span></button>`;
        }).join('')}</div>
        ${selOldMv ? `<div class="tm-old-preview"><b>${isZh() ? `当前替换槽位 #${slotIdx + 1}：` : `Replacing Slot #${slotIdx + 1}: `}${esc(isZh() ? selOldMv.zh : selOldMv.en)}</b> (${moveCatLabel(selOldMv.cat)} · ${selOldMv.cat === 'status' ? '—' : `${isZh() ? '威力' : 'PWR'} ${selOldMv.power}`} · PP ${selOldMv.maxPp || selOldMv.pp || 15})<br><span>${esc(moveDescText(selOldMv))}</span></div>` : ''}
        <div style="max-height:245px;overflow-y:auto;display:grid;gap:7px;margin-bottom:10px">${
          ownedTms.length === 0
            ? `<div class="empty-box" style="padding:12px">${L('tmNoOwned')}</div>`
            : ownedTms.map((tm) => {
                const mv = movesMap[tm.moveId] || { zh: tm.moveId, en: tm.moveId, icon: '💿', type: 'normal', power: 60, pp: 15 };
                const compat = tm.learners.includes(poke.speciesId);
                const known = (poke.moves || []).includes(tm.moveId);
                const accTxt = mv.acc === true ? (isZh() ? '必中' : '—') : `${mv.acc ?? 100}%`;
                const pwrTxt = mv.cat === 'status' ? (isZh() ? '变化' : 'Status') : `${isZh() ? '威力' : 'BP'} ${mv.power}`;
                return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;border:1.5px solid ${compat ? '#86efac' : '#e2e8f0'};background:${compat ? '#f0fdf4' : '#f8fafc'}">
                  <div style="min-width:0;flex:1">
                    <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:12.5px;font-weight:850">
                      <span>${tm.code} ${esc(isZh() ? mv.zh : mv.en)}</span>
                      ${typePill(mv.type)}
                      <span class="rarity-tag">${moveCatLabel(mv.cat)} · ${pwrTxt} · ${isZh() ? '命中' : 'ACC'} ${accTxt}</span>
                      <span class="rarity-tag">×${state.bag[tm.id]}</span>
                    </div>
                    <div style="font-size:11px;color:#334155;margin-top:3px;line-height:1.4">${esc(moveDescText(mv, tm.desc, tm.descEn))}</div>
                    <div style="font-size:10.5px;font-weight:700;color:${compat ? '#0f766e' : '#b91c1c'};margin-top:2px">${known ? L('tmAlreadyKnows') : compat ? L('tmCompatYes') : L('tmCompatNo')} · PP ${mv.pp || 15}</div>
                  </div>
                  <button class="act-btn ${compat && !known ? 'gold' : 'ghost'}" data-do-teach="${tm.id}" ${!compat || known ? 'disabled' : ''}>${L('tmTeachBtn')}</button>
                </div>`;
              }).join('')
        }</div>
        <button class="act-btn ghost" style="width:100%" data-close-modal="1">${L('tmClose')}</button>
      </div></div>`;
    }
    if (modal.kind === 'swap_box') {
      const boxMon = (state.box || []).find((p) => p.uid === modal.boxUid);
      if (!boxMon) return '';
      const bSp = boxMon.species;
      const partyCards = (state.party || []).map((pm, idx) => {
        const pSp = pm.species;
        const hp = pm.hp ?? pm.maxHp ?? 1;
        const mx = pm.maxHp || 1;
        const pct = Math.max(0, Math.min(100, Math.round((hp / mx) * 100)));
        const barCol = pct > 50 ? '#22c55e' : pct > 20 ? '#eab308' : '#ef4444';
        return `<button type="button" class="swap-box-card" data-confirm-swap-box="${boxMon.uid}" data-party-uid="${pm.uid}">
          <img data-sp-id="${pSp.id}" data-sp-shiny="${pm.shiny ? 1 : 0}" src="${spGifUrl(pSp, pm.shiny)}" alt="" />
          <div class="swap-box-meta">
            <div class="swap-box-name">${idx === 0 ? `<span class="swap-lead-tag">${isZh() ? '首位' : 'LEAD'}</span>` : ''}${pm.shiny ? '★' : ''}${esc(pm.nickname || spName(pSp))} <small>Lv.${pm.level}</small></div>
            <div class="swap-box-types">${pSp.types.map(typePill).join('')}</div>
            <div class="swap-box-hp"><span class="swap-hp-bar"><i style="width:${pct}%;background:${barCol}"></i></span><span>${hp}/${mx}</span></div>
          </div>
          <span class="swap-box-cta">${isZh() ? '替换' : 'Swap'}</span>
        </button>`;
      }).join('');
      return `<div class="modal-backdrop" data-close-modal="1"><div class="modal-box" style="max-width:460px;text-align:left">
        <h2 style="margin:0 0 8px;font-size:16px;text-align:center">🔄 ${isZh() ? '选择要替换的同行宝可梦' : 'Choose a Party Pokémon to Swap'}</h2>
        <div class="swap-box-incoming">
          <img data-sp-id="${bSp.id}" data-sp-shiny="${boxMon.shiny ? 1 : 0}" src="${spGifUrl(bSp, boxMon.shiny)}" alt="" />
          <div>
            <div style="font-weight:850;font-size:13.5px">${isZh() ? '即将取出：' : 'Incoming: '}${boxMon.shiny ? '★' : ''}${esc(boxMon.nickname || spName(bSp))} Lv.${boxMon.level}</div>
            <div style="display:flex;gap:4px;margin-top:3px;flex-wrap:wrap">${bSp.types.map(typePill).join('')}<span class="rarity-tag">${esc(isZh() ? (boxMon.ability?.zh || bSp.ability?.zh) : (boxMon.ability?.en || bSp.ability?.en))}</span></div>
          </div>
        </div>
        <div class="swap-box-grid">${partyCards}</div>
        <button class="act-btn ghost" style="width:100%;margin-top:10px" data-close-modal="1">${isZh() ? '取消' : 'Cancel'}</button>
      </div></div>`;
    }
    if (modal.kind === 'stairs') {
      const dg = state.dungeon || { floor: modal.floor || 1, floorCredits: 0 };
      const credits = dg.floorCredits || 0;
      const trnCnt = state.wildQueue.filter((w) => w.isTrainer).length;
      const wildCnt = state.wildQueue.filter((w) => !w.isTrainer).length;
      const pickCnt = (state.mapPickups || []).length;
      const nextFloor = (dg.floor || 1) + 1;
      const remainText = (trnCnt > 0 || wildCnt > 0 || pickCnt > 0)
        ? (isZh()
          ? `本层还有 <b>${trnCnt} 位训练家(EXP×2)</b> · <b>${wildCnt} 只野生宝可梦</b> · <b>${pickCnt} 个道具</b> 未探索`
          : `${trnCnt} Trainer(s) (2× EXP), ${wildCnt} wild Pokémon & ${pickCnt} pickup(s) remain on this floor`)
        : (isZh() ? '本层训练家、宝物与野生宝可梦已全部探索完毕！' : 'This floor has been fully explored!');
      return `<div class="modal-backdrop" data-close-modal="1"><div class="modal-box" style="max-width:390px">
        <h2 style="margin:0 0 6px;font-size:17px">🪜 ${isZh() ? `通往 B${nextFloor}F 的楼梯` : `Stairs to B${nextFloor}F`}</h2>
        <p style="margin:0 0 10px;font-size:12.5px;color:#365257;line-height:1.55">${remainText}</p>
        ${credits <= 0 ? `<div style="font-size:12px;color:#9a3412;background:#fef3c7;border:1px solid #fcd34d;border-radius:9px;padding:7px 10px;margin-bottom:10px">🔒 ${isZh() ? `当前可探索新层为 0，向 Codex / Gemini 再发 1 次提问即可解锁 B${nextFloor}F` : `0 floor credits left — send 1 prompt to unlock B${nextFloor}F`}</div>` : ''}
        <div style="display:grid;gap:8px">
          ${credits > 0
            ? `<button class="act-btn gold" style="width:100%" data-confirm-descend="1">🪜 ${isZh() ? `前往下一层 B${nextFloor}F (余 ${credits} 层)` : `Descend to B${nextFloor}F (${credits} left)`}</button>`
            : `<button class="act-btn gold" style="width:100%" data-unlock-stairs="1">✏️ ${isZh() ? '模拟提问 +1 立刻解锁下层' : 'Simulate Prompt +1 to Unlock'}</button>`}
          <button class="act-btn ghost" style="width:100%" data-close-modal="1">🧭 ${isZh() ? '继续探索本层' : 'Keep Exploring This Floor'}</button>
        </div>
      </div></div>`;
    }
    if (modal.kind === 'sponsor') {
      return `<div class="modal-backdrop" data-close-modal="1"><div class="modal-box" style="max-width:420px">
        <h2 style="margin:0 0 6px;font-size:18px">${L('sponsorTitle')}</h2>
        <p style="margin:0 0 12px;font-size:12.5px;color:#456064;line-height:1.55">${L('sponsorDesc')}</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px">
          <div style="background:#f3faf5;border:1.5px solid #bfe6cb;border-radius:12px;padding:8px">
            <img src="/assets/sponsor-wechat.jpg" alt="WeChat Pay" style="width:100%;height:auto;border-radius:8px;margin:0 0 4px" />
            <div style="font-size:11.5px;font-weight:800;color:#07c160">${isZh() ? '微信支付' : 'WeChat Pay'}</div>
          </div>
          <div style="background:#f2f7ff;border:1.5px solid #bdd7ff;border-radius:12px;padding:8px">
            <img src="/assets/sponsor-alipay.jpg" alt="Alipay" style="width:100%;height:auto;border-radius:8px;margin:0 0 4px" />
            <div style="font-size:11.5px;font-weight:800;color:#1677ff">${isZh() ? '支付宝' : 'Alipay'}</div>
          </div>
        </div>
        <div style="display:grid;gap:8px;margin-bottom:10px">
          <a class="act-btn" style="display:flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;min-height:36px;background:linear-gradient(180deg,#f43f5e,#be123c);color:#fff;border-color:#881337" href="https://github.com/sponsors/zbliu98" target="_blank" rel="noopener noreferrer">💖 ${isZh() ? 'GitHub Sponsors 赞助支持' : 'Sponsor on GitHub'}</a>
          <a class="act-btn gold" style="display:flex;align-items:center;justify-content:center;text-decoration:none;min-height:36px" href="https://github.com/zbliu98/poke-ranch" target="_blank" rel="noopener noreferrer">${L('sponsorStar')}</a>
        </div>
        <button class="act-btn ghost" style="width:100%" data-close-modal="1">${L('sponsorClose')}</button>
      </div></div>`;
    }
    return `<div class="modal-backdrop" data-close-modal="1"><div class="modal-box"><h2 style="margin:0 0 4px;font-size:18px">${esc(modal.title)}</h2><div style="font-size:12.5px;color:#456064">${esc(modal.subtitle)}</div><img src="${modal.img}" alt="" /><div style="font-size:12px;background:#f3f5ea;border-radius:10px;padding:7px;margin-bottom:12px">${esc(modal.details)}</div><button class="act-btn gold" style="width:100%" data-close-modal="1">${L('modalClose')}</button></div></div>`;
  }

  function render() {
    if (!state || !catalog) {
      appEl.innerHTML = `<div class="shell"><div class="empty-box">${L('connecting')}</div></div>`;
      return;
    }
    if (state.zoneId && animStage?.Sfx?.startBgm && animStage.Sfx.bgmZoneId !== state.zoneId) {
      animStage.Sfx.startBgm(ASSET_BASE, state.zoneId);
    }
    const readyEggCount = state.eggs.filter((e) => e.ready).length;
    const readyEvoCount = state.party.filter((p) => (p.evos || []).some((e) => e.ready)).length;
    let tabBody = activeTab === 'wild' ? renderWildTab() : activeTab === 'party' ? renderPartyTab() : activeTab === 'bag' ? renderBagTab() : activeTab === 'daycare' ? renderDaycareTab() : activeTab === 'shop' ? renderShopTab() : renderDexTab();

    appEl.innerHTML = `<div class="shell">
      <header class="top-bar">
        <div class="brand">
          <span>${L('appTitle')}</span>
          <i class="live-dot ${sseConnected ? '' : 'off'}" title="${sseConnected ? L('liveListening') : L('reconnecting')}"></i>
        </div>
        <div class="top-metrics">
          <span class="top-stat" title="${isZh() ? '金币' : 'Coins'}">🪙 <b>${state.coins}</b></span>
          <span class="top-stat" title="Codex: ${state.stats.codexPrompts} · Gemini: ${state.stats.geminiPrompts}">💬 <b>${state.stats.totalPrompts}</b></span>
          <span class="top-stat" title="${isZh() ? '图鉴进度' : 'Pokédex'}">📖 <b>${state.pokedexCount}/${state.totalSpecies}</b></span>
        </div>
        <div class="top-actions">
          ${renderHealBtn('top-mini-btn', true)}
          <button class="top-mini-btn" data-act="toggle-bgm" title="${isZh() ? '真新镇 BGM 开关' : 'Pallet Town BGM Toggle'}">${animStage?.Sfx?.bgmEnabled ? '🎵' : '🔇'}</button>
          <button class="top-mini-btn sponsor" data-act="open-sponsor" title="${L('sponsorTitle')}">☕</button>
          <button class="top-mini-btn lang" data-act="toggle-lang" title="Switch EN / 中文">${L('langSwitch')}</button>
        </div>
      </header>
      ${renderStarterBanner()}
      <nav class="tabs">
        <button data-tab="wild" aria-pressed="${activeTab === 'wild'}">${L('tabWild')}${state.wildQueue.length ? `<span class="badge-count">${state.wildQueue.length}</span>` : ''}</button>
        <button data-tab="party" aria-pressed="${activeTab === 'party'}">${L('tabParty')}${readyEvoCount ? `<span class="badge-count">${readyEvoCount}</span>` : ''}</button>
        <button data-tab="bag" aria-pressed="${activeTab === 'bag'}">${isZh() ? '🎒 背包' : '🎒 Bag'}</button>
        <button data-tab="shop" aria-pressed="${activeTab === 'shop'}">${L('tabShop')}</button>
        <button data-tab="daycare" aria-pressed="${activeTab === 'daycare'}">${L('tabDaycare')}${readyEggCount ? `<span class="badge-count">${readyEggCount}</span>` : ''}</button>
        <button data-tab="dex" aria-pressed="${activeTab === 'dex'}">${L('tabDex')}</button>
      </nav>
      ${tabBody}
      <div class="ticker ${flashTicker ? 'flash' : ''}"><span>${esc(lastToast || logText(state.logs?.[0]))}</span></div>
      ${renderPasture()}
      ${activeTab === 'wild' ? renderSecondaryFooter() : ''}
    </div>${renderModal()}`;

    hydrateSprites(document.body);

    // Mount live 60fps A* Pasture & Procedural Walkable Tall-Grass Canvas!
    const owEngine = window.RanchOverworld || overworld;
    if (owEngine) {
      const pasEl = appEl.querySelector('#pasture-stage');
      if (pasEl) {
        owEngine.mountLivingPasture(pasEl, {
          party: state.party,
          sfx: (window.RanchAnim || animStage)?.Sfx,
          onJumpParty: () => { activeTab = 'party'; render(); },
        });
      }
      const owCanvas = appEl.querySelector('#ow-grass-canvas');
      if (owCanvas && activeTab === 'wild') {
        const dg = state.dungeon || { floor: 1, seed: 104729, floorCredits: 0 };
        owEngine.mountWalkableGrass(owCanvas, {
          zoneId: state.zoneId,
          wildQueue: state.wildQueue,
          mapPickups: state.mapPickups || [],
          dungeonFloor: dg.floor,
          dungeonSeed: dg.seed,
          floorCredits: dg.floorCredits || 0,
          isZh: isZh(),
          sfx: (window.RanchAnim || animStage)?.Sfx,
          onEncounter: (wild) => launchEncounterBattle(wild, true),
          onCollectPickup: async (pk) => {
            const res = await sendAction({ type: 'collect_pickup', pickupId: pk.id });
            return { ok: Boolean(res?.ok), popText: res?.reward ? (isZh() ? res.reward.popZh : res.reward.popEn) : '' };
          },
          onStairsPrompt: (info) => {
            modal = { kind: 'stairs', ...info };
            render();
          },
          onDescendStairs: async () => {
            await sendAction({ type: 'descend_dungeon' });
          },
          onLockedStairs: () => {
            modal = { kind: 'stairs', floor: dg.floor, nextFloor: dg.floor + 1, floorCredits: dg.floorCredits || 0 };
            render();
          },
        });
      }
    }
  }

  function launchEncounterBattle(wild, fromWalk = false) {
    const lead = state?.party?.[0];
    if (!wild) return;
    if (!state?.pokedex?.[wild.speciesId]?.seen) {
      apiPost('/api/action', { type: 'mark_seen', speciesId: wild.speciesId }).then((r) => { if (r?.state) state = r.state; }).catch(() => {});
    }
    if (!lead || (lead.hp ?? lead.maxHp ?? 1) <= 0) {
      triggerTicker(L('leadFaintedWarn'));
      return;
    }
    const stage = window.RanchAnim || animStage;
    if (!stage || typeof stage.openTurnBattle !== 'function') return;
    const battleOpts = {
      catalog,
      isZh: isZh(),
      defaultMode: 'ko',
      assetBase: '/assets',
      getState: () => state,
      onTurn: (moveId, mode) => sendAction({ type: 'battle_wild', wildId: wild.id, mode, moveId }, { inBattle: true }),
      onCatch: (wId, ballId) => sendAction({ type: 'throw_ball', wildId: wId, ballId, inBattle: true }, { inBattle: true }),
      onBerry: (wId) => sendAction({ type: 'feed_berry', wildId: wId, inBattle: true }, { inBattle: true }),
      onSwitch: (uid, wildId) => sendAction({ type: 'switch_battle', wildId: wildId || wild.id, uid }, { inBattle: true }),
      onMedicine: (uid, itemId, wId) => sendAction({ type: 'use_medicine', uid, itemId, wildId: wId }, { inBattle: true }),
      onRun: (wId) => sendAction({ type: 'flee_wild', wildId: wId, inBattle: true }, { inBattle: true }),
      onClose: () => render(),
    };
    try {
      if (fromWalk && typeof stage.playBattleWipe === 'function') {
        stage.playBattleWipe(wild, lead, battleOpts);
      } else if (typeof stage.playTallGrassEncounter === 'function') {
        stage.playTallGrassEncounter(wild, lead, battleOpts);
      } else {
        stage.openTurnBattle(wild, lead, battleOpts);
      }
    } catch (err) {
      console.error('[PokéRanch] battle launch failed:', err);
      triggerTicker(`⚠️ ${err?.message || err}`);
    }
  }

  appEl.addEventListener('click', async (e) => {
    animStage?.Sfx?.startBgm?.(ASSET_BASE, state?.zoneId);
    if (e.target.dataset.closeModal) { modal = null; render(); return; }
    const jump = e.target.closest('[data-jump]');
    if (jump) { activeTab = jump.dataset.jump; render(); return; }
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    const d = btn.dataset;
    if (d.tab) { activeTab = d.tab; render(); return; }
    if (d.shopPocket) { shopPocket = d.shopPocket; animStage?.Sfx?.blip?.(); render(); return; }
    if (d.bagPocket) { bagPocket = d.bagPocket; animStage?.Sfx?.blip?.(); render(); return; }
    if (d.dexFilter) { dexFilter = d.dexFilter; animStage?.Sfx?.blip?.(); render(); return; }
    if (d.openDex) { modal = { kind: 'dex_detail', speciesId: Number(d.openDex), showShiny: false }; animStage?.Sfx?.blip?.(); render(); return; }
    if (d.dexShiny) { if (modal && modal.kind === 'dex_detail') { modal.showShiny = !modal.showShiny; animStage?.Sfx?.blip?.(); render(); } return; }
    if (d.inspectMove) { selectedMoveId = d.inspectMove; animStage?.Sfx?.blip?.(); render(); return; }
    if (d.selectMon) { selectedMonUid = d.selectMon; selectedMoveId = null; animStage?.Sfx?.blip?.(); render(); return; }
    if (d.act === 'open-sponsor') { modal = { kind: 'sponsor' }; render(); return; }
    if (d.act === 'toggle-bgm') { animStage?.Sfx?.toggleBgm?.(ASSET_BASE, state?.zoneId); render(); return; }
    if (d.act === 'heal-party') {
      const res = await sendAction({ type: 'heal_party' });
      if (res?.ok && res.healed > 0) animStage?.Sfx?.heal?.();
      return res;
    }
    if (d.med) {
      const res = await sendAction({ type: 'use_medicine', uid: d.med, itemId: d.item });
      if (res?.ok) animStage?.Sfx?.heal?.();
      return res;
    }
    if (d.act === 'toggle-lang') return sendAction({ type: 'set_lang', lang: isZh() ? 'en' : 'zh' });
    if (d.act === 'simulate-prompt') {
      const res = await apiPost('/api/prompt', { source: 'manual', chars: 48, hasCode: true });
      if (res.state) state = res.state;
      if (res.summary) triggerTicker(isZh() ? res.summary.summaryText : (res.summary.summaryTextEn || res.summary.summaryText));
      return;
    }
    if (d.starter) return sendAction({ type: 'choose_starter', speciesId: Number(d.starter) });
    if (d.zone) {
      animStage?.Sfx?.startBgm?.(ASSET_BASE, d.zone);
      return sendAction({ type: 'set_zone', zoneId: d.zone });
    }
    if (d.walkPickup) {
      const cv = appEl.querySelector('#ow-grass-canvas');
      if (cv && typeof cv._owWalkToPickup === 'function') { cv._owWalkToPickup(d.walkPickup); return; }
      return sendAction({ type: 'collect_pickup', pickupId: d.walkPickup });
    }
    if (d.walkStairs) {
      const cv = appEl.querySelector('#ow-grass-canvas');
      if (cv && typeof cv._owWalkToStairs === 'function') cv._owWalkToStairs();
      return;
    }
    if (d.confirmDescend) {
      modal = null;
      return sendAction({ type: 'descend_dungeon' });
    }
    if (d.unlockStairs) {
      const res = await apiPost('/api/prompt', { source: 'manual', chars: 48, hasCode: true });
      if (res.state) state = res.state;
      if (res.summary) triggerTicker(isZh() ? res.summary.summaryText : (res.summary.summaryTextEn || res.summary.summaryText));
      render();
      return;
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
    if (d.catch) return sendAction({ type: 'throw_ball', wildId: d.catch, ballId: d.ball });
    if (d.battle) {
      let wild = state.wildQueue.find((w) => w.id === d.battle);
      if (!wild) {
        try {
          const fresh = await apiGet('/api/state');
          if (fresh?.state) { state = fresh.state; catalog = fresh.catalog || catalog; render(); }
          wild = state.wildQueue.find((w) => w.id === d.battle);
        } catch {}
      }
      const lead = state.party[0];
      if (!wild) {
        triggerTicker(isZh() ? '⚠️ 该野生宝可梦已离开草丛，已为你刷新状态' : '⚠️ That wild Pokémon already left — refreshed state');
        return;
      }
      if (!lead || (lead.hp ?? lead.maxHp ?? 1) <= 0) {
        triggerTicker(L('leadFaintedWarn'));
        return;
      }
      const stage = window.RanchAnim || animStage;
      if (stage && typeof stage.openTurnBattle === 'function') {
        const battleOpts = {
          catalog,
          isZh: isZh(),
          defaultMode: d.mode || 'ko',
          assetBase: ASSET_BASE,
          getState: () => state,
          onTurn: (moveId, mode) => sendAction({ type: 'battle_wild', wildId: wild.id, mode, moveId }, { inBattle: true }),
          onCatch: (wId, ballId) => sendAction({ type: 'throw_ball', wildId: wId, ballId, inBattle: true }, { inBattle: true }),
          onBerry: (wId) => sendAction({ type: 'feed_berry', wildId: wId, inBattle: true }, { inBattle: true }),
          onSwitch: (uid, wildId) => sendAction({ type: 'switch_battle', wildId: wildId || wild.id, uid }, { inBattle: true }),
          onMedicine: (uid, itemId, wId) => sendAction({ type: 'use_medicine', uid, itemId, wildId: wId }, { inBattle: true }),
          onRun: (wId) => sendAction({ type: 'flee_wild', wildId: wId }, { inBattle: true }),
          onClose: () => render(),
        };
        try {
          if (d.grassWalk && typeof stage.playTallGrassEncounter === 'function') {
            stage.playTallGrassEncounter(wild, lead, battleOpts);
          } else {
            stage.openTurnBattle(wild, lead, battleOpts);
          }
        } catch (err) {
          console.error('[PokéRanch] openTurnBattle failed:', err);
          triggerTicker(`⚠️ ${isZh() ? '战斗界面打开异常' : 'Battle UI error'}: ${err?.message || err}`);
        }
        return;
      }
      triggerTicker(isZh() ? '⚠️ 战斗脚本版本已更新，正在为你自动刷新页面…' : '⚠️ Battle UI updated — reloading page…');
      setTimeout(() => window.location.reload(), 400);
      return;
    }
    if (d.openTm) { modal = { kind: 'teach_tm', uid: d.openTm, slotIndex: 0 }; render(); return; }
    if (d.tmSlot !== undefined) { if (modal && modal.kind === 'teach_tm') { modal.slotIndex = Number(d.tmSlot); render(); } return; }
    if (d.doTeach) {
      const uid = modal?.uid;
      const slotIndex = modal?.slotIndex || 0;
      if (uid) return sendAction({ type: 'teach_tm', uid, tmId: d.doTeach, slotIndex });
      return;
    }
    if (d.buyTm) return sendAction({ type: 'buy_tm', tmId: d.buyTm });
    if (d.exchangeTm) return sendAction({ type: 'exchange_tm', tmId: d.exchangeTm });
    if (d.resolveLearn) return sendAction({ type: 'resolve_learn', learnId: d.resolveLearn, slotIndex: Number(d.learnSlot) });
    if (d.berry) return sendAction({ type: 'feed_berry', wildId: d.berry });
    if (d.flee) return sendAction({ type: 'flee_wild', wildId: d.flee });
    if (d.hatch) return sendAction({ type: 'hatch_egg', eggId: d.hatch });
    if (d.evolve) return sendAction({ type: 'evolve', uid: d.evolve, targetSpeciesId: Number(d.to) });
    if (d.candy) return sendAction({ type: 'rare_candy', uid: d.candy });
    if (d.lead) return sendAction({ type: 'set_lead', uid: d.lead });
    if (d.move) {
      if (d.to === 'party' && (state.party?.length || 0) >= 6) {
        modal = { kind: 'swap_box', boxUid: d.move };
        animStage?.Sfx?.blip?.();
        render();
        return;
      }
      return sendAction({ type: 'move_container', uid: d.move, to: d.to });
    }
    if (d.confirmSwapBox && d.partyUid) {
      const boxUid = d.confirmSwapBox;
      const partyUid = d.partyUid;
      modal = null;
      selectedMonUid = boxUid;
      const res = await sendAction({ type: 'swap_party_box', boxUid, partyUid });
      if (res?.ok) animStage?.Sfx?.blip?.();
      return res;
    }
    if (d.release) return sendAction({ type: 'release', uid: d.release });
    if (d.toggleBreed) return sendAction({ type: 'toggle_daycare_item', item: d.toggleBreed });
    if (d.buy) return sendAction({ type: 'buy_item', itemId: d.buy });
  });

  appEl.addEventListener('change', (e) => {
    const zSel = e.target.closest('select[data-zone-select]');
    if (zSel) { sendAction({ type: 'set_zone', zoneId: zSel.value }); animStage?.Sfx?.startBgm?.(ASSET_BASE, zSel.value); return; }
    const sel = e.target.closest('select[data-daycare-slot]');
    if (sel) { sendAction({ type: 'set_daycare', slot: Number(sel.dataset.daycareSlot), uid: sel.value || null }); return; }
    const eq = e.target.closest('select[data-equip-mon]');
    if (eq) sendAction({ type: 'equip_item', uid: eq.dataset.equipMon, itemId: eq.value || null });
  });

  init();
})();
