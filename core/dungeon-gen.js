// Zero-Dependency Classic Procedural Map & Dungeon Generation Framework for PokéRanch
// Implements 4 foundational roguelike / Pokémon Mystery Dungeon algorithms:
//   1) BSP Tree (Binary Space Partitioning) — balanced rooms + L-corridors
//   2) Cellular Automata (4-5 Cave Smoothing) — organic crystal caverns
//   3) Recursive Backtracker + Braiding — classic labyrinth with dead-end treasure alcoves
//   4) Multi-Agent Drunkard's Walk — winding wilderness clearings & trails
// Includes BFS connectivity guarantee, farthest-point stairs placement, dead-end treasure
// detection, and 4-bit auto-tiling bitmasks for 16-bit 2.5D top-down rendering!
(function (global) {
  // Tile IDs (shared with core/overworld-map.js!):
  // 0 = stone/dirt corridor/path, 1 = room/floor ground, 2 = tall grass,
  // 3 = solid wall/cliff/trees, 4 = water/lava/crystal pool, 5 = floor exit stairs
  const TILE = { PATH: 0, FLOOR: 1, GRASS: 2, WALL: 3, WATER: 4, STAIRS: 5 };

  const ALGORITHMS = [
    { id: 'bsp', zh: 'BSP 房间迷宫', en: 'BSP Rooms', icon: '🏛️' },
    { id: 'cellular', zh: '元胞自动机洞窟', en: 'Cellular Cave', icon: '🪨' },
    { id: 'maze', zh: '回溯编织迷宫', en: 'Braided Maze', icon: '🌀' },
    { id: 'drunkard', zh: '漫步秘境', en: 'Drunkard Wilds', icon: '🌿' },
  ];

  // Deterministic Mulberry32 PRNG so every (zoneId, floor, algo, seed) is reproducible!
  function createRng(seed) {
    let a = (seed >>> 0) || 0x6d2b79f5;
    return function next() {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  function makeGrid(cols, rows, fill = TILE.WALL) {
    return Array.from({ length: rows }, () => Array(cols).fill(fill));
  }

  function isWalkTile(t) {
    return t === TILE.PATH || t === TILE.FLOOR || t === TILE.GRASS || t === TILE.STAIRS;
  }

  // === Algorithm 1: BSP Tree Dungeon (Pokémon Mystery Dungeon style!) ===
  function carveBsp(cols, rows, rng) {
    const grid = makeGrid(cols, rows, TILE.WALL);
    const rooms = [];

    function split(x, y, w, h, depth) {
      const canH = h >= 8;
      const canV = w >= 10;
      if (depth >= 3 || (!canH && !canV)) {
        const rw = Math.max(3, Math.min(w - 2, rInt(rng, 4, Math.max(4, w - 2))));
        const rh = Math.max(3, Math.min(h - 2, rInt(rng, 3, Math.max(3, h - 2))));
        const rx = x + rInt(rng, 1, Math.max(1, w - rw - 1));
        const ry = y + rInt(rng, 1, Math.max(1, h - rh - 1));
        const room = { x: rx, y: ry, w: rw, h: rh, cx: rx + Math.floor(rw / 2), cy: ry + Math.floor(rh / 2) };
        for (let yy = ry; yy < ry + rh; yy++) {
          for (let xx = rx; xx < rx + rw; xx++) {
            if (yy > 0 && yy < rows - 1 && xx > 0 && xx < cols - 1) grid[yy][xx] = TILE.FLOOR;
          }
        }
        rooms.push(room);
        return room;
      }
      const horiz = canH && (!canV || (h / w > 0.68 && rng() < 0.65));
      if (horiz) {
        const cut = rInt(rng, 4, h - 4);
        const a = split(x, y, w, cut, depth + 1);
        const b = split(x, y + cut, w, h - cut, depth + 1);
        carveCorridor(grid, a.cx, a.cy, b.cx, b.cy, rng);
        return rng() < 0.5 ? a : b;
      }
      const cut = rInt(rng, 5, w - 5);
      const a = split(x, y, cut, h, depth + 1);
      const b = split(x + cut, y, w - cut, h, depth + 1);
      carveCorridor(grid, a.cx, a.cy, b.cx, b.cy, rng);
      return rng() < 0.5 ? a : b;
    }

    function carveCorridor(g, x1, y1, x2, y2, r) {
      const horizFirst = r() < 0.5;
      const paint = (x, y) => {
        if (x > 0 && x < cols - 1 && y > 0 && y < rows - 1 && g[y][x] === TILE.WALL) {
          g[y][x] = TILE.PATH;
        }
      };
      if (horizFirst) {
        for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) paint(x, y1);
        for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) paint(x2, y);
      } else {
        for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) paint(x1, y);
        for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) paint(x, y2);
      }
    }

    split(1, 1, cols - 2, rows - 2, 0);

    // Extra loop corridor between two random non-adjacent rooms for fun roguelike tactical loops!
    if (rooms.length >= 4) {
      const rA = rooms[0];
      const rB = rooms[rooms.length - 1];
      carveCorridor(grid, rA.cx, rA.cy, rB.cx, rB.cy, rng);
    }

    // Seed tall grass patches inside rooms & decorative water corner in one large room
    rooms.forEach((rm, idx) => {
      if (idx > 0 && rm.w >= 4 && rm.h >= 3 && rng() < 0.72) {
        const gx0 = rm.x + (rng() < 0.5 ? 0 : 1);
        const gy0 = rm.y + (rng() < 0.5 ? 0 : 1);
        for (let y = gy0; y < Math.min(rm.y + rm.h, gy0 + 2); y++) {
          for (let x = gx0; x < Math.min(rm.x + rm.w, gx0 + 3); x++) {
            grid[y][x] = TILE.GRASS;
          }
        }
      }
    });

    return { grid, rooms };
  }

  // === Algorithm 2: Cellular Automata Organic Cave (4-5 Rule Smoothing) ===
  function carveCellular(cols, rows, rng) {
    let grid = makeGrid(cols, rows, TILE.WALL);
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        // Slightly favor open middle so cavern feels rich & connected
        const edgeDist = Math.min(x, cols - 1 - x, y, rows - 1 - y);
        const openProb = edgeDist <= 1 ? 0.25 : 0.57;
        grid[y][x] = rng() < openProb ? TILE.FLOOR : TILE.WALL;
      }
    }

    // 4 smoothing passes (classic B678/S345678 cave rule)
    for (let pass = 0; pass < 4; pass++) {
      const next = makeGrid(cols, rows, TILE.WALL);
      for (let y = 1; y < rows - 1; y++) {
        for (let x = 1; x < cols - 1; x++) {
          let walls = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              if (grid[y + dy][x + dx] === TILE.WALL) walls++;
            }
          }
          next[y][x] = walls >= 5 ? TILE.WALL : (walls <= 3 ? TILE.FLOOR : grid[y][x]);
        }
      }
      grid = next;
    }

    // Keep largest connected cavern region via BFS flood-fill
    keepLargestComponent(grid, cols, rows);

    // Paint natural grass clusters + a small scenic cave pool
    for (let y = 2; y < rows - 2; y++) {
      for (let x = 2; x < cols - 2; x++) {
        if (grid[y][x] === TILE.FLOOR && rng() < 0.14) {
          for (let dy = 0; dy <= 1; dy++) {
            for (let dx = 0; dx <= 1; dx++) {
              if (grid[y + dy]?.[x + dx] === TILE.FLOOR) grid[y + dy][x + dx] = TILE.GRASS;
            }
          }
        }
      }
    }
    return { grid, rooms: [] };
  }

  // === Algorithm 3: Recursive Backtracker + Braiding (Classic Labyrinth with Treasure Dead-Ends!) ===
  function carveBraidedMaze(cols, rows, rng) {
    const grid = makeGrid(cols, rows, TILE.WALL);
    const mw = Math.floor((cols - 1) / 2);
    const mh = Math.floor((rows - 1) / 2);
    const visited = Array.from({ length: mh }, () => Array(mw).fill(false));

    const sx = rInt(rng, 0, mw - 1);
    const sy = rInt(rng, 0, mh - 1);
    const stack = [{ x: sx, y: sy }];
    visited[sy][sx] = true;
    grid[sy * 2 + 1][sx * 2 + 1] = TILE.PATH;

    while (stack.length > 0) {
      const cur = stack[stack.length - 1];
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      // Shuffle dirs deterministically
      for (let i = dirs.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
      }
      let carved = false;
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx >= 0 && ny >= 0 && nx < mw && ny < mh && !visited[ny][nx]) {
          visited[ny][nx] = true;
          grid[cur.y * 2 + 1 + dy][cur.x * 2 + 1 + dx] = TILE.PATH;
          grid[ny * 2 + 1][nx * 2 + 1] = TILE.PATH;
          stack.push({ x: nx, y: ny });
          carved = true;
          break;
        }
      }
      if (!carved) stack.pop();
    }

    // Braid ~26% of interior walls to create tactical loops while preserving ~6–10 fun treasure dead-ends!
    for (let y = 2; y < rows - 2; y++) {
      for (let x = 2; x < cols - 2; x++) {
        if (grid[y][x] !== TILE.WALL) continue;
        const horizBridge = isWalkTile(grid[y][x - 1]) && isWalkTile(grid[y][x + 1]) && !isWalkTile(grid[y - 1][x]) && !isWalkTile(grid[y + 1][x]);
        const vertBridge = isWalkTile(grid[y - 1][x]) && isWalkTile(grid[y + 1][x]) && !isWalkTile(grid[y][x - 1]) && !isWalkTile(grid[y][x + 1]);
        if ((horizBridge || vertBridge) && rng() < 0.24) {
          grid[y][x] = TILE.PATH;
        }
      }
    }

    // Carve 3 small tall-grass clearings (2x2 or 3x2) inside the maze
    for (let k = 0; k < 4; k++) {
      const cx = rInt(rng, 3, cols - 5);
      const cy = rInt(rng, 2, rows - 4);
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 3; dx++) {
          if (grid[cy + dy]?.[cx + dx] !== undefined) grid[cy + dy][cx + dx] = TILE.GRASS;
        }
      }
    }
    keepLargestComponent(grid, cols, rows);
    return { grid, rooms: [] };
  }

  // === Algorithm 4: Multi-Agent Drunkard's Walk (Organic Winding Wilderness!) ===
  function carveDrunkard(cols, rows, rng) {
    const grid = makeGrid(cols, rows, TILE.WALL);
    const targetOpen = Math.floor((cols - 2) * (rows - 2) * 0.48);
    let opened = 0;
    const walkers = [
      { x: Math.floor(cols / 2), y: Math.floor(rows / 2) },
      { x: Math.floor(cols / 3), y: Math.floor(rows / 2) },
      { x: Math.floor((cols * 2) / 3), y: Math.floor(rows / 2) },
    ];
    let guard = 0;
    while (opened < targetOpen && guard < 1800) {
      guard++;
      for (const w of walkers) {
        if (grid[w.y][w.x] === TILE.WALL) {
          grid[w.y][w.x] = rng() < 0.22 ? TILE.GRASS : TILE.FLOOR;
          opened++;
        }
        const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rng() * 4)];
        w.x = Math.max(2, Math.min(cols - 3, w.x + dir[0]));
        w.y = Math.max(2, Math.min(rows - 3, w.y + dir[1]));
      }
    }
    keepLargestComponent(grid, cols, rows);
    return { grid, rooms: [] };
  }

  function keepLargestComponent(grid, cols, rows) {
    const seen = Array.from({ length: rows }, () => Array(cols).fill(false));
    let best = [];
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        if (!isWalkTile(grid[y][x]) || seen[y][x]) continue;
        const comp = [];
        const q = [{ x, y }];
        seen[y][x] = true;
        while (q.length) {
          const cur = q.shift();
          comp.push(cur);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cur.x + dx;
            const ny = cur.y + dy;
            if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && !seen[ny][nx] && isWalkTile(grid[ny][nx])) {
              seen[ny][nx] = true;
              q.push({ x: nx, y: ny });
            }
          }
        }
        if (comp.length > best.length) best = comp;
      }
    }
    const keep = new Set(best.map((c) => `${c.x},${c.y}`));
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (isWalkTile(grid[y][x]) && !keep.has(`${x},${y}`)) grid[y][x] = TILE.WALL;
      }
    }
    return best;
  }

  function bfsDistances(grid, cols, rows, start) {
    const dist = new Map([[`${start.x},${start.y}`, 0]]);
    const order = [start];
    const q = [start];
    while (q.length) {
      const cur = q.shift();
      const d0 = dist.get(`${cur.x},${cur.y}`);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const k = `${nx},${ny}`;
        if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !dist.has(k) && isWalkTile(grid[ny][nx])) {
          dist.set(k, d0 + 1);
          const pt = { x: nx, y: ny };
          order.push(pt);
          q.push(pt);
        }
      }
    }
    return { dist, order };
  }

  // Compute 4-bit neighbor wall bitmask (N=1, E=2, S=4, W=8) for crisp 16-bit auto-tiling!
  function computeWallBitmask(grid, cols, rows) {
    const mask = Array.from({ length: rows }, () => Array(cols).fill(0));
    const isSolid = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? true : (grid[y][x] === TILE.WALL);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let m = 0;
        if (isSolid(x, y - 1)) m |= 1;
        if (isSolid(x + 1, y)) m |= 2;
        if (isSolid(x, y + 1)) m |= 4;
        if (isSolid(x - 1, y)) m |= 8;
        mask[y][x] = m;
      }
    }
    return mask;
  }

  const ZONE_DEFAULT_ALGO = {
    viridian_forest: 'drunkard',
    cerulean_cave: 'cellular',
    victory_road: 'maze',
    paldea_crater: 'bsp',
  };

  function generateDungeon({ algo = 'auto', seed = 101, cols = 32, rows = 18, zoneId = 'viridian_forest' } = {}) {
    const chosenAlgo = algo === 'auto' ? (ZONE_DEFAULT_ALGO[zoneId] || 'bsp') : algo;
    const rng = createRng(seed);

    let res;
    if (chosenAlgo === 'cellular') res = carveCellular(cols, rows, rng);
    else if (chosenAlgo === 'maze') res = carveBraidedMaze(cols, rows, rng);
    else if (chosenAlgo === 'drunkard') res = carveDrunkard(cols, rows, rng);
    else res = carveBsp(cols, rows, rng);

    const { grid, rooms } = res;

    // Collect all walkable tiles
    const walkable = [];
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        if (isWalkTile(grid[y][x])) walkable.push({ x, y });
      }
    }
    // Fallback safety: if a rare seed produced tiny floor, carve a safe center chamber
    if (walkable.length < 30) {
      for (let y = 4; y < rows - 4; y++) {
        for (let x = 6; x < cols - 6; x++) {
          grid[y][x] = (x + y) % 5 === 0 ? TILE.GRASS : TILE.FLOOR;
          walkable.push({ x, y });
        }
      }
    }

    // Pick spawn near lower-center or first room center
    let spawn = rooms[0] ? { x: rooms[0].cx, y: rooms[0].cy } : walkable[0];
    if (!isWalkTile(grid[spawn.y]?.[spawn.x])) spawn = walkable[0];

    // Double-BFS to find true diameter endpoints -> place STAIRS at the farthest exploration goal!
    const bfs1 = bfsDistances(grid, cols, rows, spawn);
    const far1 = bfs1.order[bfs1.order.length - 1] || spawn;
    const bfs2 = bfsDistances(grid, cols, rows, far1);
    spawn = bfs2.order[bfs2.order.length - 1] || spawn;
    const finalBfs = bfsDistances(grid, cols, rows, spawn);
    const stairs = finalBfs.order[finalBfs.order.length - 1] || far1;
    if (stairs.x !== spawn.x || stairs.y !== spawn.y) {
      grid[stairs.y][stairs.x] = TILE.STAIRS;
    }

    // Ensure at least 18 reachable tall-grass tiles for wild encounters
    let reachableGrass = finalBfs.order.filter((p) => grid[p.y][p.x] === TILE.GRASS);
    if (reachableGrass.length < 18) {
      const midTiles = finalBfs.order.filter((p) => (
        grid[p.y][p.x] !== TILE.STAIRS
        && !(p.x === spawn.x && p.y === spawn.y)
        && grid[p.y][p.x] !== TILE.GRASS
      ));
      for (let i = 0; i < midTiles.length && reachableGrass.length < 22; i += Math.max(1, Math.floor(midTiles.length / 22))) {
        const pt = midTiles[i];
        grid[pt.y][pt.x] = TILE.GRASS;
        reachableGrass.push(pt);
      }
    }

    // Identify classic treasure dead-ends (walkable cells with only 1 walkable neighbor) + remote corners!
    const deadEnds = [];
    const corners = [];
    for (const p of finalBfs.order) {
      if ((p.x === spawn.x && p.y === spawn.y) || (p.x === stairs.x && p.y === stairs.y)) continue;
      let deg = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (isWalkTile(grid[p.y + dy]?.[p.x + dx])) deg++;
      }
      const d = finalBfs.dist.get(`${p.x},${p.y}`) || 0;
      if (deg === 1 && d >= 4) deadEnds.push(p);
      else if (deg <= 2 && d >= 6) corners.push(p);
    }

    // Curate well-spaced treasure pickup spots prioritizing dead-ends first!
    const pickupSpots = [];
    const pool = [...deadEnds, ...corners, ...finalBfs.order.slice().reverse()];
    for (const p of pool) {
      if (pickupSpots.length >= 12) break;
      if ((p.x === spawn.x && p.y === spawn.y) || (p.x === stairs.x && p.y === stairs.y)) continue;
      if (pickupSpots.some((ex) => Math.abs(ex.x - p.x) + Math.abs(ex.y - p.y) < 4)) continue;
      pickupSpots.push(p);
    }

    const bitmask = computeWallBitmask(grid, cols, rows);

    return {
      grid,
      cols,
      rows,
      spawn,
      stairs,
      rooms,
      deadEnds,
      reachableGrass,
      pickupSpots,
      bitmask,
      algo: chosenAlgo,
      seed,
      zoneId,
    };
  }

  const api = {
    TILE,
    ALGORITHMS,
    ZONE_DEFAULT_ALGO,
    generateDungeon,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.RanchDungeonGen = api;
})(typeof window !== 'undefined' ? window : globalThis);
