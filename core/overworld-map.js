// FastNoise2-Inspired Procedural 2D GBA Overworld Map + Recast-Inspired 2D A* Navigation
// Powers:
//   1) Walkable 2D Tall-Grass Map (WASD / Arrow keys / Click-to-A*-walk into rustling grass!)
//   2) Autonomous Living Pasture (Party Pokémon roam with A* obstacle avoidance, social emotes & click-to-call!)
(function (global) {
  // === 1. Deterministic 2D Value/Simplex-Style Procedural Noise (FastNoise2-inspired) ===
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

  // === 2. Recast-Inspired 2D Grid A* Pathfinding ===
  // Walkable tiles: anything not in blocked set
  function findPathAStar(isWalkable, cols, rows, sx, sy, gx, gy, allowDiag = false) {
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
      for (const [dx, dy, cost] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        if (!isWalkable(nx, ny)) continue;
        if (allowDiag && dx !== 0 && dy !== 0 && (!isWalkable(cur.x + dx, cur.y) || !isWalkable(cur.x, cur.y + dy))) continue;
        const nk = key(nx, ny);
        if (closed.has(nk)) continue;
        const ng = cur.g + cost;
        if (ng < (gScore.get(nk) ?? Infinity)) {
          gScore.set(nk, ng);
          cameFrom.set(nk, ck);
          const h = Math.abs(gx - nx) + Math.abs(gy - ny);
          const existing = open.find((o) => o.x === nx && o.y === ny);
          if (existing) { existing.g = ng; existing.f = ng + h; }
          else open.push({ x: nx, y: ny, g: ng, f: ng + h });
        }
      }
    }
    return [];
  }

  // === 3. Zone Themes & Procedural GBA Tile Map Generator ===
  // Tile IDs: 0=path, 1=ground, 2=tall_grass, 3=obstacle(tree/rock/crystal), 4=water/lava, 5=flowers
  const ZONE_THEMES = {
    viridian_forest: {
      seed: 101,
      ground: '#8ad86a', groundAlt: '#7ecc5f', path: '#ebd49b', pathEdge: '#d4b878',
      grassBg: '#3da64a', grassDark: '#166534', grassMid: '#22c55e', grassLight: '#86efac',
      obsBase: '#14532d', obsMid: '#15803d', obsTop: '#4ade80', obsTrunk: '#78350f',
      water: '#38bdf8', waterDeep: '#0284c7', flower: ['#fde047', '#f472b6', '#ffffff'],
      obsKind: 'tree',
    },
    cerulean_cave: {
      seed: 202,
      ground: '#335473', groundAlt: '#2c4a66', path: '#5c7c99', pathEdge: '#476580',
      grassBg: '#1c637d', grassDark: '#0c4a6e', grassMid: '#0ea5e9', grassLight: '#7dd3fc',
      obsBase: '#1e293b', obsMid: '#38bdf8', obsTop: '#bae6fd', obsTrunk: '#0f172a',
      water: '#0369a1', waterDeep: '#0c4a6e', flower: ['#67e8f9', '#a5f3fc', '#e0f2fe'],
      obsKind: 'crystal',
    },
    victory_road: {
      seed: 303,
      ground: '#c88d5b', groundAlt: '#ba7e4d', path: '#e8c499', pathEdge: '#c99f71',
      grassBg: '#9a5b25', grassDark: '#78350f', grassMid: '#d97706', grassLight: '#fde68a',
      obsBase: '#451a03', obsMid: '#78350f', obsTop: '#b45309', obsTrunk: '#292524',
      water: '#ea580c', waterDeep: '#9a3412', flower: ['#fde047', '#fb923c', '#fef3c7'],
      obsKind: 'rock',
    },
    paldea_crater: {
      seed: 404,
      ground: '#3b3486', groundAlt: '#322b75', path: '#6862b8', pathEdge: '#504a99',
      grassBg: '#4338ca', grassDark: '#1e1b4b', grassMid: '#818cf8', grassLight: '#e0e7ff',
      obsBase: '#1e1b4b', obsMid: '#a855f7', obsTop: '#f0abfc', obsTrunk: '#312e81',
      water: '#4f46e5', waterDeep: '#312e81', flower: ['#f0abfc', '#93c5fd', '#fef08a'],
      obsKind: 'crystal',
    },
  };

  const MAP_COLS = 16;
  const MAP_ROWS = 9;
  const mapCache = new Map();

  function generateZoneMap(zoneId) {
    if (mapCache.has(zoneId)) return mapCache.get(zoneId);
    const theme = ZONE_THEMES[zoneId] || ZONE_THEMES.viridian_forest;
    const seed = theme.seed;
    const grid = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(1));

    for (let y = 0; y < MAP_ROWS; y++) {
      for (let x = 0; x < MAP_COLS; x++) {
        // Outer scenic border with bottom-center route entrance
        if (y === 0 || x === 0 || x === MAP_COLS - 1) {
          grid[y][x] = 3;
          continue;
        }
        if (y === MAP_ROWS - 1 && (x < 6 || x > 9)) {
          grid[y][x] = 3;
          continue;
        }
        const n1 = fbm2D(x, y, seed);
        const n2 = fbm2D(x + 23, y + 11, seed + 51);
        if (n1 < 0.25 && x > 10 && y > 4) {
          grid[y][x] = 4; // Scenic pond / lava pool
        } else if (n1 > 0.74 && y < 7 && x !== 7 && x !== 8) {
          grid[y][x] = 3; // Tree / rock / crystal cluster
        } else if (n2 > 0.44 && y >= 1 && y <= 6) {
          grid[y][x] = 2; // Tall Grass cluster!
        } else if (n2 < 0.28) {
          grid[y][x] = 5; // Wildflowers
        }
      }
    }

    // Carve a welcoming GBA route path from bottom-center spawn up into the meadow
    for (let y = 6; y < MAP_ROWS; y++) {
      grid[y][7] = 0;
      grid[y][8] = 0;
    }
    for (let x = 3; x <= 12; x++) {
      if (grid[6][x] === 3 || grid[6][x] === 4) grid[6][x] = 0;
      else if (x >= 5 && x <= 10) grid[6][x] = 0;
    }

    // Ensure rich tall grass patches exist in upper-left, center, and upper-right
    const guaranteedGrass = [
      [2, 2], [3, 2], [4, 2], [2, 3], [3, 3], [4, 3],
      [6, 2], [7, 2], [8, 2], [9, 2], [7, 3], [8, 3],
      [11, 2], [12, 2], [13, 2], [11, 3], [12, 3], [13, 3],
      [3, 4], [4, 4], [11, 4], [12, 4],
    ];
    for (const [gx, gy] of guaranteedGrass) {
      grid[gy][gx] = 2;
    }

    // Verify BFS reachability from spawn (7, 7) and collect all reachable tall grass tiles
    const spawn = { x: 7, y: 7 };
    grid[spawn.y][spawn.x] = 0;
    const isWalkable = (x, y) => grid[y]?.[x] !== 3 && grid[y]?.[x] !== 4;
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

  // Draw crisp GBA pixel-art Red-Cap Trainer on Canvas
  function drawPixelTrainer(ctx, cx, cy, tileSize, facing, stridePhase) {
    const s = tileSize / 16;
    const ox = cx - tileSize * 0.5;
    const oy = cy - tileSize * 0.62 + (stridePhase ? -1.5 * s : 0);

    // Ground shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + tileSize * 0.32, tileSize * 0.34, tileSize * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    const r = (x, y, w, h, c) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(ox + x * s), Math.round(oy + y * s), Math.ceil(w * s), Math.ceil(h * s));
    };
    // Cap
    r(4, 1, 8, 3, '#dc2626');
    r(3, 3, 10, 2, '#b91c1c');
    r(6, 2, 4, 1, '#ffffff');
    // Hair & face
    r(4, 5, 8, 3, '#1e293b');
    if (facing === 'down') {
      r(5, 6, 6, 3, '#fed7aa');
      r(6, 7, 1, 1, '#0f172a');
      r(9, 7, 1, 1, '#0f172a');
    } else if (facing === 'left') {
      r(4, 6, 4, 3, '#fed7aa');
      r(5, 7, 1, 1, '#0f172a');
    } else if (facing === 'right') {
      r(8, 6, 4, 3, '#fed7aa');
      r(10, 7, 1, 1, '#0f172a');
    } else {
      r(5, 7, 6, 1, '#fed7aa');
    }
    // Jacket & backpack
    r(3, 9, 10, 5, '#ef4444');
    r(5, 9, 6, 4, facing === 'up' ? '#92400e' : '#f8fafc');
    if (facing === 'up') r(6, 10, 4, 2, '#d97706');
    // Striding legs
    const legL = stridePhase === 1 ? 13 : 14;
    const legR = stridePhase === 2 ? 13 : 14;
    r(4, legL, 3, 3, '#1d4ed8');
    r(9, legR, 3, 3, '#1d4ed8');
    r(4, legL + 2, 3, 2, '#1e293b');
    r(9, legR + 2, 3, 2, '#1e293b');
  }

  // === 4. Walkable 2D Tall-Grass Overworld Controller ===
  const ow = {
    zoneId: null,
    tx: 7,
    ty: 7,
    px: 7,
    py: 7,
    facing: 'up',
    path: [],
    moving: false,
    stepFrom: null,
    stepTo: null,
    stepProg: 0,
    stride: 0,
    wildSpots: new Map(), // wildId -> { x, y }
    leaves: [],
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

    // Spread encounters across visually distinct tall-grass clusters (left / mid / right)
    const candidates = mapData.reachableGrass.filter((c) => !(c.x === ow.tx && c.y === ow.ty));
    for (const w of wildQueue || []) {
      if (ow.wildSpots.has(w.id)) continue;
      let hash = 0;
      for (let i = 0; i < w.id.length; i++) hash = ((hash << 5) - hash + w.id.charCodeAt(i)) | 0;
      const startIdx = Math.abs(hash) % Math.max(1, candidates.length);
      let picked = null;
      for (let step = 0; step < candidates.length; step++) {
        const c = candidates[(startIdx + step * 5) % candidates.length];
        const ck = `${c.x},${c.y}`;
        if (!used.has(ck)) {
          // Prefer spots spaced at least 2 tiles apart from existing spots
          let tooClose = false;
          for (const ex of ow.wildSpots.values()) {
            if (Math.abs(ex.x - c.x) + Math.abs(ex.y - c.y) < 3) { tooClose = true; break; }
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

  function mountWalkableGrass(canvas, { zoneId, wildQueue, isZh, sfx, onEncounter, onStepGrass }) {
    if (!canvas) return () => {};
    if (ow.rafId) cancelAnimationFrame(ow.rafId);
    if (ow.cleanupKey) ow.cleanupKey();

    const mapData = generateZoneMap(zoneId);
    if (ow.zoneId !== zoneId) {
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
    const isWalkable = (x, y) => mapData.grid[y]?.[x] !== 3 && mapData.grid[y]?.[x] !== 4;

    function spawnGrassLeaves(tx, ty) {
      for (let i = 0; i < 6; i++) {
        ow.leaves.push({
          x: tx + 0.5, y: ty + 0.5,
          vx: (Math.random() - 0.5) * 0.08,
          vy: -0.05 - Math.random() * 0.06,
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
          ow.alertTimer = 26; // ~420ms dramatic "!" freeze before launching cutscene/battle!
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
      if (!isWalkable(gx, gy)) return;
      if (gx === ow.tx && gy === ow.ty) {
        checkWildAt(gx, gy);
        return;
      }
      const p = findPathAStar(isWalkable, mapData.cols, mapData.rows, ow.tx, ow.ty, gx, gy, false);
      if (p.length > 0) ow.path = p;
    }

    const onCanvasClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const gx = Math.floor(((e.clientX - rect.left) / rect.width) * mapData.cols);
      const gy = Math.floor(((e.clientY - rect.top) / rect.height) * mapData.rows);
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

    // Expose D-pad & quick-walk trigger right on canvas element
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

      // Update trainer movement
      if (ow.moving) {
        ow.stepProg += 0.14;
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

      // Render crisp 2x HiDPI GBA tile map!
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = canvas.clientWidth || 560;
      const ch = Math.round((cw * mapData.rows) / mapData.cols);
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const ts = cw / mapData.cols;
      const th = mapData.theme;
      const tSec = now * 0.001;

      // 1. Draw tiles
      for (let y = 0; y < mapData.rows; y++) {
        for (let x = 0; x < mapData.cols; x++) {
          const id = mapData.grid[y][x];
          const px = x * ts;
          const py = y * ts;
          ctx.fillStyle = (x + y) % 2 === 0 ? th.ground : th.groundAlt;
          ctx.fillRect(px, py, ts + 0.5, ts + 0.5);

          if (id === 0) {
            ctx.fillStyle = th.path;
            ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
            ctx.fillStyle = th.pathEdge;
            ctx.fillRect(px + ts * 0.15, py + ts * 0.25, 2, 2);
            ctx.fillRect(px + ts * 0.72, py + ts * 0.68, 2, 2);
          } else if (id === 5) {
            // Wildflowers
            const sway = Math.sin(tSec * 2.5 + x + y) * 1.4;
            ctx.fillStyle = th.flower[(x + y) % th.flower.length];
            ctx.beginPath();
            ctx.arc(px + ts * 0.35 + sway, py + ts * 0.42, ts * 0.1, 0, Math.PI * 2);
            ctx.arc(px + ts * 0.68 - sway, py + ts * 0.66, ts * 0.09, 0, Math.PI * 2);
            ctx.fill();
          } else if (id === 4) {
            // Animated water / lava pool
            ctx.fillStyle = th.waterDeep;
            ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
            ctx.fillStyle = th.water;
            ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
            const wave = Math.sin(tSec * 3.2 + x * 0.9 + y) * 2.5;
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.fillRect(px + ts * 0.2 + wave, py + ts * 0.35, ts * 0.42, 2);
            ctx.fillRect(px + ts * 0.32 - wave, py + ts * 0.68, ts * 0.32, 2);
          } else if (id === 3) {
            // Obstacle: Tree / Rock / Crystal
            if (th.obsKind === 'tree') {
              ctx.fillStyle = th.obsTrunk;
              ctx.fillRect(px + ts * 0.38, py + ts * 0.62, ts * 0.24, ts * 0.34);
              ctx.fillStyle = th.obsBase;
              ctx.beginPath(); ctx.arc(px + ts * 0.5, py + ts * 0.48, ts * 0.42, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = th.obsMid;
              ctx.beginPath(); ctx.arc(px + ts * 0.5, py + ts * 0.42, ts * 0.35, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = th.obsTop;
              ctx.beginPath(); ctx.arc(px + ts * 0.42, py + ts * 0.32, ts * 0.16, 0, Math.PI * 2); ctx.fill();
            } else if (th.obsKind === 'crystal') {
              ctx.fillStyle = th.obsBase;
              ctx.beginPath();
              ctx.moveTo(px + ts * 0.5, py + ts * 0.1);
              ctx.lineTo(px + ts * 0.85, py + ts * 0.78);
              ctx.lineTo(px + ts * 0.15, py + ts * 0.78);
              ctx.closePath(); ctx.fill();
              ctx.fillStyle = th.obsMid;
              ctx.beginPath();
              ctx.moveTo(px + ts * 0.5, py + ts * 0.14);
              ctx.lineTo(px + ts * 0.72, py + ts * 0.72);
              ctx.lineTo(px + ts * 0.36, py + ts * 0.72);
              ctx.closePath(); ctx.fill();
              ctx.fillStyle = th.obsTop;
              ctx.globalAlpha = 0.55 + Math.sin(tSec * 3 + x) * 0.25;
              ctx.fillRect(px + ts * 0.46, py + ts * 0.24, 3, ts * 0.3);
              ctx.globalAlpha = 1;
            } else {
              ctx.fillStyle = th.obsBase;
              ctx.beginPath(); ctx.roundRect(px + 3, py + 5, ts - 6, ts - 8, 7); ctx.fill();
              ctx.fillStyle = th.obsMid;
              ctx.beginPath(); ctx.roundRect(px + 5, py + 4, ts - 10, ts - 12, 6); ctx.fill();
              ctx.fillStyle = th.obsTop;
              ctx.fillRect(px + 8, py + 7, ts * 0.36, 3);
            }
          } else if (id === 2) {
            // Lush GBA Tall Grass Blades!
            ctx.fillStyle = th.grassBg;
            ctx.fillRect(px + 1, py + 1, ts - 2, ts - 2);
            const sway = Math.sin(tSec * 2.4 + x * 0.7 + y * 0.5) * 1.4;
            for (let b = 0; b < 3; b++) {
              const bx = px + ts * (0.2 + b * 0.3);
              ctx.fillStyle = b === 1 ? th.grassMid : th.grassDark;
              ctx.beginPath();
              ctx.moveTo(bx - 3, py + ts * 0.9);
              ctx.lineTo(bx + sway, py + ts * 0.18);
              ctx.lineTo(bx + 4, py + ts * 0.9);
              ctx.closePath(); ctx.fill();
            }
            ctx.fillStyle = th.grassLight;
            ctx.fillRect(px + ts * 0.42 + sway * 0.6, py + ts * 0.32, 2.5, ts * 0.28);
          }
        }
      }

      // 2. Highlight active A* path dots so player sees where Trainer is heading!
      if (ow.path.length > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        for (const step of ow.path) {
          ctx.beginPath();
          ctx.arc((step.x + 0.5) * ts, (step.y + 0.5) * ts, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Draw Rustling Encounter Spots (Spoiler-Free! Golden for Shiny, Violet for Legendary!)
      for (const w of wildQueue || []) {
        const pos = ow.wildSpots.get(w.id);
        if (!pos) continue;
        const cx = (pos.x + 0.5) * ts;
        const cy = (pos.y + 0.5) * ts;
        const isShiny = Boolean(w.shiny);
        const isLeg = w.species?.rarity === 'legendary';
        const shake = Math.sin(tSec * 15 + pos.x * 2) > 0.35 ? Math.sin(tSec * 28) * 3 : 0;

        // Aura glow
        ctx.save();
        ctx.fillStyle = isShiny ? 'rgba(251, 191, 36, 0.42)' : isLeg ? 'rgba(167, 139, 250, 0.45)' : 'rgba(254, 240, 138, 0.28)';
        ctx.beginPath();
        ctx.arc(cx, cy, ts * (0.48 + Math.sin(tSec * 5) * 0.08), 0, Math.PI * 2);
        ctx.fill();

        // Rustling grass blades foreground
        for (let b = 0; b < 3; b++) {
          const bx = pos.x * ts + ts * (0.22 + b * 0.28) + shake;
          ctx.fillStyle = isShiny ? '#f59e0b' : isLeg ? '#8b5cf6' : '#15803d';
          ctx.beginPath();
          ctx.moveTo(bx - 3.5, pos.y * ts + ts * 0.92);
          ctx.lineTo(bx + shake * 0.8, pos.y * ts + ts * 0.14);
          ctx.lineTo(bx + 3.5, pos.y * ts + ts * 0.92);
          ctx.closePath(); ctx.fill();
        }

        // Bouncing "!" / "✨" / "🔮" encounter marker
        const bob = Math.sin(tSec * 6 + pos.x) * 3;
        const badgeY = pos.y * ts - 2 + bob;
        ctx.fillStyle = isShiny ? '#fef08a' : isLeg ? '#ede9fe' : '#ffffff';
        ctx.strokeStyle = '#16232c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, badgeY, 9.5, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = isShiny ? '#b45309' : isLeg ? '#6d28d9' : '#dc2626';
        ctx.font = '900 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isShiny ? '✨' : isLeg ? '★' : '!', cx, badgeY + 0.5);
        ctx.restore();
      }

      // 4. Draw Pixel-Art Trainer!
      drawPixelTrainer(ctx, (ow.px + 0.5) * ts, (ow.py + 0.5) * ts, ts, ow.facing, ow.moving ? ow.stride : 0);

      // 5. Classic "!" Exclamation above Trainer when triggering an encounter!
      if (ow.alertSpot) {
        const txPx = (ow.px + 0.5) * ts;
        const tyPx = (ow.py - 0.35) * ts;
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#16232c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(txPx - 12, tyPx - 14, 24, 24, 6);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.font = '900 17px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', txPx, tyPx - 1);
        ctx.restore();
      }

      // 6. Flying tall-grass leaf particles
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

  // === 5. Recast-Inspired 2D A* Living Autonomous Pasture ===
  const PAS_COLS = 18;
  const PAS_ROWS = 5;
  // Walkable pasture grid: pond on far right (cols 15..16, rows 2..3), nest on far left (col 1, row 3)
  function isPastureWalkable(x, y) {
    if (x < 0 || y < 0 || x >= PAS_COLS || y >= PAS_ROWS) return false;
    if (y === 0) return false; // Wooden fence row
    if (x >= 15 && x <= 16 && y >= 2 && y <= 3) return false; // Watering pond!
    return true;
  }

  const pas = {
    agents: new Map(), // uid -> { x, y, path, flip, wait, hop, emote, emoteTimer }
    beacon: null, // { x, y, life }
    rafId: 0,
  };

  function mountLivingPasture(stageEl, { party, onJumpParty }) {
    if (!stageEl) return () => {};
    if (pas.rafId) cancelAnimationFrame(pas.rafId);

    const alive = new Set((party || []).map((p) => p.uid));
    for (const k of Array.from(pas.agents.keys())) {
      if (!alive.has(k)) pas.agents.delete(k);
    }

    (party || []).forEach((p, idx) => {
      if (!pas.agents.has(p.uid)) {
        const startX = 2 + ((idx * 2.2) % 12);
        const startY = 1.6 + (idx % 3) * 0.9;
        pas.agents.set(p.uid, {
          x: startX, y: startY,
          path: [],
          flip: idx % 2 === 1,
          wait: 20 + idx * 24,
          hop: 0,
          emote: '',
          emoteTimer: 0,
        });
      }
    });

    function randomWalkableCell() {
      for (let t = 0; t < 24; t++) {
        const gx = 1 + Math.floor(Math.random() * (PAS_COLS - 2));
        const gy = 1 + Math.floor(Math.random() * (PAS_ROWS - 1));
        if (isPastureWalkable(gx, gy)) return { x: gx, y: gy };
      }
      return { x: 6, y: 2 };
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
          ag.wait = 45;
          ag.path = [];
        }
        return;
      }
      // Click on lawn -> Drop beacon & call nearby party Pokémon via A* pathfinding!
      const rect = stageEl.getBoundingClientRect();
      const gx = Math.max(1, Math.min(PAS_COLS - 2, Math.floor(((e.clientX - rect.left) / rect.width) * PAS_COLS)));
      const gy = Math.max(1, Math.min(PAS_ROWS - 1, Math.floor(((e.clientY - rect.top) / rect.height) * PAS_ROWS)));
      if (!isPastureWalkable(gx, gy)) return;
      pas.beacon = { x: gx + 0.5, y: gy + 0.5, life: 55 };
      const beaconEl = stageEl.querySelector('#pas-beacon');
      if (beaconEl) {
        beaconEl.style.left = `${((gx + 0.5) / PAS_COLS) * 100}%`;
        beaconEl.style.top = `${((gy + 0.5) / PAS_ROWS) * 100}%`;
        beaconEl.classList.remove('active');
        void beaconEl.offsetWidth;
        beaconEl.classList.add('active');
      }
      let offset = 0;
      for (const ag of pas.agents.values()) {
        const tx = Math.max(1, Math.min(PAS_COLS - 2, gx + (offset % 3) - 1));
        const ty = Math.max(1, Math.min(PAS_ROWS - 1, gy + Math.floor(offset / 3)));
        const dest = isPastureWalkable(tx, ty) ? { x: tx, y: ty } : { x: gx, y: gy };
        ag.path = findPathAStar(isPastureWalkable, PAS_COLS, PAS_ROWS, Math.round(ag.x), Math.round(ag.y), dest.x, dest.y, true);
        ag.wait = 0;
        ag.emote = '🎵';
        ag.emoteTimer = 60;
        offset += 1;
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

      for (const [uid, ag] of entries) {
        if (ag.hop > 0) ag.hop -= 1;
        if (ag.emoteTimer > 0) ag.emoteTimer -= 1;

        if (ag.path.length > 0) {
          const target = ag.path[0];
          const dx = target.x - ag.x;
          const dy = target.y - ag.y;
          const dist = Math.hypot(dx, dy);
          const spd = 0.038;
          if (dist <= spd) {
            ag.x = target.x;
            ag.y = target.y;
            ag.path.shift();
          } else {
            ag.x += (dx / dist) * spd;
            ag.y += (dy / dist) * spd;
            if (Math.abs(dx) > 0.01) ag.flip = dx > 0;
          }
        } else if (ag.wait > 0) {
          ag.wait -= 1;
        } else {
          // Pick a new walkable destination via A*!
          const goal = randomWalkableCell();
          ag.path = findPathAStar(isPastureWalkable, PAS_COLS, PAS_ROWS, Math.round(ag.x), Math.round(ag.y), goal.x, goal.y, true);
          ag.wait = 90 + Math.floor(Math.random() * 140);
        }

        // Apply smooth transform to DOM sprite element
        const el = stageEl.querySelector(`[data-pas-uid="${uid}"]`);
        if (el) {
          const leftPct = ((ag.x + 0.5) / PAS_COLS) * 100;
          const topPct = 46 + (ag.y / PAS_ROWS) * 44;
          const walkBob = ag.path.length > 0 ? Math.abs(Math.sin(tickCount * 0.24 + ag.x)) * 5 : 0;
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

      // Social check every 45 frames: when 2 roaming Pokémon meet, pop cute hearts/music!
      if (tickCount % 45 === 0 && entries.length >= 2) {
        for (let i = 0; i < entries.length; i++) {
          for (let j = i + 1; j < entries.length; j++) {
            const a = entries[i][1];
            const b = entries[j][1];
            if (Math.hypot(a.x - b.x, a.y - b.y) < 1.35 && a.emoteTimer === 0 && b.emoteTimer === 0 && Math.random() < 0.35) {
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
