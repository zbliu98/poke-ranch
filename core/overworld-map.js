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
      pickupSpots: [
        { x: 15, y: 2 }, { x: 5, y: 13 }, { x: 19, y: 13 }, { x: 25, y: 11 },
        { x: 16, y: 8 }, { x: 7, y: 13 }, { x: 3, y: 5 }, { x: 26, y: 6 },
      ],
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
      pickupSpots: [
        { x: 3, y: 6 }, { x: 5, y: 14 }, { x: 12, y: 6 }, { x: 24, y: 5 },
        { x: 19, y: 13 }, { x: 8, y: 11 }, { x: 22, y: 9 }, { x: 13, y: 10 },
      ],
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
      pickupSpots: [
        { x: 17, y: 5 }, { x: 5, y: 5 }, { x: 22, y: 5 }, { x: 6, y: 10 },
        { x: 25, y: 9 }, { x: 20, y: 12 }, { x: 16, y: 10 }, { x: 4, y: 3 },
      ],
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
      pickupSpots: [
        { x: 5, y: 13 }, { x: 13, y: 8 }, { x: 9, y: 6 }, { x: 23, y: 6 },
        { x: 20, y: 10 }, { x: 7, y: 14 }, { x: 25, y: 9 }, { x: 15, y: 4 },
      ],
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

    const pickupSpots = (layout.pickupSpots || []).filter((p) => visited.has(`${p.x},${p.y}`));
    const out = { grid, theme, spawn, reachableGrass, pickupSpots, cols: MAP_COLS, rows: MAP_ROWS, mode: 'route' };
    mapCache.set(zoneId, out);
    return out;
  }

  // 16-bit Auto-Tiled Palettes for Mystery Dungeon Mode (themed per Zone!)
  const DUNGEON_PALETTES = {
    viridian_forest: {
      wallTop: '#164e31', wallFace: '#0f3622', wallRim: '#2e7d4b',
      floorA: '#3d6b47', floorB: '#35603e', path: '#b89a66', pathEdge: '#8a6f42',
      grassBase: '#1b5e35', grassMid: '#22c55e', grassTip: '#86efac',
      accent: '#fde047',
    },
    cerulean_cave: {
      wallTop: '#1b2c46', wallFace: '#0f1b2e', wallRim: '#365882',
      floorA: '#334d6e', floorB: '#2b4260', path: '#5c7596', pathEdge: '#435a78',
      grassBase: '#0e4c68', grassMid: '#06b6d4', grassTip: '#a5f3fc',
      accent: '#38bdf8',
    },
    victory_road: {
      wallTop: '#5c2817', wallFace: '#3d190e', wallRim: '#8f4629',
      floorA: '#945b38', floorB: '#854f2f', path: '#cfa16d', pathEdge: '#a17546',
      grassBase: '#78350f', grassMid: '#d97706', grassTip: '#fde68a',
      accent: '#fb923c',
    },
    paldea_crater: {
      wallTop: '#241e52', wallFace: '#151036', wallRim: '#4b3f96',
      floorA: '#302c63', floorB: '#272354', path: '#7c84ad', pathEdge: '#58608a',
      grassBase: '#134e4a', grassMid: '#10b981', grassTip: '#a7f3d0',
      accent: '#c084fc',
    },
  };

  function computeShadowcastFov(mapData, cx, cy, radius = 7) {
    const visible = new Set();
    const ROT = (typeof global !== 'undefined' && global.RanchRot)
      || (typeof require === 'function' ? (() => { try { return require('./vendor/rot-lite.js'); } catch { return null; } })() : null);

    if (ROT?.FOV?.PreciseShadowcasting) {
      const fov = new ROT.FOV.PreciseShadowcasting((x, y) => {
        if (x < 0 || y < 0 || x >= mapData.cols || y >= mapData.rows) return false;
        return mapData.grid[y][x] !== 3;
      });
      fov.compute(cx, cy, radius, (x, y) => {
        if (x >= 0 && y >= 0 && x < mapData.cols && y < mapData.rows) {
          visible.add(`${x},${y}`);
        }
      });
      return visible;
    }

    // Fallback radial visibility if rot-lite not loaded
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy <= radius * radius) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx >= 0 && ny >= 0 && nx < mapData.cols && ny < mapData.rows) visible.add(`${nx},${ny}`);
        }
      }
    }
    return visible;
  }

  function renderDungeonTilemap(ctx, mapData, cw, ch, tSec, explored, visible, px, py, stairsUnlocked = true, bounds = null) {
    const TS = (typeof global !== 'undefined' && global.RanchTileset)
      || (typeof require === 'function' ? (() => { try { return require('./tileset-16bit.js'); } catch { return null; } })() : null);
    const atlas = TS ? TS.getZoneTileset(mapData.zoneId) : null;
    const pal = atlas?.palette || DUNGEON_PALETTES[mapData.zoneId] || DUNGEON_PALETTES.viridian_forest;
    const cols = mapData.cols;
    const rows = mapData.rows;
    const ts = cw / cols;
    const xMin = bounds ? Math.max(0, bounds.xMin) : 0;
    const xMax = bounds ? Math.min(cols - 1, bounds.xMax) : cols - 1;
    const yMin = bounds ? Math.max(0, bounds.yMin) : 0;
    const yMax = bounds ? Math.min(rows - 1, bounds.yMax) : rows - 1;

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = pal.wallTopLo || pal.wallFace;
    ctx.fillRect(Math.floor(xMin * ts), Math.floor(yMin * ts), Math.ceil((xMax - xMin + 1) * ts) + 2, Math.ceil((yMax - yMin + 1) * ts) + 2);

    for (let y = yMin; y <= yMax; y++) {
      for (let x = xMin; x <= xMax; x++) {
        const t = mapData.grid[y][x];
        const rx = Math.floor(x * ts);
        const ry = Math.floor(y * ts);
        const rw = Math.ceil(ts) + 0.5;
        const rh = Math.ceil(ts) + 0.5;

        if (t === 3) {
          const southOpen = y + 1 < rows && mapData.grid[y + 1][x] !== 3;
          if (atlas) {
            ctx.drawImage(southOpen ? atlas.wallFace : atlas.wallTop, rx, ry, rw, rh);
            // 4-bit auto-tile crisp rim highlight on edges bordering walkable rooms/corridors!
            const bm = mapData.bitmask?.[y]?.[x] ?? 15;
            ctx.fillStyle = pal.wallTopHi;
            if ((bm & 1) === 0) ctx.fillRect(rx, ry, rw, 2); // North edge exposed
            if ((bm & 8) === 0) ctx.fillRect(rx, ry, 2, rh); // West edge exposed
            if ((bm & 2) === 0) ctx.fillRect(rx + rw - 2, ry, 2, rh); // East edge exposed
          } else {
            ctx.fillStyle = southOpen ? pal.wallFace : pal.wallTop;
            ctx.fillRect(rx, ry, rw, rh);
          }
          continue;
        }

        if (atlas) {
          if (t === 0) {
            ctx.drawImage(atlas.pathVariants[(x + y) & 1], rx, ry, rw, rh);
          } else if (t === 2) {
            const tileBreeze = Math.floor(tSec * 1.7 + x * 0.45 + y * 0.3) & 1;
            ctx.drawImage(atlas.grassFrames[tileBreeze], rx, ry, rw, rh);
          } else if (t === 5) {
            ctx.drawImage(stairsUnlocked ? atlas.stairsOpen : atlas.stairsLocked, rx, ry, rw, rh);
          } else {
            const vIdx = ((x * 7 + y * 13) & 3);
            ctx.drawImage(atlas.floorVariants[vIdx], rx, ry, rw, rh);
          }
        } else {
          ctx.fillStyle = t === 0 ? pal.path : ((x + y) % 2 === 0 ? pal.floorA : pal.floorB);
          ctx.fillRect(rx, ry, rw, rh);
        }

        // Soft 2.5D top drop shadow cast by north wall onto floor
        if (y > 0 && mapData.grid[y - 1][x] === 3) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
          ctx.fillRect(rx, ry, rw, ts * 0.28);
        }

        // Golden pulsing halo on unlocked exit stairs
        if (t === 5 && stairsUnlocked) {
          const pulse = 0.65 + 0.35 * Math.sin(tSec * 5);
          const sx = rx + ts * 0.5;
          const sy = ry + ts * 0.5;
          const halo = ctx.createRadialGradient(sx, sy, 2, sx, sy, ts * 1.25);
          halo.addColorStop(0, `rgba(254, 240, 138, ${(0.42 * pulse).toFixed(2)})`);
          halo.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(sx, sy, ts * 1.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Wall-mounted flickering room torches / glowing crystals (only visible in explored/lit rooms!)
    if (Array.isArray(mapData.props)) {
      for (const pr of mapData.props) {
        const k = `${pr.x},${pr.y}`;
        if (explored && !explored.has(k) && (!visible || !visible.has(k))) continue;
        const fx = (pr.x + 0.5) * ts;
        const fy = (pr.y + 0.64) * ts;
        const flick = 0.72 + 0.28 * Math.sin(tSec * 9 + pr.x * 3.1 + pr.y);
        const g = ctx.createRadialGradient(fx, fy, 1, fx, fy, ts * 1.25);
        g.addColorStop(0, `${pal.accent}66`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy, ts * 1.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.accent;
        ctx.globalAlpha = flick;
        ctx.fillRect(Math.round(fx - 2), Math.round(fy - 3), 4, 5);
        ctx.globalAlpha = 1;
      }
    }

    // Authentic rot.js PreciseShadowcasting 3-Tier Fog of War (Visible / Explored Memory / Unexplored Shroud!)
    if (explored) {
      for (let y = yMin; y <= yMax; y++) {
        for (let x = xMin; x <= xMax; x++) {
          const k = `${x},${y}`;
          if (visible && visible.has(k)) continue;
          const seen = explored.has(k);
          ctx.fillStyle = seen ? 'rgba(7, 13, 24, 0.42)' : 'rgba(5, 9, 17, 0.84)';
          ctx.fillRect(Math.floor(x * ts), Math.floor(y * ts), Math.ceil(ts) + 0.5, Math.ceil(ts) + 0.5);
        }
      }
      const lx = (px + 0.5) * ts;
      const ly = (py + 0.5) * ts;
      const lantern = ctx.createRadialGradient(lx, ly, ts * 0.4, lx, ly, ts * 4.8);
      lantern.addColorStop(0, 'rgba(254, 240, 138, 0.16)');
      lantern.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = lantern;
      ctx.beginPath();
      ctx.arc(lx, ly, ts * 4.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Pixel-art Overworld Maze Collectibles (GBA/DS Ground Poké Ball, Rare Gold Ball, Hidden Dowsing Sparkle!)
  function drawMapPickup(ctx, kind, cx, cy, ts, tSec) {
    ctx.save();
    if (kind === 'hidden_sparkle') {
      const pulse = 0.55 + 0.45 * Math.sin(tSec * 6.5 + cx);
      const r = ts * (0.34 + pulse * 0.16);
      const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, ts * 0.75);
      grad.addColorStop(0, `rgba(125, 211, 252, ${(0.55 * pulse).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.75, 0, Math.PI * 2);
      ctx.fill();

      // 4-point shimmering hidden item star!
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(tSec * 2.5 + cx) * 0.25);
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.26, -r * 0.26);
      ctx.lineTo(r, 0); ctx.lineTo(r * 0.26, r * 0.26);
      ctx.lineTo(0, r); ctx.lineTo(-r * 0.26, r * 0.26);
      ctx.lineTo(-r, 0); ctx.lineTo(-r * 0.26, -r * 0.26);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
      return;
    }

    const isGold = kind === 'gold_ball';
    const bob = Math.sin(tSec * 4.5 + cx) * 1.6;
    const rad = Math.max(6.2, ts * 0.36);

    // Subtle ground shadow + aura for Gold Ball
    if (isGold) {
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, ts * 0.92);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.92, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(10, 18, 16, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + rad * 0.85, rad * 0.85, rad * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    const by = cy - 1 + bob;
    // Lower white half
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#18202c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, by, rad, 0, Math.PI * 2);
    ctx.fill();
    // Upper red or gold half
    ctx.fillStyle = isGold ? '#f59e0b' : '#ef4444';
    ctx.beginPath();
    ctx.arc(cx, by, rad, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    // Outer outline & equator band
    ctx.beginPath();
    ctx.arc(cx, by, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - rad, by);
    ctx.lineTo(cx + rad, by);
    ctx.stroke();
    // Center button
    ctx.fillStyle = isGold ? '#fef08a' : '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, by, rad * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Highlight sheen dot
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(cx - rad * 0.36, by - rad * 0.38, rad * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Authentic 16×22 GBA FireRed / NDS HeartGold Red Trainer Pixel-Art Sprite Sheet (Cached Offscreen Canvases!)
  const TRAINER_PAL = {
    K: '#161926', // crisp dark navy outline
    R: '#e53935', // signature red cap & jacket
    r: '#b71c1c', // deep red shadow
    p: '#ff7066', // bright cap highlight
    W: '#f8fafc', // crisp white visor, tee & trim
    w: '#cbd5e1', // cool white shadow
    H: '#272235', // espresso-indigo anime hair
    h: '#4a4063', // hair highlight
    S: '#fde0be', // warm peach skin
    s: '#e5b283', // soft chin/jaw shadow
    c: '#f9a8a8', // subtle rosy cheek
    E: '#141d2e', // expressive dark pupil
    B: '#2d6cdf', // classic blue jeans
    b: '#1d4596', // denim shadow
    Y: '#e0911f', // adventurer backpack / brass buckle
    y: '#9a5812', // backpack leather shadow
  };

  // True 16x22 pixel-art grids (every row is strictly 16 chars)
  const TRAINER_HEAD_DOWN = [
    '.....KKKKKK.....',
    '...KKppRRppKK...',
    '..KpRRRRRRRRpK..',
    '..KRRWWWWWWWRK..',
    '.KKrrWWWWWWrrKK.',
    '.KHHKKKKKKKKHHK.',
    '.KHhHSSSSSSHhHK.',
    '.KHHSSWSSWSSHHK.',
    '..KSSSESSSESSK..',
    '..KScSSSSSScSK..',
    '...KKssssssKK...',
  ];
  const TRAINER_BODY_DOWN = {
    0: [
      '...KWRRWWWRWK...',
      '..KRRRYWWYRRRK..',
      '..KRrRYwwYRrRK..',
      '..KSRRrWWrrRSK..',
      '..KSSKBBBBKSSK..',
      '...KKBBbBBBKK...',
      '....KBBKKBBK....',
      '....KbbKKbbK....',
      '...KWWwKKwWWK...',
      '...KRRrKKrRRK...',
      '....KKK..KKK....',
    ],
    1: [
      '...KWRRWWWRWK...',
      '..KRRRYWWYRRRK..',
      '.KSRrRYwwYRrRK..',
      '.KSSRRrWWrrRSK..',
      '..KK.KBBBBKSSK..',
      '....KBBbBBBKK...',
      '...KBBK.KBBK....',
      '...KWWK.KbbK....',
      '...KRRK..KWWK...',
      '....KK...KRRK...',
      '..........KKK...',
    ],
    2: [
      '...KWRRWWWRWK...',
      '..KRRRYWWYRRRK..',
      '..KRrRYwwYRrRSK.',
      '..KSRRrWWrrRSSK.',
      '..KSSKBBBBK.KK..',
      '...KKBBbBBBK....',
      '....KBBK.KBBK...',
      '....KbbK.KWWK...',
      '...KWWK..KRRK...',
      '...KRRK...KK....',
      '...KKK..........',
    ],
  };

  const TRAINER_HEAD_UP = [
    '.....KKKKKK.....',
    '...KKppRRppKK...',
    '..KpRRRRRRRRpK..',
    '..KRRRRRRRRRRK..',
    '.KKrrrrrrrrrrKK.',
    '.KHHHHHHHHHHHHK.',
    '.KHhHHHHHHHHhHK.',
    '.KHHHHHHHHHHHHK.',
    '..KHHhHHHHhHHK..',
    '..KKHHHHHHHHKK..',
    '...KKKKKKKKKK...',
  ];
  const TRAINER_BODY_UP = {
    0: [
      '...KWRRRRRRWK...',
      '..KRRKYYYYKRRK..',
      '..KRrKYWWYKrrK..',
      '..KSRKYYYYKRSK..',
      '..KSSKyyyyKSSK..',
      '...KKKBBBBKKK...',
      '....KBBKKBBK....',
      '....KbbKKbbK....',
      '...KWWwKKwWWK...',
      '...KRRrKKrRRK...',
      '....KKK..KKK....',
    ],
    1: [
      '...KWRRRRRRWK...',
      '..KRRKYYYYKRRK..',
      '.KSRrKYWWYKrrK..',
      '.KSSKKYYYYKRSK..',
      '..KK.KyyyyKSSK..',
      '....KKBBBBKKK...',
      '...KBBK.KBBK....',
      '...KWWK.KbbK....',
      '...KRRK..KWWK...',
      '....KK...KRRK...',
      '..........KKK...',
    ],
    2: [
      '...KWRRRRRRWK...',
      '..KRRKYYYYKRRK..',
      '..KRrKYWWYKrrSK.',
      '..KSRKYYYYKKSSK.',
      '..KSSKyyyyK.KK..',
      '...KKKBBBBKK....',
      '....KBBK.KBBK...',
      '....KbbK.KWWK...',
      '...KWWK..KRRK...',
      '...KRRK...KK....',
      '...KKK..........',
    ],
  };

  const TRAINER_HEAD_LEFT = [
    '.....KKKKKK.....',
    '...KKppRRppKK...',
    '..KpRRRRRRRRK...',
    '.KKWWWRRRRRRRK..',
    'KWWrrrrRRRRRrKK.',
    '.KKKKKKHHHHHHHK.',
    '..KSSSHHhHHHHHK.',
    '..KSWSSHHHHHHHK.',
    '..KSESSsHHHHHK..',
    '...KSSsSHHHKK...',
    '....KKssKKK.....',
  ];
  const TRAINER_BODY_LEFT = {
    0: [
      '....KWRRRKYYK...',
      '...KRRRRRKYyYK..',
      '...KRRrRRKYyYK..',
      '...KRRSSSKyyyK..',
      '....KSSSKBKKK...',
      '....KBBBBBBK....',
      '....KBBbBBBK....',
      '....KbbKbbK.....',
      '...KWWwKWWwK....',
      '...KRRrKRRrK....',
      '....KKK.KKK.....',
    ],
    1: [
      '....KWRRRKYYK...',
      '...KRRRRRKYyYK..',
      '..KSRRrRRKYyYK..',
      '..KSSRRrRKyyyK..',
      '...KK.KBBBKKK...',
      '...KBBbBBBK.....',
      '..KBBK..KBBK....',
      '..KWWK...KbbK...',
      '..KRRK...KWWK...',
      '...KK....KRRK...',
      '..........KKK...',
    ],
    2: [
      '....KWRRRKYYK...',
      '...KRRRRRKYyYK..',
      '...KRRrRRKYyYK..',
      '...KRRrSSKyyyK..',
      '....KBBSSK.KK...',
      '....KBBbBBK.....',
      '...KBBK.KBBK....',
      '...KbbK..KWWK...',
      '..KWWK...KRRK...',
      '..KRRK....KK....',
      '..KKK...........',
    ],
  };

  const trainerSpriteCache = new Map();
  function getTrainerCanvas(facing, stridePhase) {
    const dir = facing === 'up' || facing === 'left' || facing === 'right' ? facing : 'down';
    const frame = stridePhase === 1 ? 1 : stridePhase === 2 ? 2 : 0;
    const key = `${dir}:${frame}`;
    if (trainerSpriteCache.has(key)) return trainerSpriteCache.get(key);
    if (typeof document === 'undefined') return null;

    const mirror = dir === 'right';
    const head = dir === 'up' ? TRAINER_HEAD_UP : (dir === 'left' || dir === 'right') ? TRAINER_HEAD_LEFT : TRAINER_HEAD_DOWN;
    const body = (dir === 'up' ? TRAINER_BODY_UP : (dir === 'left' || dir === 'right') ? TRAINER_BODY_LEFT : TRAINER_BODY_DOWN)[frame];
    const rows = [...head, ...body];

    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 22;
    const g = c.getContext('2d');
    for (let y = 0; y < rows.length; y++) {
      const line = rows[y];
      for (let x = 0; x < 16; x++) {
        const ch = line[x];
        if (!ch || ch === '.') continue;
        const col = TRAINER_PAL[ch];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(mirror ? 15 - x : x, y, 1, 1);
      }
    }
    trainerSpriteCache.set(key, c);
    return c;
  }

  function drawPixelTrainer(ctx, cx, cy, tileSize, facing, stridePhase, inTallGrass, grassTheme = null, tSec = 0) {
    const spr = getTrainerCanvas(facing, stridePhase);
    const drawW = Math.round(tileSize * 0.98);
    const drawH = Math.round(drawW * (22 / 16));
    const idleBob = stridePhase ? -Math.max(1, tileSize * 0.05) : Math.sin(tSec * 3.6) * 0.8;

    // Soft elliptical ground shadow anchored right beneath sneakers
    ctx.save();
    ctx.fillStyle = 'rgba(8, 14, 22, 0.48)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + tileSize * 0.30, drawW * 0.34, drawW * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    if (spr) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        spr,
        Math.round(cx - drawW * 0.5),
        Math.round(cy + tileSize * 0.34 - drawH + idleBob),
        drawW,
        drawH
      );
    }

    // Authentic GBA/DS detail: crisp 16-bit pixel foreground grass blades cover trainer's sneakers in tall grass!
    if (inTallGrass) {
      const dark = grassTheme?.grassDark || '#14532d';
      const mid = grassTheme?.grassMid || '#22c55e';
      const light = grassTheme?.grassLight || '#86efac';
      const u = Math.max(1, Math.round(tileSize / 16));
      const baseY = Math.round(cy + tileSize * 0.34);
      const tufts = [-5, -2, 1, 4];
      ctx.fillStyle = dark;
      ctx.fillRect(Math.round(cx - 6 * u), baseY - u, 12 * u, 2 * u);
      for (let i = 0; i < tufts.length; i++) {
        const bx = Math.round(cx + tufts[i] * u);
        const h = (i === 1 || i === 2) ? 4 : 3;
        ctx.fillStyle = dark;
        ctx.fillRect(bx, baseY - h * u, 2 * u, h * u);
        ctx.fillStyle = mid;
        ctx.fillRect(bx, baseY - (h - 1) * u, u, (h - 1) * u);
        ctx.fillStyle = light;
        ctx.fillRect(bx, baseY - h * u, u, u);
      }
    }
    ctx.restore();
  }

  // Crisp 16-Bit Pixel-Art Poké Radar 4-Point Star, Leaf Chip & Trainer "!" Emote Helpers
  function drawPixelSparkleStar(ctx, sx, sy, u, stage, coreCol, midCol, tipCol, rimCol = '#78350f') {
    const s = Math.max(1.35, u * 1.25);
    const px = Math.round(sx);
    const py = Math.round(sy);
    const box = (ox, oy, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(px + ox * s), Math.round(py + oy * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
    };
    if (stage <= 0) {
      box(-0.5, -0.5, 2, 2, midCol);
      box(0, 0, 1, 1, coreCol);
      return;
    }
    if (stage === 1) {
      box(-1, 0, 3, 1, tipCol);
      box(0, -1, 1, 3, tipCol);
      box(0, 0, 1, 1, coreCol);
      return;
    }
    if (stage === 2) {
      // Authentic NDS OAM 4-point Poké Radar star with crisp dark rim so it gleams over bright tiles
      box(-3, 0, 7, 1, rimCol);
      box(0, -3, 1, 7, rimCol);
      box(-1, -1, 3, 3, rimCol);
      box(-3, 0, 1, 1, tipCol);
      box(3, 0, 1, 1, tipCol);
      box(0, -3, 1, 1, tipCol);
      box(0, 3, 1, 1, tipCol);
      box(-2, 0, 5, 1, midCol);
      box(0, -2, 1, 5, midCol);
      box(-1, 0, 3, 1, coreCol);
      box(0, -1, 1, 3, coreCol);
      return;
    }
    if (stage === 3) {
      // 5×5 faceted pixel diamond twinkle
      box(-2, 0, 1, 1, tipCol);
      box(2, 0, 1, 1, tipCol);
      box(0, -2, 1, 1, tipCol);
      box(0, 2, 1, 1, tipCol);
      box(-1, -1, 1, 1, midCol);
      box(1, -1, 1, 1, midCol);
      box(-1, 1, 1, 1, midCol);
      box(1, 1, 1, 1, midCol);
      box(0, 0, 1, 1, coreCol);
      return;
    }
    box(0, 0, 1, 1, coreCol);
  }

  function drawPixelLeafChip(ctx, lx, ly, u, dir, hiCol, midCol, loCol) {
    const s = Math.max(1.3, u * 1.25);
    const px = Math.round(lx);
    const py = Math.round(ly);
    const d = dir < 0 ? -1 : 1;
    ctx.fillStyle = loCol;
    ctx.fillRect(Math.round(px - 1.5 * s), Math.round(py - 0.5 * s), Math.max(2, Math.round(3 * s)), Math.max(2, Math.round(2 * s)));
    ctx.fillStyle = midCol;
    ctx.fillRect(Math.round(px - s), Math.round(py - s), Math.max(2, Math.round(2 * s)), Math.max(1, Math.round(1.5 * s)));
    ctx.fillStyle = hiCol;
    ctx.fillRect(Math.round(px + (d > 0 ? 0 : -s)), Math.round(py - 1.3 * s), Math.max(1, Math.round(1.2 * s)), Math.max(1, Math.round(1.2 * s)));
  }

  function drawPixelAlertBalloon(ctx, cx, bottomY, u, timer, isShiny, isLeg) {
    const pop = timer > 19 ? Math.round((timer - 19) * 0.7 * u) : 0;
    const bw = 11 * u;
    const bh = 11 * u;
    const x0 = Math.round(cx - bw * 0.5);
    const y0 = Math.round(bottomY - bh - 2 * u - pop);
    const bg = isShiny ? '#fef08a' : isLeg ? '#ede9fe' : '#ffffff';
    const bevel = isShiny ? '#facc15' : isLeg ? '#c4b5fd' : '#cbd5e1';
    const ink = isShiny ? '#b45309' : isLeg ? '#6d28d9' : '#dc2626';

    ctx.save();
    // Stepped 16-bit pixel border (corner-clipped pixel box)
    ctx.fillStyle = '#161926';
    ctx.fillRect(x0 + u, y0, bw - 2 * u, bh);
    ctx.fillRect(x0, y0 + u, bw, bh - 2 * u);
    // Tail outline
    ctx.fillRect(Math.round(cx - 2 * u), y0 + bh, 4 * u, u);
    ctx.fillRect(Math.round(cx - u), y0 + bh + u, 2 * u, u);

    // Interior fill + subtle bottom pixel bevel
    ctx.fillStyle = bg;
    ctx.fillRect(x0 + u, y0 + u, bw - 2 * u, bh - 2 * u);
    ctx.fillRect(Math.round(cx - u), y0 + bh - u, 2 * u, 2 * u);
    ctx.fillStyle = bevel;
    ctx.fillRect(x0 + 2 * u, y0 + bh - 2 * u, bw - 4 * u, u);

    // Chunky pixel-art "!" mark
    const mx = Math.round(cx - u);
    ctx.fillStyle = ink;
    ctx.fillRect(mx, y0 + 2 * u, 2 * u, 4 * u);
    ctx.fillRect(mx, y0 + 7 * u, 2 * u, 2 * u);
    ctx.restore();
  }

  // Authentic 16×22 GBA/NDS Dungeon NPC Trainer Pixel Palettes & Sprite Renderer (2× EXP Rivals!)
  const NPC_TRAINER_PALS = {
    youngster: {
      K: '#161926', R: '#2563eb', r: '#1e3a8a', p: '#60a5fa', W: '#facc15', w: '#ca8a04',
      H: '#422006', h: '#713f12', S: '#fde0be', s: '#e5b283', c: '#f9a8a8', E: '#141d2e',
      B: '#1e293b', b: '#0f172a', Y: '#22c55e', y: '#15803d',
    },
    lass: {
      K: '#161926', R: '#e11d48', r: '#9f1239', p: '#fda4af', W: '#fff1f2', w: '#fecdd3',
      H: '#581c87', h: '#7e22ce', S: '#fde0be', s: '#e5b283', c: '#f9a8a8', E: '#141d2e',
      B: '#0d9488', b: '#115e59', Y: '#fbbf24', y: '#b45309',
    },
    ace: {
      K: '#161926', R: '#7c3aed', r: '#4c1d95', p: '#c4b5fd', W: '#fde047', w: '#eab308',
      H: '#e2e8f0', h: '#ffffff', S: '#fde0be', s: '#e5b283', c: '#f9a8a8', E: '#991b1b',
      B: '#1e1b4b', b: '#0f172a', Y: '#ef4444', y: '#991b1b',
    },
    scientist: {
      K: '#161926', R: '#f1f5f9', r: '#cbd5e1', p: '#ffffff', W: '#38bdf8', w: '#0284c7',
      H: '#334155', h: '#64748b', S: '#fde0be', s: '#e5b283', c: '#bae6fd', E: '#0369a1',
      B: '#334155', b: '#1e293b', Y: '#0ea5e9', y: '#0369a1',
    },
    hiker: {
      K: '#161926', R: '#d97706', r: '#92400e', p: '#fbbf24', W: '#fef3c7', w: '#fde68a',
      H: '#451a03', h: '#78350f', S: '#f3c697', s: '#d69e68', c: '#e59866', E: '#141d2e',
      B: '#3f6212', b: '#1a2e05', Y: '#78350f', y: '#451a03',
    },
  };
  const npcSpriteCache = new Map();
  function getNpcTrainerCanvas(variant, facing) {
    const vKey = NPC_TRAINER_PALS[variant] ? variant : 'ace';
    const dir = facing === 'up' || facing === 'left' || facing === 'right' ? facing : 'down';
    const key = `${vKey}:${dir}`;
    if (npcSpriteCache.has(key)) return npcSpriteCache.get(key);
    if (typeof document === 'undefined') return null;

    const pal = NPC_TRAINER_PALS[vKey];
    const mirror = dir === 'right';
    const head = dir === 'up' ? TRAINER_HEAD_UP : (dir === 'left' || dir === 'right') ? TRAINER_HEAD_LEFT : TRAINER_HEAD_DOWN;
    const body = (dir === 'up' ? TRAINER_BODY_UP : (dir === 'left' || dir === 'right') ? TRAINER_BODY_LEFT : TRAINER_BODY_DOWN)[0];
    const rows = [...head, ...body];

    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 22;
    const g = c.getContext('2d');
    for (let y = 0; y < rows.length; y++) {
      const line = rows[y];
      for (let x = 0; x < 16; x++) {
        const ch = line[x];
        if (!ch || ch === '.') continue;
        const col = pal[ch];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(mirror ? 15 - x : x, y, 1, 1);
      }
    }
    npcSpriteCache.set(key, c);
    return c;
  }

  function drawNpcTrainer(ctx, cx, cy, tileSize, variant, facing, pxU, tSec, showCrest = true) {
    const spr = getNpcTrainerCanvas(variant, facing);
    const drawW = Math.round(tileSize * 0.96);
    const drawH = Math.round(drawW * (22 / 16));
    const bob = Math.round(Math.sin(tSec * 3.2 + cx * 0.05) * 0.8);

    ctx.save();
    // Crimson-amber duel aura shadow beneath NPC Trainer
    ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + tileSize * 0.28, drawW * 0.42, drawW * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(8, 14, 22, 0.5)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + tileSize * 0.30, drawW * 0.32, drawW * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    if (spr) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        spr,
        Math.round(cx - drawW * 0.5),
        Math.round(cy + tileSize * 0.34 - drawH + bob),
        drawW,
        drawH
      );
    }

    // Crisp pixel crossed-sword duel emblem above NPC Trainer cap (signals 2x EXP Trainer Battle!)
    if (showCrest) {
      const u = Math.max(1, pxU);
      const bx = Math.round(cx - 4 * u);
      const by = Math.round(cy + tileSize * 0.34 - drawH - 6 * u + bob);
      ctx.fillStyle = '#161926';
      ctx.fillRect(bx, by, 8 * u, 5 * u);
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(bx + u, by + u, 6 * u, 3 * u);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(bx + 2 * u, by + u, u, 3 * u);
      ctx.fillRect(bx + 5 * u, by + u, u, 3 * u);
      ctx.fillRect(bx + 3 * u, by + 2 * u, 2 * u, u);
    }
    ctx.restore();
  }

  function drawDungeonMinimap(ctx, mapData, cw, ch, owState, wildMons, npcTrainers, mapPickups, stairsUnlocked, viewCols, viewRows, isZh, tSec) {
    const scale = cw < 440 ? 1.65 : 1.95;
    const mw = Math.round(mapData.cols * scale);
    const mh = Math.round(mapData.rows * scale);
    const mx = cw - mw - 8;
    const my = 8;
    owState.minimapRect = { x: mx - 4, y: my - 4, w: mw + 8, h: mh + 18 };

    ctx.save();
    ctx.fillStyle = 'rgba(8, 14, 24, 0.84)';
    ctx.strokeStyle = owState.overviewMode ? '#fde047' : 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(mx - 3, my - 3, mw + 6, mh + 16, 6);
    ctx.fill();
    ctx.stroke();

    for (let y = 0; y < mapData.rows; y++) {
      for (let x = 0; x < mapData.cols; x++) {
        const k = `${x},${y}`;
        if (!owState.explored.has(k)) continue;
        const t = mapData.grid[y][x];
        if (t === 3) continue;
        const inVis = owState.visible && owState.visible.has(k);
        ctx.fillStyle = t === 2
          ? (inVis ? '#22c55e' : '#14532d')
          : t === 0
            ? (inVis ? '#94a3b8' : '#475569')
            : (inVis ? '#64748b' : '#334155');
        ctx.fillRect(Math.floor(mx + x * scale), Math.floor(my + y * scale), Math.ceil(scale), Math.ceil(scale));
      }
    }

    // Discovered Stairs blip
    if (mapData.stairs && owState.explored.has(`${mapData.stairs.x},${mapData.stairs.y}`)) {
      ctx.fillStyle = stairsUnlocked ? '#fde047' : '#38bdf8';
      ctx.fillRect(Math.round(mx + mapData.stairs.x * scale - 1), Math.round(my + mapData.stairs.y * scale - 1), 3, 3);
    }
    // Discovered Pickups blip
    for (const pk of mapPickups || []) {
      const pos = owState.pickupSpots.get(pk.id);
      if (pos && owState.explored.has(`${pos.x},${pos.y}`)) {
        ctx.fillStyle = pk.kind === 'gold_ball' ? '#facc15' : '#f87171';
        ctx.fillRect(Math.round(mx + pos.x * scale), Math.round(my + pos.y * scale), 2.5, 2.5);
      }
    }
    // Discovered Wild Grass blip
    const blink = (Math.floor(tSec * 4) & 1) === 0;
    for (const w of wildMons || []) {
      const pos = owState.wildSpots.get(w.id);
      if (pos && owState.explored.has(`${pos.x},${pos.y}`)) {
        ctx.fillStyle = w.shiny ? (blink ? '#ffffff' : '#fde047') : (w.species?.rarity === 'legendary' ? '#c084fc' : '#4ade80');
        ctx.fillRect(Math.round(mx + pos.x * scale - 0.5), Math.round(my + pos.y * scale - 0.5), 3, 3);
      }
    }
    // Discovered NPC Trainers blip
    for (const tr of npcTrainers || []) {
      const pos = owState.trainerSpots.get(tr.id);
      if (pos && owState.explored.has(`${pos.x},${pos.y}`)) {
        ctx.fillStyle = blink ? '#fb923c' : '#ef4444';
        ctx.fillRect(Math.round(mx + pos.x * scale - 1), Math.round(my + pos.y * scale - 1), 3.5, 3.5);
      }
    }
    // Active camera viewport box when in handheld follow mode
    if (!owState.overviewMode) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(
        Math.round(mx + owState.camX * scale),
        Math.round(my + owState.camY * scale),
        Math.round(viewCols * scale),
        Math.round(viewRows * scale)
      );
    }
    // Player Red beacon
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(mx + owState.px * scale - 1.5), Math.round(my + owState.py * scale - 1.5), 4, 4);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(Math.round(mx + owState.px * scale - 0.5), Math.round(my + owState.py * scale - 0.5), 2, 2);

    // Mini-map mode toggle caption
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '800 8.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      owState.overviewMode
        ? (isZh ? '🗺️ 全图 (点击回跟随)' : '🗺️ FULL (Click: Follow)')
        : (isZh ? '🗺️ 雷达 (点击看全图)' : '🗺️ MAP (Click: Full)'),
      mx + mw * 0.5,
      my + mh + 9.5
    );
    ctx.restore();
  }

  // === 4. Walkable 2D Overworld & Mystery Dungeon Controller ===
  const ow = {
    mapKey: null,
    zoneId: null,
    mode: 'route',
    dungeonData: null,
    explored: new Set(),
    visible: new Set(),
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
    trainerSpots: new Map(), // trainerWildId -> { x, y, facing, sightTiles }
    pickupSpots: new Map(), // pickupId -> { x, y }
    collectingIds: new Set(),
    camX: 0,
    camY: 0,
    snapCam: true,
    overviewMode: false,
    minimapRect: null,
    leaves: [],
    sparks: [],
    floaters: [], // { x, y, text, color, life }
    blockedPing: null, // { x, y, life } visual bump cue when clicking impassable terrain
    alertSpot: null,
    alertTimer: 0,
    busyEncounter: false,
    rafId: 0,
    cleanupKey: null,
  };

  function revealAround(cx, cy, mapData, radius = 7) {
    const vis = computeShadowcastFov(mapData, cx, cy, radius);
    ow.visible = vis;
    for (const k of vis) ow.explored.add(k);
  }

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

  function syncPickupSpots(mapData, mapPickups) {
    const aliveIds = new Set((mapPickups || []).map((p) => p.id));
    for (const k of Array.from(ow.pickupSpots.keys())) {
      if (!aliveIds.has(k)) ow.pickupSpots.delete(k);
    }
    for (const k of Array.from(ow.collectingIds)) {
      if (!aliveIds.has(k)) ow.collectingIds.delete(k);
    }

    const occupied = new Set();
    for (const pos of ow.wildSpots.values()) occupied.add(`${pos.x},${pos.y}`);
    for (const pos of ow.trainerSpots.values()) {
      occupied.add(`${pos.x},${pos.y}`);
      for (const st of pos.sightTiles || []) occupied.add(`${st.x},${st.y}`);
    }
    for (const [id, pos] of ow.pickupSpots.entries()) {
      const t = mapData.grid[pos.y]?.[pos.x];
      if ((t === 0 || t === 1 || t === 2) && !occupied.has(`${pos.x},${pos.y}`)) {
        occupied.add(`${pos.x},${pos.y}`);
      } else {
        ow.pickupSpots.delete(id);
      }
    }

    const spots = (mapData.pickupSpots || []).filter((c) => !(c.x === ow.tx && c.y === ow.ty));
    for (const pk of mapPickups || []) {
      if (ow.pickupSpots.has(pk.id)) continue;
      let hash = 0;
      for (let i = 0; i < pk.id.length; i++) hash = ((hash << 5) - hash + pk.id.charCodeAt(i)) | 0;
      const startIdx = Math.abs(hash) % Math.max(1, spots.length);
      let picked = null;
      for (let step = 0; step < spots.length; step++) {
        const c = spots[(startIdx + step * 3) % spots.length];
        const ck = `${c.x},${c.y}`;
        if (!occupied.has(ck)) {
          picked = c;
          occupied.add(ck);
          break;
        }
      }
      if (picked) ow.pickupSpots.set(pk.id, { x: picked.x, y: picked.y });
    }
  }

  function syncTrainerSpots(mapData, npcTrainers) {
    const aliveIds = new Set((npcTrainers || []).map((w) => w.id));
    for (const k of Array.from(ow.trainerSpots.keys())) {
      if (!aliveIds.has(k)) ow.trainerSpots.delete(k);
    }
    const used = new Set();
    for (const [id, pos] of ow.trainerSpots.entries()) {
      if (mapData.grid[pos.y]?.[pos.x] === 1) used.add(`${pos.x},${pos.y}`);
      else ow.trainerSpots.delete(id);
    }
    const candidates = (mapData.trainerSpots || []).filter((c) => !(c.x === ow.tx && c.y === ow.ty));
    for (const tr of npcTrainers || []) {
      if (ow.trainerSpots.has(tr.id)) continue;
      let hash = 0;
      for (let i = 0; i < tr.id.length; i++) hash = ((hash << 5) - hash + tr.id.charCodeAt(i)) | 0;
      const startIdx = Math.abs(hash) % Math.max(1, candidates.length);
      let picked = null;
      for (let step = 0; step < candidates.length; step++) {
        const c = candidates[(startIdx + step) % candidates.length];
        const ck = `${c.x},${c.y}`;
        if (!used.has(ck)) {
          picked = c;
          used.add(ck);
          break;
        }
      }
      if (picked) {
        ow.trainerSpots.set(tr.id, {
          x: picked.x,
          y: picked.y,
          facing: picked.facing || 'down',
          sightTiles: picked.sightTiles || [],
        });
      }
    }
  }

  function mountWalkableGrass(canvas, {
    zoneId,
    wildQueue,
    mapPickups = [],
    dungeonFloor = 1,
    dungeonSeed = 104729,
    floorCredits = 0,
    isZh = true,
    sfx,
    onEncounter,
    onCollectPickup,
    onStairsPrompt,
    onDescendStairs,
    onLockedStairs,
    onStepGrass,
  }) {
    if (!canvas) return () => {};
    if (ow.rafId) cancelAnimationFrame(ow.rafId);
    if (ow.cleanupKey) ow.cleanupKey();

    const DUNGEON_COLS = 46;
    const DUNGEON_ROWS = 40;
    const VIEW_COLS = 32;
    const VIEW_ROWS = 28;

    const DG = (typeof global !== 'undefined' && global.RanchDungeonGen)
      || (typeof require === 'function' ? (() => { try { return require('./dungeon-gen.js'); } catch { return null; } })() : null);

    const mapKey = `bsp:${DUNGEON_COLS}x${DUNGEON_ROWS}:${zoneId}:${dungeonFloor}:${dungeonSeed}`;

    let mapData;
    if (DG) {
      if (ow.mapKey === mapKey && ow.dungeonData) {
        mapData = ow.dungeonData;
      } else {
        const dg = DG.generateBspDungeon({ seed: dungeonSeed, cols: DUNGEON_COLS, rows: DUNGEON_ROWS, zoneId, floor: dungeonFloor });
        mapData = { ...dg, theme: ZONE_THEMES[zoneId] || ZONE_THEMES.viridian_forest, mode: 'dungeon' };
        ow.dungeonData = mapData;
      }
    } else {
      mapData = generateZoneMap(zoneId);
    }

    const wildMons = (wildQueue || []).filter((w) => !w.isTrainer);
    const npcTrainers = (wildQueue || []).filter((w) => w.isTrainer);

    const isWalkable = (x, y) => {
      const t = mapData.grid[y]?.[x];
      return t === 0 || t === 1 || t === 2 || t === 5;
    };
    const tileCost = (x, y, gx, gy) => {
      if (x === gx && y === gy) return 0.9;
      for (const pos of ow.trainerSpots.values()) {
        if (pos.x === gx && pos.y === gy) continue;
        if (pos.x === x && pos.y === y) return 12.0;
        if ((pos.sightTiles || []).some((st) => st.x === x && st.y === y)) return 9.0;
      }
      const t = mapData.grid[y]?.[x];
      if (t === 5) return 1.45; // Route around stairs when heading elsewhere!
      if (t === 0) return 0.85; // Prefer stone corridors between BSP rooms!
      if (t === 2) return 1.12;
      return 1.0;
    };

    if (ow.mapKey !== mapKey || !isWalkable(ow.tx, ow.ty)) {
      ow.mapKey = mapKey;
      ow.zoneId = zoneId;
      ow.mode = 'dungeon';
      ow.tx = mapData.spawn.x;
      ow.ty = mapData.spawn.y;
      ow.px = ow.tx;
      ow.py = ow.ty;
      ow.facing = 'down';
      ow.path = [];
      ow.moving = false;
      ow.snapCam = true;
      ow.wildSpots.clear();
      ow.trainerSpots.clear();
      ow.pickupSpots.clear();
      ow.collectingIds.clear();
      ow.explored = new Set();
      ow.visible = new Set();
      ow.busyEncounter = false;
      ow.alertSpot = null;
      revealAround(ow.tx, ow.ty, mapData, 11);
    }
    ow.busyEncounter = false;
    ow.alertSpot = null;
    syncWildSpots(mapData, wildMons);
    syncTrainerSpots(mapData, npcTrainers);
    syncPickupSpots(mapData, mapPickups);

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

    function spawnPickupBurst(tx, ty, color = '#fde047') {
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
        const spd = 0.06 + Math.random() * 0.11;
        ow.sparks.push({
          x: tx + 0.5, y: ty + 0.4,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.04,
          life: 1,
          color: i % 2 ? '#ffffff' : color,
        });
      }
    }

    function pushFloater(tx, ty, text, color = '#fef08a') {
      ow.floaters.push({ x: tx + 0.5, y: ty - 0.3, text, color, life: 1 });
    }

    function checkPickupAt(tx, ty) {
      for (const pk of mapPickups || []) {
        if (ow.collectingIds.has(pk.id)) continue;
        const pos = ow.pickupSpots.get(pk.id);
        if (pos && pos.x === tx && pos.y === ty) {
          ow.collectingIds.add(pk.id);
          ow.pickupSpots.delete(pk.id);
          ow.path = [];
          if (sfx?.itemFound) sfx.itemFound();
          spawnPickupBurst(tx, ty, pk.kind === 'gold_ball' ? '#fbbf24' : pk.kind === 'hidden_sparkle' ? '#38bdf8' : '#f87171');
          if (onCollectPickup) {
            Promise.resolve(onCollectPickup(pk)).then((res) => {
              if (res && res.ok === false) {
                // Roll back so the player can retry immediately instead of a dead stuck ball!
                ow.collectingIds.delete(pk.id);
                ow.pickupSpots.set(pk.id, pos);
                return;
              }
              const label = res?.popText || (pk.kind === 'gold_ball' ? '💛 稀有宝物!' : '🎁 道具入手!');
              pushFloater(tx, ty, label, pk.kind === 'gold_ball' ? '#fde047' : '#ffffff');
            }).catch(() => {
              ow.collectingIds.delete(pk.id);
              ow.pickupSpots.set(pk.id, pos);
            });
          }
          return true;
        }
      }
      return false;
    }

    function checkStairsAt(tx, ty) {
      if (mapData.stairs && mapData.stairs.x === tx && mapData.stairs.y === ty) {
        ow.path = [];
        if (onStairsPrompt) {
          if (sfx?.blip) sfx.blip();
          const info = {
            floor: dungeonFloor,
            nextFloor: dungeonFloor + 1,
            floorCredits,
            wildCount: (wildQueue || []).length,
            pickupCount: (mapPickups || []).length,
          };
          setTimeout(() => onStairsPrompt(info), 0);
          return true;
        }
        if (floorCredits < 1) {
          if (sfx?.back) sfx.back();
          pushFloater(tx, ty, isZh ? '🔒 提问 +1 解锁下层!' : '🔒 Send 1 prompt to unlock!', '#fca5a5');
          if (onLockedStairs) onLockedStairs();
          return true;
        }
        ow.busyEncounter = true;
        if (sfx?.victory) sfx.victory();
        spawnPickupBurst(tx, ty, '#38bdf8');
        pushFloater(tx, ty, `🪜 B${dungeonFloor + 1}F!`, '#7dd3fc');
        setTimeout(() => {
          ow.busyEncounter = false;
          if (onDescendStairs) onDescendStairs(dungeonFloor + 1);
        }, 360);
        return true;
      }
      return false;
    }

    function checkWildAt(tx, ty) {
      // 1. Check NPC Trainer direct contact or 1-2 tile line-of-sight challenge ("Eyes met!")
      for (const tr of npcTrainers) {
        const pos = ow.trainerSpots.get(tr.id);
        if (!pos) continue;
        const onTile = pos.x === tx && pos.y === ty;
        const inSight = !onTile && (pos.sightTiles || []).some((st) => st.x === tx && st.y === ty);
        if (onTile || inSight) {
          ow.path = [];
          ow.busyEncounter = true;
          if (!onTile) {
            if (tx < pos.x) { pos.facing = 'left'; ow.facing = 'right'; }
            else if (tx > pos.x) { pos.facing = 'right'; ow.facing = 'left'; }
            else if (ty < pos.y) { pos.facing = 'up'; ow.facing = 'down'; }
            else if (ty > pos.y) { pos.facing = 'down'; ow.facing = 'up'; }
          }
          ow.alertSpot = { x: pos.x, y: pos.y, wild: tr, onNpc: true };
          ow.alertTimer = 26;
          if (sfx?.alert) sfx.alert();
          return true;
        }
      }
      // 2. Check wild tall-grass encounters
      for (const w of wildMons) {
        const pos = ow.wildSpots.get(w.id);
        if (pos && pos.x === tx && pos.y === ty) {
          ow.path = [];
          ow.busyEncounter = true;
          ow.alertSpot = { x: tx, y: ty, wild: w, onNpc: false };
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
        ow.blockedPing = { x: gx, y: gy, life: 1 };
        if (sfx?.back) sfx.back();
        return;
      }
      const startX = ow.moving && ow.stepTo ? ow.stepTo.x : ow.tx;
      const startY = ow.moving && ow.stepTo ? ow.stepTo.y : ow.ty;
      if (gx === startX && gy === startY) {
        if (!checkPickupAt(gx, gy) && !checkStairsAt(gx, gy)) checkWildAt(gx, gy);
        return;
      }
      const p = findPathAStar(isWalkable, mapData.cols, mapData.rows, startX, startY, gx, gy, false, tileCost);
      if (p.length > 0) ow.path = p;
      else ow.blockedPing = { x: gx, y: gy, life: 1 };
    }

    const onCanvasClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * (canvas.clientWidth || 560);
      const sy = ((e.clientY - rect.top) / rect.height) * (canvas.clientHeight || 340);
      if (ow.minimapRect && sx >= ow.minimapRect.x && sx <= ow.minimapRect.x + ow.minimapRect.w && sy >= ow.minimapRect.y && sy <= ow.minimapRect.y + ow.minimapRect.h) {
        ow.overviewMode = !ow.overviewMode;
        ow.snapCam = true;
        if (sfx?.blip) sfx.blip();
        return;
      }
      const viewCols = ow.overviewMode ? mapData.cols : Math.min(mapData.cols, VIEW_COLS);
      const viewRows = ow.overviewMode ? mapData.rows : Math.min(mapData.rows, VIEW_ROWS);
      const fx = ow.camX + ((e.clientX - rect.left) / rect.width) * viewCols;
      const fy = ow.camY + ((e.clientY - rect.top) / rect.height) * viewRows;
      // Forgiving click hit-target on NPC Trainers!
      for (const tr of npcTrainers) {
        const pos = ow.trainerSpots.get(tr.id);
        if (pos && Math.hypot(fx - (pos.x + 0.5), fy - (pos.y + 0.35)) <= 1.3) {
          walkToTile(pos.x, pos.y);
          return;
        }
      }
      // Forgiving click hit-target on maze item pickups!
      for (const pk of mapPickups || []) {
        const pos = ow.pickupSpots.get(pk.id);
        if (pos && Math.hypot(fx - (pos.x + 0.5), fy - (pos.y + 0.45)) <= 1.25) {
          walkToTile(pos.x, pos.y);
          return;
        }
      }
      // Forgiving click hit-target on rustling/sparkling grass encounter patches
      for (const w of wildMons) {
        const pos = ow.wildSpots.get(w.id);
        if (pos && Math.hypot(fx - (pos.x + 0.5), fy - (pos.y + 0.5)) <= 1.25) {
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
      const pos = ow.wildSpots.get(wildId) || ow.trainerSpots.get(wildId);
      if (pos) walkToTile(pos.x, pos.y);
    };
    canvas._owWalkToPickup = (pickupId) => {
      const pos = ow.pickupSpots.get(pickupId);
      if (pos) walkToTile(pos.x, pos.y);
    };
    canvas._owWalkToStairs = () => {
      if (mapData.stairs) walkToTile(mapData.stairs.x, mapData.stairs.y);
    };

    let cancelled = false;
    let myRafId = 0;
    let sleepTimerId = 0;
    let lastIdlePaintAt = 0;
    const cleanup = () => {
      cancelled = true;
      if (myRafId) {
        cancelAnimationFrame(myRafId);
        myRafId = 0;
      }
      if (sleepTimerId) {
        clearTimeout(sleepTimerId);
        sleepTimerId = 0;
      }
      canvas.removeEventListener('click', onCanvasClick);
      window.removeEventListener('keydown', onKeyDown);
    };
    ow.cleanupKey = cleanup;

    function scheduleNextFrame() {
      if (cancelled) return;
      myRafId = requestAnimationFrame(drawFrame);
    }

    function drawFrame(now) {
      myRafId = 0;
      if (cancelled || !document.body.contains(canvas)) { cleanup(); return; }

      // Auto-Hibernate (0% CPU/GPU) whenever tab is hidden or a full-screen battle/modal stage is active!
      if (document.hidden || document.querySelector('.anim-backdrop, .modal-backdrop')) {
        sleepTimerId = setTimeout(scheduleNextFrame, 220);
        return;
      }

      const isActiveMotion = ow.moving
        || ow.path.length > 0
        || (ow.alertSpot && ow.alertTimer > 0)
        || Boolean(ow.blockedPing)
        || ow.sparks.length > 0
        || ow.leaves.length > 0
        || ow.floaters.length > 0;

      // Adaptive Frame Rate: full 60 FPS during player movement/VFX; crisp 20 FPS when standing idle (saves ~67% CPU/GPU!)
      if (!isActiveMotion && now - lastIdlePaintAt < 46) {
        myRafId = requestAnimationFrame(drawFrame);
        return;
      }
      lastIdlePaintAt = now;

      if (ow.moving) {
        ow.stepProg += 0.24;
        if (ow.stepProg >= 1) {
          ow.tx = ow.stepTo.x;
          ow.ty = ow.stepTo.y;
          ow.px = ow.tx;
          ow.py = ow.ty;
          ow.moving = false;
          revealAround(ow.tx, ow.ty, mapData, 11);
          const arrivedDest = ow.path.length === 0;
          const hitSpecial = checkPickupAt(ow.tx, ow.ty)
            || (arrivedDest && checkStairsAt(ow.tx, ow.ty))
            || checkWildAt(ow.tx, ow.ty);
          if (cancelled || !document.body.contains(canvas)) return;
          if (!hitSpecial && ow.path.length > 0) {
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
      const viewCols = ow.overviewMode ? mapData.cols : Math.min(mapData.cols, VIEW_COLS);
      const viewRows = ow.overviewMode ? mapData.rows : Math.min(mapData.rows, VIEW_ROWS);
      const wantAspect = `${viewCols} / ${viewRows}`;
      if (canvas._lastAspect !== wantAspect) {
        canvas.style.aspectRatio = wantAspect;
        canvas._lastAspect = wantAspect;
      }
      const cw = canvas.clientWidth || 560;
      const ch = Math.round((cw * viewRows) / viewCols);
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCamX = ow.overviewMode ? 0 : Math.max(0, Math.min(mapData.cols - viewCols, ow.px + 0.5 - viewCols * 0.5));
      const targetCamY = ow.overviewMode ? 0 : Math.max(0, Math.min(mapData.rows - viewRows, ow.py + 0.5 - viewRows * 0.5));
      if (!Number.isFinite(ow.camX) || ow.snapCam) {
        ow.camX = targetCamX;
        ow.camY = targetCamY;
        ow.snapCam = false;
      } else {
        ow.camX += (targetCamX - ow.camX) * 0.2;
        ow.camY += (targetCamY - ow.camY) * 0.2;
      }

      const ts = cw / viewCols;
      const worldW = mapData.cols * ts;
      const worldH = mapData.rows * ts;
      const camPxX = Math.round(ow.camX * ts);
      const camPxY = Math.round(ow.camY * ts);
      const spriteSize = ts * 1.92;
      const th = mapData.theme;
      const tSec = now * 0.001;
      const visBounds = {
        xMin: Math.floor(ow.camX) - 1,
        xMax: Math.ceil(ow.camX + viewCols) + 1,
        yMin: Math.floor(ow.camY) - 1,
        yMax: Math.ceil(ow.camY + viewRows) + 1,
      };

      ctx.save();
      ctx.translate(-camPxX, -camPxY);

      // 1. Render 16-bit Auto-Tiled BSP Room Mystery Dungeon with rot.js Shadowcasting FOV!
      renderDungeonTilemap(ctx, mapData, worldW, worldH, tSec, ow.explored, ow.visible, ow.px, ow.py, floorCredits > 0, visBounds);

      // 1b. Optional PixiJS v8 WebGL Additive GPU Lighting & Atmospheric Motes overlay (camera-synced!)
      const pixiEngine = (typeof window !== 'undefined' && window.RanchPixiDungeon) || global.RanchPixiDungeon;
      if (pixiEngine && typeof pixiEngine.renderLightingFrame === 'function') {
        pixiEngine.renderLightingFrame(canvas, {
          mapData,
          cw,
          ch,
          ts,
          tSec,
          explored: ow.explored,
          visible: ow.visible,
          px: ow.px,
          py: ow.py,
          stairsUnlocked: floorCredits > 0,
          pickupSpots: ow.pickupSpots,
          mapPickups,
          wildSpots: ow.wildSpots,
          trainerSpots: ow.trainerSpots,
          wildQueue,
          camX: ow.camX,
          camY: ow.camY,
          viewCols,
          viewRows,
        });
      }

      // 3. Blocked-terrain bump feedback ping (no visible A* trail line on map!)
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

      // 3b. Draw Overworld Maze Collectibles (only visible once Shadowcasting FOV discovers their tile!)
      for (const pk of mapPickups || []) {
        const pos = ow.pickupSpots.get(pk.id);
        if (!pos) continue;
        if (!ow.explored.has(`${pos.x},${pos.y}`)) continue;
        drawMapPickup(ctx, pk.kind, (pos.x + 0.5) * ts, (pos.y + 0.52) * ts, ts, tSec);
      }

      // 4. Draw Authentic 16-Bit Poké Radar Shaking & Sparkling Tall-Grass Patches (zero vector cones / zero emoji bubbles!)
      const tilesetApi = (typeof window !== 'undefined' && window.RanchTileset) || global.RanchTileset;
      const zoneAtlas = tilesetApi ? tilesetApi.getZoneTileset(mapData.zoneId) : null;
      const pxU = Math.max(1, Math.round(ts / 16));
      for (const w of wildMons) {
        const pos = ow.wildSpots.get(w.id);
        if (!pos) continue;
        const tileKey = `${pos.x},${pos.y}`;
        if (!ow.explored.has(tileKey)) continue;
        const inVis = !ow.visible || ow.visible.has(tileKey);
        const rx = Math.floor(pos.x * ts);
        const ry = Math.floor(pos.y * ts);
        const rw = Math.ceil(ts) + 0.5;
        const rh = Math.ceil(ts) + 0.5;
        const cx = (pos.x + 0.5) * ts;
        const cy = (pos.y + 0.5) * ts;
        const isShiny = Boolean(w.shiny);
        const isLeg = w.species?.rarity === 'legendary';

        // Authentic NDS BG-Floor + OAM-Sprite Shaking Grass Architecture:
        // Stationary dungeon floor underneath + crisp stepped OAM tuft translation & 4-frame blade splay!
        const cycle = (tSec * 0.88 + pos.x * 0.37 + pos.y * 0.23) % 1;
        let frameIdx = 0;
        let burstProg = -1;
        let shakeDx = 0;
        let shakeDy = 0;
        if (cycle < 0.46) {
          burstProg = cycle / 0.46;
          const step = Math.min(5, Math.floor(burstProg * 6));
          frameIdx = [1, 2, 3, 1, 2, 3][step];
          shakeDx = [-2, 0, 2, -2, 0, 2][step] * pxU;
          shakeDy = (step === 1 || step === 4) ? -pxU : 0;
        } else if (cycle >= 0.58 && cycle < 0.88) {
          burstProg = (cycle - 0.58) / 0.30;
          const step = Math.min(3, Math.floor(burstProg * 4));
          frameIdx = [1, 3, 2, 3][step];
          shakeDx = [-2, 2, 0, 1.5][step] * pxU;
          shakeDy = step === 2 ? -pxU : 0;
        }

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (zoneAtlas) {
          // 1. Repaint stationary stone floor tile so background static grass blades are cleanly cleared
          const floorVar = zoneAtlas.floorVariants[((pos.x * 7 + pos.y * 13) & 3)] || zoneAtlas.floorVariants[0];
          if (floorVar) ctx.drawImage(floorVar, rx, ry, rw, rh);
          if (pos.y > 0 && mapData.grid[pos.y - 1][pos.x] === 3) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
            ctx.fillRect(rx, ry, rw, ts * 0.28);
          }

          // 2. Stationary grounded root shadow + subtle Poké Radar ground pixel shimmer
          ctx.fillStyle = zoneAtlas.palette.floorLo;
          ctx.fillRect(Math.round(rx + 2 * pxU), Math.round(ry + ts - 3 * pxU), Math.round(ts - 4 * pxU), Math.max(2, 2 * pxU));
          if (isShiny || isLeg) {
            ctx.fillStyle = isShiny ? 'rgba(250, 204, 21, 0.28)' : 'rgba(192, 132, 252, 0.28)';
            ctx.fillRect(Math.round(rx + pxU), Math.round(ry + 3 * pxU), Math.round(ts - 2 * pxU), Math.round(ts - 4 * pxU));
          }

          // 3. Draw crisp 16×16 OAM shaking grass sprite snapped to integer pixel offsets!
          const frameSet = isShiny
            ? zoneAtlas.shinyRustleFrames
            : isLeg
              ? zoneAtlas.legendRustleFrames
              : zoneAtlas.rustleFrames;
          if (frameSet && frameSet[frameIdx]) {
            ctx.drawImage(frameSet[frameIdx], Math.round(rx + shakeDx), Math.round(ry + shakeDy), rw, rh);
          }
        }

        if (!inVis) {
          ctx.fillStyle = 'rgba(7, 13, 24, 0.24)';
          ctx.fillRect(rx, ry, rw, rh);
        }

        const leafHi = isShiny ? '#fef08a' : isLeg ? '#e9d5ff' : '#ecfccb';
        const leafMid = isShiny ? '#eab308' : isLeg ? '#a855f7' : (zoneAtlas?.palette.grassHi || th.grassLight);
        const leafLo = isShiny ? '#14532d' : isLeg ? '#2e1065' : (zoneAtlas?.palette.grassLo || th.grassDark);

        // Crisp 16-bit pixel rustle wave brackets & kicked-up leaf chips during each shake burst!
        if (burstProg >= 0) {
          const arcY = Math.sin(burstProg * Math.PI) * 6 * pxU;
          const spreadX = (0.24 + burstProg * 0.30) * ts;
          drawPixelLeafChip(ctx, cx - spreadX, cy - 2 * pxU - arcY, pxU, -1, leafHi, leafMid, leafLo);
          drawPixelLeafChip(ctx, cx + spreadX, cy - 3 * pxU - arcY * 0.88, pxU, 1, leafHi, leafMid, leafLo);

          // Crisp GBA/NDS double-pixel rustle sound-wave arcs flanking left & right shoulders
          const wU = Math.max(1.3, pxU * 1.2);
          const lx = Math.round(rx - wU + shakeDx * 0.5);
          const rxEdge = Math.round(rx + ts + shakeDx * 0.5);
          const wy = Math.round(ry + 3 * pxU);
          ctx.fillStyle = '#161926';
          ctx.fillRect(lx - 1, wy - 1, Math.round(wU) + 2, Math.round(4 * wU) + 2);
          ctx.fillRect(rxEdge - 1, wy - 1, Math.round(wU) + 2, Math.round(4 * wU) + 2);
          ctx.fillStyle = isShiny ? '#fef08a' : isLeg ? '#f3e8ff' : '#fef9c3';
          ctx.fillRect(lx, wy, Math.round(wU), Math.round(4 * wU));
          ctx.fillRect(rxEdge, wy, Math.round(wU), Math.round(4 * wU));
        }

        // Authentic Poké Radar staggered 16-bit 4-point pixel stars for Shiny & Legendary patches!
        if (isShiny || isLeg) {
          const coreCol = '#ffffff';
          const midCol = isShiny ? '#fef08a' : '#e9d5ff';
          const tipCol = isShiny ? '#f59e0b' : '#38bdf8';
          const rimCol = isShiny ? '#78350f' : '#3b0764';
          const starSlots = [
            [-0.28, -0.14, 0.00],
            [0.28, -0.24, 0.25],
            [0.04, 0.06, 0.50],
            [-0.14, -0.34, 0.75],
          ];
          for (let s = 0; s < starSlots.length; s++) {
            const [ox, oy, phaseOff] = starSlots[s];
            const sp = (tSec * 1.12 + phaseOff + pos.x * 0.19) % 1;
            if (sp > 0.88) continue;
            const norm = sp / 0.88;
            const stage = norm < 0.12 ? 0 : norm < 0.28 ? 1 : norm < 0.68 ? 2 : norm < 0.88 ? 3 : 4;
            const sx = cx + ox * ts;
            const sy = cy + oy * ts - norm * 5 * pxU;
            drawPixelSparkleStar(ctx, sx, sy, pxU, stage, coreCol, midCol, tipCol, rimCol);
          }
        }
        ctx.restore();
      }

      // 4b. Draw 16-Bit Pixel-Art Dungeon NPC Trainers + Tactical 1-2 Tile Sightlines (2x EXP Battles!)
      for (const tr of npcTrainers) {
        const pos = ow.trainerSpots.get(tr.id);
        if (!pos) continue;
        const tKey = `${pos.x},${pos.y}`;
        if (!ow.explored.has(tKey)) continue;
        const pulse = 0.55 + 0.45 * Math.sin(tSec * 4.5 + pos.x);
        for (const st of pos.sightTiles || []) {
          if (!ow.explored.has(`${st.x},${st.y}`)) continue;
          const srx = Math.floor(st.x * ts);
          const sry = Math.floor(st.y * ts);
          ctx.save();
          ctx.fillStyle = `rgba(249, 115, 22, ${(0.12 + 0.08 * pulse).toFixed(2)})`;
          ctx.fillRect(srx + 2, sry + 2, Math.max(4, ts - 4), Math.max(4, ts - 4));
          ctx.fillStyle = `rgba(253, 224, 71, ${(0.45 + 0.35 * pulse).toFixed(2)})`;
          ctx.fillRect(srx + 2, sry + 2, 3, 2);
          ctx.fillRect(srx + ts - 5, sry + 2, 3, 2);
          ctx.fillRect(srx + 2, sry + ts - 4, 3, 2);
          ctx.fillRect(srx + ts - 5, sry + ts - 4, 3, 2);
          ctx.restore();
        }
        const hideCrest = Boolean(ow.alertSpot && ow.alertSpot.onNpc && ow.alertSpot.wild?.id === tr.id);
        drawNpcTrainer(
          ctx,
          (pos.x + 0.5) * ts,
          (pos.y + 0.5) * ts,
          spriteSize,
          tr.trainer?.variant || 'ace',
          pos.facing || 'down',
          pxU,
          tSec,
          !hideCrest
        );
      }

      // 5. Draw Authentic 16×22 GBA/NDS Red Trainer (zone-tinted grass occlusion when in tall grass!)
      const standingInGrass = mapData.grid[Math.round(ow.py)]?.[Math.round(ow.px)] === 2;
      drawPixelTrainer(ctx, (ow.px + 0.5) * ts, (ow.py + 0.5) * ts, spriteSize, ow.facing, ow.moving ? ow.stride : 0, standingInGrass, th, tSec);

      // 6. Crisp 16-Bit Pixel "!" Emote Balloon above NPC Trainer ("Eyes met!") or Red Trainer!
      if (ow.alertSpot) {
        const ax = ow.alertSpot.onNpc ? ow.alertSpot.x : ow.px;
        const ay = ow.alertSpot.onNpc ? ow.alertSpot.y : ow.py;
        const txPx = (ax + 0.5) * ts;
        const tyPx = (ay + 0.5) * ts - spriteSize * 0.56;
        const hitW = ow.alertSpot.wild;
        drawPixelAlertBalloon(ctx, txPx, tyPx, pxU, ow.alertTimer, Boolean(hitW?.shiny || ow.alertSpot.onNpc), hitW?.species?.rarity === 'legendary');
      }

      // 7. Crisp 16-bit pixel flying grass-step leaves
      for (let i = ow.leaves.length - 1; i >= 0; i--) {
        const lf = ow.leaves[i];
        lf.x += lf.vx;
        lf.y += lf.vy;
        lf.vy += 0.006;
        lf.life -= 0.045;
        if (lf.life <= 0) { ow.leaves.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.min(1, lf.life * 1.25);
        drawPixelLeafChip(
          ctx,
          lf.x * ts,
          lf.y * ts,
          pxU,
          lf.vx < 0 ? -1 : 1,
          zoneAtlas?.palette.grassHi || lf.color,
          lf.color,
          zoneAtlas?.palette.grassLo || '#14532d'
        );
        ctx.restore();
      }

      // 8. Crisp 16-bit pixel star sparks on item pickup / dungeon stairs
      for (let i = ow.sparks.length - 1; i >= 0; i--) {
        const sp = ow.sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.vy += 0.005;
        sp.life -= 0.038;
        if (sp.life <= 0) { ow.sparks.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = sp.life;
        drawPixelSparkleStar(ctx, sp.x * ts, sp.y * ts, pxU, sp.life > 0.55 ? 1 : 0, '#ffffff', sp.color, sp.color);
        ctx.restore();
      }

      // 9. Floating item pickup reward popups ("🍬 神奇糖果 ×1!", "+🪙180 闪亮金珠!")
      for (let i = ow.floaters.length - 1; i >= 0; i--) {
        const fl = ow.floaters[i];
        fl.y -= 0.022;
        fl.life -= 0.015;
        if (fl.life <= 0) { ow.floaters.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.min(1, fl.life * 1.6);
        const fx = fl.x * ts;
        const fy = fl.y * ts;
        ctx.font = '900 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3.5;
        ctx.strokeText(fl.text, fx, fy);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fx, fy);
        ctx.restore();
      }

      ctx.restore(); // End world-camera transform

      // 10. Top-Right Translucent NDS Dungeon Mini-Map Radar (Click to toggle Follow vs Full-Floor Tactical Map!)
      drawDungeonMinimap(ctx, mapData, cw, ch, ow, wildMons, npcTrainers, mapPickups, floorCredits > 0, viewCols, viewRows, isZh, tSec);

      if (!cancelled) {
        myRafId = requestAnimationFrame(drawFrame);
      }
    }

    drawFrame(typeof performance !== 'undefined' ? performance.now() : Date.now());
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
    agents: new Map(), // uid -> rich FSM agent powered by RanchSpriteAnim
    rafId: 0,
    fx: null,
  };

  // Elliptical personal space matching real sprite + name-pill aspect ratio (prevents overlapping!)
  const SEP_RX = 2.65;
  const SEP_RY = 1.42;

  function gridToStagePct(gx, gy) {
    const leftPct = Math.max(7, Math.min(86, ((gx + 0.5) / PAS_COLS) * 100));
    const topPct = 55 + (gy / (PAS_ROWS - 1)) * 31;
    return { leftPct, topPct };
  }

  function mountLivingPasture(stageEl, { party, onJumpParty, sfx }) {
    if (!stageEl) return () => {};
    if (pas.rafId) cancelAnimationFrame(pas.rafId);

    const SA = (typeof global !== 'undefined' && global.RanchSpriteAnim)
      || (typeof require === 'function' ? (() => { try { return require('./sprite-anim.js'); } catch { return null; } })() : null);

    if (!pas.fx && SA?.createPastureFx) pas.fx = SA.createPastureFx();
    const fxCanvas = stageEl.querySelector('#pas-fx-canvas');
    const fxCtx = fxCanvas ? fxCanvas.getContext('2d') : null;

    const alive = new Set((party || []).map((p) => p.uid));
    for (const k of Array.from(pas.agents.keys())) {
      if (!alive.has(k)) pas.agents.delete(k);
    }

    // Widely spaced initial spawns across the sunlit meadow (zero overlap, clear of pond & fence!)
    const slots = [
      [2.2, 0.7], [6.6, 3.4], [10.4, 0.6],
      [3.0, 3.6], [8.6, 2.2], [13.8, 0.5],
    ];
    (party || []).forEach((p, idx) => {
      const existing = pas.agents.get(p.uid);
      if (!existing) {
        const [sx, sy] = slots[idx % slots.length];
        const anim = SA ? SA.createAnimator(p) : null;
        pas.agents.set(p.uid, {
          uid: p.uid,
          pokemon: p,
          x: sx,
          y: sy,
          path: [],
          flip: idx % 2 === 1,
          state: 'idle',
          stateTimer: 0.7 + idx * 0.55 + Math.random() * 1.1,
          partnerUid: null,
          speakerIdx: 0,
          emote: '',
          emoteTimer: 0,
          fxCooldown: 0,
          onArrive: null,
          pendingDest: null,
          anim,
        });
      } else {
        existing.pokemon = p;
        if (SA && existing.anim) existing.anim.arch = SA.classifyArchetype(p);
      }
    });

    function agentPx(ag) {
      const cw = stageEl.clientWidth || 580;
      const ch = stageEl.clientHeight || 224;
      const { leftPct, topPct } = gridToStagePct(ag.x, ag.y);
      return { x: (leftPct / 100) * cw, y: (topPct / 100) * ch };
    }

    function isCrowded(selfUid, gx, gy, scale = 1.0) {
      for (const [uid, ag] of pas.agents.entries()) {
        if (uid === selfUid) continue;
        const d = Math.hypot((ag.x - gx) / (SEP_RX * scale), (ag.y - gy) / (SEP_RY * scale));
        if (d < 1.0) return true;
      }
      return false;
    }

    function randomWalkableCell(selfUid, preferPond = false) {
      if (preferPond) {
        const shoreCells = [{ x: 9, y: 2 }, { x: 9, y: 3 }, { x: 10, y: 1 }, { x: 8, y: 3 }];
        for (const c of shoreCells) {
          if (isPastureWalkable(c.x, c.y) && !isCrowded(selfUid, c.x, c.y, 0.85)) return c;
        }
      }
      for (let t = 0; t < 36; t++) {
        const gx = 1 + Math.floor(Math.random() * (PAS_COLS - 3));
        const gy = Math.floor(Math.random() * PAS_ROWS);
        if (!isPastureWalkable(gx, gy)) continue;
        if (!isCrowded(selfUid, gx, gy, t < 24 ? 1.0 : 0.7)) return { x: gx, y: gy };
      }
      return { x: 4, y: 2 };
    }

    function setEmote(ag, text, sec = 1.5) {
      ag.emote = text;
      ag.emoteTimer = sec;
    }

    function enterState(ag, nextState, duration, opts = {}) {
      // Cleanly detach any old social partner if leaving chat/chase
      if ((ag.state === 'chat_social' || ag.state === 'chase_play') && ag.partnerUid && ag.partnerUid !== opts.partnerUid) {
        const prevPartner = pas.agents.get(ag.partnerUid);
        if (prevPartner && prevPartner.partnerUid === ag.uid) {
          prevPartner.partnerUid = null;
          if (prevPartner.state === 'chat_social' || prevPartner.state === 'chase_play') {
            prevPartner.state = 'idle';
            prevPartner.stateTimer = 0.8;
            if (SA && prevPartner.anim) SA.transitionClip(prevPartner.anim, 'idle', 0.25);
          }
        }
        ag.partnerUid = null;
      }
      ag.state = nextState;
      ag.stateTimer = duration;
      ag.fxCooldown = 0;
      if (opts.partnerUid !== undefined) ag.partnerUid = opts.partnerUid;
      if (opts.speakerIdx !== undefined) ag.speakerIdx = opts.speakerIdx;
      if (opts.onArrive !== undefined) ag.onArrive = opts.onArrive;
      if (SA && ag.anim) {
        const clipName = opts.clip || (
          nextState === 'walk' ? 'walk'
            : nextState === 'zoomies' || nextState === 'chase_play' ? 'zoomies'
              : nextState === 'sleep' ? 'sleep'
                : nextState === 'jump_joy' ? 'jump_joy'
                  : nextState === 'sniff_forage' ? 'sniff_forage'
                    : nextState === 'chat_social' ? 'chat_social'
                      : nextState === 'pond_gaze' ? 'pond_gaze'
                        : nextState === 'crouch_alert' ? 'crouch_alert'
                          : nextState === 'pet_react' ? 'pet_react'
                            : nextState === 'startle' ? 'startle'
                              : 'idle'
        );
        SA.transitionClip(ag.anim, clipName, opts.blendDur ?? 0.22, opts.clipMeta || null);
      }
    }

    function tryStartSocial(ag) {
      const entries = Array.from(pas.agents.values());
      const candidates = entries.filter((other) => (
        other.uid !== ag.uid
        && (other.state === 'idle' || other.state === 'walk')
        && !other.partnerUid
        && Math.hypot(other.x - ag.x, other.y - ag.y) <= 5.2
      ));
      if (!candidates.length) return false;
      const other = candidates[Math.floor(Math.random() * candidates.length)];

      // 35% playful chase tag, 65% face-to-face friendly chat!
      if (Math.random() < 0.35) {
        const runDest = randomWalkableCell(ag.uid, false);
        const path = findPathAStar(isPastureWalkable, PAS_COLS, PAS_ROWS, Math.round(ag.x), Math.round(ag.y), runDest.x, runDest.y, true);
        if (path.length >= 3) {
          ag.path = path;
          other.path = [];
          enterState(ag, 'zoomies', 3.4, { partnerUid: other.uid, clip: 'zoomies' });
          enterState(other, 'chase_play', 3.4, { partnerUid: ag.uid, clip: 'zoomies' });
          setEmote(ag, 'happy', 2.4);
          setEmote(other, 'note', 2.4);
          return true;
        }
      }

      // Face-to-face chat: make sure they aren't too close before chatting!
      const dx = other.x - ag.x;
      ag.flip = dx > 0;
      other.flip = dx <= 0;
      ag.path = [];
      other.path = [];
      const chatDur = 3.0 + Math.random() * 1.4;
      const emo = ['heart', 'note', 'happy', 'sparkle'][Math.floor(Math.random() * 4)];
      enterState(ag, 'chat_social', chatDur, { partnerUid: other.uid, speakerIdx: 0, clipMeta: { speakerIdx: 0 } });
      enterState(other, 'chat_social', chatDur, { partnerUid: ag.uid, speakerIdx: 1, clipMeta: { speakerIdx: 1 } });
      setEmote(ag, emo, chatDur);
      setEmote(other, emo, chatDur);
      if (pas.fx) {
        const pa = agentPx(ag);
        const pb = agentPx(other);
        pas.fx.burstHearts((pa.x + pb.x) * 0.5, (pa.y + pb.y) * 0.5 - 8, 3);
      }
      return true;
    }

    function chooseNextBehavior(ag) {
      const sp = ag.pokemon?.species || {};
      const types = sp.types || [];
      const isWater = types.includes('water');
      const isSnorlax = Number(ag.pokemon?.speciesId || sp.id) === 143;

      // Opportunistic social chat / chase with a nearby friend!
      if (Math.random() < 0.24 && tryStartSocial(ag)) return;

      const r = Math.random();
      if (r < (isSnorlax ? 0.34 : 0.15)) {
        // Cozy nap with floating pixel Zzz!
        ag.path = [];
        enterState(ag, 'sleep', 4.2 + Math.random() * 2.8, { blendDur: 0.34 });
        setEmote(ag, 'sleep', 1.4);
      } else if (r < (isWater ? 0.44 : 0.27)) {
        // Stroll to the pond bank and splash / watch ripples!
        const shore = randomWalkableCell(ag.uid, true);
        const path = findPathAStar(isPastureWalkable, PAS_COLS, PAS_ROWS, Math.round(ag.x), Math.round(ag.y), shore.x, shore.y, true);
        if (path.length > 0) {
          ag.path = path;
          enterState(ag, 'walk', 6, {
            onArrive: () => {
              ag.flip = true; // Face right toward the lily pond!
              enterState(ag, 'pond_gaze', 2.8 + Math.random() * 1.4, { blendDur: 0.25 });
              setEmote(ag, isWater ? 'note' : 'water', 2.4);
            },
          });
        } else {
          ag.flip = true;
          enterState(ag, 'pond_gaze', 2.6);
          setEmote(ag, 'water', 2.2);
        }
      } else if (r < 0.43) {
        // Low-nose grass sniffing & berry foraging!
        ag.path = [];
        enterState(ag, 'sniff_forage', 2.3 + Math.random() * 1.1, { blendDur: 0.22 });
        setEmote(ag, 'leaf', 1.4);
      } else if (r < 0.56) {
        // Celebratory joyful jump or 360° somersault flip!
        ag.path = [];
        const doSpin = Math.random() < 0.45;
        const dur = doSpin ? 1.05 : 0.88;
        enterState(ag, 'jump_joy', dur, { blendDur: 0.12, clipMeta: { spin: doSpin, duration: dur, forceRestart: true } });
        setEmote(ag, 'sparkle', 1.2);
        if (pas.fx) {
          const pt = agentPx(ag);
          pas.fx.burstDust(pt.x, pt.y + 8, 3);
        }
      } else if (r < 0.70) {
        // Sudden excited ZOOMIES across the meadow!
        const dest = randomWalkableCell(ag.uid, false);
        const path = findPathAStar(isPastureWalkable, PAS_COLS, PAS_ROWS, Math.round(ag.x), Math.round(ag.y), dest.x, dest.y, true);
        if (path.length >= 2) {
          ag.pendingDest = path;
          ag.path = [];
          setEmote(ag, 'alert', 0.45);
          enterState(ag, 'crouch_alert', 0.28, {
            blendDur: 0.1,
            onArrive: () => {
              ag.path = ag.pendingDest || [];
              ag.pendingDest = null;
              enterState(ag, 'zoomies', 5.0, {
                blendDur: 0.12,
                onArrive: () => {
                  if (SA && ag.anim) SA.squashImpulse(ag.anim, 0.22);
                  enterState(ag, 'idle', 1.2 + Math.random() * 1.2);
                },
              });
              setEmote(ag, 'dash', 1.4);
            },
          });
        } else {
          enterState(ag, 'idle', 1.4 + Math.random() * 1.4);
        }
      } else {
        // Relaxed species-archetype meadow walk (with brief look-around idle on arrival)
        const goal = randomWalkableCell(ag.uid, false);
        const path = findPathAStar(isPastureWalkable, PAS_COLS, PAS_ROWS, Math.round(ag.x), Math.round(ag.y), goal.x, goal.y, true);
        if (path.length > 0) {
          ag.path = path;
          enterState(ag, 'walk', 7.0, {
            onArrive: () => {
              if (SA && ag.anim) SA.squashImpulse(ag.anim, 0.14);
              enterState(ag, 'idle', 1.4 + Math.random() * 1.8);
            },
          });
        } else {
          enterState(ag, 'idle', 1.4 + Math.random() * 1.6);
        }
      }
    }

    const onStageClick = (e) => {
      if (e.target.closest('[data-jump="daycare"]') || e.target.closest('.arena-link') || e.target.closest('.refresh-pill')) return;
      const monEl = e.target.closest('[data-pas-uid]');
      if (monEl) {
        const ag = pas.agents.get(monEl.dataset.pasUid);
        if (ag) {
          ag.path = [];
          const pt = agentPx(ag);
          if (ag.state === 'sleep') {
            // Wake up startled!
            enterState(ag, 'startle', 0.65, { blendDur: 0.08, clipMeta: { forceRestart: true } });
            setEmote(ag, 'alert', 1.1);
            if (SA && ag.anim) SA.squashImpulse(ag.anim, 0.28);
            if (pas.fx) pas.fx.burstDust(pt.x, pt.y + 8, 4);
          } else {
            // Happy petting reaction (alternates bouncy wiggle & 360° joy flip!)
            const spin = Math.random() < 0.35;
            enterState(ag, spin ? 'jump_joy' : 'pet_react', spin ? 0.98 : 0.82, {
              blendDur: 0.08,
              clipMeta: { spin, duration: 0.98, forceRestart: true },
            });
            setEmote(ag, ['heart', 'happy', 'sparkle', 'note'][Math.floor(Math.random() * 4)], 1.6);
            if (SA && ag.anim) SA.squashImpulse(ag.anim, 0.26);
            if (pas.fx) pas.fx.burstHearts(pt.x, pt.y, 5);
          }
          if (sfx?.blip) sfx.blip();
        }
        return;
      }

      // Click empty lawn -> Whistle Call Over with anticipation crouch + non-overlapping semicircle!
      const rect = stageEl.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width;
      const relY = Math.max(0, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.50) / 0.42));
      const gx = Math.max(1, Math.min(PAS_COLS - 2, Math.floor(relX * PAS_COLS)));
      const gy = Math.max(0, Math.min(PAS_ROWS - 1, Math.floor(relY * PAS_ROWS)));
      if (!isPastureWalkable(gx, gy)) return;

      const { leftPct, topPct } = gridToStagePct(gx, gy);
      if (pas.fx) {
        pas.fx.spawnRing((leftPct / 100) * rect.width, (topPct / 100) * rect.height, '#fef08a');
      }
      if (sfx?.blip) sfx.blip();

      // Widely spaced non-overlapping semicircle slots around the whistle point!
      const offsets = [[0, 0], [-3, 0], [3, 0], [-2, 2], [2, 2], [0, -2], [-3, -1], [3, -1]];
      const taken = new Set();
      let idx = 0;
      for (const ag of pas.agents.values()) {
        let dest = null;
        for (let k = 0; k < offsets.length; k++) {
          const [ox, oy] = offsets[(idx + k) % offsets.length];
          const tx = Math.max(1, Math.min(PAS_COLS - 2, gx + ox));
          const ty = Math.max(0, Math.min(PAS_ROWS - 1, gy + oy));
          const key = `${tx},${ty}`;
          if (isPastureWalkable(tx, ty) && !taken.has(key)) {
            dest = { x: tx, y: ty };
            taken.add(key);
            break;
          }
        }
        if (!dest) dest = randomWalkableCell(ag.uid, false);
        const path = findPathAStar(isPastureWalkable, PAS_COLS, PAS_ROWS, Math.round(ag.x), Math.round(ag.y), dest.x, dest.y, true);
        ag.pendingDest = path;
        ag.path = [];
        setEmote(ag, 'alert', 0.45);
        enterState(ag, 'crouch_alert', 0.18 + idx * 0.04, {
          blendDur: 0.08,
          onArrive: () => {
            ag.path = ag.pendingDest || [];
            ag.pendingDest = null;
            enterState(ag, 'zoomies', 5.0, {
              blendDur: 0.12,
              onArrive: () => {
                enterState(ag, 'jump_joy', 0.85, { blendDur: 0.1, clipMeta: { spin: false, duration: 0.85, forceRestart: true } });
                setEmote(ag, 'note', 1.3);
              },
            });
            setEmote(ag, 'note', 1.2);
          },
        });
        idx += 1;
      }
    };
    stageEl.addEventListener('click', onStageClick);

    const onPointerOver = (e) => {
      const monEl = e.target.closest('[data-pas-uid]');
      if (!monEl) return;
      const ag = pas.agents.get(monEl.dataset.pasUid);
      if (!ag || ag.state === 'sleep') return;
      if (SA && ag.anim) SA.squashImpulse(ag.anim, 0.13);
      if (pas.fx) {
        const pt = agentPx(ag);
        pas.fx.spawn('pixel', pt.x + (Math.random() - 0.5) * 16, pt.y - 24, { vx: 0, vy: -22, dur: 0.6, size: 7, kind: 'star' });
      }
    };
    stageEl.addEventListener('pointerover', onPointerOver);

    const onDblClick = (e) => {
      if (e.target.closest('[data-pas-uid]') && onJumpParty) onJumpParty();
    };
    stageEl.addEventListener('dblclick', onDblClick);

    // Cache DOM elements once per mount (eliminates ~1,440 querySelector calls/sec!)
    const domNodes = new Map();
    stageEl.querySelectorAll('[data-pas-uid]').forEach((el) => {
      const uid = el.dataset.pasUid;
      if (uid) {
        domNodes.set(uid, {
          el,
          img: el.querySelector('img'),
          sh: el.querySelector('.pas-shadow'),
          emo: el.querySelector('.pas-emote'),
        });
      }
    });

    let pasInView = true;
    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver((entries) => {
        if (entries && entries[0]) pasInView = entries[0].isIntersecting;
      }, { threshold: 0.01 });
      io.observe(stageEl);
    }

    let sleepTimerId = 0;
    const cleanup = () => {
      if (pas.rafId) { cancelAnimationFrame(pas.rafId); pas.rafId = 0; }
      if (sleepTimerId) { clearTimeout(sleepTimerId); sleepTimerId = 0; }
      if (io) { io.disconnect(); io = null; }
      stageEl.removeEventListener('click', onStageClick);
      stageEl.removeEventListener('pointerover', onPointerOver);
      stageEl.removeEventListener('dblclick', onDblClick);
    };
    if (pas.cleanupFn) pas.cleanupFn();
    pas.cleanupFn = cleanup;

    let lastNow = performance.now();
    function wakePasture() {
      sleepTimerId = 0;
      lastNow = performance.now();
      pas.rafId = requestAnimationFrame(stepPasture);
    }

    function stepPasture(now) {
      pas.rafId = 0;
      if (!document.body.contains(stageEl)) { cleanup(); return; }

      // Hibernate Pasture (0% CPU) when scrolled off-screen, tab hidden, or full-screen battle/modal open!
      if (!pasInView || document.hidden || document.querySelector('.anim-backdrop, .modal-backdrop')) {
        sleepTimerId = setTimeout(wakePasture, 260);
        return;
      }

      // Smooth 30 FPS step (halves layout/style work while keeping strolling Pokémon silky!)
      if (now - lastNow < 31) {
        pas.rafId = requestAnimationFrame(stepPasture);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.004, (now - lastNow) * 0.001));
      lastNow = now;
      const entries = Array.from(pas.agents.entries());

      // Strong elliptical personal-space separation so sprites & name pills NEVER overlap!
      for (let i = 0; i < entries.length; i++) {
        for (let j = i + 1; j < entries.length; j++) {
          const a = entries[i][1];
          const b = entries[j][1];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const ex = dx / SEP_RX;
          const ey = dy / SEP_RY;
          const ed = Math.hypot(ex, ey);
          if (ed < 1.0) {
            const angle = ed > 0.001 ? Math.atan2(ey, ex) : (i * 1.7 + j);
            const push = (1.0 - ed) * 2.8 * dt;
            const nx = Math.cos(angle) * push * SEP_RX * 0.55;
            const ny = Math.sin(angle) * push * SEP_RY * 0.55;
            if (isPastureWalkable(Math.round(a.x + nx), Math.round(a.y + ny))) { a.x += nx; a.y += ny; }
            if (isPastureWalkable(Math.round(b.x - nx), Math.round(b.y - ny))) { b.x -= nx; b.y -= ny; }
          }
        }
      }

      for (const [uid, ag] of entries) {
        if (ag.emoteTimer > 0) ag.emoteTimer = Math.max(0, ag.emoteTimer - dt);
        if (ag.fxCooldown > 0) ag.fxCooldown = Math.max(0, ag.fxCooldown - dt);
        ag.stateTimer -= dt;

        // Follow chase partner dynamically if playing tag!
        if (ag.state === 'chase_play' && ag.partnerUid) {
          const targetAg = pas.agents.get(ag.partnerUid);
          if (targetAg && Math.hypot(targetAg.x - ag.x, targetAg.y - ag.y) > 2.6 && ag.path.length <= 1) {
            ag.path = findPathAStar(isPastureWalkable, PAS_COLS, PAS_ROWS, Math.round(ag.x), Math.round(ag.y), Math.round(targetAg.x), Math.round(targetAg.y), true);
          }
        }

        // Move along active A* path (walk = 1.9 cells/s, zoomies/chase = 3.9 cells/s!)
        if (ag.path.length > 0 && (ag.state === 'walk' || ag.state === 'zoomies' || ag.state === 'chase_play')) {
          const target = ag.path[0];
          const dx = target.x - ag.x;
          const dy = target.y - ag.y;
          const dist = Math.hypot(dx, dy);
          const isFast = ag.state === 'zoomies' || ag.state === 'chase_play';
          const spd = (isFast ? 3.85 : 1.85) * dt;
          if (dist <= spd) {
            ag.x = target.x;
            ag.y = target.y;
            ag.path.shift();
            if (ag.path.length === 0 && ag.state !== 'chase_play') {
              const cb = ag.onArrive;
              ag.onArrive = null;
              if (cb) cb();
              else enterState(ag, 'idle', 1.3 + Math.random() * 1.4);
            }
          } else {
            ag.x += (dx / dist) * spd;
            ag.y += (dy / dist) * spd;
            if (Math.abs(dx) > 0.02) ag.flip = dx > 0;
          }
          // Trail dust puffs while running / hopping!
          if (pas.fx && ag.fxCooldown <= 0) {
            const pt = agentPx(ag);
            pas.fx.burstDust(pt.x, pt.y + 8, isFast ? 2 : 1);
            ag.fxCooldown = isFast ? 0.14 : (ag.anim?.arch === 'hopper' ? 0.28 : 0.42);
          }
        } else {
          // State-specific ambient FX
          if (pas.fx && ag.fxCooldown <= 0) {
            const pt = agentPx(ag);
            if (ag.state === 'sleep') {
              pas.fx.spawnZzz(pt.x, pt.y);
              ag.fxCooldown = 0.72;
            } else if (ag.state === 'pond_gaze') {
              pas.fx.burstWater(pt.x + 14, pt.y + 4, 3);
              ag.fxCooldown = 0.62;
            } else if (ag.state === 'sniff_forage' && ag.stateTimer < 0.75) {
              pas.fx.spawn('pixel', pt.x + (ag.flip ? 14 : -14), pt.y - 10, { vx: 0, vy: -24, dur: 0.9, size: 8, kind: Math.random() < 0.6 ? 'berry' : 'star' });
              ag.fxCooldown = 2.0;
            } else if (ag.state === 'idle' && ag.pokemon?.shiny) {
              pas.fx.spawn('pixel', pt.x + (Math.random() - 0.5) * 28, pt.y - 14 - Math.random() * 16, { vx: 0, vy: -14, dur: 0.75, size: 6.5, kind: 'star' });
              ag.fxCooldown = 1.6 + Math.random() * 1.2;
            }
          }

          // Timer completion -> trigger callback or roll next emergent behavior!
          if (ag.stateTimer <= 0) {
            if (ag.state === 'crouch_alert' && ag.onArrive) {
              const cb = ag.onArrive;
              ag.onArrive = null;
              cb();
            } else if (ag.state === 'pet_react' || ag.state === 'startle' || ag.state === 'jump_joy' || ag.state === 'sniff_forage' || ag.state === 'pond_gaze' || ag.state === 'chat_social' || ag.state === 'sleep' || ag.state === 'chase_play') {
              enterState(ag, 'idle', 0.9 + Math.random() * 1.4);
            } else {
              chooseNextBehavior(ag);
            }
          }
        }

        // Evaluate ozz-style blended pose + spring-damper physics!
        const dir = ag.flip ? 1 : -1;
        const pose = SA && ag.anim
          ? SA.evaluateAnimator(ag.anim, dt, dir)
          : { tx: 0, ty: 0, sx: 1, sy: 1, rot: 0 };

        const dom = domNodes.get(uid);
        if (dom && dom.el) {
          const { el, img, sh, emo } = dom;
          const { leftPct, topPct } = gridToStagePct(ag.x, ag.y);
          const lStr = `${leftPct.toFixed(2)}%`;
          const tStr = `${topPct.toFixed(2)}%`;
          const zStr = String(10 + Math.round(ag.y * 10));
          if (el._pL !== lStr) { el.style.left = lStr; el._pL = lStr; }
          if (el._pT !== tStr) { el.style.top = tStr; el._pT = tStr; }
          if (el._pZ !== zStr) { el.style.zIndex = zStr; el._pZ = zStr; }

          if (img) {
            const flipScaleX = (ag.flip ? -1 : 1) * pose.sx;
            const tfStr = `translate3d(${pose.tx.toFixed(1)}px, ${pose.ty.toFixed(1)}px, 0) rotate(${pose.rot.toFixed(1)}deg) scale(${flipScaleX.toFixed(3)}, ${pose.sy.toFixed(3)})`;
            if (img._pTf !== tfStr) { img.style.transform = tfStr; img._pTf = tfStr; }
          }
          if (sh) {
            const lift = Math.max(0, -pose.ty);
            const shScale = Math.max(0.45, 1 - lift * 0.022) * pose.sx;
            const shAlpha = Math.max(0.22, 0.56 - lift * 0.014).toFixed(2);
            const shTf = `translateX(-50%) scale(${shScale.toFixed(2)}, ${Math.max(0.55, shScale * 0.9).toFixed(2)})`;
            if (sh._pTf !== shTf) { sh.style.transform = shTf; sh._pTf = shTf; }
            if (sh._pOp !== shAlpha) { sh.style.opacity = shAlpha; sh._pOp = shAlpha; }
          }
          if (emo) {
            const activeKind = ag.emoteTimer > 0 ? ag.emote : '';
            if (emo.dataset.kind !== activeKind) {
              emo.dataset.kind = activeKind;
              emo.innerHTML = activeKind && SA?.renderEmoteHtml ? SA.renderEmoteHtml(activeKind) : '';
              emo.style.opacity = activeKind ? '1' : '0';
            }
          }
        }
      }

      // Render 60fps Canvas FX overlay (dust, Zzz, hearts, water splashes, whistle rings!)
      if (fxCanvas && fxCtx && pas.fx) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cw = stageEl.clientWidth || 580;
        const ch = stageEl.clientHeight || 224;
        if (fxCanvas.width !== Math.round(cw * dpr) || fxCanvas.height !== Math.round(ch * dpr)) {
          fxCanvas.width = Math.round(cw * dpr);
          fxCanvas.height = Math.round(ch * dpr);
        }
        fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        pas.fx.stepAndDraw(fxCtx, cw, ch, dt);
      }

      pas.rafId = requestAnimationFrame(stepPasture);
    }

    pas.rafId = requestAnimationFrame(stepPasture);
    return cleanup;
  }

  const api = {
    fbm2D,
    findPathAStar,
    computeShadowcastFov,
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
