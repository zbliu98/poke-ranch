// Effekseer-Inspired Zero-Dependency 60fps HTML5 Canvas Particle VFX Engine for PokéRanch
// Supports all 18 Pokémon Types with additive glowing particles, procedural lightning arcs,
// flame streams, hydro splashes, crystalline ice shards, razor leaves, seismic rocks & slash crescents!
(function (global) {
  const TYPE_PALETTES = {
    fire:     { core: '#fffbeb', mid: '#fb923c', edge: '#dc2626', glow: '#f97316' },
    water:    { core: '#f0f9ff', mid: '#38bdf8', edge: '#1d4ed8', glow: '#0ea5e9' },
    electric: { core: '#ffffff', mid: '#fde047', edge: '#eab308', glow: '#facc15' },
    grass:    { core: '#ecfccb', mid: '#4ade80', edge: '#15803d', glow: '#22c55e' },
    ice:      { core: '#ffffff', mid: '#bae6fd', edge: '#0284c7', glow: '#38bdf8' },
    fighting: { core: '#fff7ed', mid: '#fb923c', edge: '#c2410c', glow: '#ea580c' },
    poison:   { core: '#faf5ff', mid: '#c084fc', edge: '#6b21a8', glow: '#9333ea' },
    ground:   { core: '#fef3c7', mid: '#d97706', edge: '#78350f', glow: '#b45309' },
    flying:   { core: '#f8fafc', mid: '#93c5fd', edge: '#3b82f6', glow: '#60a5fa' },
    psychic:  { core: '#fdf2f8', mid: '#f472b6', edge: '#be185d', glow: '#ec4899' },
    bug:      { core: '#f7fee7', mid: '#a3e635', edge: '#4d7c0f', glow: '#84cc16' },
    rock:     { core: '#fef3c7', mid: '#a8a29e', edge: '#57534e', glow: '#78716c' },
    ghost:    { core: '#f5f3ff', mid: '#a78bfa', edge: '#4c1d95', glow: '#7c3aed' },
    dragon:   { core: '#eef2ff', mid: '#818cf8', edge: '#3730a3', glow: '#6366f1' },
    dark:     { core: '#e2e8f0', mid: '#64748b', edge: '#0f172a', glow: '#334155' },
    steel:    { core: '#ffffff', mid: '#cbd5e1', edge: '#475569', glow: '#94a3b8' },
    fairy:    { core: '#fff1f2', mid: '#f9a8d4', edge: '#db2777', glow: '#f472b6' },
    normal:   { core: '#ffffff', mid: '#fef08a', edge: '#94a3b8', glow: '#e2e8f0' },
  };

  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function buildLightningPoints(x0, y0, x1, y1, segments = 9, jitter = 22) {
    const pts = [{ x: x0, y: y0 }];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const offset = (Math.random() - 0.5) * 2 * jitter * Math.sin(t * Math.PI);
      pts.push({ x: x0 + dx * t + nx * offset, y: y0 + dy * t + ny * offset });
    }
    pts.push({ x: x1, y: y1 });
    return pts;
  }

  function drawStar(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? r : r * 0.35;
      const a = (i * Math.PI) / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLeaf(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.quadraticCurveTo(0, -r * 0.72, r, 0);
    ctx.quadraticCurveTo(0, r * 0.72, -r, 0);
    ctx.fill();
    ctx.restore();
  }

  function drawCrystal(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const rad = i % 2 === 0 ? r : r * 0.65;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Launch a choreographed 880ms 60fps Canvas particle VFX directly across the battle scene!
  function playMoveVfx(canvas, move, opts = {}) {
    if (!canvas || typeof window === 'undefined') return () => {};
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || 620;
    const h = canvas.clientHeight || 295;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reverse = Boolean(opts.reverse);
    const type = move?.type || 'normal';
    const vfxKind = move?.vfx || 'beam';
    const pal = TYPE_PALETTES[type] || TYPE_PALETTES.normal;
    const eff = opts.eff ?? 1;
    const crit = Boolean(opts.crit);
    const impactScale = eff >= 2 || crit ? 1.32 : eff < 1 ? 0.72 : 1.0;

    // Coordinates matched to player pedestal (bottom-left) & enemy pedestal (top-right)
    const pSrc = { x: w * 0.25, y: h * 0.70 };
    const pDst = { x: w * 0.77, y: h * 0.38 };
    const src = reverse ? pDst : pSrc;
    const dst = reverse ? pSrc : pDst;

    const particles = [];
    const rings = [];
    let bolts = [];
    let lastBoltAt = -1;
    let impactTriggered = false;
    let rafId = 0;
    let cancelled = false;
    const startTs = performance.now();
    const duration = 880;

    function spawnParticle(p) {
      particles.push({
        x: p.x, y: p.y, vx: p.vx || 0, vy: p.vy || 0,
        size: p.size || 6, endSize: p.endSize ?? 1,
        life: p.life || 420, age: 0,
        color: p.color || pal.mid,
        shape: p.shape || 'circle',
        gravity: p.gravity || 0,
        drag: p.drag ?? 0.96,
        rot: rand(0, Math.PI * 2),
        vRot: rand(-0.22, 0.22),
        additive: p.additive !== false,
      });
    }

    function spawnImpactBurst() {
      const count = Math.round(28 * impactScale);
      rings.push({ x: dst.x, y: dst.y, r: 8, maxR: 78 * impactScale, life: 420, age: 0, color: pal.core, width: 5 });
      rings.push({ x: dst.x, y: dst.y, r: 4, maxR: 108 * impactScale, life: 500, age: 0, color: pal.glow, width: 3 });

      for (let i = 0; i < count; i++) {
        const ang = rand(0, Math.PI * 2);
        const spd = rand(1.8, 6.8) * impactScale;
        const shape = type === 'grass' ? 'leaf'
          : type === 'ice' ? 'crystal'
          : (type === 'electric' || type === 'fairy' || crit) ? 'star'
          : (type === 'rock' || type === 'ground') ? 'rock'
          : 'circle';
        spawnParticle({
          x: dst.x + rand(-10, 10),
          y: dst.y + rand(-10, 10),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (type === 'water' || type === 'rock' ? 1.8 : 0),
          size: rand(4, 11) * impactScale,
          endSize: shape === 'rock' ? 4 : 0.6,
          life: rand(260, 480),
          color: i % 3 === 0 ? pal.core : i % 3 === 1 ? pal.mid : pal.edge,
          shape,
          gravity: type === 'water' ? 0.16 : (type === 'rock' || type === 'ground') ? 0.22 : type === 'fire' ? -0.08 : 0.03,
          drag: 0.94,
          additive: type !== 'rock' && type !== 'ground' && type !== 'dark',
        });
      }
    }

    function emitTravelParticles(progress) {
      const cx = lerp(src.x, dst.x, progress);
      const cy = lerp(src.y, dst.y, progress);

      if (vfxKind === 'bolt' || type === 'electric') {
        for (let i = 0; i < 4; i++) {
          spawnParticle({
            x: dst.x + rand(-36, 36),
            y: dst.y + rand(-48, 32),
            vx: rand(-2.8, 2.8),
            vy: rand(-2.8, 2.8),
            size: rand(4, 8),
            life: rand(180, 320),
            color: i % 2 ? pal.core : pal.mid,
            shape: 'star',
          });
        }
        return;
      }

      if (vfxKind === 'quake' || type === 'ground' || type === 'rock') {
        for (let i = 0; i < 4; i++) {
          spawnParticle({
            x: dst.x + rand(-68, 68),
            y: dst.y + 34,
            vx: rand(-1.5, 1.5),
            vy: rand(-6.5, -3.2),
            size: rand(7, 13),
            endSize: 5,
            life: rand(340, 520),
            color: i % 2 ? pal.mid : pal.edge,
            shape: 'rock',
            gravity: 0.24,
            additive: false,
          });
        }
        return;
      }

      if (vfxKind === 'slash') {
        for (let i = 0; i < 5; i++) {
          const ang = -Math.PI * 0.25 + rand(-0.35, 0.35);
          spawnParticle({
            x: dst.x + rand(-28, 28),
            y: dst.y + rand(-26, 26),
            vx: Math.cos(ang) * rand(3, 7),
            vy: Math.sin(ang) * rand(3, 7),
            size: rand(3, 7),
            life: rand(180, 320),
            color: i % 2 ? pal.core : pal.mid,
            shape: 'star',
          });
        }
        return;
      }

      // Beam / Orb / Ring / Flame / Hydro / Ice / Leaf projectile stream!
      const perFrame = type === 'fire' || type === 'water' || type === 'dragon' ? 6 : 4;
      for (let i = 0; i < perFrame; i++) {
        const spread = vfxKind === 'orb' ? 14 : 18;
        const shape = type === 'grass' ? 'leaf'
          : type === 'ice' ? 'crystal'
          : (type === 'fairy' || type === 'psychic' || type === 'dragon') ? 'star'
          : 'circle';
        spawnParticle({
          x: cx + rand(-spread, spread),
          y: cy + rand(-spread, spread),
          vx: (dst.x - src.x) * 0.008 + rand(-1.4, 1.4),
          vy: (dst.y - src.y) * 0.008 + rand(-1.4, 1.4),
          size: type === 'fire' ? rand(9, 17) : rand(5, 12),
          endSize: type === 'fire' ? 2 : 1,
          life: rand(220, 380),
          color: i === 0 ? pal.core : i % 2 === 0 ? pal.mid : pal.edge,
          shape,
          gravity: type === 'fire' ? -0.09 : type === 'water' ? 0.08 : 0,
          additive: type !== 'dark' && type !== 'poison',
        });
      }
    }

    function step(now) {
      if (cancelled) return;
      const elapsed = now - startTs;
      const dt = 16.6;
      ctx.clearRect(0, 0, w, h);

      // Phase 1 (0 - 440ms): Travel & buildup
      if (elapsed <= 460) {
        const prog = Math.min(1, elapsed / 420);
        emitTravelParticles(prog);

        // Draw continuous beam / lightning / orb / slash core
        ctx.save();
        if (vfxKind === 'bolt' || type === 'electric') {
          if (elapsed - lastBoltAt > 42) {
            lastBoltAt = elapsed;
            bolts = [
              buildLightningPoints(dst.x + rand(-16, 16), 4, dst.x, dst.y + 8, 9, 26),
              buildLightningPoints(src.x, src.y, dst.x, dst.y, 10, 20),
            ];
          }
          ctx.globalCompositeOperation = 'lighter';
          for (const b of bolts) {
            ctx.beginPath();
            b.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
            ctx.strokeStyle = pal.glow;
            ctx.lineWidth = 10;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.globalAlpha = 0.5;
            ctx.stroke();
            ctx.strokeStyle = pal.core;
            ctx.lineWidth = 3.2;
            ctx.globalAlpha = 0.96;
            ctx.stroke();
          }
        } else if (vfxKind === 'slash') {
          ctx.globalCompositeOperation = 'lighter';
          for (let s = 0; s < 3; s++) {
            const p = Math.max(0, Math.min(1, (prog - s * 0.14) / 0.55));
            if (p <= 0 || p >= 1) continue;
            const ox = dst.x + (s - 1) * 18;
            const oy = dst.y + (s - 1) * 12;
            ctx.save();
            ctx.translate(ox, oy);
            ctx.rotate(-0.65);
            ctx.beginPath();
            ctx.moveTo(-48 + p * 16, -24);
            ctx.quadraticCurveTo(0, -4, 48 * p, 24 * p);
            ctx.strokeStyle = pal.glow;
            ctx.lineWidth = 11 * (1 - p * 0.4);
            ctx.lineCap = 'round';
            ctx.globalAlpha = 0.65;
            ctx.stroke();
            ctx.strokeStyle = pal.core;
            ctx.lineWidth = 4;
            ctx.globalAlpha = 1;
            ctx.stroke();
            ctx.restore();
          }
        } else if (vfxKind === 'ring') {
          ctx.globalCompositeOperation = 'lighter';
          for (let r = 0; r < 3; r++) {
            const rp = Math.max(0, Math.min(1, prog * 1.2 - r * 0.16));
            if (rp <= 0) continue;
            const rx = lerp(src.x, dst.x, rp);
            const ry = lerp(src.y, dst.y, rp);
            ctx.beginPath();
            ctx.arc(rx, ry, 10 + rp * 30, 0, Math.PI * 2);
            ctx.strokeStyle = r % 2 === 0 ? pal.mid : pal.core;
            ctx.lineWidth = 4.5 * (1 - rp * 0.4);
            ctx.globalAlpha = 1 - rp * 0.45;
            ctx.stroke();
          }
        } else if (vfxKind === 'orb') {
          const ox = lerp(src.x, dst.x, prog);
          const oy = lerp(src.y, dst.y, prog) - Math.sin(prog * Math.PI) * 38;
          const rad = 18 + Math.sin(elapsed * 0.04) * 3;
          const grad = ctx.createRadialGradient(ox, oy, 2, ox, oy, rad * 1.9);
          grad.addColorStop(0, pal.core);
          grad.addColorStop(0.45, pal.mid);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ox, oy, rad * 1.9, 0, Math.PI * 2);
          ctx.fill();
        } else if (vfxKind !== 'quake') {
          // Luminous energy beam (Flamethrower / Ice Beam / Hydro Pump / Dragon Pulse / Hyper Beam)
          const tx = lerp(src.x, dst.x, prog);
          const ty = lerp(src.y, dst.y, prog);
          ctx.globalCompositeOperation = 'lighter';
          ctx.beginPath();
          ctx.moveTo(src.x, src.y);
          ctx.lineTo(tx, ty);
          ctx.strokeStyle = pal.glow;
          ctx.lineWidth = 22 + Math.sin(elapsed * 0.08) * 5;
          ctx.lineCap = 'round';
          ctx.globalAlpha = 0.46;
          ctx.stroke();
          ctx.strokeStyle = pal.mid;
          ctx.lineWidth = 11;
          ctx.globalAlpha = 0.85;
          ctx.stroke();
          ctx.strokeStyle = pal.core;
          ctx.lineWidth = 4.5;
          ctx.globalAlpha = 0.98;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Phase 2 (at 410ms): Impact shockwave + particle detonation!
      if (!impactTriggered && elapsed >= 410) {
        impactTriggered = true;
        spawnImpactBurst();
      }

      // Update & draw expanding shockwave rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.age += dt;
        const t = rg.age / rg.life;
        if (t >= 1) { rings.splice(i, 1); continue; }
        const curR = lerp(rg.r, rg.maxR, 1 - Math.pow(1 - t, 3));
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - t) * 0.9;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = rg.width * (1 - t * 0.6);
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, curR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Update & draw all particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        const t = p.age / p.life;
        if (t >= 1) { particles.splice(i, 1); continue; }
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        const sz = Math.max(0.5, lerp(p.size, p.endSize, t));

        ctx.save();
        if (p.additive) ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, 1 - Math.pow(t, 1.4));
        ctx.fillStyle = p.color;
        if (p.shape === 'star') {
          drawStar(ctx, p.x, p.y, sz, p.rot);
        } else if (p.shape === 'leaf') {
          drawLeaf(ctx, p.x, p.y, sz * 1.25, p.rot);
        } else if (p.shape === 'crystal') {
          drawCrystal(ctx, p.x, p.y, sz * 1.1, p.rot);
        } else if (p.shape === 'rock') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-sz * 0.6, -sz * 0.6, sz * 1.2, sz * 1.1);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, sz, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (elapsed < duration || particles.length > 0 || rings.length > 0) {
        rafId = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    }

    rafId = requestAnimationFrame(step);
    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, w, h);
    };
  }

  const api = { playMoveVfx, TYPE_PALETTES };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.RanchVfx = api;
})(typeof window !== 'undefined' ? window : globalThis);
