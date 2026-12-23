// 16-Bit GBA/DS Pixel-Art Overworld Map Engine + Recast-Inspired 2D A* Navigation
// Powers:
//   1) Walkable 2D Tall-Grass Route Maps rendered over bespoke 16-bit pixel-art environments
//   2) Autonomous Living Pasture with A* obstacle avoidance, pairwise separation & click-to-call!
(function (global) {
  // === 1. Deterministic 2D Value Noise (used for subtle procedural fallbacks & grass sway) ===
  function hash2D(ix, iy, seed) {
    let n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    n = n ^ (n >>> 16);
    return ((n >>> 0) % 10000) / 10000;
  }

  function smoothstep(t) { return t * t * (3 - 2 * t); }

  function valueNoise2D(x, y, seed) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = smoothstep(x - ix);
    const fy = smoothstep(y - iy);
    const a = hash2D(ix, iy, seed);
    const b = hash2D(ix + 1, iy, seed);
    const c = hash2D(ix, iy + 1, seed);
    const d = hash2D(ix + 1, iy + 1, seed);
    return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
  }

  function fbm2D(x, y, seed) {
    return valueNoise2D(x * 0.38, y * 0.38, seed) * 0.65
      + valueNoise2D(x * 0.85, y * 0.85, seed + 17) * 0.35;
  }

  // === 2. Recast-Inspired Weighted 2D Grid A* Pathfinding ===
  function findPathAStar(isWalkable, cols, rows, sx, sy, gx, gy, allowDiag = false, tileCostFn = null) {
    if (sx === gx && sy === gy) return [];
    if (gx < 0 || gy < 0 || gx >= cols || gy >= rows || !isWalkable(gx, gy)) return [];

    const key = (x, y) => `${x},${y}`;
    const open = [{ x: sx, y: sy, g: 0, f: Math.abs(gx - sx) + Math.abs(gy - sy) }];
    const gScore = new Map([[key(sx, sy), 0]]);
    const cameFrom = new Map();
    const closed = new Set();

    const dirs = allowDiag
      ? [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [-1, 1, 1.41], [1, -1, 1.41], [-1, -1, 1.41]]
      : [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1]];

    while (open.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < open.length; i++) {
        if (open[i].f < open[bestIdx].f) bestIdx = i;
      }
      const cur = open.splice(bestIdx, 1)[0];
      const ck = key(cur.x, cur.y);
      if (cur.x === gx && cur.y === gy) {
        const path = [];
        let k = ck;
        while (cameFrom.has(k)) {
          const [px, py] = k.split(',').map(Number);
          path.unshift({ x: px, y: py });
          k = cameFrom.get(k);
        }
        return path;
      }
      closed.add(ck);
      for (const [dx, dy, baseCost] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        if (!isWalkable(nx, ny)) continue;
        if (allowDiag && dx !== 0 && dy !== 0 && (!isWalkable(cur.x + dx, cur.y) || !isWalkable(cur.x, cur.y + dy))) continue;
        const nk = key(nx, ny);
        if (closed.has(nk)) continue;
        const terrainMult = tileCostFn ? tileCostFn(nx, ny, gx, gy) : 1;
        const ng = cur.g + baseCost * terrainMult;
        if (ng < (gScore.get(nk) ?? Infinity)) {
          gScore.set(nk, ng);
          cameFrom.set(nk, ck);
          const h = (Math.abs(gx - nx) + Math.abs(gy - ny)) * 0.85;
          const existing = open.find((o) => o.x === nx && o.y === ny);
          if (existing) { existing.g = ng; existing.f = ng + h; }
          else open.push({ x: nx, y: ny, g: ng, f: ng + h });
        }
      }
    }
    return [];
  }

  // === 3. Bespoke 16-Bit Pixel-Art Zone Map Layouts (32x18 per-zone precision terrain masks!) ===
  // Tile IDs: 0=trail/stairs/bridge (preferred A* cost 0.85), 1=open ground (1.0),
  //           2=tall_grass clearing (1.12, spawns encounters), 3=tree/cliff/fence/sign/boulder/crystal (blocked),
  //           4=pond/hot-spring/crystal-lake (blocked)
  const ZONE_THEMES = {
    viridian_forest: {
      file: 'map-viridian.jpg',
      grassDark: '#166534', grassMid: '#22c55e', grassLight: '#86efac',
      fallbackBg: '#5ca953',
      pondGlint: { x: 22.8, y: 13.4 },
    },
    cerulean_cave: {
      file: 'map-cerulean.jpg',
      grassDark: '#0c4a6e', grassMid: '#06b6d4', grassLight: '#a5f3fc',
      fallbackBg: '#2c4a66',
      pondGlint: { x: 22.6, y: 13.4 },
    },
    victory_road: {
      file: 'map-victory.jpg',
      grassDark: '#78350f', grassMid: '#d97706', grassLight: '#fde68a',
      fallbackBg: '#b87b4c',
      pondGlint: { x: 24.4, y: 14.0 },
    },
    paldea_crater: {
      file: 'map-paldea.jpg',
      grassDark: '#1e1b4b', grassMid: '#34d399', grassLight: '#a7f3d0',
      fallbackBg: '#2c296b',
      pondGlint: { x: 23.0, y: 13.4 },
    },
  };

  const MAP_COLS = 32;
  const MAP_ROWS = 18;
  const mapCache = new Map();
  const imgCache = new Map();

  function loadMapImage(zoneId, assetBase) {
    const theme = ZONE_THEMES[zoneId] || ZONE_THEMES.viridian_forest;
    const url = `${assetBase || '/assets'}/${theme.file}`;
    if (imgCache.has(url)) return imgCache.get(url);
    const entry = { img: null, ready: false };
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.onload = () => { entry.ready = true; };
      img.src = url;
      entry.img = img;
    }
    imgCache.set(url, entry);
    return entry;
  }

  // Per-zone surgical 32x18 collision & terrain masks matching every tree, cliff ledge,
  // staircase, wooden bridge, signpost, fence, boulder, crystal cluster, and water body!
  const ZONE_LAYOUTS = {
    viridian_forest: {
      spawn: { x: 15, y: 14 },
      rows: [
        '33333333333333333333333333333333',
        '33333333333333333333333333333333',
        '33333333333333311333333333333333',
        '33333122333331111133333312333333',
        '33312222133312211223333122213333',
        '33322222133312211223333222223333',
        '33322220033332200223333122223333',
        '33332210033330300303333001223333',
        '33331111000011100111000011113333',
        '33333333100001130100001333333333',
        '33333333310000130000111333333333',
        '33333333311100000011111111333333',
        '33333311111111000111114444443333',
        '33333111111111000111444444443333',
        '33331111113311000111444444443333',
        '33331133333311000133444444433333',
        '33333333333333300333333333333333',
        '33333333333333300333333333333333',
      ],
    },
    cerulean_cave: {
      spawn: { x: 15, y: 12 },
      rows: [
        '33333333333333333333333333333333',
        '33333333333333333333333333333333',
        '33333333333333333333333333333333',
        '33333333333333333333333333333333',
        '33311223333331322333333312233333',
        '33322222333311222233333112222333',
        '33322221133311111333333111122333',
        '33331110033333300333333003333333',
        '33333330033333300333330003333333',
        '33333331111333100133310013333333',
        '33333331110000000111000113333333',
        '33333331000111100111111334433333',
        '33333110013333100111444444443333',
        '33331100133333100111444444443333',
        '33331001133333300311444444443333',
        '33331111111333300333344444433333',
        '33333333333333300333333333333333',
        '33333333333333300333333333333333',
      ],
    },
    victory_road: {
      spawn: { x: 15, y: 13 },
      rows: [
        '33333333333333333333333333333333',
        '33333333333333333333333333333333',
        '33333333333333333333333333333333',
        '33331222223311122223332222213333',
        '33322222222312222210011222222333',
        '33322111222312221110011111222333',
        '33331111222333333333311111222333',
        '33333300333333333333333300333333',
        '33333300333333333333333300333333',
        '33333100333333333333333300133333',
        '33333100000003311133000000133333',
        '33333300000000000000000001333333',
        '33333333333111100111114444444333',
        '33333333333333100133334444444333',
        '33333333333333300333334444444333',
        '33333333333333300333334444444333',
        '33333333333333300333333333333333',
        '33333333333333300333333333333333',
      ],
    },
    paldea_crater: {
      spawn: { x: 15, y: 13 },
      rows: [
        '33333333333333333333333333333333',
        '33333333333333333333333333333333',
        '33333333333333333333333333333333',
        '33333333333333333333333333333333',
        '33333333333333322233333333333333',
        '33332222211322222221311222223333',
        '33332222221122222221111222223333',
        '33332222211111222211111222223333',
        '33332211001111111111110012223333',
        '33331111001333111000000011113333',
        '33333311001333100000001111333333',
        '33333311000000000011144444333333',
        '33333311100000000111444444443333',
        '33331111111111000111444444443333',
        '33331311131111000113444444443333',
        '33333333333333000333344444433333',
        '33333333333333000333333333333333',
        '33333333333333000333333333333333',
      ],
    },
  };

  function generateZoneMap(zoneId) {
    if (mapCache.has(zoneId)) return mapCache.get(zoneId);
    const theme = ZONE_THEMES[zoneId] || ZONE_THEMES.viridian_forest;
    const layout = ZONE_LAYOUTS[zoneId] || ZONE_LAYOUTS.viridian_forest;
    const grid = layout.rows.map((row) => row.split('').map(Number));
    const spawn = { ...layout.spawn };
    const isWalkable = (x, y) => {
      const t = grid[y]?.[x];
      return t === 0 || t === 1 || t === 2;
    };

    const visited = new Set([`${spawn.x},${spawn.y}`]);
    const q = [spawn];
    const reachableGrass = [];
    while (q.length > 0) {
      const cur = q.shift();
      if (grid[cur.y][cur.x] === 2) reachableGrass.push(cur);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const k = `${nx},${ny}`;
        if (nx >= 0 && ny >= 0 && nx < MAP_COLS && ny < MAP_ROWS && !visited.has(k) && isWalkable(nx, ny)) {
          visited.add(k);
          q.push({ x: nx, y: ny });
        }
      }
    }

    const out = { grid, theme, spawn, reachableGrass, cols: MAP_COLS, rows: MAP_ROWS };
    mapCache.set(zoneId, out);
    return out;
  }

  // Crisp outlined GBA FireRed / DS HeartGold style pixel-art Red-Cap Trainer
  function drawPixelTrainer(ctx, cx, cy, tileSize, facing, stridePhase, inTallGrass) {
    const s = tileSize / 18;
    const ox = cx - tileSize * 0.52;
    const oy = cy - tileSize * 0.72 + (stridePhase ? -1.4 * s : 0);

    // Soft elliptical ground shadow
    ctx.fillStyle = 'rgba(10, 20, 16, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + tileSize * 0.30, tileSize * 0.34, tileSize * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    const r = (x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(ox + x * s), Math.round(oy + y * s), Math.ceil(w * s), Math.ceil(h * s));
    };

    // Dark pixel silhouette outline for authentic GBA sprite pop!
    r(4, 0, 10, 1, '#18202c');
    r(3, 1, 12, 8, '#18202c');
    r(2, 9, 14, 7, '#18202c');
    r(4, 15, 10, 5, '#18202c');

    // Red Pokémon Trainer Cap + white half-ball emblem
    r(5, 1, 8, 3, '#ef4444');
    r(4, 3, 10, 2, '#b91c1c');
    r(7, 2, 4, 1, '#ffffff');
    r(8, 1, 2, 1, '#ffffff');

    // Hair & expressive face
    r(4, 5, 10, 4, '#1f2937');
    if (facing === 'down') {
      r(5, 6, 8, 3, '#fde6c4');
      r(6, 7, 1, 2, '#111827');
      r(11, 7, 1, 2, '#111827');
      r(5, 8, 1, 1, '#fca5a5');
      r(12, 8, 1, 1, '#fca5a5');
    } else if (facing === 'left') {
      r(4, 6, 5, 3, '#fde6c4');
      r(5, 7, 1, 2, '#111827');
    } else if (facing === 'right') {
      r(9, 6, 5, 3, '#fde6c4');
      r(12, 7, 1, 2, '#111827');
    } else {
      r(5, 8, 8, 1, '#fde6c4');
    }

    // Trainer Red Jacket + White Collar + Adventurer Backpack
    r(3, 10, 12, 5, '#dc2626');
    r(4, 10, 10, 1, '#f8fafc');
    if (facing === 'up') {
      r(5, 10, 8, 5, '#b45309');
      r(6, 11, 6, 3, '#d97706');
      r(7, 11, 4, 1, '#fef08a');
    } else {
      r(6, 10, 6, 5, '#f8fafc');
      r(8, 11, 2, 4, '#cbd5e1');
    }
    // Arms swinging slightly
    r(3, stridePhase === 1 ? 11 : 12, 2, 3, '#fde6c4');
    r(13, stridePhase === 2 ? 11 : 12, 2, 3, '#fde6c4');

    // Blue jeans + sneakers (with 2-frame stride!)
    const legL = stridePhase === 1 ? 14 : 15;
    const legR = stridePhase === 2 ? 14 : 15;
    r(5, legL, 3, 3, '#2563eb');
    r(10, legR, 3, 3, '#2563eb');
    r(5, legL + 2, 3, 2, '#f8fafc');
    r(10, legR + 2, 3, 2, '#f8fafc');
    r(5, legL + 3, 3, 1, '#dc2626');
    r(10, legR + 3, 3, 1, '#dc2626');

    // Authentic GBA detail: foreground grass blades cover trainer's feet when standing inside tall grass!
    if (inTallGrass) {
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.moveTo(cx - tileSize * 0.34, cy + tileSize * 0.34);
      ctx.lineTo(cx - tileSize * 0.24, cy + tileSize * 0.04);
      ctx.lineTo(cx - tileSize * 0.10, cy + tileSize * 0.34);
      ctx.lineTo(cx, cy + tileSize * 0.02);
      ctx.lineTo(cx + tileSize * 0.12, cy + tileSize * 0.34);
      ctx.lineTo(cx + tileSize * 0.26, cy + tileSize * 0.06);
      ctx.lineTo(cx + tileSize * 0.35, cy + tileSize * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(cx - tileSize * 0.25, cy + tileSize * 0.06, 2, 5);
      ctx.fillRect(cx - 1, cy + tileSize * 0.04, 2, 5);
      ctx.fillRect(cx + tileSize * 0.24, cy + tileSize * 0.08, 2, 5);
    }
  }

  // === 4. Walkable 2D Tall-Grass Overworld Controller ===
  const ow = {
    zoneId: null,
    tx: 15,
    ty: 14,
    px: 15,
    py: 14,
    facing: 'up',
    path: [],
    moving: false,
    stepFrom: null,
    stepTo: null,
    stepProg: 0,
    stride: 0,
    wildSpots: new Map(), // wildId -> { x, y }
    leaves: [],
    blockedPing: null, // { x, y, life } visual bump cue when clicking impassable terrain
    alertSpot: null,
    alertTimer: 0,
    busyEncounter: false,
    rafId: 0,
    cleanupKey: null,
  };

  function syncWildSpots(mapData, wildQueue) {
    const aliveIds = new Set((wildQueue || []).map((w) => w.id));
    for (const k of Array.from(ow.wildSpots.keys())) {
      if (!aliveIds.has(k)) ow.wildSpots.delete(k);
    }
    const used = new Set();
    for (const [id, pos] of ow.wildSpots.entries()) {
      if (mapData.grid[pos.y]?.[pos.x] === 2) used.add(`${pos.x},${pos.y}`);
      else ow.wildSpots.delete(id);
    }

    // Spread encounters across the 3 distinct tall-grass clearings (left / center / right)
    const candidates = mapData.reachableGrass.filter((c) => !(c.x === ow.tx && c.y === ow.ty));
    for (const w of wildQueue || []) {
      if (ow.wildSpots.has(w.id)) continue;
      let hash = 0;
      for (let i = 0; i < w.id.length; i++) hash = ((hash << 5) - hash + w.id.charCodeAt(i)) | 0;
      const startIdx = Math.abs(hash) % Math.max(1, candidates.length);
      let picked = null;
      for (let step = 0; step < candidates.length; step++) {
        const c = candidates[(startIdx + step * 7) % candidates.length];
        const ck = `${c.x},${c.y}`;
        if (!used.has(ck)) {
          let tooClose = false;
          for (const ex of ow.wildSpots.values()) {
            if (Math.abs(ex.x - c.x) + Math.abs(ex.y - c.y) < 5) { tooClose = true; break; }
          }
          if (!tooClose || step > candidates.length / 2) {
            picked = c;
            used.add(ck);
            break;
          }
        }
      }
      if (picked) ow.wildSpots.set(w.id, { x: picked.x, y: picked.y });
    }
  }

  function mountWalkableGrass(canvas, { zoneId, wildQueue, assetBase = '/assets', sfx, onEncounter, onStepGrass }) {
    if (!canvas) return () => {};
    if (ow.rafId) cancelAnimationFrame(ow.rafId);
    if (ow.cleanupKey) ow.cleanupKey();

    const mapData = generateZoneMap(zoneId);
    const bgAsset = loadMapImage(zoneId, assetBase);

    const isWalkable = (x, y) => {
      const t = mapData.grid[y]?.[x];
      return t === 0 || t === 1 || t === 2;
    };
    const tileCost = (x, y, gx, gy) => {
      if (x === gx && y === gy) return 0.9;
      const t = mapData.grid[y]?.[x];
      if (t === 0) return 0.85; // Prefer real dirt/stone trails, stairs & bridges!
      if (t === 2) return 1.12; // Slightly prefer open trails over wading through tall grass
      return 1.0;
    };

    if (ow.zoneId !== zoneId || !isWalkable(ow.tx, ow.ty)) {
      ow.zoneId = zoneId;
      ow.tx = mapData.spawn.x;
      ow.ty = mapData.spawn.y;
      ow.px = ow.tx;
      ow.py = ow.ty;
      ow.facing = 'up';
      ow.path = [];
      ow.moving = false;
      ow.wildSpots.clear();
      ow.busyEncounter = false;
      ow.alertSpot = null;
    }
    ow.busyEncounter = false;
    ow.alertSpot = null;
    syncWildSpots(mapData, wildQueue);

    const ctx = canvas.getContext('2d');

    function spawnGrassLeaves(tx, ty) {
      for (let i = 0; i < 6; i++) {
        ow.leaves.push({
          x: tx + 0.5, y: ty + 0.5,
          vx: (Math.random() - 0.5) * 0.14,
          vy: -0.09 - Math.random() * 0.1,
          life: 1,
          color: i % 2 ? mapData.theme.grassLight : mapData.theme.grassMid,
        });
      }
    }

    function checkWildAt(tx, ty) {
      for (const w of wildQueue || []) {
        const pos = ow.wildSpots.get(w.id);
        if (pos && pos.x === tx && pos.y === ty) {
          ow.path = [];
          ow.busyEncounter = true;
          ow.alertSpot = { x: tx, y: ty, wild: w };
          ow.alertTimer = 24;
          if (sfx?.alert) sfx.alert();
          return true;
        }
      }
      return false;
    }

    function tryStartStep(dx, dy) {
      if (ow.moving || ow.busyEncounter) return false;
      if (dx < 0) ow.facing = 'left';
      else if (dx > 0) ow.facing = 'right';
      else if (dy < 0) ow.facing = 'up';
      else if (dy > 0) ow.facing = 'down';
      const nx = ow.tx + dx;
      const ny = ow.ty + dy;
      if (nx < 0 || ny < 0 || nx >= mapData.cols || ny >= mapData.rows || !isWalkable(nx, ny)) return false;
      ow.moving = true;
      ow.stepFrom = { x: ow.tx, y: ow.ty };
      ow.stepTo = { x: nx, y: ny };
      ow.stepProg = 0;
      ow.stride = ow.stride === 1 ? 2 : 1;
      if (mapData.grid[ny][nx] === 2) {
        spawnGrassLeaves(nx, ny);
        if (sfx?.rustle) sfx.rustle();
        if (onStepGrass) onStepGrass();
      }
      return true;
    }

    function walkToTile(gx, gy) {
      if (ow.busyEncounter) return;
      if (!isWalkable(gx, gy)) {
        // Show crisp blocked-terrain feedback so players see trees/cliffs/ponds block movement!
        ow.blockedPing = { x: gx, y: gy, life: 1 };
        if (sfx?.back) sfx.back();
        return;
      }
      const startX = ow.moving && ow.stepTo ? ow.stepTo.x : ow.tx;
      const startY = ow.moving && ow.stepTo ? ow.stepTo.y : ow.ty;
      if (gx === startX && gy === startY) {
        checkWildAt(gx, gy);
        return;
      }
      const p = findPathAStar(isWalkable, mapData.cols, mapData.rows, startX, startY, gx, gy, false, tileCost);
      if (p.length > 0) ow.path = p;
      else ow.blockedPing = { x: gx, y: gy, life: 1 };
    }

    const onCanvasClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const fx = ((e.clientX - rect.left) / rect.width) * mapData.cols;
      const fy = ((e.clientY - rect.top) / rect.height) * mapData.rows;
      // Forgiving click hit-target on rustling "!" encounter markers (including their floating bubble!)
      for (const w of wildQueue || []) {
        const pos = ow.wildSpots.get(w.id);
        if (pos && Math.hypot(fx - (pos.x + 0.5), fy - (pos.y + 0.1)) <= 1.35) {
          walkToTile(pos.x, pos.y);
          return;
        }
      }
      const gx = Math.max(0, Math.min(mapData.cols - 1, Math.floor(fx)));
      const gy = Math.max(0, Math.min(mapData.rows - 1, Math.floor(fy)));
      walkToTile(gx, gy);
    };
    canvas.addEventListener('click', onCanvasClick);

    const onKeyDown = (e) => {
      if (document.querySelector('.anim-backdrop') || document.querySelector('.modal-backdrop')) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      let dx = 0; let dy = 0;
      if (k === 'w' || e.key === 'ArrowUp') dy = -1;
      else if (k === 's' || e.key === 'ArrowDown') dy = 1;
      else if (k === 'a' || e.key === 'ArrowLeft') dx = -1;
      else if (k === 'd' || e.key === 'ArrowRight') dx = 1;
      else return;
      e.preventDefault();
      ow.path = [];
      tryStartStep(dx, dy);
    };
    window.addEventListener('keydown', onKeyDown);

    canvas._owMove = (dx, dy) => { ow.path = []; tryStartStep(dx, dy); };
    canvas._owWalkToWild = (wildId) => {
      const pos = ow.wildSpots.get(wildId);
      if (pos) walkToTile(pos.x, pos.y);
    };

    const cleanup = () => {
      if (ow.rafId) cancelAnimationFrame(ow.rafId);
      canvas.removeEventListener('click', onCanvasClick);
      window.removeEventListener('keydown', onKeyDown);
    };
    ow.cleanupKey = cleanup;

    function drawFrame(now) {
      if (!document.body.contains(canvas)) { cleanup(); return; }

      if (ow.moving) {
        ow.stepProg += 0.24;
        if (ow.stepProg >= 1) {
          ow.tx = ow.stepTo.x;
          ow.ty = ow.stepTo.y;
          ow.px = ow.tx;
          ow.py = ow.ty;
          ow.moving = false;
          if (!checkWildAt(ow.tx, ow.ty) && ow.path.length > 0) {
            const nxt = ow.path.shift();
            tryStartStep(nxt.x - ow.tx, nxt.y - ow.ty);
          }
        } else {
          ow.px = ow.stepFrom.x + (ow.stepTo.x - ow.stepFrom.x) * ow.stepProg;
          ow.py = ow.stepFrom.y + (ow.stepTo.y - ow.stepFrom.y) * ow.stepProg;
        }
      } else if (!ow.busyEncounter && ow.path.length > 0) {
        const nxt = ow.path.shift();
        tryStartStep(nxt.x - ow.tx, nxt.y - ow.ty);
      }

      if (ow.alertSpot && ow.alertTimer > 0) {
        ow.alertTimer -= 1;
        if (ow.alertTimer === 0) {
          const hitWild = ow.alertSpot.wild;
          ow.alertSpot = null;
          ow.busyEncounter = false;
          if (onEncounter) onEncounter(hitWild);
        }
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = canvas.clientWidth || 560;
      const ch = Math.round((cw * mapData.rows) / mapData.cols);
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const ts = cw / mapData.cols;
      const spriteSize = ts * 1.92;
      const th = mapData.theme;
      const tSec = now * 0.001;

      // 1. Render authentic 16-bit Pixel-Art Route Map Background!
      if (bgAsset.ready && bgAsset.img) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(bgAsset.img, 0, 0, cw, ch);
      } else {
        ctx.fillStyle = th.fallbackBg;
        ctx.fillRect(0, 0, cw, ch);
      }

      // 2. Subtle animated sunlight / water glints over lower-right pond
      const pg = th.pondGlint || { x: 22.8, y: 13.4 };
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (let i = 0; i < 3; i++) {
        const wx = (pg.x + i * 1.4 + Math.sin(tSec * 2 + i) * 0.25) * ts;
        const wy = (pg.y + (i % 2) * 0.9) * ts;
        ctx.globalAlpha = 0.25 + Math.abs(Math.sin(tSec * 3 + i * 1.7)) * 0.5;
        ctx.fillRect(wx, wy, 5, 2);
      }
      ctx.restore();

      // 3. Draw active A* route path line + destination beacon (visibly weaving around cliffs, ponds & signs!)
      if (ow.path.length > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo((ow.px + 0.5) * ts, (ow.py + 0.5) * ts);
        for (let i = 0; i < ow.path.length; i++) {
          ctx.lineTo((ow.path[i].x + 0.5) * ts, (ow.path[i].y + 0.5) * ts);
        }
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        const goal = ow.path[ow.path.length - 1];
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#18202c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc((goal.x + 0.5) * ts, (goal.y + 0.5) * ts, 4.5, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // 3b. Blocked-terrain bump feedback ping
      if (ow.blockedPing) {
        ow.blockedPing.life -= 0.055;
        if (ow.blockedPing.life <= 0) {
          ow.blockedPing = null;
        } else {
          const bx = (ow.blockedPing.x + 0.5) * ts;
          const by = (ow.blockedPing.y + 0.5) * ts;
          ctx.save();
          ctx.globalAlpha = ow.blockedPing.life;
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(bx, by, (1.4 - ow.blockedPing.life * 0.5) * ts * 0.65, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(bx - 4, by - 4); ctx.lineTo(bx + 4, by + 4);
          ctx.moveTo(bx + 4, by - 4); ctx.lineTo(bx - 4, by + 4);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 4. Draw Rustling Tall-Grass Encounter Spots (spoiler-free, seamlessly layered onto the 16-bit map!)
      for (const w of wildQueue || []) {
        const pos = ow.wildSpots.get(w.id);
        if (!pos) continue;
        const cx = (pos.x + 0.5) * ts;
        const cy = (pos.y + 0.5) * ts;
        const isShiny = Boolean(w.shiny);
        const isLeg = w.species?.rarity === 'legendary';
        const burst = Math.sin(tSec * 12 + pos.x * 2.1) > 0.3;
        const shake = burst ? Math.sin(tSec * 32) * 3.0 : Math.sin(tSec * 3 + pos.x) * 0.7;

        ctx.save();
        // Ground aura ring
        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, spriteSize * 0.56);
        grad.addColorStop(0, isShiny ? 'rgba(254, 240, 138, 0.76)' : isLeg ? 'rgba(196, 181, 253, 0.76)' : 'rgba(254, 240, 138, 0.36)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, spriteSize * 0.56, 0, Math.PI * 2);
        ctx.fill();

        // Rustling foreground grass blades
        for (let b = -1; b <= 1; b++) {
          const bx = cx + b * (spriteSize * 0.22) + shake;
          ctx.fillStyle = isShiny ? '#f59e0b' : isLeg ? '#7c3aed' : th.grassDark;
          ctx.beginPath();
          ctx.moveTo(bx - 3.5, cy + spriteSize * 0.30);
          ctx.lineTo(bx + shake * 0.6, cy - spriteSize * 0.24);
          ctx.lineTo(bx + 3.5, cy + spriteSize * 0.30);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = isShiny ? '#fef08a' : isLeg ? '#ddd6fe' : th.grassLight;
          ctx.fillRect(bx - 1, cy - spriteSize * 0.18, 2, 4.5);
        }

        // Crisp Pokémon speech bubble marker above rustling grass
        const bob = Math.sin(tSec * 6.5 + pos.x) * 2.8;
        const by = cy - spriteSize * 0.42 + bob;
        ctx.fillStyle = isShiny ? '#fef08a' : isLeg ? '#ede9fe' : '#ffffff';
        ctx.strokeStyle = '#18202c';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.roundRect(cx - 10, by - 10, 20, 19, 6);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = isShiny ? '#b45309' : isLeg ? '#6d28d9' : '#dc2626';
        ctx.font = '900 12.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isShiny ? '✨' : isLeg ? '★' : '!', cx, by - 0.5);
        ctx.restore();
      }

      // 5. Draw Outlined GBA Pixel-Art Trainer (waist-deep grass occlusion when in tall grass!)
      const standingInGrass = mapData.grid[Math.round(ow.py)]?.[Math.round(ow.px)] === 2;
      drawPixelTrainer(ctx, (ow.px + 0.5) * ts, (ow.py + 0.5) * ts, spriteSize, ow.facing, ow.moving ? ow.stride : 0, standingInGrass);

      // 6. Iconic "!" Exclamation Box above Trainer on encounter trigger!
      if (ow.alertSpot) {
        const txPx = (ow.px + 0.5) * ts;
        const tyPx = (ow.py + 0.5) * ts - spriteSize * 0.92;
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#18202c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(txPx - 13, tyPx - 14, 26, 25, 6);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.font = '900 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', txPx, tyPx - 1);
        ctx.restore();
      }

      // 7. Flying grass-step leaves
      for (let i = ow.leaves.length - 1; i >= 0; i--) {
        const lf = ow.leaves[i];
        lf.x += lf.vx;
        lf.y += lf.vy;
        lf.vy += 0.006;
        lf.life -= 0.04;
        if (lf.life <= 0) { ow.leaves.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = lf.life;
        ctx.fillStyle = lf.color;
        ctx.beginPath();
        ctx.ellipse(lf.x * ts, lf.y * ts, 4, 2.2, lf.life * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ow.rafId = requestAnimationFrame(drawFrame);
    }

    ow.rafId = requestAnimationFrame(drawFrame);
    return cleanup;
  }

  // === 5. Recast-Inspired 2D A* Autonomous Living Pasture (Zero Overlap & Strict Pond/Fence Avoidance!) ===
  const PAS_COLS = 18;
  const PAS_ROWS = 5;
  // Walkable meadow strictly aligned to bg-pasture.jpg (below wooden fence, avoiding trees & lower-right lily pond + cattails!)
  function isPastureWalkable(x, y) {
    if (x < 1 || y < 0 || x >= PAS_COLS - 1 || y >= PAS_ROWS) return false;
    if (x >= 11 && y >= 1) return false; // Pond bank, cattails & water on lower-right
    if (x >= 10 && y >= 2) return false; // Pond west shoreline stones
    if (x <= 1 && y === 0) return false; // Far-left tree base
    if (x >= 15 && y === 0) return false; // Far-right tree base
    return true;
  }

  const pas = {
    agents: new Map(), // uid -> { x, y, path, flip, wait, hop, emote, emoteTimer }
    rafId: 0,
  };

  function mountLivingPasture(stageEl, { party, onJumpParty }) {
    if (!stageEl) return () => {};
    if (pas.rafId) cancelAnimationFrame(pas.rafId);

    const alive = new Set((party || []).map((p) => p.uid));
    for (const k of Array.from(pas.agents.keys())) {
      if (!alive.has(k)) pas.agents.delete(k);
    }

    // Spread initial spawns cleanly across the open sunlit lawn!
    const slots = [[2.2, 1.4], [5.0, 2.8], [7.6, 1.2], [10.0, 2.9], [3.6, 3.6], [8.8, 3.7]];
    (party || []).forEach((p, idx) => {
      if (!pas.agents.has(p.uid)) {
        const [sx, sy] = slots[idx % slots.length];
        pas.agents.set(p.uid, {
          x: sx, y: sy,
          path: [],
          flip: idx % 2 === 1,
          wait: 30 + idx * 28,
          hop: 0,
          emote: '',
          emoteTimer: 0,
        });
      }
    });

    function randomWalkableCell(selfUid) {
      for (let t = 0; t < 28; t++) {
        const gx = 1 + Math.floor(Math.random() * (PAS_COLS - 3));
        const gy = Math.floor(Math.random() * PAS_ROWS);
        if (!isPastureWalkable(gx, gy)) continue;
        // Pick a destination spaced nicely away from other Pokémon!
        let crowded = false;
        for (const [uid, ag] of pas.agents.entries()) {
          if (uid !== selfUid && Math.hypot(ag.x - gx, ag.y - gy) < 2.2) { crowded = true; break; }
        }
        if (!crowded || t > 18) return { x: gx, y: gy };
      }
      return { x: 5, y: 2 };
    }

    const onStageClick = (e) => {
      if (e.target.closest('[data-jump="daycare"]') || e.target.closest('.arena-link') || e.target.closest('.refresh-pill')) return;
      const monEl = e.target.closest('[data-pas-uid]');
      if (monEl) {
        const ag = pas.agents.get(monEl.dataset.pasUid);
        if (ag) {
          ag.hop = 16;
          ag.emote = '💕';
          ag.emoteTimer = 95;
          ag.wait = 50;
          ag.path = [];
        }
        return;
      }
      const rect = stageEl.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width;
      const relY = Math.max(0, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.44) / 0.48));
      const gx = Math.max(1, Math.min(PAS_COLS - 2, Math.floor(relX * PAS_COLS)));
      const gy = Math.max(0, Math.min(PAS_ROWS - 1, Math.floor(relY * PAS_ROWS)));
      if (!isPastureWalkable(gx, gy)) return;

      const beaconEl = stageEl.querySelector('#pas-beacon');
      if (beaconEl) {
        beaconEl.style.left = `${((gx + 0.5) / PAS_COLS) * 100}%`;
        beaconEl.style.top = `${48 + (gy / PAS_ROWS) * 42}%`;
        beaconEl.classList.remove('active');
        void beaconEl.offsetWidth;
        beaconEl.classList.add('active');
      }
      // Spread called Pokémon into a neat semicircle around the click point (never stacked!)
      const offsets = [[0, 0], [-2, 0], [2, 0], [-1, 1], [1, 1], [0, -1]];
      let i = 0;
      for (const ag of pas.agents.values()) {
        const [ox, oy] = offsets[i % offsets.length];
        const tx = Math.max(1, Math.min(PAS_COLS - 2, gx + ox));
        const ty = Math.max(0, Math.min(PAS_ROWS - 1, gy + oy));
        const dest = isPastureWalkable(tx, ty) ? { x: tx, y: ty } : { x: gx, y: gy };
        ag.path = findPathAStar(isPastureWalkable, PAS_COLS, PAS_ROWS, Math.round(ag.x), Math.round(ag.y), dest.x, dest.y, true);
        ag.wait = 0;
        ag.emote = '🎵';
        ag.emoteTimer = 60;
        i += 1;
      }
    };
    stageEl.addEventListener('click', onStageClick);

    const onDblClick = (e) => {
      if (e.target.closest('[data-pas-uid]') && onJumpParty) onJumpParty();
    };
    stageEl.addEventListener('dblclick', onDblClick);

    const cleanup = () => {
      if (pas.rafId) cancelAnimationFrame(pas.rafId);
      stageEl.removeEventListener('click', onStageClick);
      stageEl.removeEventListener('dblclick', onDblClick);
    };

    let tickCount = 0;
    function stepPasture() {
      if (!document.body.contains(stageEl)) { cleanup(); return; }
      tickCount += 1;
      const entries = Array.from(pas.agents.entries());

      // Gentle pairwise separation force so roaming Pokémon never overlap each other!
      for (let i = 0; i < entries.length; i++) {
        for (let j = i + 1; j < entries.length; j++) {
          const a = entries[i][1];
          const b = entries[j][1];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.001 && d < 1.85) {
            const push = (1.85 - d) * 0.018;
            const nx = (dx / d) * push;
            const ny = (dy / d) * push;
            if (isPastureWalkable(Math.round(a.x + nx), Math.round(a.y + ny))) { a.x += nx; a.y += ny; }
            if (isPastureWalkable(Math.round(b.x - nx), Math.round(b.y - ny))) { b.x -= nx; b.y -= ny; }
          }
        }
      }

      for (const [uid, ag] of entries) {
        if (ag.hop > 0) ag.hop -= 1;
        if (ag.emoteTimer > 0) ag.emoteTimer -= 1;

        if (ag.path.length > 0) {
          const target = ag.path[0];
          const dx = target.x - ag.x;
          const dy = target.y - ag.y;
          const dist = Math.hypot(dx, dy);
          const spd = 0.032;
          if (dist <= spd) {
            ag.x = target.x;
            ag.y = target.y;
            ag.path.shift();
          } else {
            ag.x += (dx / dist) * spd;
            ag.y += (dy / dist) * spd;
            if (Math.abs(dx) > 0.012) ag.flip = dx > 0;
          }
        } else if (ag.wait > 0) {
          ag.wait -= 1;
        } else {
          const goal = randomWalkableCell(uid);
          ag.path = findPathAStar(isPastureWalkable, PAS_COLS, PAS_ROWS, Math.round(ag.x), Math.round(ag.y), goal.x, goal.y, true);
          ag.wait = 110 + Math.floor(Math.random() * 160);
        }

        const el = stageEl.querySelector(`[data-pas-uid="${uid}"]`);
        if (el) {
          const leftPct = Math.max(8, Math.min(82, ((ag.x + 0.5) / PAS_COLS) * 100));
          const topPct = 56 + (ag.y / (PAS_ROWS - 1)) * 30;
          const walkBob = ag.path.length > 0 ? Math.abs(Math.sin(tickCount * 0.22 + ag.x)) * 4.5 : 0;
          const hopY = ag.hop > 0 ? Math.sin((ag.hop / 16) * Math.PI) * 14 : 0;
          el.style.left = `${leftPct.toFixed(2)}%`;
          el.style.top = `${topPct.toFixed(2)}%`;
          el.style.zIndex = String(10 + Math.round(ag.y * 10));
          const img = el.querySelector('img');
          if (img) {
            img.style.transform = `translateY(${-(walkBob + hopY).toFixed(1)}px) scaleX(${ag.flip ? -1 : 1})`;
          }
          const emo = el.querySelector('.pas-emote');
          if (emo) {
            emo.textContent = ag.emoteTimer > 0 ? ag.emote : '';
            emo.style.opacity = ag.emoteTimer > 0 ? '1' : '0';
          }
        }
      }

      if (tickCount % 55 === 0 && entries.length >= 2) {
        for (let i = 0; i < entries.length; i++) {
          for (let j = i + 1; j < entries.length; j++) {
            const a = entries[i][1];
            const b = entries[j][1];
            if (Math.hypot(a.x - b.x, a.y - b.y) < 2.2 && a.emoteTimer === 0 && b.emoteTimer === 0 && Math.random() < 0.32) {
              const emo = ['💕', '🎵', '✨', '😄'][Math.floor(Math.random() * 4)];
              a.emote = emo; a.emoteTimer = 85;
              b.emote = emo; b.emoteTimer = 85;
            }
          }
        }
      }

      pas.rafId = requestAnimationFrame(stepPasture);
    }

    pas.rafId = requestAnimationFrame(stepPasture);
    return cleanup;
  }

  const api = {
    fbm2D,
    findPathAStar,
    generateZoneMap,
    mountWalkableGrass,
    mountLivingPasture,
    ZONE_THEMES,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.RanchOverworld = api;
})(typeof window !== 'undefined' ? window : globalThis);
