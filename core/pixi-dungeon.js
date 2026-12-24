// PixiJS v8 WebGL Additive Lighting & Atmospheric Particle Renderer for BSP Mystery Dungeon
// Gracefully no-ops when WebGL or window.RanchPixi is unavailable (2D Canvas remains 100% functional).
(function (global) {
  const ZONE_ATMOSPHERE = {
    viridian_forest: { torchHex: 0xa3e635, lanternHex: 0xfef08a, moteHex: 0xbef264, speedY: -0.18, drift: 0.45, count: 24 },
    cerulean_cave:   { torchHex: 0x38bdf8, lanternHex: 0xbae6fd, moteHex: 0x7dd3fc, speedY: -0.12, drift: 0.35, count: 26 },
    victory_road:    { torchHex: 0xfb923c, lanternHex: 0xfde047, moteHex: 0xf97316, speedY: -0.42, drift: 0.55, count: 30 },
    paldea_crater:   { torchHex: 0xc084fc, lanternHex: 0xe0e7ff, moteHex: 0x818cf8, speedY: -0.24, drift: 0.60, count: 28 },
  };

  let shared = null; // Singleton PIXI.Application to avoid WebGL context exhaustion across DOM re-renders!
  let initPromise = null;

  function makeGlowTexture(PIXI, size = 128) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const half = size / 2;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.58)');
    grad.addColorStop(0.62, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    const src = new PIXI.CanvasSource({ resource: c });
    return new PIXI.Texture({ source: src });
  }

  function makeSparkTexture(PIXI) {
    const c = document.createElement('canvas');
    c.width = 12;
    c.height = 12;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(6, 6, 0.5, 6, 6, 6);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.5)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 12, 12);
    const src = new PIXI.CanvasSource({ resource: c });
    return new PIXI.Texture({ source: src });
  }

  async function ensureSharedApp(width, height) {
    const PIXI = typeof window !== 'undefined' && window.RanchPixi;
    if (!PIXI || !PIXI.Application) return null;
    if (shared && shared.ready) return shared;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        const app = new PIXI.Application();
        await app.init({
          width: Math.max(64, Math.round(width || 560)),
          height: Math.max(64, Math.round(height || 490)),
          backgroundAlpha: 0,
          antialias: false,
          autoStart: false,
          resolution: Math.min(2, window.devicePixelRatio || 1),
          autoDensity: true,
          powerPreference: 'low-power',
        });
        if (app.ticker) app.ticker.stop();
        app.canvas.className = 'ow-pixi-overlay';
        app.canvas.setAttribute('aria-hidden', 'true');

        const glowTex = makeGlowTexture(PIXI, 128);
        const sparkTex = makeSparkTexture(PIXI);

        const lightLayer = new PIXI.Container();
        const moteLayer = new PIXI.Container();
        app.stage.addChild(lightLayer);
        app.stage.addChild(moteLayer);

        // Pre-allocate 64 reusable GPU light sprites (lantern + stairs + torches + pickups + NPC trainers)
        const lightPool = [];
        for (let i = 0; i < 64; i++) {
          const sp = new PIXI.Sprite(glowTex);
          sp.anchor.set(0.5);
          sp.blendMode = 'add';
          sp.visible = false;
          lightLayer.addChild(sp);
          lightPool.push(sp);
        }

        // Pre-allocate 36 floating ambient motes (fireflies / embers / crystal sparks)
        const motes = [];
        for (let i = 0; i < 36; i++) {
          const sp = new PIXI.Sprite(sparkTex);
          sp.anchor.set(0.5);
          sp.blendMode = 'add';
          moteLayer.addChild(sp);
          motes.push({
            sp,
            nx: Math.random(),
            ny: Math.random(),
            phase: Math.random() * Math.PI * 2,
            scale: 0.45 + Math.random() * 0.85,
            speed: 0.65 + Math.random() * 0.8,
          });
        }

        shared = {
          ready: true,
          app,
          lightPool,
          motes,
          width: app.renderer.width,
          height: app.renderer.height,
        };
        return shared;
      } catch {
        return null;
      }
    })();

    return initPromise;
  }

  function attachToWrap(baseCanvas) {
    if (!baseCanvas || !baseCanvas.parentElement) return null;
    const wrap = baseCanvas.parentElement;
    const cw = baseCanvas.clientWidth || 560;
    const ch = baseCanvas.clientHeight || Math.round((cw * 21) / 24);

    if (shared && shared.ready) {
      if (shared.app.canvas.parentElement !== wrap) {
        wrap.appendChild(shared.app.canvas);
      }
      return shared;
    }

    ensureSharedApp(cw, ch).then((inst) => {
      if (inst && inst.ready && document.body.contains(baseCanvas) && baseCanvas.parentElement) {
        if (inst.app.canvas.parentElement !== baseCanvas.parentElement) {
          baseCanvas.parentElement.appendChild(inst.app.canvas);
        }
      }
    });
    return null;
  }

  function renderLightingFrame(baseCanvas, {
    mapData,
    cw,
    ch,
    ts,
    tSec,
    explored,
    visible,
    px,
    py,
    stairsUnlocked,
    pickupSpots,
    mapPickups,
    wildSpots,
    trainerSpots,
    wildQueue,
    camX = 0,
    camY = 0,
    viewCols = mapData ? mapData.cols : 32,
    viewRows = mapData ? mapData.rows : 18,
  }) {
    const inst = attachToWrap(baseCanvas);
    if (!inst || !inst.ready || !mapData) return false;

    if (Math.abs(inst.width - cw) > 1 || Math.abs(inst.height - ch) > 1) {
      inst.app.renderer.resize(cw, ch);
      inst.width = cw;
      inst.height = ch;
    }

    const atm = ZONE_ATMOSPHERE[mapData.zoneId] || ZONE_ATMOSPHERE.viridian_forest;
    const pool = inst.lightPool;
    let idx = 0;

    const placeWorldLight = (wx, wy, radiusPx, tint, alpha) => {
      if (idx >= pool.length) return;
      const sx = (wx - camX) * ts;
      const sy = (wy - camY) * ts;
      if (sx < -radiusPx || sy < -radiusPx || sx > cw + radiusPx || sy > ch + radiusPx) return;
      const sp = pool[idx++];
      sp.visible = true;
      sp.x = sx;
      sp.y = sy;
      sp.width = radiusPx * 2;
      sp.height = radiusPx * 2;
      sp.tint = tint;
      sp.alpha = alpha;
    };

    // 1. Warm flickering Red Adventurer Lantern
    const lanternFlicker = 0.24 + 0.05 * Math.sin(tSec * 7.5);
    placeWorldLight(px + 0.5, py + 0.45, ts * 4.4, atm.lanternHex, lanternFlicker);

    // 2. Wall-mounted flickering torches / crystal sconces (only in FOV/explored rooms)
    if (Array.isArray(mapData.props)) {
      for (const pr of mapData.props) {
        if (pr.x < camX - 3 || pr.x > camX + viewCols + 3 || pr.y < camY - 3 || pr.y > camY + viewRows + 3) continue;
        const k = `${pr.x},${pr.y}`;
        if (explored && !explored.has(k) && (!visible || !visible.has(k))) continue;
        const inVis = !visible || visible.has(k);
        const flick = (inVis ? 0.34 : 0.14) + 0.08 * Math.sin(tSec * 9.2 + pr.x * 2.7 + pr.y);
        placeWorldLight(pr.x + 0.5, pr.y + 0.62, ts * (inVis ? 2.15 : 1.5), atm.torchHex, flick);
      }
    }

    // 3. Unlocked Golden Stairs Beacon
    if (mapData.stairs && stairsUnlocked) {
      const sk = `${mapData.stairs.x},${mapData.stairs.y}`;
      if (!explored || explored.has(sk)) {
        const pulse = 0.30 + 0.12 * Math.sin(tSec * 4.5);
        placeWorldLight(mapData.stairs.x + 0.5, mapData.stairs.y + 0.5, ts * 2.4, 0xfef08a, pulse);
      }
    }

    // 4. Discovered Gold Ball / Hidden Glint GPU Halos
    if (pickupSpots && Array.isArray(mapPickups)) {
      for (const pk of mapPickups) {
        if (pk.kind !== 'gold_ball' && pk.kind !== 'hidden_sparkle') continue;
        const pos = pickupSpots.get(pk.id);
        if (!pos) continue;
        if (explored && !explored.has(`${pos.x},${pos.y}`)) continue;
        const tint = pk.kind === 'gold_ball' ? 0xfde047 : 0x7dd3fc;
        const pulse = 0.28 + 0.12 * Math.sin(tSec * 6.0 + pos.x);
        placeWorldLight(pos.x + 0.5, pos.y + 0.5, ts * 1.75, tint, pulse);
      }
    }

    // 4b. Discovered Poké Radar Shiny & Legendary Grass GPU Halos + NPC Trainer Lantern Halos
    if (Array.isArray(wildQueue)) {
      for (const w of wildQueue) {
        if (w.isTrainer) {
          const tPos = trainerSpots && trainerSpots.get(w.id);
          if (!tPos) continue;
          if (explored && !explored.has(`${tPos.x},${tPos.y}`)) continue;
          const pulse = 0.23 + 0.08 * Math.sin(tSec * 5.2 + tPos.x * 1.3 + tPos.y);
          placeWorldLight(tPos.x + 0.5, tPos.y + 0.48, ts * 1.95, 0xfb923c, pulse);
          continue;
        }
        const pos = wildSpots && wildSpots.get(w.id);
        if (!pos) continue;
        if (explored && !explored.has(`${pos.x},${pos.y}`)) continue;
        const isShiny = Boolean(w.shiny);
        const isLeg = w.species?.rarity === 'legendary';
        if (isShiny || isLeg) {
          const tint = isShiny ? 0xfde047 : 0xc084fc;
          const pulse = 0.28 + 0.13 * Math.sin(tSec * 5.4 + pos.x * 1.7 + pos.y);
          placeWorldLight(pos.x + 0.5, pos.y + 0.5, ts * 1.85, tint, pulse);
        }
      }
    }

    // Hide unused pool entries
    for (let i = idx; i < pool.length; i++) {
      pool[i].visible = false;
    }

    // 5. Floating Zone Atmospheric Motes anchored in world coordinates (only lit inside discovered FOV!)
    const activeCount = Math.min(inst.motes.length, atm.count);
    for (let i = 0; i < inst.motes.length; i++) {
      const m = inst.motes[i];
      if (i >= activeCount) {
        m.sp.visible = false;
        continue;
      }
      m.ny += atm.speedY * 0.0022 * m.speed;
      m.nx += Math.sin(tSec * 1.4 + m.phase) * atm.drift * 0.0009;
      if (m.ny < -0.04) { m.ny = 1.04; m.nx = Math.random(); }
      if (m.nx < -0.02) m.nx = 1.02;
      if (m.nx > 1.02) m.nx = -0.02;

      const worldX = m.nx * mapData.cols;
      const worldY = m.ny * mapData.rows;
      const gx = Math.floor(worldX);
      const gy = Math.floor(worldY);
      const tileK = `${gx},${gy}`;
      const isLit = !visible || visible.has(tileK);
      const isSeen = !explored || explored.has(tileK);
      const sx = (worldX - camX) * ts;
      const sy = (worldY - camY) * ts;
      if (!isSeen || sx < -8 || sy < -8 || sx > cw + 8 || sy > ch + 8) {
        m.sp.visible = false;
        continue;
      }
      m.sp.visible = true;
      m.sp.x = sx;
      m.sp.y = sy;
      m.sp.tint = atm.moteHex;
      m.sp.scale.set(m.scale);
      const twinkle = 0.45 + 0.55 * Math.sin(tSec * 3.8 + m.phase);
      m.sp.alpha = (isLit ? 0.65 : 0.22) * twinkle;
    }

    inst.app.renderer.render({ container: inst.app.stage });
    return true;
  }

  const api = {
    renderLightingFrame,
    isReady: () => Boolean(shared && shared.ready),
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.RanchPixiDungeon = api;
})(typeof window !== 'undefined' ? window : globalThis);
