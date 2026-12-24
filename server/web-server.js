#!/usr/bin/env node
// Self-Contained Local Pokémon Ranch Web Server (127.0.0.1:8766)
// Serves web/ UI + REST API + SSE live push + strict manual-only Codex watcher.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const core = require('../core/game-core.js');
const { createCodexWatcher } = require('../core/codex-watcher.js');
const { SPECIES_LIST, ZONES, BAG_ITEMS, NATURES, EGG_GROUP_ZH, EGG_GROUP_EN, STARTER_IDS } = require('../core/species-data.js');
const { MOVES, TM_LIST } = require('../core/moves-data.js');

const HOST = '127.0.0.1';
const PORT = Number(process.env.POKE_RANCH_PORT || 8766);
const PKG_ROOT = path.resolve(__dirname, '..');
const WEB_DIR = path.join(PKG_ROOT, 'web');
const CORE_DIR = path.join(PKG_ROOT, 'core');
const ASSETS_DIR = path.join(PKG_ROOT, 'assets');
const CODEX_SESSIONS_DIR = path.join(os.homedir(), '.codex', 'sessions');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const SERVER_BOOT_ID = `${Date.now()}_${process.pid}`;
const WATCHED_UI_FILES = [
  path.join(WEB_DIR, 'styles.css'),
  path.join(WEB_DIR, 'app.js'),
  path.join(WEB_DIR, 'index.html'),
  path.join(CORE_DIR, 'anim-stage.js'),
  path.join(CORE_DIR, 'overworld-map.js'),
  path.join(CORE_DIR, 'dungeon-gen.js'),
  path.join(CORE_DIR, 'pixi-dungeon.js'),
  path.join(CORE_DIR, 'tileset-16bit.js'),
];
function getLiveBootId() {
  let sum = 0;
  for (const fp of WATCHED_UI_FILES) {
    try { sum += Math.floor(fs.statSync(fp).mtimeMs); } catch {}
  }
  return `${SERVER_BOOT_ID}_${sum.toString(36)}`;
}
let state = core.loadSave();
let lastSaveSig = getSaveSig();
const sseClients = new Set();

function getSaveSig() {
  try {
    const st = fs.statSync(core.SAVE_PATH);
    return `${st.mtimeMs}:${st.size}`;
  } catch {
    return '';
  }
}

function broadcast(eventName, payload) {
  const msg = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try { res.write(msg); } catch { sseClients.delete(res); }
  }
}

function reloadState() {
  state = core.loadSave();
  lastSaveSig = getSaveSig();
}

function saveAndMark() {
  core.saveState(state);
  lastSaveSig = getSaveSig();
}

function handlePromptEvent(meta) {
  reloadState();
  const summary = core.processPromptTick(state, meta);
  saveAndMark();
  const enriched = core.enrichStateForClient(state);
  broadcast('prompt_tick', { summary, state: enriched });
  return { summary, state: enriched };
}

// Watch ~/.poke-ranch/ for external save.json changes made by Antigravity MCP App,
// Claude Code hook, or Gemini CLI hook -> instant bidirectional SSE sync!
let watchDebounce = null;
function syncExternalSaveIfChanged() {
  const sig = getSaveSig();
  if (!sig || sig === lastSaveSig) return;
  const prevPrompts = state?.stats?.totalPrompts ?? 0;
  reloadState();
  if (sseClients.size === 0) return;
  const enriched = core.enrichStateForClient(state);
  if (enriched.stats.totalPrompts > prevPrompts && enriched.logs?.[0]) {
    broadcast('prompt_tick', {
      summary: {
        summaryText: enriched.logs[0].text,
        summaryTextEn: enriched.logs[0].textEn || enriched.logs[0].text,
      },
      state: enriched,
    });
  } else {
    broadcast('state_update', { state: enriched, external: true });
  }
}

try {
  fs.mkdirSync(core.SAVE_DIR, { recursive: true });
  const watcher = fs.watch(core.SAVE_DIR, (ev, fname) => {
    if (fname && !String(fname).startsWith(path.basename(core.SAVE_PATH))) return;
    if (watchDebounce) clearTimeout(watchDebounce);
    watchDebounce = setTimeout(syncExternalSaveIfChanged, 120);
  });
  if (watcher.unref) watcher.unref();
} catch {}
const saveSyncTimer = setInterval(syncExternalSaveIfChanged, 2000);
if (saveSyncTimer.unref) saveSyncTimer.unref();

const codexWatcher = createCodexWatcher((meta) => {
  console.log(`[Codex Watcher] Manual prompt detected (${meta.chars} chars)`);
  handlePromptEvent(meta);
}, { sessionsDir: CODEX_SESSIONS_DIR, intervalMs: 1200 });
codexWatcher.start();

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 256 * 1024) { reject(new Error('Body too large')); req.destroy(); }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function serveStaticFile(res, filePath) {
  if (!fs.existsSync(filePath)) { res.writeHead(404); res.end('Not Found'); return; }
  const ext = path.extname(filePath);
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    Pragma: 'no-cache',
    Expires: '0',
  };
  if (ext === '.html') {
    const liveVer = getLiveBootId();
    const html = fs.readFileSync(filePath, 'utf8')
      .replace(/(href|src)="((?:\.?\/|\/)[^"?]+\.(?:css|js))"/g, `$1="$2?v=${liveVer}"`);
    res.writeHead(200, headers);
    res.end(html);
    return;
  }
  res.writeHead(200, headers);
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, `http://${HOST}:${PORT}`).pathname;

  if (req.method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, port: PORT, codexWatching: fs.existsSync(CODEX_SESSIONS_DIR), clients: sseClients.size, bootId: getLiveBootId() });
  }

  // Lightweight non-blocking poll endpoint (0 persistent sockets — immune to HTTP/1.1 6-connection limit!)
  if (req.method === 'GET' && pathname === '/api/poll') {
    const reqUrl = new URL(req.url, `http://${HOST}:${PORT}`);
    const since = reqUrl.searchParams.get('since') || '';
    const sig = getSaveSig();
    const liveBootId = getLiveBootId();
    if (since && since === sig) {
      return sendJson(res, 200, { ok: true, changed: false, sig, bootId: liveBootId });
    }
    reloadState();
    const enriched = core.enrichStateForClient(state);
    return sendJson(res, 200, { ok: true, changed: true, sig: lastSaveSig, bootId: liveBootId, state: enriched });
  }

  if (req.method === 'GET' && pathname === '/api/state') {
    reloadState();
    return sendJson(res, 200, {
      state: core.enrichStateForClient(state),
      catalog: { species: SPECIES_LIST, zones: ZONES, items: BAG_ITEMS, natures: NATURES, eggGroups: EGG_GROUP_ZH, eggGroupsEn: EGG_GROUP_EN, starters: STARTER_IDS, moves: MOVES, tms: TM_LIST },
      watchers: codexWatcher.status(),
    });
  }

  if (req.method === 'GET' && pathname === '/api/events') {
    // Cap legacy SSE clients at 2 so stale browser tabs can NEVER exhaust Chrome's 6-socket HTTP/1.1 pool!
    while (sseClients.size >= 2) {
      const oldest = sseClients.values().next().value;
      if (!oldest) break;
      sseClients.delete(oldest);
      try { oldest.end(); } catch {}
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, at: Date.now(), bootId: SERVER_BOOT_ID })}\n\n`);
    sseClients.add(res);
    const keepalive = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 25000);
    req.on('close', () => { clearInterval(keepalive); sseClients.delete(res); });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/prompt') {
    try {
      const body = await readBody(req);
      const result = handlePromptEvent({ source: body.source || 'gemini', chars: Number(body.chars) || 24, hasCode: Boolean(body.hasCode) });
      return sendJson(res, 200, { ok: true, ...result });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (req.method === 'POST' && pathname === '/api/action') {
    try {
      const body = await readBody(req);
      reloadState();
      let result = { ok: false, error: '未知操作', errorEn: 'Unknown action' };
      switch (body.type) {
        case 'throw_ball': result = core.throwBall(state, body.wildId, body.ballId, Boolean(body.inBattle)); break;
        case 'feed_berry': result = core.feedBerry(state, body.wildId, Boolean(body.inBattle)); break;
        case 'flee_wild': result = core.fleeWild(state, body.wildId, Boolean(body.inBattle)); break;
        case 'mark_seen': result = core.markSpeciesSeen(state, body.speciesId); break;
        case 'collect_pickup': result = core.collectMapPickup(state, body.pickupId); break;
        case 'descend_dungeon': result = core.descendDungeonFloor(state); break;
        case 'battle_wild': result = core.battleWild(state, body.wildId, body.mode || 'weaken', body.moveId || null); break;
        case 'hatch_egg': result = core.hatchEgg(state, body.eggId); break;
        case 'evolve': result = core.evolvePokemon(state, body.uid, body.targetSpeciesId); break;
        case 'rare_candy': result = core.useRareCandy(state, body.uid); break;
        case 'move_container': result = core.movePokemonContainer(state, body.uid, body.to); break;
        case 'switch_battle': result = core.switchBattlePokemon(state, body.wildId, body.uid); break;
        case 'set_lead': result = body.wildId ? core.switchBattlePokemon(state, body.wildId, body.uid) : core.setLeadPokemon(state, body.uid); break;
        case 'heal_party': result = core.healParty(state); break;
        case 'use_medicine': result = core.useMedicine(state, body.uid, body.itemId, body.wildId || null); break;
        case 'set_daycare': result = core.setDaycareSlot(state, Number(body.slot), body.uid || null); break;
        case 'toggle_daycare_item':
          if (body.item === 'destiny_knot') state.daycare.useDestinyKnot = !state.daycare.useDestinyKnot;
          if (body.item === 'everstone') state.daycare.useEverstone = !state.daycare.useEverstone;
          result = { ok: true };
          break;
        case 'set_zone':
          if (ZONES.some((z) => z.id === body.zoneId)) {
            state.zoneId = body.zoneId;
            state.wildQueue = (state.wildQueue || []).filter((w) => !w.isTrainer || w.battleStarted);
            if (!state.wildQueue.some((w) => w.isTrainer)) core.spawnFloorTrainer(state);
            result = { ok: true };
          }
          break;
        case 'buy_item': result = core.buyItem(state, body.itemId); break;
        case 'buy_tm': result = core.buyTm(state, body.tmId); break;
        case 'exchange_tm': result = core.exchangeTm(state, body.tmId); break;
        case 'teach_tm': result = core.teachTm(state, body.uid, body.tmId, Number(body.slotIndex) || 0); break;
        case 'resolve_learn': result = core.resolvePendingLearn(state, body.learnId, body.slotIndex); break;
        case 'equip_item': result = core.equipHeldItem(state, body.uid, body.itemId || null); break;
        case 'choose_starter': result = core.chooseStarter(state, body.speciesId); break;
        case 'release': result = core.releasePokemon(state, body.uid); break;
        case 'set_lang':
          if (['auto', 'zh', 'en'].includes(body.lang)) { state.lang = body.lang; result = { ok: true }; }
          break;
        default: result = { ok: false, error: `未知操作: ${body.type}` };
      }
      if (result.ok) {
        saveAndMark();
        const enriched = core.enrichStateForClient(state);
        broadcast('state_update', { state: enriched, action: body.type, result });
        return sendJson(res, 200, { ...result, state: enriched });
      }
      return sendJson(res, 200, { ...result, state: core.enrichStateForClient(state) });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (req.method === 'GET') {
    if (pathname === '/' || pathname === '/index.html') return serveStaticFile(res, path.join(WEB_DIR, 'index.html'));
    if (pathname === '/type-chart.js') return serveStaticFile(res, path.join(CORE_DIR, 'type-chart.js'));
    if (pathname === '/i18n.js') return serveStaticFile(res, path.join(CORE_DIR, 'i18n.js'));
    if (pathname === '/vfx-particles.js') return serveStaticFile(res, path.join(CORE_DIR, 'vfx-particles.js'));
    if (pathname === '/sprite-anim.js') return serveStaticFile(res, path.join(CORE_DIR, 'sprite-anim.js'));
    if (pathname === '/rot-lite.js') return serveStaticFile(res, path.join(CORE_DIR, 'vendor', 'rot-lite.js'));
    if (pathname === '/tileset-16bit.js') return serveStaticFile(res, path.join(CORE_DIR, 'tileset-16bit.js'));
    if (pathname === '/pixi-dungeon.js') return serveStaticFile(res, path.join(CORE_DIR, 'pixi-dungeon.js'));
    if (pathname === '/dungeon-gen.js') return serveStaticFile(res, path.join(CORE_DIR, 'dungeon-gen.js'));
    if (pathname === '/overworld-map.js') return serveStaticFile(res, path.join(CORE_DIR, 'overworld-map.js'));
    if (pathname === '/anim-stage.js') return serveStaticFile(res, path.join(CORE_DIR, 'anim-stage.js'));
    if (pathname.startsWith('/assets/')) {
      const safeAsset = path.normalize(pathname.slice('/assets/'.length)).replace(/^(\.\.[/\\])+/, '');
      const fullAsset = path.join(ASSETS_DIR, safeAsset);
      if (fullAsset.startsWith(ASSETS_DIR) && fs.existsSync(fullAsset) && fs.statSync(fullAsset).isFile()) {
        return serveStaticFile(res, fullAsset);
      }
    }
    const safeRel = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    const full = path.join(WEB_DIR, safeRel);
    if (full.startsWith(WEB_DIR) && fs.existsSync(full) && fs.statSync(full).isFile()) {
      return serveStaticFile(res, full);
    }
  }

  res.writeHead(404);
  res.end('Not Found');
});

server.listen(PORT, HOST, () => {
  console.log(`PokéRanch standalone web server -> http://${HOST}:${PORT}`);
  console.log(`Save file: ${core.SAVE_PATH}`);
});
