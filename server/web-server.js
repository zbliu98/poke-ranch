#!/usr/bin/env node
// Self-Contained Local Pokémon Ranch Web Server (127.0.0.1:8766)
// Serves web/ UI + REST API + SSE live push + strict manual-only Codex watcher.
const http = require('http');
const https = require('https');
const net = require('net');
const tls = require('tls');
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');
const os = require('os');
const core = require('../core/game-core.js');
const { createCodexWatcher } = require('../core/codex-watcher.js');
const { SPECIES_LIST, SPECIES_BY_ID, ZONES, BAG_ITEMS, NATURES, EGG_GROUP_ZH, EGG_GROUP_EN, STARTER_IDS } = require('../core/species-data.js');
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
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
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

// === Local SSD + LRU RAM Sprite Cache & Multi-Mirror Concurrent Proxy ===
const SPRITE_CACHE_DIR = path.join(core.SAVE_DIR, 'sprite-cache');
try { fs.mkdirSync(SPRITE_CACHE_DIR, { recursive: true }); } catch {}

const spriteMemCache = new Map(); // key -> { buf, mime } (bounded LRU: max 140 entries)
const SPRITE_MEM_MAX = 140;
const inFlightSprites = new Map();

function putSpriteMem(key, entry) {
  if (spriteMemCache.has(key)) spriteMemCache.delete(key);
  spriteMemCache.set(key, entry);
  if (spriteMemCache.size > SPRITE_MEM_MAX) {
    const oldest = spriteMemCache.keys().next().value;
    if (oldest) spriteMemCache.delete(oldest);
  }
}

// Detect optional local HTTP proxy (env HTTPS_PROXY / HTTP_PROXY or local 127.0.0.1:15236) for sub-second GitHub/Showdown fallback
let detectedProxy = null;
(function detectLocalProxy() {
  const envP = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy || '';
  if (envP) {
    try {
      const u = new URL(envP);
      if (u.hostname && u.port) { detectedProxy = { host: u.hostname, port: Number(u.port) }; return; }
    } catch {}
  }
  const probe = net.connect({ host: '127.0.0.1', port: 15236, timeout: 220 }, () => {
    detectedProxy = { host: '127.0.0.1', port: 15236 };
    probe.destroy();
  });
  probe.on('error', () => probe.destroy());
  probe.on('timeout', () => probe.destroy());
  if (probe.unref) probe.unref();
})();

function isValidImageBuffer(buf) {
  if (!buf || buf.length < 64) return null;
  // GIF87a / GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return 'image/gif';
  // PNG \x89PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  return null;
}

function fetchHttpsDirect(urlStr, timeoutMs = 2800) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = (err, val) => { if (settled) return; settled = true; clearTimeout(tm); err ? reject(err) : resolve(val); };
    const req = https.get(urlStr, { headers: { 'User-Agent': 'PokeRanch/1.0' } }, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        fetchHttpsDirect(new URL(res.headers.location, urlStr).toString(), timeoutMs).then((v) => done(null, v), (e) => done(e));
        return;
      }
      if (res.statusCode !== 200) { res.resume(); return done(new Error(`HTTP ${res.statusCode}`)); }
      const chunks = [];
      let total = 0;
      res.on('data', (c) => {
        total += c.length;
        if (total > 4 * 1024 * 1024) { req.destroy(); return done(new Error('Sprite too large')); }
        chunks.push(c);
      });
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        const mime = isValidImageBuffer(buf);
        if (!mime) return done(new Error('Invalid image magic'));
        done(null, { buf, mime });
      });
      res.on('error', (e) => done(e));
    });
    req.on('error', (e) => done(e));
    const tm = setTimeout(() => { try { req.destroy(); } catch {} done(new Error('Timeout')); }, timeoutMs);
  });
}

function fetchHttpsViaProxy(urlStr, proxy, timeoutMs = 3200) {
  return new Promise((resolve, reject) => {
    if (!proxy) return reject(new Error('No proxy'));
    let settled = false;
    let sock = null;
    let tlsSock = null;
    const cleanup = () => {
      try { if (tlsSock) tlsSock.destroy(); } catch {}
      try { if (sock) sock.destroy(); } catch {}
    };
    const done = (err, val) => { if (settled) return; settled = true; clearTimeout(tm); err ? reject(err) : resolve(val); };
    const tm = setTimeout(() => { cleanup(); done(new Error('Proxy timeout')); }, timeoutMs);

    let u;
    try { u = new URL(urlStr); } catch (e) { return done(e); }
    const port = Number(u.port) || 443;
    const connectReq = http.request({
      host: proxy.host,
      port: proxy.port,
      method: 'CONNECT',
      path: `${u.hostname}:${port}`,
    });
    connectReq.on('connect', (res, socket) => {
      sock = socket;
      if (res.statusCode !== 200) { cleanup(); return done(new Error(`CONNECT ${res.statusCode}`)); }
      tlsSock = tls.connect({ socket, servername: u.hostname }, () => {
        const reqPath = `${u.pathname}${u.search || ''}`;
        tlsSock.write(`GET ${reqPath} HTTP/1.1\r\nHost: ${u.hostname}\r\nUser-Agent: PokeRanch/1.0\r\nConnection: close\r\n\r\n`);
      });
      const rawChunks = [];
      let total = 0;
      tlsSock.on('data', (c) => {
        total += c.length;
        if (total > 4 * 1024 * 1024) { cleanup(); return done(new Error('Too large')); }
        rawChunks.push(c);
      });
      tlsSock.on('end', () => {
        const raw = Buffer.concat(rawChunks);
        const sep = raw.indexOf('\r\n\r\n');
        if (sep < 0) return done(new Error('Bad HTTP response'));
        const head = raw.slice(0, sep).toString('latin1');
        const statusLine = head.split('\r\n')[0] || '';
        if (!statusLine.includes(' 200')) return done(new Error(statusLine));
        let body = raw.slice(sep + 4);
        if (/transfer-encoding:\s*chunked/i.test(head)) {
          const out = [];
          let pos = 0;
          while (pos < body.length) {
            const crlf = body.indexOf('\r\n', pos);
            if (crlf < 0) break;
            const sz = parseInt(body.slice(pos, crlf).toString('ascii').trim(), 16);
            if (!sz || Number.isNaN(sz)) break;
            out.push(body.slice(crlf + 2, crlf + 2 + sz));
            pos = crlf + 2 + sz + 2;
          }
          body = Buffer.concat(out);
        }
        const mime = isValidImageBuffer(body);
        if (!mime) return done(new Error('Invalid proxy image'));
        done(null, { buf: body, mime });
      });
      tlsSock.on('error', (e) => { cleanup(); done(e); });
    });
    connectReq.on('error', (e) => { cleanup(); done(e); });
    connectReq.end();
  });
}

function getSpriteMirrors(kind, speciesId) {
  const sp = SPECIES_BY_ID.get(speciesId);
  if (!sp) return [];
  switch (kind) {
    case 'front':       return [sp.cdnGif, sp.showdownGif, sp.gif, sp.cdnArt, sp.pixelPng].filter(Boolean);
    case 'front-shiny': return [sp.cdnGifShiny, sp.showdownGifShiny, sp.gifShiny, sp.cdnArtShiny, sp.pixelPngShiny].filter(Boolean);
    case 'back':        return [sp.cdnBackGif, sp.showdownBackGif, sp.backGif].filter(Boolean);
    case 'back-shiny':  return [sp.cdnBackGifShiny, sp.showdownBackGifShiny, sp.backGifShiny].filter(Boolean);
    case 'art':         return [sp.cdnArt, sp.art, sp.pixelPng].filter(Boolean);
    case 'art-shiny':   return [sp.cdnArtShiny, sp.artShiny, sp.pixelPngShiny].filter(Boolean);
    case 'pixel':       return [`https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${speciesId}.png`, sp.pixelPng].filter(Boolean);
    case 'pixel-shiny': return [`https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/shiny/${speciesId}.png`, sp.pixelPngShiny].filter(Boolean);
    default:            return [];
  }
}

async function resolveAndCacheSprite(kind, speciesId) {
  const key = `${kind}_${speciesId}`;
  const mem = spriteMemCache.get(key);
  if (mem) return mem;

  const diskGif = path.join(SPRITE_CACHE_DIR, `${key}.gif`);
  const diskPng = path.join(SPRITE_CACHE_DIR, `${key}.png`);
  for (const fp of [diskGif, diskPng]) {
    if (fs.existsSync(fp)) {
      try {
        const buf = fs.readFileSync(fp);
        const mime = isValidImageBuffer(buf);
        if (mime) {
          const entry = { buf, mime };
          putSpriteMem(key, entry);
          return entry;
        }
      } catch {}
    }
  }

  if (inFlightSprites.has(key)) return inFlightSprites.get(key);

  const task = (async () => {
    const urls = getSpriteMirrors(kind, speciesId);
    if (!urls.length) throw new Error('Unknown species');

    // Race top 2 mirrors directly + proxy mirror concurrently so whichever path responds first (<300ms) wins!
    const primaryBatch = [fetchHttpsDirect(urls[0], 2400)];
    if (urls[1]) primaryBatch.push(fetchHttpsDirect(urls[1], 2400));
    if (detectedProxy) {
      primaryBatch.push(fetchHttpsViaProxy(urls[0], detectedProxy, 2800));
      if (urls[2]) primaryBatch.push(fetchHttpsViaProxy(urls[2], detectedProxy, 2800));
    }
    try {
      const won = await Promise.any(primaryBatch);
      const ext = won.mime === 'image/gif' ? 'gif' : 'png';
      const tmp = path.join(SPRITE_CACHE_DIR, `.${key}.${process.pid}.${Date.now()}.tmp`);
      const dst = path.join(SPRITE_CACHE_DIR, `${key}.${ext}`);
      try { fs.writeFileSync(tmp, won.buf); fs.renameSync(tmp, dst); } catch {}
      putSpriteMem(key, won);
      return won;
    } catch {
      // Sequential fallback through remaining mirrors
      for (const u of urls.slice(1)) {
        try {
          const won = detectedProxy
            ? await Promise.any([fetchHttpsDirect(u, 2200), fetchHttpsViaProxy(u, detectedProxy, 2600)])
            : await fetchHttpsDirect(u, 2200);
          const ext = won.mime === 'image/gif' ? 'gif' : 'png';
          const dst = path.join(SPRITE_CACHE_DIR, `${key}.${ext}`);
          try { fs.writeFileSync(dst, won.buf); } catch {}
          putSpriteMem(key, won);
          return won;
        } catch {}
      }
      throw new Error('All sprite mirrors unreachable');
    }
  })().finally(() => {
    inFlightSprites.delete(key);
  });

  inFlightSprites.set(key, task);
  return task;
}

// Non-blocking background pre-warmer for active party + current floor wildQueue + daycare!
const prewarmVisited = new Set();
let prewarmQueue = [];
let prewarmRunning = 0;

function drainPrewarmQueue() {
  while (prewarmRunning < 3 && prewarmQueue.length > 0) {
    const job = prewarmQueue.shift();
    prewarmRunning++;
    resolveAndCacheSprite(job.kind, job.id)
      .catch(() => {})
      .finally(() => {
        prewarmRunning--;
        if (prewarmQueue.length > 0) setImmediate(drainPrewarmQueue);
      });
  }
}

function prewarmActiveSprites(st) {
  if (!st) return;
  const enqueue = (kind, id) => {
    if (!id) return;
    const k = `${kind}_${id}`;
    if (prewarmVisited.has(k)) return;
    prewarmVisited.add(k);
    prewarmQueue.push({ kind, id });
  };
  for (const p of (st.party || [])) {
    enqueue(p.shiny ? 'front-shiny' : 'front', p.speciesId);
    enqueue(p.shiny ? 'back-shiny' : 'back', p.speciesId);
    enqueue(p.shiny ? 'art-shiny' : 'art', p.speciesId);
  }
  for (const w of (st.wildQueue || [])) {
    enqueue(w.shiny ? 'front-shiny' : 'front', w.speciesId);
    enqueue(w.shiny ? 'art-shiny' : 'art', w.speciesId);
    if (Array.isArray(w.trainerParty)) {
      for (const tm of w.trainerParty) {
        enqueue(tm.shiny ? 'front-shiny' : 'front', tm.speciesId);
      }
    }
  }
  setImmediate(drainPrewarmQueue);
}
let state = core.loadSave();
let lastSaveSig = getSaveSig();
let cachedEnrichedSig = '';
let cachedEnrichedState = null;
const STATIC_CATALOG = {
  species: SPECIES_LIST,
  zones: ZONES,
  items: BAG_ITEMS,
  natures: NATURES,
  eggGroups: EGG_GROUP_ZH,
  eggGroupsEn: EGG_GROUP_EN,
  starters: STARTER_IDS,
  moves: MOVES,
  tms: TM_LIST,
};
prewarmActiveSprites(state);
const sseClients = new Set();

function getEnrichedCached() {
  if (cachedEnrichedState && cachedEnrichedSig && cachedEnrichedSig === lastSaveSig) {
    return cachedEnrichedState;
  }
  cachedEnrichedState = core.enrichStateForClient(state);
  cachedEnrichedSig = lastSaveSig;
  prewarmActiveSprites(state);
  return cachedEnrichedState;
}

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
  const sig = getSaveSig();
  if (sig && sig === lastSaveSig && state) return;
  state = core.loadSave();
  lastSaveSig = sig || getSaveSig();
  cachedEnrichedState = null;
}

function saveAndMark() {
  core.saveState(state);
  lastSaveSig = getSaveSig();
  cachedEnrichedState = null;
}

function handlePromptEvent(meta) {
  reloadState();
  const summary = core.processPromptTick(state, meta);
  saveAndMark();
  const enriched = getEnrichedCached();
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
  const enriched = getEnrichedCached();
  if (sseClients.size === 0) return;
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

function sendJson(req, res, status, data) {
  const raw = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(JSON.stringify(data), 'utf8');
  const acceptEnc = (req && req.headers && req.headers['accept-encoding']) || '';
  if (raw.length > 2048 && acceptEnc.includes('gzip')) {
    const gz = zlib.gzipSync(raw, { level: 4 });
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Encoding': 'gzip',
      'Cache-Control': 'no-store',
    });
    res.end(gz);
    return;
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(raw);
}

function serveStaticFile(res, filePath, req = null) {
  if (!fs.existsSync(filePath)) { res.writeHead(404); res.end('Not Found'); return; }
  const ext = path.extname(filePath).toLowerCase();
  const isMedia = ext === '.mp3' || ext === '.ogg' || ext === '.wav' || ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.svg';
  const headers = isMedia
    ? {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=86400',
        'Accept-Ranges': 'bytes',
      }
    : {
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
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const range = req && req.headers && req.headers.range;
  if (isMedia && range && /^bytes=\d*-\d*$/.test(range)) {
    const [sStr, eStr] = range.replace(/^bytes=/, '').split('-');
    const start = sStr ? parseInt(sStr, 10) : 0;
    const end = eStr ? Math.min(total - 1, parseInt(eStr, 10)) : total - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      ...headers,
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': end - start + 1,
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { ...headers, 'Content-Length': total });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, `http://${HOST}:${PORT}`).pathname;

  if (req.method === 'GET' && pathname === '/api/health') {
    return sendJson(req, res, 200, { ok: true, port: PORT, codexWatching: fs.existsSync(CODEX_SESSIONS_DIR), clients: sseClients.size, bootId: getLiveBootId(), spriteMemCached: spriteMemCache.size });
  }

  // Local SSD + LRU RAM Cached Multi-Mirror Pokémon Sprite Endpoint (<0.5ms local delivery!)
  if (req.method === 'GET' && pathname.startsWith('/api/sprite/')) {
    const m = pathname.match(/^\/api\/sprite\/(front|front-shiny|back|back-shiny|art|art-shiny|pixel|pixel-shiny)\/(\d{1,4})\.(gif|png)$/);
    if (!m) { res.writeHead(400); return res.end('Bad sprite path'); }
    const [, kind, idStr] = m;
    const speciesId = Number(idStr);
    const etag = `"sp-${kind}-${speciesId}"`;
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { ETag: etag, 'Cache-Control': 'public, max-age=31536000, immutable' });
      return res.end();
    }
    try {
      const entry = await resolveAndCacheSprite(kind, speciesId);
      res.writeHead(200, {
        'Content-Type': entry.mime,
        'Content-Length': entry.buf.length,
        'Cache-Control': 'public, max-age=31536000, immutable',
        ETag: etag,
      });
      return res.end(entry.buf);
    } catch {
      res.writeHead(404, { 'Cache-Control': 'no-store' });
      return res.end('Sprite unavailable');
    }
  }

  // Lightweight non-blocking poll endpoint (0 persistent sockets — immune to HTTP/1.1 6-connection limit!)
  if (req.method === 'GET' && pathname === '/api/poll') {
    const reqUrl = new URL(req.url, `http://${HOST}:${PORT}`);
    const since = reqUrl.searchParams.get('since') || '';
    const sig = getSaveSig();
    const liveBootId = getLiveBootId();
    if (since && since === sig) {
      return sendJson(req, res, 200, { ok: true, changed: false, sig, bootId: liveBootId });
    }
    reloadState();
    const enriched = getEnrichedCached();
    return sendJson(req, res, 200, { ok: true, changed: true, sig: lastSaveSig, bootId: liveBootId, state: enriched });
  }

  if (req.method === 'GET' && pathname === '/api/state') {
    reloadState();
    return sendJson(req, res, 200, {
      state: getEnrichedCached(),
      catalog: STATIC_CATALOG,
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
      return sendJson(req, res, 200, { ok: true, ...result });
    } catch (err) {
      return sendJson(req, res, 400, { ok: false, error: err.message });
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
        case 'swap_party_box': result = core.swapPartyBoxPokemon(state, body.boxUid, body.partyUid); break;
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
          result = core.switchZone(state, body.zoneId);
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
        const enriched = getEnrichedCached();
        broadcast('state_update', { state: enriched, action: body.type, result });
        return sendJson(req, res, 200, { ...result, state: enriched });
      }
      return sendJson(req, res, 200, { ...result, state: getEnrichedCached() });
    } catch (err) {
      return sendJson(req, res, 400, { ok: false, error: err.message });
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
        return serveStaticFile(res, fullAsset, req);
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
