// Zero-Dependency BSP-Tree Procedural Mystery Dungeon Generator for PokéRanch
// Classic Pokémon Mystery Dungeon / Roguelike Binary Space Partitioning (BSP):
//   - Recursively partitions the 46×40 floor (depth >= 4) into 10–15 varied architectural rooms
//   - Carves Grand Pillared Chambers, L-Shaped Alcove Rooms & Courtyard Grass Sanctuaries
//   - Connects sibling rooms via L-shaped stone corridors + 3–4 cross-loop tactical corridors
//   - Guarantees 100% BFS reachability from Spawn -> all rooms, grass, pickups, trainers & Exit Stairs
//   - Curates non-chokepoint NPC Trainer spots with open line-of-sight tiles so players can fight or sneak around!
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
    if (max <= min) return min;
    return min + Math.floor(rng() * (max - min + 1));
  }

  function makeGrid(cols, rows, fill = TILE.WALL) {
    return Array.from({ length: rows }, () => Array(cols).fill(fill));
  }

  function isWalkTile(t) {
    return t === TILE.PATH || t === TILE.FLOOR || t === TILE.GRASS || t === TILE.STAIRS;
  }

  function bfsDistances(grid, cols, rows, start, blockedKey = null) {
    const startKey = `${start.x},${start.y}`;
    if (blockedKey === startKey || !isWalkTile(grid[start.y]?.[start.x])) {
      return { dist: new Map(), order: [] };
    }
    const dist = new Map([[startKey, 0]]);
    const order = [start];
    const q = [start];
    let head = 0;
    while (head < q.length) {
      const cur = q[head++];
      const d0 = dist.get(`${cur.x},${cur.y}`);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const k = `${nx},${ny}`;
        if (k === blockedKey) continue;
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

  // Classic & Expanded BSP Room-and-Corridor Mystery Dungeon Generator
  function generateBspDungeon({ seed = 104729, cols = 46, rows = 40, zoneId = 'viridian_forest', floor = 1 } = {}) {
    const rng = createRng(seed);
    const grid = makeGrid(cols, rows, TILE.WALL);
    const rooms = [];
    const isLargeGrid = cols >= 40 && rows >= 24;
    const maxDepth = isLargeGrid ? 4 : 3;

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

    function carveLeafRoom(x, y, w, h) {
      const maxW = Math.max(4, w - 2);
      const maxH = Math.max(3, h - 2);
      const capW = isLargeGrid ? 10 : 8;
      const capH = isLargeGrid ? 8 : 6;
      const minW = Math.min(maxW, isLargeGrid && maxW >= 5 ? 5 : 4);
      const minH = Math.min(maxH, isLargeGrid && maxH >= 4 ? 4 : 3);
      const rw = Math.max(4, Math.min(maxW, rInt(rng, minW, Math.min(capW, maxW))));
      const rh = Math.max(3, Math.min(maxH, rInt(rng, minH, Math.min(capH, maxH))));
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
        style: 'chamber',
        alcove: null,
      };

      for (let yy = ry; yy < ry + rh; yy++) {
        for (let xx = rx; xx < rx + rw; xx++) {
          if (yy > 0 && yy < rows - 1 && xx > 0 && xx < cols - 1) {
            grid[yy][xx] = TILE.FLOOR;
          }
        }
      }

      // L-Shaped / Alcove Room Wings inside the leaf partition (keeps sibling rooms distinct!)
      if (isLargeGrid && rng() < 0.48) {
        const cellX0 = Math.max(1, x + 1);
        const cellY0 = Math.max(1, y + 1);
        const cellX1 = Math.min(cols - 2, x + w - 2);
        const cellY1 = Math.min(rows - 2, y + h - 2);
        const wings = [];
        if (rx - cellX0 >= 2 && rh >= 3) {
          const aw = Math.min(3, rx - cellX0);
          const ah = Math.max(2, rh - 1);
          const ay = ry + (rng() < 0.5 ? 0 : rh - ah);
          wings.push({ x: rx - aw, y: ay, w: aw, h: ah });
        }
        if (cellX1 - (rx + rw - 1) >= 2 && rh >= 3) {
          const aw = Math.min(3, cellX1 - (rx + rw - 1));
          const ah = Math.max(2, rh - 1);
          const ay = ry + (rng() < 0.5 ? 0 : rh - ah);
          wings.push({ x: rx + rw, y: ay, w: aw, h: ah });
        }
        if (ry - cellY0 >= 2 && rw >= 4) {
          const ah = Math.min(2, ry - cellY0);
          const aw = Math.max(3, rw - 2);
          const ax = rx + (rng() < 0.5 ? 0 : rw - aw);
          wings.push({ x: ax, y: ry - ah, w: aw, h: ah });
        }
        if (cellY1 - (ry + rh - 1) >= 2 && rw >= 4) {
          const ah = Math.min(2, cellY1 - (ry + rh - 1));
          const aw = Math.max(3, rw - 2);
          const ax = rx + (rng() < 0.5 ? 0 : rw - aw);
          wings.push({ x: ax, y: ry + rh, w: aw, h: ah });
        }
        if (wings.length > 0) {
          const wing = wings[rInt(rng, 0, wings.length - 1)];
          for (let yy = wing.y; yy < wing.y + wing.h; yy++) {
            for (let xx = wing.x; xx < wing.x + wing.w; xx++) {
              if (yy > 0 && yy < rows - 1 && xx > 0 && xx < cols - 1) {
                grid[yy][xx] = TILE.FLOOR;
              }
            }
          }
          room.style = 'alcove';
          room.alcove = wing;
        }
      }

      rooms.push(room);
      return room;
    }

    function split(x, y, w, h, depth) {
      const minH = depth >= 3 ? 9 : 8;
      const minV = depth >= 3 ? 11 : 10;
      const canH = h >= minH;
      const canV = w >= minV;

      // On large grids (maxDepth = 4), stop some depth-3 branches organically so floor carves 10–15 varied rooms!
      const stopAtDepth3 = isLargeGrid && depth === 3 && (rooms.length >= 12 || (rooms.length >= 5 && rng() < 0.36));
      if (depth >= maxDepth || (!canH && !canV) || stopAtDepth3) {
        return carveLeafRoom(x, y, w, h);
      }

      const horiz = canH && (!canV || (h / w > 0.62 && rng() < 0.68));
      if (horiz) {
        const pad = Math.min(4, Math.floor(h / 2));
        const cut = rInt(rng, pad, h - pad);
        const a = split(x, y, w, cut, depth + 1);
        const b = split(x, y + cut, w, h - cut, depth + 1);
        carveCorridor(a.cx, a.cy, b.cx, b.cy);
        return rng() < 0.5 ? a : b;
      }
      const pad = Math.min(5, Math.floor(w / 2));
      const cut = rInt(rng, pad, w - pad);
      const a = split(x, y, cut, h, depth + 1);
      const b = split(x + cut, y, w - cut, h, depth + 1);
      carveCorridor(a.cx, a.cy, b.cx, b.cy);
      return rng() < 0.5 ? a : b;
    }

    split(1, 1, cols - 2, rows - 2, 0);

    // Rich Looping Corridor Network: 3–4 cross-loop corridors on large floors (1–2 on compact floors)
    // so players have true crossroads, tactical loops, and alternate paths around NPC Trainers!
    if (isLargeGrid && rooms.length >= 7) {
      const usedPairs = new Set();
      const targetLoops = rooms.length >= 10 ? 4 : 3;
      let carvedLoops = 0;
      const anchors = [
        0,
        Math.floor(rooms.length * 0.28),
        Math.floor(rooms.length * 0.55),
        rooms.length - 2,
      ];
      for (const ai of anchors) {
        if (carvedLoops >= targetLoops) break;
        const ra = rooms[Math.max(0, Math.min(rooms.length - 1, ai))];
        let bestRoom = null;
        let bestScore = Infinity;
        for (let bi = 0; bi < rooms.length; bi++) {
          if (Math.abs(bi - ra.id) <= 1) continue;
          const pairKey = `${Math.min(ra.id, bi)}:${Math.max(ra.id, bi)}`;
          if (usedPairs.has(pairKey)) continue;
          const rb = rooms[bi];
          const manhattan = Math.abs(ra.cx - rb.cx) + Math.abs(ra.cy - rb.cy);
          // Prefer medium-long cross-quadrant links that create genuine dungeon loops
          if (manhattan >= 10 && manhattan < bestScore) {
            bestScore = manhattan;
            bestRoom = rb;
          }
        }
        if (bestRoom) {
          const pairKey = `${Math.min(ra.id, bestRoom.id)}:${Math.max(ra.id, bestRoom.id)}`;
          usedPairs.add(pairKey);
          carveCorridor(ra.cx, ra.cy, bestRoom.cx, bestRoom.cy);
          carvedLoops++;
        }
      }
      if (carvedLoops < 3) {
        carveCorridor(rooms[0].cx, rooms[0].cy, rooms[rooms.length - 1].cx, rooms[rooms.length - 1].cy);
        carveCorridor(rooms[1].cx, rooms[1].cy, rooms[rooms.length - 2].cx, rooms[rooms.length - 2].cy);
      }
    } else {
      if (rooms.length >= 4) {
        carveCorridor(rooms[0].cx, rooms[0].cy, rooms[rooms.length - 1].cx, rooms[rooms.length - 1].cy);
      }
      if (rooms.length >= 6) {
        carveCorridor(rooms[1].cx, rooms[1].cy, rooms[rooms.length - 2].cx, rooms[rooms.length - 2].cy);
      }
    }

    // Choose spawn in first room center & find farthest room center for Exit Stairs via initial BFS
    const spawnRoom = rooms[0] || { cx: 4, cy: 4, x: 2, y: 2, w: 5, h: 4 };
    const spawn = { x: spawnRoom.cx, y: spawnRoom.cy };
    grid[spawn.y][spawn.x] = TILE.FLOOR;

    let bfs = bfsDistances(grid, cols, rows, spawn);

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

    // Architectural Variety inside non-spawn chambers:
    //   1) Grand Pillared Chambers: symmetrical interior stone pillars inset >= 2 tiles from room walls
    //   2) Courtyard Sanctuaries: central tall-grass island encircled by a 1-tile stone walkway
    for (const rm of rooms) {
      if (rm === spawnRoom) continue;
      if (rm.w >= 7 && rm.h >= 5 && rng() < 0.58) {
        const px1 = rm.x + 2;
        const px2 = rm.x + rm.w - 3;
        const py1 = rm.y + 2;
        const py2 = rm.y + rm.h - 3;
        const candidates = [
          { x: px1, y: py1 },
          { x: px2, y: py1 },
        ];
        if (py2 > py1) {
          candidates.push({ x: px1, y: py2 }, { x: px2, y: py2 });
        }
        const placed = [];
        for (const p of candidates) {
          if ((p.x === spawn.x && p.y === spawn.y) || (p.x === stairs.x && p.y === stairs.y)) continue;
          if (p.x === rm.cx && p.y === rm.cy) continue;
          grid[p.y][p.x] = TILE.WALL;
          placed.push(p);
        }
        if (placed.length > 0) {
          rm.style = 'pillared';
        }
      } else if (rm.w >= 6 && rm.h >= 5 && rm !== stairsRoom && rng() < 0.52) {
        for (let yy = rm.y + 1; yy < rm.y + rm.h - 1; yy++) {
          for (let xx = rm.x + 1; xx < rm.x + rm.w - 1; xx++) {
            if ((xx === spawn.x && yy === spawn.y) || (xx === stairs.x && yy === stairs.y)) continue;
            if (grid[yy]?.[xx] === TILE.FLOOR) {
              grid[yy][xx] = TILE.GRASS;
            }
          }
        }
        rm.style = 'sanctuary';
      }
    }

    grid[stairs.y][stairs.x] = TILE.STAIRS;

    // Seed lush tall-grass groves across rooms & alcoves (without blocking corridors or stairs)
    for (const rm of rooms) {
      if (rm === spawnRoom || rm.style === 'sanctuary') continue;
      const gw = Math.min(3, Math.max(2, rm.w - 2));
      const gh = Math.min(3, Math.max(2, rm.h - 2));
      const gx0 = rm.x + (rng() < 0.5 ? 0 : Math.max(0, rm.w - gw));
      const gy0 = rm.y + (rng() < 0.5 ? 0 : Math.max(0, rm.h - gh));
      for (let y = gy0; y < gy0 + gh; y++) {
        for (let x = gx0; x < gx0 + gw; x++) {
          if (grid[y]?.[x] === TILE.FLOOR && !(x === stairs.x && y === stairs.y) && !(x === spawn.x && y === spawn.y)) {
            grid[y][x] = TILE.GRASS;
          }
        }
      }
      // Large rooms or alcove wings can host a second smaller grass tuft
      if (rm.alcove && rng() < 0.65) {
        const aw = rm.alcove;
        for (let y = aw.y; y < aw.y + aw.h; y++) {
          for (let x = aw.x; x < aw.x + aw.w; x++) {
            if (grid[y]?.[x] === TILE.FLOOR && !(x === stairs.x && y === stairs.y) && rng() < 0.7) {
              grid[y][x] = TILE.GRASS;
            }
          }
        }
      } else if (rm.w >= 8 && rm.h >= 6 && rng() < 0.55) {
        const gx1 = gx0 === rm.x ? rm.x + rm.w - 2 : rm.x;
        const gy1 = gy0 === rm.y ? rm.y + rm.h - 2 : rm.y;
        for (let y = gy1; y < gy1 + 2; y++) {
          for (let x = gx1; x < gx1 + 2; x++) {
            if (grid[y]?.[x] === TILE.FLOOR && !(x === stairs.x && y === stairs.y)) {
              grid[y][x] = TILE.GRASS;
            }
          }
        }
      }
    }

    // Strict 100% BFS reachability verification: if any walkable tile was ever isolated, reconnect or clear!
    bfs = bfsDistances(grid, cols, rows, spawn);
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        if (isWalkTile(grid[y][x]) && !bfs.dist.has(`${x},${y}`)) {
          carveCorridor(x, y, spawn.x, spawn.y);
          bfs = bfsDistances(grid, cols, rows, spawn);
        }
      }
    }

    const reachableGrass = bfs.order.filter((p) => grid[p.y][p.x] === TILE.GRASS);

    // Curate up to 14 well-spaced treasure pickup spots in room corners, alcoves & sanctuaries!
    const maxPickups = isLargeGrid ? 14 : 10;
    const pickupSpots = [];
    const roomCandidates = [];
    const seenCand = new Set();
    const pushCand = (pt) => {
      const k = `${pt.x},${pt.y}`;
      if (seenCand.has(k)) return;
      if ((pt.x === spawn.x && pt.y === spawn.y) || (pt.x === stairs.x && pt.y === stairs.y)) return;
      if (!isWalkTile(grid[pt.y]?.[pt.x])) return;
      if (!bfs.dist.has(k)) return;
      seenCand.add(k);
      roomCandidates.push(pt);
    };
    for (const rm of rooms) {
      if (rm === spawnRoom) continue;
      pushCand({ x: rm.x, y: rm.y });
      pushCand({ x: rm.x + rm.w - 1, y: rm.y });
      pushCand({ x: rm.x, y: rm.y + rm.h - 1 });
      pushCand({ x: rm.x + rm.w - 1, y: rm.y + rm.h - 1 });
      pushCand({ x: rm.cx, y: rm.cy });
      if (rm.alcove) {
        pushCand({ x: rm.alcove.x, y: rm.alcove.y });
        pushCand({ x: rm.alcove.x + rm.alcove.w - 1, y: rm.alcove.y + rm.alcove.h - 1 });
      }
    }
    roomCandidates.sort((a, b) => (bfs.dist.get(`${b.x},${b.y}`) || 0) - (bfs.dist.get(`${a.x},${a.y}`) || 0));
    for (const p of roomCandidates) {
      if (pickupSpots.length >= maxPickups) break;
      if (pickupSpots.some((ex) => Math.abs(ex.x - p.x) + Math.abs(ex.y - p.y) < 4)) continue;
      pickupSpots.push(p);
    }
    const pickupKeySet = new Set(pickupSpots.map((p) => `${p.x},${p.y}`));

    // Curate strategic NPC Trainer spots (`Array<{ x, y, facing, sightTiles }>`):
    //   - Up to 6 interior TILE.FLOOR tiles across non-spawn rooms (spaced Manhattan >= 6 apart)
    //   - Never on spawn, stairs, or pickups
    //   - Non-chokepoint guarantee: temporarily treating `(x, y)` as impassable STILL keeps `stairs`
    //     reachable from `spawn` via BFS so the player can ALWAYS navigate around any trainer!
    const maxTrainers = isLargeGrid ? 6 : 3;
    const trainerSpots = [];
    const stairsKey = `${stairs.x},${stairs.y}`;
    const nonSpawnRooms = rooms
      .filter((rm) => rm !== spawnRoom)
      .sort((a, b) => (bfs.dist.get(`${a.cx},${a.cy}`) || 0) - (bfs.dist.get(`${b.cx},${b.cy}`) || 0));

    const trainerCandidates = [];
    for (const rm of nonSpawnRooms) {
      for (let yy = rm.y; yy < rm.y + rm.h; yy++) {
        for (let xx = rm.x; xx < rm.x + rm.w; xx++) {
          if (grid[yy]?.[xx] !== TILE.FLOOR) continue;
          if ((xx === spawn.x && yy === spawn.y) || (xx === stairs.x && yy === stairs.y)) continue;
          if (Math.abs(xx - spawn.x) + Math.abs(yy - spawn.y) < 5) continue;
          if (pickupKeySet.has(`${xx},${yy}`)) continue;
          if (!bfs.dist.has(`${xx},${yy}`)) continue;

          // Count open 8-way neighbors so trainers prefer roomy interior tiles over doorway throats
          let open8 = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              if (isWalkTile(grid[yy + dy]?.[xx + dx])) open8++;
            }
          }
          if (open8 < 5) continue;
          trainerCandidates.push({ x: xx, y: yy, roomId: rm.id, open8, dist: bfs.dist.get(`${xx},${yy}`) || 0 });
        }
      }
    }

    // Interleave mid-to-far room candidates so trainers spread evenly across the dungeon floor
    trainerCandidates.sort((a, b) => (b.open8 - a.open8) || (a.dist - b.dist));

    const DIRS = [
      { facing: 'down', dx: 0, dy: 1 },
      { facing: 'up', dx: 0, dy: -1 },
      { facing: 'left', dx: -1, dy: 0 },
      { facing: 'right', dx: 1, dy: 0 },
    ];

    function pickTrainerFacing(tx, ty) {
      const startOff = rInt(rng, 0, 3);
      let best = null;
      for (let i = 0; i < 4; i++) {
        const d = DIRS[(startOff + i) % 4];
        const sightTiles = [];
        for (let step = 1; step <= 2; step++) {
          const sx = tx + d.dx * step;
          const sy = ty + d.dy * step;
          const t = grid[sy]?.[sx];
          if (t !== TILE.FLOOR && t !== TILE.PATH) break;
          if ((sx === spawn.x && sy === spawn.y) || (sx === stairs.x && sy === stairs.y)) break;
          if (trainerSpots.some((tr) => tr.x === sx && tr.y === sy)) break;
          sightTiles.push({ x: sx, y: sy });
        }
        if (sightTiles.length > 0 && (!best || sightTiles.length > best.sightTiles.length)) {
          best = { facing: d.facing, sightTiles };
        }
      }
      return best;
    }

    // First pass: prefer one trainer per distinct room before doubling up in huge rooms
    for (const uniqueRoomPass of [true, false]) {
      for (const cand of trainerCandidates) {
        if (trainerSpots.length >= maxTrainers) break;
        if (uniqueRoomPass && trainerSpots.some((tr) => tr._roomId === cand.roomId)) continue;
        if (trainerSpots.some((tr) => Math.abs(tr.x - cand.x) + Math.abs(tr.y - cand.y) < 6)) continue;

        const orient = pickTrainerFacing(cand.x, cand.y);
        if (!orient) continue;

        // Verify bypassing (cand.x, cand.y) STILL keeps Exit Stairs reachable from Spawn via BFS!
        const bypassBfs = bfsDistances(grid, cols, rows, spawn, `${cand.x},${cand.y}`);
        if (!bypassBfs.dist.has(stairsKey)) continue;

        trainerSpots.push({
          x: cand.x,
          y: cand.y,
          facing: orient.facing,
          sightTiles: orient.sightTiles,
          _roomId: cand.roomId,
        });
      }
    }
    for (const tr of trainerSpots) delete tr._roomId;

    // Subtle decorative props (torches / glowing crystals / blossoms) mounted on north room walls!
    const props = [];
    for (const rm of rooms) {
      const py = rm.y - 1;
      if (py >= 0) {
        if (grid[py]?.[rm.x] === TILE.WALL) props.push({ x: rm.x, y: py });
        if (rm.w >= 5 && grid[py]?.[rm.x + rm.w - 1] === TILE.WALL) props.push({ x: rm.x + rm.w - 1, y: py });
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
      trainerSpots,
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
