// Zero-Dependency BSP-Tree Procedural Mystery Dungeon Generator for PokéRanch
// Classic Pokémon Mystery Dungeon / Roguelike Binary Space Partitioning (BSP):
//   - Recursively partitions the 32×18 floor into 5–7 balanced rooms
//   - Connects sibling rooms via L-shaped stone corridors + a tactical loop corridor
//   - Guarantees 100% BFS reachability from Spawn -> all rooms, tall grass, item spots & Exit Stairs
//   - Places Exit Stairs in the farthest room and decorative room props deterministically per floor seed
(function (global) {
  // Tile IDs:
  // 0 = stone corridor, 1 = room floor, 2 = tall grass patch, 3 = solid wall, 5 = floor exit stairs
  const TILE = { PATH: 0, FLOOR: 1, GRASS: 2, WALL: 3, STAIRS: 5 };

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

  // Classic BSP Room-and-Corridor Dungeon Generator
  function generateBspDungeon({ seed = 104729, cols = 32, rows = 18, zoneId = 'viridian_forest', floor = 1 } = {}) {
    const rng = createRng(seed);
    const grid = makeGrid(cols, rows, TILE.WALL);
    const rooms = [];

    function carveCorridor(x1, y1, x2, y2) {
      const horizFirst = rng() < 0.5;
      const paint = (x, y) => {
        if (x > 0 && x < cols - 1 && y > 0 && y < rows - 1 && grid[y][x] === TILE.WALL) {
          grid[y][x] = TILE.PATH;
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

    function split(x, y, w, h, depth) {
      const canH = h >= 8;
      const canV = w >= 10;
      if (depth >= 3 || (!canH && !canV)) {
        const maxW = Math.max(4, w - 2);
        const maxH = Math.max(3, h - 2);
        const rw = Math.max(4, Math.min(maxW, rInt(rng, 4, Math.min(8, maxW))));
        const rh = Math.max(3, Math.min(maxH, rInt(rng, 3, Math.min(6, maxH))));
        const rx = x + rInt(rng, 1, Math.max(1, w - rw - 1));
        const ry = y + rInt(rng, 1, Math.max(1, h - rh - 1));
        const room = {
          id: rooms.length,
          x: rx,
          y: ry,
          w: rw,
          h: rh,
          cx: rx + Math.floor(rw / 2),
          cy: ry + Math.floor(rh / 2),
        };
        for (let yy = ry; yy < ry + rh; yy++) {
          for (let xx = rx; xx < rx + rw; xx++) {
            if (yy > 0 && yy < rows - 1 && xx > 0 && xx < cols - 1) grid[yy][xx] = TILE.FLOOR;
          }
        }
        rooms.push(room);
        return room;
      }

      const horiz = canH && (!canV || (h / w > 0.62 && rng() < 0.65));
      if (horiz) {
        const cut = rInt(rng, 4, h - 4);
        const a = split(x, y, w, cut, depth + 1);
        const b = split(x, y + cut, w, h - cut, depth + 1);
        carveCorridor(a.cx, a.cy, b.cx, b.cy);
        return rng() < 0.5 ? a : b;
      }
      const cut = rInt(rng, 5, w - 5);
      const a = split(x, y, cut, h, depth + 1);
      const b = split(x + cut, y, w - cut, h, depth + 1);
      carveCorridor(a.cx, a.cy, b.cx, b.cy);
      return rng() < 0.5 ? a : b;
    }

    split(1, 1, cols - 2, rows - 2, 0);

    // Add 1–2 extra tactical loop corridors between distant rooms so exploring feels fluid!
    if (rooms.length >= 4) {
      carveCorridor(rooms[0].cx, rooms[0].cy, rooms[rooms.length - 1].cx, rooms[rooms.length - 1].cy);
    }
    if (rooms.length >= 6) {
      carveCorridor(rooms[1].cx, rooms[1].cy, rooms[rooms.length - 2].cx, rooms[rooms.length - 2].cy);
    }

    // Choose spawn in first room center & find farthest room center for Exit Stairs via BFS!
    const spawnRoom = rooms[0] || { cx: 4, cy: 4, x: 2, y: 2, w: 5, h: 4 };
    const spawn = { x: spawnRoom.cx, y: spawnRoom.cy };
    const bfs = bfsDistances(grid, cols, rows, spawn);

    let stairsRoom = rooms[rooms.length - 1] || spawnRoom;
    let bestDist = -1;
    for (const rm of rooms) {
      if (rm === spawnRoom) continue;
      const d = bfs.dist.get(`${rm.cx},${rm.cy}`) ?? -1;
      if (d > bestDist) {
        bestDist = d;
        stairsRoom = rm;
      }
    }
    const stairs = { x: stairsRoom.cx, y: stairsRoom.cy };
    if (stairs.x === spawn.x && stairs.y === spawn.y) {
      const far = bfs.order[bfs.order.length - 1] || { x: cols - 3, y: rows - 3 };
      stairs.x = far.x;
      stairs.y = far.y;
    }
    grid[stairs.y][stairs.x] = TILE.STAIRS;

    // Seed lush tall-grass patches inside non-spawn rooms (for wild Pokémon encounters!)
    for (const rm of rooms) {
      if (rm === spawnRoom) continue;
      const gw = Math.min(3, Math.max(2, rm.w - 1));
      const gh = Math.min(2, Math.max(2, rm.h - 1));
      const gx0 = rm.x + (rng() < 0.5 ? 0 : Math.max(0, rm.w - gw));
      const gy0 = rm.y + (rng() < 0.5 ? 0 : Math.max(0, rm.h - gh));
      for (let y = gy0; y < gy0 + gh; y++) {
        for (let x = gx0; x < gx0 + gw; x++) {
          if (grid[y]?.[x] === TILE.FLOOR && !(x === stairs.x && y === stairs.y)) {
            grid[y][x] = TILE.GRASS;
          }
        }
      }
    }

    const reachableGrass = bfs.order.filter((p) => grid[p.y][p.x] === TILE.GRASS);

    // Curate well-spaced treasure pickup spots in room corners & alcoves away from spawn/stairs!
    const pickupSpots = [];
    const roomCandidates = [];
    for (const rm of rooms) {
      if (rm === spawnRoom) continue;
      const corners = [
        { x: rm.x, y: rm.y },
        { x: rm.x + rm.w - 1, y: rm.y },
        { x: rm.x, y: rm.y + rm.h - 1 },
        { x: rm.x + rm.w - 1, y: rm.y + rm.h - 1 },
        { x: rm.cx, y: rm.cy },
      ];
      for (const c of corners) {
        if ((c.x === spawn.x && c.y === spawn.y) || (c.x === stairs.x && c.y === stairs.y)) continue;
        if (bfs.dist.has(`${c.x},${c.y}`)) roomCandidates.push(c);
      }
    }
    // Sort room candidates farthest-first so treasure sits in rewarding exploration spots
    roomCandidates.sort((a, b) => (bfs.dist.get(`${b.x},${b.y}`) || 0) - (bfs.dist.get(`${a.x},${a.y}`) || 0));
    for (const p of roomCandidates) {
      if (pickupSpots.length >= 10) break;
      if (pickupSpots.some((ex) => Math.abs(ex.x - p.x) + Math.abs(ex.y - p.y) < 4)) continue;
      pickupSpots.push(p);
    }

    // Subtle decorative props (torches / glowing crystals / blossoms) mounted on north room walls!
    const props = [];
    for (const rm of rooms) {
      const py = rm.y - 1;
      if (py >= 0) {
        props.push({ x: rm.x, y: py });
        if (rm.w >= 5) props.push({ x: rm.x + rm.w - 1, y: py });
      }
    }

    return {
      grid,
      cols,
      rows,
      spawn,
      stairs,
      rooms,
      props,
      reachableGrass,
      pickupSpots,
      bitmask: computeWallBitmask(grid, cols, rows),
      algo: 'bsp',
      seed,
      floor,
      zoneId,
    };
  }

  const api = {
    TILE,
    generateBspDungeon,
    generateDungeon: generateBspDungeon,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.RanchDungeonGen = api;
})(typeof window !== 'undefined' ? window : globalThis);
