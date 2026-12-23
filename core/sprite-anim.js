// Zero-Dependency 2D Sprite Animation & Emergent Behavior Framework for PokéRanch
// Inspired by ozz-animation (weighted pose cross-fade blending), critically-damped spring physics,
// Finite State Machine (FSM) locomotion, and Pokémon Camp / Chao Garden emergent AI!
(function (global) {
  // === 1. Critically-Damped Spring-Damper Channel ===
  function createSpring(initial = 0, stiffness = 220, damping = 20) {
    return { v: initial, vel: 0, target: initial, k: stiffness, d: damping };
  }

  function stepSpring(sp, dt) {
    const force = (sp.target - sp.v) * sp.k - sp.vel * sp.d;
    sp.vel += force * dt;
    sp.v += sp.vel * dt;
    return sp.v;
  }

  function impulseSpring(sp, velDelta) {
    sp.vel += velDelta;
  }

  function smoothstep01(t) {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  }

  // === 2. Species Locomotion Archetype Classifier ===
  const HOPPER_IDS = new Set([1, 2, 7, 25, 39, 133, 172, 175, 183, 184, 255, 258, 280, 447]);
  const HEAVY_IDS = new Set([3, 9, 68, 131, 143, 248, 376, 445]);
  const FLOATER_IDS = new Set([6, 63, 64, 65, 81, 82, 92, 93, 94, 130, 149, 150, 151, 281, 282, 468]);

  function classifyArchetype(pokemon) {
    const sp = pokemon?.species || {};
    const id = Number(pokemon?.speciesId || sp.id || 0);
    const types = sp.types || [];
    if (FLOATER_IDS.has(id) || types.includes('ghost') || types.includes('flying')) return 'floater';
    if (HEAVY_IDS.has(id)) return 'heavy';
    if (HOPPER_IDS.has(id)) return 'hopper';
    if (types.includes('water')) return 'swimmer';
    return 'trot';
  }

  // === 3. Animation Clip Pose Evaluators (ozz-style procedural pose channels: tx, ty, sx, sy, rot) ===
  // All offsets are in CSS px / scale / deg; ty < 0 lifts the sprite UP off the ground.
  const CLIPS = {
    idle(t, arch) {
      if (arch === 'floater') {
        const hover = -7 + Math.sin(t * 2.8) * 3.5;
        return { tx: Math.sin(t * 1.4) * 2.2, ty: hover, sx: 1 + Math.sin(t * 2.8) * 0.03, sy: 1 - Math.sin(t * 2.8) * 0.03, rot: Math.sin(t * 1.4) * 4.5 };
      }
      const breath = Math.sin(t * 3.1);
      const tilt = Math.sin(t * 1.15) > 0.82 ? Math.sin(t * 6.5) * 4.5 : 0;
      return { tx: 0, ty: 0, sx: 1 - breath * 0.032, sy: 1 + breath * 0.038, rot: tilt };
    },

    walk(t, arch, dir) {
      if (arch === 'floater') {
        const hover = -9 + Math.sin(t * 5.2) * 3.2;
        return { tx: 0, ty: hover, sx: 1.03, sy: 0.97, rot: dir * 9.5 + Math.sin(t * 4) * 2.5 };
      }
      if (arch === 'hopper') {
        const cyc = (t * 3.6) % 1;
        if (cyc < 0.16) {
          // Anticipation crouch
          const p = cyc / 0.16;
          return { tx: 0, ty: 1.5 * p, sx: 1 + 0.16 * p, sy: 1 - 0.16 * p, rot: dir * 3 };
        }
        if (cyc < 0.82) {
          // Airborne arc
          const p = (cyc - 0.16) / 0.66;
          const arc = Math.sin(p * Math.PI);
          return { tx: 0, ty: -arc * 12.5, sx: 1 - arc * 0.10, sy: 1 + arc * 0.13, rot: dir * (7 - p * 12) };
        }
        // Landing squash
        const p = (cyc - 0.82) / 0.18;
        const sq = Math.sin(p * Math.PI);
        return { tx: 0, ty: 1.5 * sq, sx: 1 + 0.18 * sq, sy: 1 - 0.17 * sq, rot: 0 };
      }
      if (arch === 'heavy') {
        const w = Math.sin(t * 6.2);
        const step = Math.abs(w);
        return { tx: 0, ty: -step * 3.8, sx: 1 + (1 - step) * 0.08, sy: 1 - (1 - step) * 0.07, rot: w * 6.5 };
      }
      if (arch === 'swimmer') {
        const w = Math.sin(t * 8.4);
        const hop = Math.abs(w);
        return { tx: 0, ty: -hop * 5.8, sx: 1 + (1 - hop) * 0.09, sy: 1 - (1 - hop) * 0.08, rot: w * 5.5 + dir * 3.5 };
      }
      // Crisp standard trot
      const w = Math.sin(t * 9.6);
      const bob = Math.abs(w);
      return { tx: 0, ty: -bob * 6.8, sx: 1 - bob * 0.06, sy: 1 + bob * 0.07, rot: dir * 5.5 + w * 3.2 };
    },

    zoomies(t, arch, dir) {
      const cyc = Math.sin(t * 17);
      const hop = Math.abs(cyc);
      if (arch === 'floater') {
        return { tx: 0, ty: -12 + Math.sin(t * 11) * 3.5, sx: 1.14, sy: 0.90, rot: dir * 18 };
      }
      return { tx: 0, ty: -hop * 10.5, sx: 1.14 - hop * 0.08, sy: 0.89 + hop * 0.12, rot: dir * 14 + cyc * 4.5 };
    },

    sleep(t) {
      const slow = Math.sin(t * 1.65);
      return {
        tx: 0,
        ty: 3.5 + slow * 0.7,
        sx: 1.13 + slow * 0.045,
        sy: 0.81 - slow * 0.045,
        rot: -5 + slow * 1.6,
      };
    },

    jump_joy(t, arch, dir, meta) {
      const dur = meta?.duration || 1.05;
      const p = Math.min(1, t / dur);
      const flipSpin = Boolean(meta?.spin);
      if (p < 0.15) {
        const k = p / 0.15;
        return { tx: 0, ty: 2.5 * k, sx: 1 + 0.22 * k, sy: 1 - 0.22 * k, rot: 0 };
      }
      if (p < 0.80) {
        const k = (p - 0.15) / 0.65;
        const arc = Math.sin(k * Math.PI);
        const rot = flipSpin ? dir * k * 360 : Math.sin(k * Math.PI * 2) * 14;
        return { tx: 0, ty: -arc * 24, sx: 1 - arc * 0.14, sy: 1 + arc * 0.18, rot };
      }
      const k = (p - 0.80) / 0.20;
      const sq = Math.sin(k * Math.PI);
      return { tx: 0, ty: 2.5 * sq, sx: 1 + 0.24 * sq, sy: 1 - 0.22 * sq, rot: 0 };
    },

    startle(t) {
      const p = Math.min(1, t / 0.55);
      const arc = Math.sin(p * Math.PI);
      const shake = p < 0.4 ? Math.sin(t * 65) * 3.5 : 0;
      return { tx: shake, ty: -arc * 18, sx: 1 - arc * 0.16, sy: 1 + arc * 0.22, rot: Math.sin(p * Math.PI * 2) * 12 };
    },

    sniff_forage(t, arch, dir) {
      const sniff = Math.sin(t * 15);
      const dip = 0.5 + 0.5 * Math.sin(t * 3.2);
      return {
        tx: dir * (3 + dip * 2.5),
        ty: 2.2 + Math.abs(sniff) * 1.4,
        sx: 1.06 + sniff * 0.04,
        sy: 0.92 - sniff * 0.04,
        rot: dir * (13 + sniff * 5.5),
      };
    },

    chat_social(t, arch, dir, meta) {
      // Alternate turn-taking bounce so the two chatting Pokémon visibly "talk" to each other!
      const phaseOffset = meta?.speakerIdx ? Math.PI : 0;
      const wave = Math.sin(t * 6.5 + phaseOffset);
      const talk = wave > 0 ? wave : 0;
      return {
        tx: dir * talk * 2.5,
        ty: -talk * 8.5,
        sx: 1 - talk * 0.08,
        sy: 1 + talk * 0.11,
        rot: dir * talk * 7,
      };
    },

    pond_gaze(t, arch, dir) {
      const sway = Math.sin(t * 3.6);
      const splash = Math.max(0, Math.sin(t * 5.2));
      return {
        tx: dir * 2,
        ty: (arch === 'floater' ? -6 : 0) - splash * 5.5,
        sx: 1 - splash * 0.06,
        sy: 1 + splash * 0.08,
        rot: dir * (8 + sway * 5),
      };
    },

    crouch_alert(t) {
      const pulse = Math.sin(t * 22) * 0.05;
      return { tx: 0, ty: 3, sx: 1.18 + pulse, sy: 0.80 - pulse, rot: 0 };
    },

    pet_react(t, arch, dir) {
      const p = Math.min(1, t / 0.72);
      const bounce = Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p * 0.35);
      const wiggle = Math.sin(t * 28) * (1 - p) * 10;
      return {
        tx: 0,
        ty: -bounce * 15,
        sx: 1 + (1 - bounce) * 0.18 * (1 - p),
        sy: 1 - (1 - bounce) * 0.16 * (1 - p) + bounce * 0.12,
        rot: wiggle + dir * bounce * 5,
      };
    },
  };

  // === 4. Weighted Cross-Fade Pose Blender (ozz-animation inspired!) ===
  function createAnimator(pokemon) {
    return {
      arch: classifyArchetype(pokemon),
      clip: 'idle',
      clipTime: Math.random() * 4,
      clipMeta: null,
      prevClip: 'idle',
      prevTime: 0,
      prevMeta: null,
      blend: 1,
      blendDur: 0.22,
      // Spring-damper secondary overlay for instant squishy impulses (petting, landing, bumping!)
      spX: createSpring(0, 260, 20),
      spY: createSpring(0, 260, 18),
      spSx: createSpring(0, 280, 17),
      spSy: createSpring(0, 280, 17),
      spRot: createSpring(0, 220, 16),
      lastPose: { tx: 0, ty: 0, sx: 1, sy: 1, rot: 0 },
    };
  }

  function transitionClip(anim, nextClip, blendDur = 0.22, meta = null) {
    if (!CLIPS[nextClip]) nextClip = 'idle';
    if (anim.clip === nextClip && !meta?.forceRestart) {
      if (meta) anim.clipMeta = meta;
      return;
    }
    anim.prevClip = anim.clip;
    anim.prevTime = anim.clipTime;
    anim.prevMeta = anim.clipMeta;
    anim.clip = nextClip;
    anim.clipTime = 0;
    anim.clipMeta = meta;
    anim.blendDur = Math.max(0.04, blendDur);
    anim.blend = 0;
  }

  function squashImpulse(anim, amount = 0.24) {
    impulseSpring(anim.spSx, amount * 14);
    impulseSpring(anim.spSy, -amount * 14);
    impulseSpring(anim.spY, amount * 28);
  }

  function evaluateAnimator(anim, dt, facingDir = 1) {
    anim.clipTime += dt;
    anim.prevTime += dt;
    if (anim.blend < 1) {
      anim.blend = Math.min(1, anim.blend + dt / anim.blendDur);
    }

    const curFn = CLIPS[anim.clip] || CLIPS.idle;
    const cur = curFn(anim.clipTime, anim.arch, facingDir, anim.clipMeta);

    let pose = cur;
    if (anim.blend < 1) {
      const prevFn = CLIPS[anim.prevClip] || CLIPS.idle;
      const prev = prevFn(anim.prevTime, anim.arch, facingDir, anim.prevMeta);
      const w = smoothstep01(anim.blend);
      pose = {
        tx: prev.tx + (cur.tx - prev.tx) * w,
        ty: prev.ty + (cur.ty - prev.ty) * w,
        sx: prev.sx + (cur.sx - prev.sx) * w,
        sy: prev.sy + (cur.sy - prev.sy) * w,
        rot: prev.rot + (cur.rot - prev.rot) * w,
      };
    }

    // Add secondary spring-damper overlay
    const ox = stepSpring(anim.spX, dt);
    const oy = stepSpring(anim.spY, dt);
    const osx = stepSpring(anim.spSx, dt);
    const osy = stepSpring(anim.spSy, dt);
    const orot = stepSpring(anim.spRot, dt);

    const out = {
      tx: pose.tx + ox,
      ty: pose.ty + oy,
      sx: Math.max(0.65, Math.min(1.42, pose.sx + osx)),
      sy: Math.max(0.65, Math.min(1.42, pose.sy + osy)),
      rot: pose.rot + orot,
    };
    anim.lastPose = out;
    return out;
  }

  // === 4b. Authentic 16-Bit Pixel-Art Speech Bubbles (Pokémon HGSS / GBA Style — Zero System Emojis!) ===
  const BUBBLE_SHELL = (inner) => `<svg viewBox="0 0 22 20" width="24" height="22" shape-rendering="crispEdges" class="px-bubble-svg">
    <rect x="2" y="1" width="18" height="14" fill="#18202c"/>
    <rect x="1" y="2" width="20" height="12" fill="#18202c"/>
    <rect x="3" y="2" width="16" height="12" fill="#ffffff"/>
    <rect x="2" y="3" width="18" height="10" fill="#ffffff"/>
    <rect x="3" y="13" width="16" height="1" fill="#dbeafe"/>
    <rect x="9" y="15" width="4" height="2" fill="#18202c"/>
    <rect x="10" y="15" width="2" height="2" fill="#ffffff"/>
    <rect x="10" y="17" width="2" height="2" fill="#18202c"/>
    ${inner}
  </svg>`;

  const PIXEL_EMOTE_SVGS = {
    heart: BUBBLE_SHELL(`
      <rect x="7" y="4" width="3" height="2" fill="#ef4444"/><rect x="12" y="4" width="3" height="2" fill="#ef4444"/>
      <rect x="6" y="5" width="10" height="3" fill="#ef4444"/><rect x="7" y="8" width="8" height="2" fill="#dc2626"/>
      <rect x="9" y="10" width="4" height="1" fill="#dc2626"/><rect x="10" y="11" width="2" height="1" fill="#b91c1c"/>
      <rect x="7" y="5" width="2" height="1" fill="#fecaca"/>
    `),
    note: BUBBLE_SHELL(`
      <rect x="9" y="4" width="7" height="2" fill="#2563eb"/>
      <rect x="9" y="5" width="2" height="5" fill="#2563eb"/><rect x="14" y="5" width="2" height="4" fill="#2563eb"/>
      <rect x="7" y="9" width="3" height="3" fill="#1d4ed8"/><rect x="12" y="8" width="3" height="3" fill="#1d4ed8"/>
      <rect x="8" y="9" width="1" height="1" fill="#93c5fd"/><rect x="13" y="8" width="1" height="1" fill="#93c5fd"/>
    `),
    sleep: BUBBLE_SHELL(`
      <rect x="6" y="5" width="5" height="1" fill="#0284c7"/><rect x="9" y="6" width="2" height="1" fill="#0284c7"/>
      <rect x="8" y="7" width="2" height="1" fill="#0284c7"/><rect x="7" y="8" width="2" height="1" fill="#0284c7"/>
      <rect x="6" y="9" width="5" height="1" fill="#0284c7"/>
      <rect x="12" y="7" width="4" height="1" fill="#38bdf8"/><rect x="14" y="8" width="2" height="1" fill="#38bdf8"/>
      <rect x="13" y="9" width="2" height="1" fill="#38bdf8"/><rect x="12" y="10" width="4" height="1" fill="#38bdf8"/>
    `),
    alert: BUBBLE_SHELL(`
      <rect x="10" y="4" width="2" height="5" fill="#dc2626"/>
      <rect x="10" y="10" width="2" height="2" fill="#dc2626"/>
      <rect x="10" y="4" width="1" height="2" fill="#fca5a5"/>
    `),
    happy: BUBBLE_SHELL(`
      <rect x="6" y="7" width="2" height="1" fill="#18202c"/><rect x="7" y="6" width="2" height="1" fill="#18202c"/><rect x="8" y="7" width="2" height="1" fill="#18202c"/>
      <rect x="12" y="7" width="2" height="1" fill="#18202c"/><rect x="13" y="6" width="2" height="1" fill="#18202c"/><rect x="14" y="7" width="2" height="1" fill="#18202c"/>
      <rect x="6" y="9" width="2" height="1" fill="#fb7185"/><rect x="14" y="9" width="2" height="1" fill="#fb7185"/>
      <rect x="9" y="9" width="4" height="1" fill="#f59e0b"/><rect x="10" y="10" width="2" height="1" fill="#f59e0b"/>
    `),
    water: BUBBLE_SHELL(`
      <rect x="10" y="4" width="2" height="2" fill="#0ea5e9"/>
      <rect x="9" y="6" width="4" height="2" fill="#38bdf8"/>
      <rect x="8" y="8" width="6" height="3" fill="#0284c7"/>
      <rect x="9" y="11" width="4" height="1" fill="#0369a1"/>
      <rect x="9" y="7" width="1" height="2" fill="#e0f2fe"/>
    `),
    sparkle: BUBBLE_SHELL(`
      <rect x="10" y="4" width="2" height="8" fill="#f59e0b"/>
      <rect x="7" y="7" width="8" height="2" fill="#f59e0b"/>
      <rect x="9" y="6" width="4" height="4" fill="#fde047"/>
      <rect x="10" y="7" width="2" height="2" fill="#ffffff"/>
    `),
    leaf: BUBBLE_SHELL(`
      <rect x="11" y="4" width="4" height="2" fill="#22c55e"/><rect x="9" y="5" width="5" height="3" fill="#16a34a"/>
      <rect x="8" y="7" width="4" height="3" fill="#15803d"/><rect x="7" y="10" width="2" height="2" fill="#166534"/>
      <rect x="11" y="5" width="2" height="1" fill="#86efac"/>
    `),
    dash: BUBBLE_SHELL(`
      <rect x="7" y="5" width="8" height="1" fill="#64748b"/>
      <rect x="5" y="8" width="11" height="2" fill="#0ea5e9"/>
      <rect x="8" y="11" width="7" height="1" fill="#64748b"/>
    `),
  };

  function renderEmoteHtml(kind) {
    if (!kind) return '';
    return PIXEL_EMOTE_SVGS[kind] || PIXEL_EMOTE_SVGS.sparkle;
  }

  // === 5. Lightweight 60fps Pixel-Art Canvas Particle Layer (Zero System Emojis!) ===
  function drawPixelHeart(ctx, x, y, s) {
    const px = Math.round(x);
    const py = Math.round(y);
    const p = Math.max(1.5, s * 0.22);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(px - 2 * p, py - 2 * p, 2 * p, 2 * p);
    ctx.fillRect(px + p, py - 2 * p, 2 * p, 2 * p);
    ctx.fillRect(px - 3 * p, py - p, 7 * p, 2 * p);
    ctx.fillRect(px - 2 * p, py + p, 5 * p, p);
    ctx.fillRect(px - p, py + 2 * p, 3 * p, p);
    ctx.fillRect(px, py + 3 * p, p, p);
    ctx.fillStyle = '#fecaca';
    ctx.fillRect(px - 2 * p, py - p, p, p);
  }

  function drawPixelStar(ctx, x, y, s, color = '#fde047') {
    const px = Math.round(x);
    const py = Math.round(y);
    const p = Math.max(1.5, s * 0.22);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(px - p * 0.5, py - 3 * p, p, 6 * p);
    ctx.fillRect(px - 3 * p, py - p * 0.5, 6 * p, p);
    ctx.fillStyle = color;
    ctx.fillRect(px - p, py - p, 2 * p, 2 * p);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px - p * 0.5, py - p * 0.5, p, p);
  }

  function drawPixelBerry(ctx, x, y, s) {
    const px = Math.round(x);
    const py = Math.round(y);
    const p = Math.max(1.5, s * 0.24);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(px - p, py - 3 * p, 3 * p, p);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(px - 2 * p, py - 2 * p, 5 * p, 3 * p);
    ctx.fillRect(px - p, py + p, 3 * p, 2 * p);
    ctx.fillStyle = '#fecaca';
    ctx.fillRect(px - p, py - p, p, p);
  }

  function drawPixelZ(ctx, x, y, s) {
    const px = Math.round(x);
    const py = Math.round(y);
    const p = Math.max(1.6, s * 0.2);
    // Dark outline
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(px - 2.5 * p - 1, py - 2.5 * p - 1, 5 * p + 2, p + 2);
    ctx.fillRect(px - 2.5 * p - 1, py + 1.5 * p - 1, 5 * p + 2, p + 2);
    ctx.fillRect(px - 1.5 * p - 1, py - 1.5 * p - 1, 3 * p + 2, 3 * p + 2);
    // Crisp cyan Z bars
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(px - 2.5 * p, py - 2.5 * p, 5 * p, p);
    ctx.fillRect(px + 0.5 * p, py - 1.5 * p, p, p);
    ctx.fillRect(px - 0.5 * p, py - 0.5 * p, p, p);
    ctx.fillRect(px - 1.5 * p, py + 0.5 * p, p, p);
    ctx.fillRect(px - 2.5 * p, py + 1.5 * p, 5 * p, p);
  }

  function createPastureFx() {
    const list = [];

    function spawn(type, x, y, opts = {}) {
      if (list.length > 90) list.shift();
      list.push({
        type,
        x,
        y,
        vx: opts.vx ?? (Math.random() - 0.5) * 18,
        vy: opts.vy ?? -22 - Math.random() * 14,
        life: 1,
        maxLife: opts.dur || 0.9,
        size: opts.size || 6,
        color: opts.color || '#ffffff',
        kind: opts.kind || 'star',
        phase: Math.random() * Math.PI * 2,
      });
    }

    function burstDust(x, y, count = 3) {
      for (let i = 0; i < count; i++) {
        spawn('dust', x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 4, {
          vx: (Math.random() - 0.5) * 28,
          vy: -10 - Math.random() * 16,
          dur: 0.45 + Math.random() * 0.2,
          size: 3.2 + Math.random() * 2.5,
          color: 'rgba(255, 252, 232, 0.8)',
        });
      }
    }

    function burstHearts(x, y, count = 4) {
      for (let i = 0; i < count; i++) {
        spawn('pixel', x + (Math.random() - 0.5) * 24, y - 16 - Math.random() * 10, {
          vx: (Math.random() - 0.5) * 26,
          vy: -30 - Math.random() * 16,
          dur: 0.9 + Math.random() * 0.25,
          size: 8 + Math.random() * 3,
          kind: i % 2 === 0 ? 'heart' : 'star',
        });
      }
    }

    function burstWater(x, y, count = 4) {
      for (let i = 0; i < count; i++) {
        spawn('drop', x + (Math.random() - 0.5) * 14, y - 4, {
          vx: 14 + Math.random() * 22,
          vy: -32 - Math.random() * 20,
          dur: 0.52 + Math.random() * 0.2,
          size: 2.5 + Math.random() * 1.5,
          color: i % 2 ? '#38bdf8' : '#e0f2fe',
        });
      }
    }

    function spawnZzz(x, y) {
      spawn('zzz', x + 12, y - 22, {
        vx: 8,
        vy: -16,
        dur: 1.5,
        size: 9,
      });
    }

    function spawnRing(x, y, color = '#fef08a') {
      spawn('ring', x, y, { vx: 0, vy: 0, dur: 0.65, size: 6, color });
    }

    function stepAndDraw(ctx, cw, ch, dt) {
      ctx.clearRect(0, 0, cw, ch);
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.life -= dt / p.maxLife;
        if (p.life <= 0) { list.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.type === 'drop') p.vy += 120 * dt;
        if (p.type === 'zzz') p.x += Math.sin(p.life * 8 + p.phase) * 12 * dt;

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.35));
        if (p.type === 'dust') {
          const r = Math.round(p.size * (1.2 - p.life * 0.35));
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x - r), Math.round(p.y - r), r * 2, r * 2);
        } else if (p.type === 'drop') {
          const r = Math.max(2, Math.round(p.size));
          ctx.fillStyle = '#0369a1';
          ctx.fillRect(Math.round(p.x - r), Math.round(p.y - r), r * 2, r * 2);
          ctx.fillStyle = p.color;
          ctx.fillRect(Math.round(p.x - r + 1), Math.round(p.y - r + 1), Math.max(1, r * 2 - 2), Math.max(1, r * 2 - 2));
        } else if (p.type === 'ring') {
          const r = p.size + (1 - p.life) * 34;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2.5 * p.life;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, r, r * 0.45, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === 'zzz') {
          const sc = 0.72 + (1 - p.life) * 0.6;
          drawPixelZ(ctx, p.x, p.y, p.size * sc);
        } else if (p.type === 'pixel') {
          if (p.kind === 'heart') drawPixelHeart(ctx, p.x, p.y, p.size);
          else if (p.kind === 'berry') drawPixelBerry(ctx, p.x, p.y, p.size);
          else drawPixelStar(ctx, p.x, p.y, p.size, p.color || '#fde047');
        }
        ctx.restore();
      }
    }

    return { list, spawn, burstDust, burstHearts, burstWater, spawnZzz, spawnRing, stepAndDraw };
  }

  const api = {
    CLIPS,
    PIXEL_EMOTE_SVGS,
    renderEmoteHtml,
    classifyArchetype,
    createAnimator,
    transitionClip,
    squashImpulse,
    evaluateAnimator,
    createPastureFx,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.RanchSpriteAnim = api;
})(typeof window !== 'undefined' ? window : globalThis);
