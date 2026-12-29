// Shared Zero-Dependency Interactive Animation Stage for PokéRanch (Web UI & MCP App)
// Supports: Battle + 18-Type Signature Skill VFX, Poké Ball Throw/Absorb/Shake/Starburst,
// Razz Berry Heart Toss, Evolution White-Glow Morph, and Egg Wobble/Crack Hatch!
(function (global) {
  let activeCleanup = null;
  let sfxEnabled = true;
  try { sfxEnabled = localStorage.getItem('pokeranch_sfx') !== '0'; } catch {}
  let audioCtx = null;

  // Zero-dependency Retro Pokémon Chiptune SFX Engine (Web Audio API)
  const Sfx = {
    ctx() {
      if (!sfxEnabled) return null;
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    },
    tone(freq, dur = 0.08, type = 'square', vol = 0.06, delay = 0, freqEnd = null) {
      const ctx = this.ctx();
      if (!ctx) return;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.01);
    },
    blip() { this.tone(880, 0.045, 'square', 0.045, 0, 1180); },
    back() { this.tone(540, 0.05, 'square', 0.04, 0, 380); },
    launch() { this.tone(420, 0.14, 'sawtooth', 0.045, 0, 960); },
    hit(eff = 1, crit = false) {
      if (eff >= 2) {
        this.tone(240, 0.09, 'sawtooth', 0.075, 0, 110);
        this.tone(620, 0.14, 'square', 0.065, 0.06, 180);
      } else if (eff < 1) {
        this.tone(170, 0.11, 'triangle', 0.06, 0, 110);
      } else {
        this.tone(220, 0.11, 'square', 0.06, 0, 95);
      }
      if (crit) { this.tone(1046, 0.08, 'square', 0.055, 0.1); this.tone(1568, 0.14, 'square', 0.055, 0.17); }
    },
    ballThrow() { this.tone(320, 0.18, 'sine', 0.05, 0, 940); },
    wobble() { this.tone(440, 0.06, 'triangle', 0.055, 0, 560); },
    gotcha() {
      // Classic ascending Pokémon catch fanfare!
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, i === 3 ? 0.34 : 0.11, 'square', 0.055, i * 0.11));
    },
    victory() {
      [587.33, 739.99, 880, 1174.66].forEach((f, i) => this.tone(f, i === 3 ? 0.32 : 0.1, 'square', 0.05, i * 0.1));
    },
    faint() { this.tone(360, 0.32, 'sawtooth', 0.05, 0, 95); },
    breakout() { this.tone(320, 0.14, 'sawtooth', 0.055, 0, 580); },
    heal() {
      // Classic Nurse Joy 5-note Pokémon Center healing jingle!
      const notes = [[659.25, 0, 0.11], [659.25, 0.14, 0.11], [659.25, 0.28, 0.11], [587.33, 0.42, 0.11], [783.99, 0.56, 0.32]];
      notes.forEach(([f, d, dur]) => this.tone(f, dur, 'triangle', 0.07, d));
    },
    itemFound() {
      // Classic upbeat Pokémon item-found 4-note fanfare (Da-da-da-DAAA!)
      const notes = [[523.25, 0, 0.09], [659.25, 0.10, 0.09], [783.99, 0.20, 0.09], [1046.5, 0.31, 0.34]];
      notes.forEach(([f, d, dur]) => this.tone(f, dur, 'square', 0.058, d));
    },
    rustle() {
      // Crisp tall-grass footstep rustle!
      this.tone(240, 0.055, 'triangle', 0.05, 0, 140);
      this.tone(360, 0.045, 'sawtooth', 0.025, 0.03, 180);
    },
    alert() {
      // Iconic Pokémon "!" exclamation chime!
      this.tone(987.77, 0.06, 'square', 0.06, 0);
      this.tone(1318.51, 0.15, 'square', 0.065, 0.06);
    },
    encounter() {
      // Classic rapid wild-Pokémon battle transition arpeggio!
      const seq = [330, 392, 440, 494, 587.33, 659.25, 784, 880, 784, 987.77];
      seq.forEach((f, i) => this.tone(f, 0.065, 'square', 0.048, i * 0.055));
    },
    shiny() {
      // Iconic shimmering high-register Pokémon Shiny sparkle chime!
      const notes = [
        [1318.51, 0.00, 0.12, 'triangle', 0.065],
        [1760.00, 0.06, 0.14, 'sine', 0.07],
        [2093.00, 0.13, 0.16, 'triangle', 0.065],
        [2637.02, 0.21, 0.22, 'sine', 0.075],
        [3135.96, 0.30, 0.18, 'triangle', 0.06],
        [2637.02, 0.40, 0.15, 'sine', 0.055],
        [3520.00, 0.49, 0.38, 'sine', 0.075],
        [1760.00, 0.49, 0.35, 'triangle', 0.04],
      ];
      notes.forEach(([f, d, dur, t, v]) => this.tone(f, dur, t, v, d));
    },
    evolveBgm() {
      // Classic GBA/NDS Pokémon Evolution Chiptune Theme (2-voice pulsing buildup + triumphant fanfare!)
      // Returns a stop() function so skipping/closing stops audio cleanly.
      if (this.muted) return () => {};
      const ctx = this.ctx();
      if (!ctx) return () => {};
      const oscs = [];
      const now = ctx.currentTime;
      const playNote = (freq, startSec, durSec, type = 'square', vol = 0.055, endFreq = null) => {
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, now + startSec);
          if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + startSec + durSec);
          gain.gain.setValueAtTime(0.0001, now + startSec);
          gain.gain.linearRampToValueAtTime(vol, now + startSec + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + startSec + durSec);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + startSec);
          osc.stop(now + startSec + durSec + 0.02);
          oscs.push(osc);
        } catch {}
      };

      // Phase 1 (0.00s - 2.15s): Classic pulsing evolution buildup (accelerating heartbeat + rising arpeggio)
      const buildupLead = [
        // Bar 1 (steady pulse: C5 - G4 - C5 - G4)
        [523.25, 0.00, 0.16], [392.00, 0.20, 0.16], [523.25, 0.40, 0.16], [392.00, 0.60, 0.16],
        // Bar 2 (step up & tighten: D5 - A4 - D5 - A4 - E5 - B4)
        [587.33, 0.80, 0.13], [440.00, 0.95, 0.13], [587.33, 1.10, 0.13], [440.00, 1.25, 0.13],
        // Bar 3 (accelerating morph climax shimmer!)
        [659.25, 1.40, 0.10], [523.25, 1.50, 0.10], [659.25, 1.60, 0.10], [783.99, 1.70, 0.10],
        [880.00, 1.80, 0.09], [987.77, 1.89, 0.09], [1046.50, 1.98, 0.14],
      ];
      buildupLead.forEach(([f, s, d]) => playNote(f, s, d, 'square', 0.048));

      // Warm bass pulse underneath buildup
      const buildupBass = [
        [196.00, 0.00, 0.36], [196.00, 0.40, 0.36],
        [220.00, 0.80, 0.28], [220.00, 1.10, 0.28],
        [246.94, 1.40, 0.28], [261.63, 1.70, 0.38],
      ];
      buildupBass.forEach(([f, s, d]) => playNote(f, s, d, 'triangle', 0.065));

      // White-flash whoosh into reveal (2.06s - 2.24s)
      playNote(523.25, 2.06, 0.18, 'sine', 0.055, 1567.98);

      // Phase 2 (2.25s - 3.75s): Triumphant Evolution Complete Fanfare! (Da-da-da-DAAA-da-DAAAAA!)
      const fanfareLead = [
        [523.25, 2.25, 0.11], // C5
        [523.25, 2.38, 0.11], // C5
        [523.25, 2.51, 0.11], // C5
        [659.25, 2.64, 0.24], // E5
        [587.33, 2.90, 0.13], // D5
        [659.25, 3.05, 0.13], // E5
        [783.99, 3.20, 0.16], // G5
        [1046.50, 3.38, 0.62], // C6 triumphant sustain!
      ];
      fanfareLead.forEach(([f, s, d]) => playNote(f, s, d, 'square', 0.062));

      // Rich harmony chord on fanfare climax
      const fanfareHarmony = [
        [329.63, 2.64, 0.24], [392.00, 3.20, 0.16],
        [523.25, 3.38, 0.60], [659.25, 3.38, 0.60], [783.99, 3.38, 0.60],
      ];
      fanfareHarmony.forEach(([f, s, d]) => playNote(f, s, d, 'triangle', 0.055));

      return () => {
        for (const o of oscs) {
          try { o.stop(); } catch {}
        }
      };
    },
    hatchFanfare() {
      // Cheerful egg wobble taps + baby hatch fanfare
      const taps = [[330, 0.05, 0.08], [370, 0.35, 0.08], [415, 0.65, 0.08], [494, 0.90, 0.10]];
      taps.forEach(([f, d, dur]) => this.tone(f, dur, 'triangle', 0.055, d));
      const fanfare = [[523.25, 1.18, 0.10], [659.25, 1.30, 0.10], [783.99, 1.42, 0.12], [1046.5, 1.56, 0.42]];
      fanfare.forEach(([f, d, dur]) => this.tone(f, dur, 'square', 0.058, d));
    },
    bgmAudio: null,
    bgmZoneId: null,
    mapAudioCache: {},
    blobUrlCache: {},
    blobWarming: {},
    bgmUnlockBound: false,
    bgmEnabled: (() => {
      try { return typeof localStorage === 'undefined' || localStorage.getItem('pokeRanchBgm') !== 'off'; } catch { return true; }
    })(),
    bgmBaseVol: 0.24,
    bgmDucked: false,
    bgmTracks: {
      viridian_forest: {
        file: 'bgm-pallet-town.mp3?v=3',
        remote: 'https://cdn.jsdelivr.net/gh/zbliu98/poke-ranch@main/assets/bgm-pallet-town.mp3?v=3',
      },
      cerulean_cave: {
        file: 'bgm-cerulean.mp3?v=3',
        remote: 'https://cdn.jsdelivr.net/gh/zbliu98/poke-ranch@main/assets/bgm-cerulean.mp3?v=3',
      },
      victory_road: {
        file: 'bgm-victory.mp3?v=3',
        remote: 'https://cdn.jsdelivr.net/gh/zbliu98/poke-ranch@main/assets/bgm-victory.mp3?v=3',
      },
      paldea_crater: {
        file: 'bgm-paldea.mp3?v=3',
        remote: 'https://cdn.jsdelivr.net/gh/zbliu98/poke-ranch@main/assets/bgm-paldea.mp3?v=3',
      },
    },
    warmAudioBlob(cacheKey, localUrl, remoteUrl, onReady) {
      if (typeof fetch !== 'function' || typeof URL === 'undefined' || !URL.createObjectURL) return;
      if (this.blobUrlCache[cacheKey]) {
        if (onReady) onReady(this.blobUrlCache[cacheKey]);
        return;
      }
      if (this.blobWarming[cacheKey]) return;
      this.blobWarming[cacheKey] = true;
      fetch(localUrl)
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('local failed'))))
        .catch(() => (remoteUrl ? fetch(remoteUrl).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('remote failed')))) : Promise.reject()))
        .then((blob) => {
          const bUrl = URL.createObjectURL(blob);
          this.blobUrlCache[cacheKey] = bUrl;
          if (onReady) onReady(bUrl);
        })
        .catch(() => {})
        .finally(() => { this.blobWarming[cacheKey] = false; });
    },
    attachLoopGuard(audio, isActiveFn) {
      if (!audio || audio._pokeLoopBound) return;
      audio._pokeLoopBound = true;
      audio.loop = true;
      const restart = () => {
        if (!this.bgmEnabled || this.muted || !isActiveFn()) return;
        try { audio.currentTime = 0; } catch {}
        audio.play().catch(() => {});
      };
      audio.addEventListener('ended', restart);
      audio.addEventListener('timeupdate', () => {
        if (!isActiveFn() || audio.paused) return;
        if (Number.isFinite(audio.duration) && audio.duration > 2 && audio.currentTime >= audio.duration - 0.12) {
          try { audio.currentTime = 0; } catch {}
        }
      });
    },
    getOrCreateMapAudio(zoneId, assetBase = '/assets') {
      if (typeof Audio === 'undefined') return null;
      const key = this.bgmTracks[zoneId] ? zoneId : 'viridian_forest';
      if (this.mapAudioCache[key]) return this.mapAudioCache[key];
      const tr = this.bgmTracks[key];
      const localUrl = `${assetBase || '/assets'}/${tr.file}`;
      const blobKey = `map:${key}`;
      const audio = new Audio(this.blobUrlCache[blobKey] || localUrl);
      audio.loop = true;
      audio.preload = 'auto';
      this.attachLoopGuard(audio, () => this.bgmAudio === audio && !this.battleAudio);
      audio.addEventListener('error', () => {
        if (audio.src !== tr.remote) {
          audio.src = tr.remote;
          audio.loop = true;
          if (this.bgmAudio === audio && this.bgmEnabled && !this.muted && !this.battleAudio) {
            audio.play().catch(() => {});
          }
        }
      });
      this.mapAudioCache[key] = audio;
      this.warmAudioBlob(blobKey, localUrl, tr.remote, (bUrl) => {
        if (audio.paused && audio.src !== bUrl) {
          audio.src = bUrl;
          audio.loop = true;
          try { audio.load(); } catch {}
        }
      });
      return audio;
    },
    preloadZoneBgms(assetBase = '/assets') {
      if (typeof Audio === 'undefined') return;
      const base = assetBase || '/assets';
      // Stagger pre-warming into RAM Blob URLs so UI stays 60fps while all BGMs become 0ms instant!
      const mapKeys = Object.keys(this.bgmTracks);
      const battleKeys = ['wild', 'trainer', 'gym', 'legendary', 'champion'];
      mapKeys.forEach((zId, idx) => {
        setTimeout(() => this.getOrCreateMapAudio(zId, base), 150 + idx * 250);
      });
      battleKeys.forEach((bId, idx) => {
        setTimeout(() => {
          const tr = this.battleBgmTracks[bId];
          if (!tr) return;
          const localUrl = `${base}/${tr.file}`;
          const blobKey = `battle:${bId}`;
          this.warmAudioBlob(blobKey, localUrl, tr.remote, (bUrl) => {
            if (!this.battleAudioCache[bId]) {
              const a = new Audio(bUrl);
              a.loop = true;
              a.preload = 'auto';
              this.attachLoopGuard(a, () => this.battleAudio === a);
              this.battleAudioCache[bId] = a;
            } else if (this.battleAudioCache[bId].paused && this.battleAudioCache[bId].src !== bUrl) {
              this.battleAudioCache[bId].src = bUrl;
              this.battleAudioCache[bId].loop = true;
              try { this.battleAudioCache[bId].load(); } catch {}
            }
          });
        }, 500 + idx * 350);
      });
    },
    bindBgmUnlock(assetBase = '/assets') {
      if (this.bgmUnlockBound || typeof window === 'undefined') return;
      this.bgmUnlockBound = true;
      const unlock = () => {
        if (!this.bgmEnabled || this.muted || this.battleAudio) return;
        const a = this.bgmAudio || this.getOrCreateMapAudio(this.bgmZoneId || 'viridian_forest', assetBase);
        if (a && a.paused) {
          a.volume = this.bgmDucked ? 0.04 : this.bgmBaseVol;
          a.play().catch(() => {});
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    },
    battleAudio: null,
    battleAudioKind: null,
    battleAudioCache: {},
    battleBgmTracks: {
      wild: {
        file: 'bgm-battle-wild.mp3?v=3',
        remote: 'https://cdn.jsdelivr.net/gh/zbliu98/poke-ranch@main/assets/bgm-battle-wild.mp3?v=3',
      },
      trainer: {
        file: 'bgm-battle-trainer.mp3?v=3',
        remote: 'https://cdn.jsdelivr.net/gh/zbliu98/poke-ranch@main/assets/bgm-battle-trainer.mp3?v=3',
      },
      gym: {
        file: 'bgm-battle-gym.mp3?v=3',
        remote: 'https://cdn.jsdelivr.net/gh/zbliu98/poke-ranch@main/assets/bgm-battle-gym.mp3?v=3',
      },
      legendary: {
        file: 'bgm-battle-legendary.mp3?v=3',
        remote: 'https://cdn.jsdelivr.net/gh/zbliu98/poke-ranch@main/assets/bgm-battle-legendary.mp3?v=3',
      },
      champion: {
        file: 'bgm-battle-champion.mp3?v=3',
        remote: 'https://cdn.jsdelivr.net/gh/zbliu98/poke-ranch@main/assets/bgm-battle-champion.mp3?v=3',
      },
    },
    pickBattleBgmKind(wild, wildSp, zoneId) {
      if (wild?.isTrainer) {
        const teamCnt = wild.trainerTeamTotal || (Array.isArray(wild.trainerParty) ? wild.trainerParty.length : 1);
        if (teamCnt >= 4) return 'champion';
        if (wild.trainer?.variant === 'ace' || zoneId === 'victory_road' || zoneId === 'paldea_crater') return 'gym';
        return 'trainer';
      }
      if (wildSp?.rarity === 'legendary') return 'legendary';
      if (wild?.shiny) return 'champion';
      return 'wild';
    },
    startBattleBgm(kind = 'wild', assetBase = '/assets') {
      if (typeof Audio === 'undefined') return;
      if (this.bgmAudio && !this.bgmAudio.paused) {
        try { this.bgmAudio.pause(); } catch {}
      }
      if (!this.bgmEnabled || this.muted) {
        this.stopBattleBgm(false);
        return;
      }
      // If same battle track is already playing (e.g. seamless handoff from wipe -> battle), keep playing!
      if (this.battleAudio && this.battleAudioKind === kind && !this.battleAudio.paused) {
        return;
      }
      this.stopBattleBgm(false);
      const tr = this.battleBgmTracks[kind] || this.battleBgmTracks.wild;
      const localUrl = `${assetBase || '/assets'}/${tr.file}`;
      const blobKey = `battle:${kind}`;
      let audio = this.battleAudioCache[kind];
      if (!audio) {
        audio = new Audio(this.blobUrlCache[blobKey] || localUrl);
        audio.loop = true;
        audio.preload = 'auto';
        this.attachLoopGuard(audio, () => this.battleAudio === audio);
        audio.addEventListener('error', () => {
          if (audio.src !== tr.remote) {
            audio.src = tr.remote;
            audio.loop = true;
            if (this.battleAudio === audio && this.bgmEnabled && !this.muted) audio.play().catch(() => {});
          }
        });
        this.battleAudioCache[kind] = audio;
      } else if (this.blobUrlCache[blobKey] && audio.paused && audio.src !== this.blobUrlCache[blobKey]) {
        audio.src = this.blobUrlCache[blobKey];
        audio.loop = true;
      }
      this.attachLoopGuard(audio, () => this.battleAudio === audio);
      audio.loop = true;
      audio.volume = 0.25;
      try { audio.currentTime = 0; } catch {}
      this.battleAudio = audio;
      this.battleAudioKind = kind;
      audio.play().catch(() => {});
    },
    stopBattleBgm(resumeMapBgm = true, assetBase = '/assets') {
      if (this.battleAudio) {
        try { this.battleAudio.pause(); this.battleAudio.currentTime = 0; } catch {}
        this.battleAudio = null;
        this.battleAudioKind = null;
      }
      if (resumeMapBgm && this.bgmEnabled && !this.muted) {
        this.startBgm(assetBase, this.bgmZoneId || 'viridian_forest');
      }
    },
    playEvolveTrack(assetBase = '/assets') {
      if (this.muted) return () => {};
      if (typeof Audio === 'undefined') return this.evolveBgm();
      const localUrl = `${assetBase || '/assets'}/bgm-evolve.mp3?v=3`;
      const remoteUrl = 'https://cdn.jsdelivr.net/gh/zbliu98/poke-ranch@main/assets/bgm-evolve.mp3?v=3';
      let stopped = false;
      let fallbackStop = null;
      const audio = new Audio(localUrl);
      audio.volume = 0.34;
      audio.addEventListener('error', () => {
        if (stopped) return;
        if (audio.src !== remoteUrl) {
          audio.src = remoteUrl;
          audio.play().catch(() => { if (!stopped) fallbackStop = this.evolveBgm(); });
        } else {
          fallbackStop = this.evolveBgm();
        }
      });
      audio.play().catch(() => { if (!stopped) fallbackStop = this.evolveBgm(); });
      return () => {
        stopped = true;
        try { audio.pause(); audio.currentTime = 0; } catch {}
        if (fallbackStop) try { fallbackStop(); } catch {}
      };
    },
    startBgm(assetBase = '/assets', zoneId = null) {
      if (typeof Audio === 'undefined') return;
      this.bindBgmUnlock(assetBase);
      const targetZone = (zoneId && this.bgmTracks[zoneId]) ? zoneId : (this.bgmZoneId || 'viridian_forest');
      const zoneChanged = this.bgmZoneId !== targetZone;
      this.bgmZoneId = targetZone;
      if (!this.bgmEnabled || this.muted) {
        if (this.bgmAudio) this.bgmAudio.pause();
        return;
      }
      if (this.battleAudio) return;
      const audio = this.getOrCreateMapAudio(targetZone, assetBase);
      if (!audio) return;
      this.attachLoopGuard(audio, () => this.bgmAudio === audio && !this.battleAudio);
      audio.loop = true;
      if (this.bgmAudio && this.bgmAudio !== audio) {
        try { this.bgmAudio.pause(); } catch {}
      }
      this.bgmAudio = audio;
      audio.volume = this.bgmDucked ? 0.04 : this.bgmBaseVol;
      if (zoneChanged) {
        try { audio.currentTime = 0; } catch {}
      }
      if (audio.paused) audio.play().catch(() => {});
    },
    duckBgm(on, level = 0.03) {
      this.bgmDucked = Boolean(on);
      if (this.bgmAudio) {
        this.bgmAudio.volume = on ? level : this.bgmBaseVol;
      }
    },
    toggleBgm(assetBase = '/assets', zoneId = null) {
      this.bgmEnabled = !this.bgmEnabled;
      try { if (typeof localStorage !== 'undefined') localStorage.setItem('pokeRanchBgm', this.bgmEnabled ? 'on' : 'off'); } catch {}
      if (this.bgmEnabled && !this.muted) {
        this.startBgm(assetBase, zoneId || this.bgmZoneId || 'viridian_forest');
      } else if (this.bgmAudio) {
        this.bgmAudio.pause();
      }
      return this.bgmEnabled;
    },
  };

  function statusPillHtml(st, isZh) {
    if (!st) return '';
    const map = {
      BRN: [isZh ? '灼伤' : 'BRN', '#ea580c'],
      PAR: [isZh ? '麻痹' : 'PAR', '#ca8a04'],
      PSN: [isZh ? '中毒' : 'PSN', '#9333ea'],
      TOX: [isZh ? '剧毒' : 'TOX', '#7e22ce'],
      SLP: [isZh ? '睡眠' : 'SLP', '#6366f1'],
      FRZ: [isZh ? '冰冻' : 'FRZ', '#0284c7'],
    };
    const info = map[st];
    if (!info) return '';
    return `<span class="pk-status-pill" style="background:${info[1]}">${info[0]}</span>`;
  }

  function statusLabel(st, isZh) {
    const map = {
      BRN: isZh ? '灼伤' : 'Burned',
      PAR: isZh ? '麻痹' : 'Paralyzed',
      PSN: isZh ? '中毒' : 'Poisoned',
      TOX: isZh ? '剧毒' : 'Badly Poisoned',
      SLP: isZh ? '睡眠' : 'Asleep',
      FRZ: isZh ? '冰冻' : 'Frozen',
    };
    return map[st] || st || '';
  }

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function findSpecies(catalog, id) {
    return (catalog?.species || []).find((s) => s.id === id) || null;
  }

  const FALLBACK_POKEBALL_DATA_URI =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">' +
      '<circle cx="32" cy="32" r="26" fill="#f8fafc" stroke="#1e293b" stroke-width="4"/>' +
      '<path d="M6 32a26 26 0 0 1 52 0z" fill="#ef4444" stroke="#1e293b" stroke-width="3"/>' +
      '<line x1="6" y1="32" x2="58" y2="32" stroke="#1e293b" stroke-width="5"/>' +
      '<circle cx="32" cy="32" r="9" fill="#ffffff" stroke="#1e293b" stroke-width="4"/>' +
      '<circle cx="32" cy="32" r="4" fill="#cbd5e1"/>' +
      '</svg>'
    );

  function dedupeUrls(urls) {
    const out = [];
    for (const u of urls) {
      if (u && typeof u === 'string' && !out.includes(u)) out.push(u);
    }
    return out;
  }

  function hasLocalSpriteApi() {
    try {
      return typeof window !== 'undefined'
        && /^https?:$/i.test(window.location?.protocol || '')
        && !window.__MCP_SANDBOX__;
    } catch {
      return false;
    }
  }

  function frontSpriteChain(sp, shiny) {
    if (!sp) return [];
    const localGif = hasLocalSpriteApi() ? `/api/sprite/${shiny ? 'front-shiny' : 'front'}/${sp.id}.gif` : null;
    const localArt = hasLocalSpriteApi() ? `/api/sprite/${shiny ? 'art-shiny' : 'art'}/${sp.id}.png` : null;
    const cdnPx = sp.id ? `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${shiny ? 'shiny/' : ''}${sp.id}.png` : null;
    return dedupeUrls(
      shiny
        ? [localGif, sp.cdnGifShiny, sp.showdownGifShiny, sp.gifShiny, localArt, sp.cdnArtShiny, sp.artShiny, cdnPx, sp.pixelPngShiny]
        : [localGif, sp.cdnGif, sp.showdownGif, sp.gif, localArt, sp.cdnArt, sp.art, cdnPx, sp.pixelPng]
    );
  }

  function backSpriteChain(sp, shiny) {
    if (!sp) return [];
    const localBack = hasLocalSpriteApi() ? `/api/sprite/${shiny ? 'back-shiny' : 'back'}/${sp.id}.gif` : null;
    const backs = dedupeUrls(
      shiny
        ? [localBack, sp.cdnBackGifShiny, sp.showdownBackGifShiny, sp.backGifShiny]
        : [localBack, sp.cdnBackGif, sp.showdownBackGif, sp.backGif]
    );
    const flipFromIndex = backs.length;
    const fronts = frontSpriteChain(sp, shiny);
    const out = dedupeUrls([...backs, ...fronts]);
    out.flipFromIndex = flipFromIndex;
    out.flipOnFallback = true;
    return out;
  }

  function artSpriteChain(sp, shiny) {
    if (!sp) return [];
    const localArt = hasLocalSpriteApi() ? `/api/sprite/${shiny ? 'art-shiny' : 'art'}/${sp.id}.png` : null;
    const arts = shiny
      ? [localArt, sp.cdnArtShiny, sp.artShiny]
      : [localArt, sp.cdnArt, sp.art];
    return dedupeUrls([...arts, ...frontSpriteChain(sp, shiny)]);
  }

  function attachSpriteFallback(imgEl, chain, { flipFromIndex = -1, timeoutMs = 2200 } = {}) {
    if (!imgEl) return;
    const cleanupHandlers = () => {
      if (imgEl._pkWatchdog) { clearTimeout(imgEl._pkWatchdog); imgEl._pkWatchdog = null; }
      if (imgEl._pkSpriteErrHandler) { imgEl.removeEventListener('error', imgEl._pkSpriteErrHandler); imgEl._pkSpriteErrHandler = null; }
      if (imgEl._pkSpriteLoadHandler) { imgEl.removeEventListener('load', imgEl._pkSpriteLoadHandler); imgEl._pkSpriteLoadHandler = null; }
    };
    cleanupHandlers();

    const list = Array.isArray(chain) ? chain.filter(Boolean) : [];
    const effectiveFlip = flipFromIndex >= 0
      ? flipFromIndex
      : (typeof chain?.flipFromIndex === 'number' ? chain.flipFromIndex : -1);

    if (list.length === 0) {
      imgEl.classList.remove('fallback-flip');
      imgEl.src = FALLBACK_POKEBALL_DATA_URI;
      return;
    }

    const currentAttr = imgEl.getAttribute('src') || '';
    let idx = list.indexOf(currentAttr);
    if (idx < 0) {
      idx = 0;
      imgEl.src = list[0];
    }

    const applyFlip = (i) => {
      if (effectiveFlip >= 0 && i >= effectiveFlip) {
        imgEl.classList.add('fallback-flip');
      } else {
        imgEl.classList.remove('fallback-flip');
      }
    };
    applyFlip(idx);

    const armWatchdog = () => {
      if (imgEl._pkWatchdog) clearTimeout(imgEl._pkWatchdog);
      if (imgEl.complete && imgEl.naturalWidth > 0) return;
      const curUrl = list[idx] || '';
      const waitMs = curUrl.startsWith('/api/sprite/') ? 3200 : timeoutMs;
      imgEl._pkWatchdog = setTimeout(() => {
        if (!document.body.contains(imgEl)) { cleanupHandlers(); return; }
        if (!imgEl.complete || imgEl.naturalWidth === 0) {
          advance();
        }
      }, waitMs);
    };

    const advance = () => {
      if (imgEl._pkWatchdog) { clearTimeout(imgEl._pkWatchdog); imgEl._pkWatchdog = null; }
      idx += 1;
      if (idx < list.length) {
        applyFlip(idx);
        imgEl.src = list[idx];
        armWatchdog();
      } else {
        cleanupHandlers();
        imgEl.classList.remove('fallback-flip');
        if (imgEl.getAttribute('src') !== FALLBACK_POKEBALL_DATA_URI) {
          imgEl.src = FALLBACK_POKEBALL_DATA_URI;
        }
      }
    };

    const onLoad = () => {
      if (imgEl.naturalWidth > 0) {
        cleanupHandlers();
      }
    };
    const onError = () => advance();
    imgEl._pkSpriteErrHandler = onError;
    imgEl._pkSpriteLoadHandler = onLoad;
    imgEl.addEventListener('error', onError);
    imgEl.addEventListener('load', onLoad);

    if (imgEl.complete) {
      if (imgEl.naturalWidth === 0) advance();
      else cleanupHandlers();
    } else {
      armWatchdog();
    }
  }

  function spriteUrl(sp, shiny, preferGif = true) {
    if (!sp) return FALLBACK_POKEBALL_DATA_URI;
    const chain = preferGif ? frontSpriteChain(sp, shiny) : artSpriteChain(sp, shiny);
    return chain[0] || FALLBACK_POKEBALL_DATA_URI;
  }

  function artUrl(sp, shiny) {
    if (!sp) return FALLBACK_POKEBALL_DATA_URI;
    return artSpriteChain(sp, shiny)[0] || FALLBACK_POKEBALL_DATA_URI;
  }

  function formatIvs(ivs, isZh) {
    if (!ivs) return '';
    const labels = isZh
      ? [['hp', 'HP'], ['atk', '攻'], ['def', '防'], ['spa', '特攻'], ['spd', '特防'], ['spe', '速']]
      : [['hp', 'HP'], ['atk', 'Atk'], ['def', 'Def'], ['spa', 'SpA'], ['spd', 'SpD'], ['spe', 'Spe']];
    return labels.map(([k, z]) => `${z}:${ivs[k] === 31 ? '★31' : ivs[k]}`).join('  ');
  }

  function renderVfxHtml(move, reverse) {
    const vfx = move?.vfx || 'beam';
    const color = move?.color || '#f59e0b';
    const icon = move?.icon || '💥';
    const dirCls = reverse ? 'vfx-rev' : 'vfx-fwd';

    if (vfx === 'bolt') {
      return `<div class="vfx-layer ${dirCls} vfx-bolt" style="--vfx-c:${color}">
        <svg viewBox="0 0 120 140" class="vfx-bolt-svg"><path d="M72 4 L34 62 L62 62 L40 136 L94 56 L64 56 Z" fill="${color}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>
        <span class="vfx-spark s1">⚡</span><span class="vfx-spark s2">✨</span><span class="vfx-spark s3">⚡</span>
      </div>`;
    }
    if (vfx === 'slash') {
      return `<div class="vfx-layer ${dirCls} vfx-slash" style="--vfx-c:${color}">
        <span class="slash-bar b1"></span><span class="slash-bar b2"></span><span class="slash-bar b3"></span>
        <span class="vfx-icon-burst">${icon}</span>
      </div>`;
    }
    if (vfx === 'ring') {
      return `<div class="vfx-layer ${dirCls} vfx-ring" style="--vfx-c:${color}">
        <span class="ring-wave r1"></span><span class="ring-wave r2"></span><span class="ring-wave r3"></span>
        <span class="vfx-icon-burst">${icon}</span>
      </div>`;
    }
    if (vfx === 'quake') {
      return `<div class="vfx-layer ${dirCls} vfx-quake" style="--vfx-c:${color}">
        <span class="quake-pillar p1">🪨</span><span class="quake-pillar p2">🌋</span><span class="quake-pillar p3">🪨</span>
      </div>`;
    }
    if (vfx === 'orb') {
      return `<div class="vfx-layer ${dirCls} vfx-orb" style="--vfx-c:${color}">
        <div class="orb-ball">${icon}</div>
      </div>`;
    }
    // Default: beam
    return `<div class="vfx-layer ${dirCls} vfx-beam" style="--vfx-c:${color}">
      <div class="beam-core"></div>
      <span class="vfx-icon-burst">${icon}</span>
    </div>`;
  }

  function effBadgeText(eff, isZh) {
    if (eff >= 4) return isZh ? '🔥 4× 四倍克制！' : '🔥 4× SUPER EFFECTIVE!';
    if (eff >= 2) return isZh ? '⚡ 2× 效果拔群！' : '⚡ 2× SUPER EFFECTIVE!';
    if (eff === 0) return isZh ? '🛡️ 属性免疫！' : '🛡️ NO EFFECT!';
    if (eff < 1) return isZh ? '🛡️ 效果不太好…' : '🛡️ Not very effective…';
    return '';
  }

  function mountStage(innerHtml, onCloseCb = null, stageOpts = {}) {
    if (activeCleanup) activeCleanup();
    const el = document.createElement('div');
    el.className = stageOpts?.noFade ? 'anim-backdrop no-fade' : 'anim-backdrop';
    const cardCls = stageOpts?.shellClass ? `anim-card ${stageOpts.shellClass}` : 'anim-card';
    el.innerHTML = `<div class="${cardCls}">${innerHtml}</div>`;
    document.body.appendChild(el);

    const timers = [];
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      timers.forEach(clearTimeout);
      el.remove();
      if (activeCleanup === close) activeCleanup = null;
      if (typeof onCloseCb === 'function') {
        try { onCloseCb(); } catch {}
      }
    };
    activeCleanup = close;

    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('[data-anim-close]')) {
        close();
      }
    });

    const after = (ms, fn) => {
      const id = setTimeout(() => { if (!closed) fn(); }, ms);
      timers.push(id);
    };

    return { el, after, close };
  }

  function backSpriteUrl(sp, shiny) {
    if (!sp) return FALLBACK_POKEBALL_DATA_URI;
    return backSpriteChain(sp, shiny)[0] || FALLBACK_POKEBALL_DATA_URI;
  }

  const TYPE_LABELS = {
    normal: ['一般', 'NORMAL', '#9FA19F'], fire: ['火', 'FIRE', '#E62829'], water: ['水', 'WATER', '#2980EF'],
    electric: ['电', 'ELECTRIC', '#EAB308'], grass: ['草', 'GRASS', '#3FA129'], ice: ['冰', 'ICE', '#38BDF8'],
    fighting: ['格斗', 'FIGHT', '#EA580C'], poison: ['毒', 'POISON', '#9141CB'], ground: ['地面', 'GROUND', '#915121'],
    flying: ['飞行', 'FLYING', '#60A5FA'], psychic: ['超能', 'PSYCHIC', '#EF4179'], bug: ['虫', 'BUG', '#84CC16'],
    rock: ['岩石', 'ROCK', '#A8A29E'], ghost: ['幽灵', 'GHOST', '#704170'], dragon: ['龙', 'DRAGON', '#5060E1'],
    dark: ['恶', 'DARK', '#475569'], steel: ['钢', 'STEEL', '#64748B'], fairy: ['妖精', 'FAIRY', '#EC4899'],
  };

  function typeLabelHtml(typeKey, isZh) {
    const info = TYPE_LABELS[typeKey] || [typeKey, String(typeKey).toUpperCase(), '#64748b'];
    return `<span class="pk-type-badge" style="background:${info[2]}">${isZh ? info[0] : info[1]}</span>`;
  }

  function genderHtml(g) {
    if (g === 'M') return '<span style="color:#2563eb;font-weight:900">♂</span>';
    if (g === 'F') return '<span style="color:#db2777;font-weight:900">♀</span>';
    return '';
  }

  function hpBarColorClass(hp, maxHp) {
    const r = hp / Math.max(1, maxHp);
    if (r <= 0.25) return 'hp-low';
    if (r <= 0.52) return 'hp-mid';
    return '';
  }

  // Crisp authentic SVG icons (Poké Ball, Physical starburst, Special rings, Status, Capture Stars, Speaker)
  const SVG_POKEBALL_MINI = `<svg class="pk-ico-ball" viewBox="0 0 20 20" width="13" height="13"><circle cx="10" cy="10" r="8.5" fill="#fff" stroke="#1b2631" stroke-width="2"/><path d="M1.5 10a8.5 8.5 0 0 1 17 0z" fill="#ef4444" stroke="#1b2631" stroke-width="1.5"/><line x1="1.5" y1="10" x2="18.5" y2="10" stroke="#1b2631" stroke-width="2.2"/><circle cx="10" cy="10" r="3" fill="#fff" stroke="#1b2631" stroke-width="1.8"/></svg>`;
  const SVG_POKEBALL_WATERMARK = `<svg class="pk-btn-wm" viewBox="0 0 60 60" width="54" height="54"><circle cx="30" cy="30" r="24" fill="none" stroke="currentColor" stroke-width="5"/><line x1="6" y1="30" x2="54" y2="30" stroke="currentColor" stroke-width="5"/><circle cx="30" cy="30" r="8" fill="none" stroke="currentColor" stroke-width="5"/></svg>`;
  const SVG_CAT_PHYS = `<svg class="pk-cat-svg" viewBox="0 0 28 18" width="24" height="15" title="Physical"><rect x="1" y="1" width="26" height="16" rx="4" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.5"/><path d="M14 3l2.2 3.4 4-1.3-1.4 3.8 3.2 2.4-3.8 1.2.4 3.9-3.6-2-3.6 2 .4-3.9-3.8-1.2 3.2-2.4-1.4-3.8 4 1.3z" fill="#fde047"/></svg>`;
  const SVG_CAT_SPEC = `<svg class="pk-cat-svg" viewBox="0 0 28 18" width="24" height="15" title="Special"><rect x="1" y="1" width="26" height="16" rx="4" fill="#2563eb" stroke="#1e3a8a" stroke-width="1.5"/><ellipse cx="14" cy="9" rx="9" ry="5" fill="none" stroke="#93c5fd" stroke-width="1.6"/><ellipse cx="14" cy="9" rx="5.2" ry="2.8" fill="none" stroke="#dbeafe" stroke-width="1.5"/><circle cx="14" cy="9" r="1.6" fill="#fff"/></svg>`;
  const SVG_CAT_STATUS = `<svg class="pk-cat-svg" viewBox="0 0 28 18" width="24" height="15" title="Status"><rect x="1" y="1" width="26" height="16" rx="4" fill="#64748b" stroke="#334155" stroke-width="1.5"/><circle cx="14" cy="9" r="5.2" fill="#e2e8f0" stroke="#334155" stroke-width="1.2"/><path d="M14 3.8a5.2 5.2 0 0 1 0 10.4a2.6 2.6 0 0 1 0-5.2a2.6 2.6 0 0 0 0-5.2z" fill="#475569"/></svg>`;
  const SVG_SFX_ON = `<svg viewBox="0 0 20 20" width="15" height="15" fill="none"><path d="M3 7.5h3.5L11 4v12l-4.5-3.5H3z" fill="#1e293b"/><path d="M13.8 7a4.2 4.2 0 0 1 0 6M15.8 4.8a7 7 0 0 1 0 10.4" stroke="#1e293b" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  const SVG_SFX_OFF = `<svg viewBox="0 0 20 20" width="15" height="15" fill="none"><path d="M3 7.5h3.5L11 4v12l-4.5-3.5H3z" fill="#64748b"/><path d="M13.5 7.5l4 5m0-5l-4 5" stroke="#dc2626" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  const SVG_CAPTURE_STAR = `<svg viewBox="0 0 16 16" width="15" height="15"><path d="M8 1l1.8 4.6L14.5 7l-3.8 2.8L12 14.5 8 11.8 4 14.5l1.3-4.7L1.5 7l4.7-1.4z" fill="#fde047" stroke="#92400e" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
  const SVG_HEART_MINI = `<svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 13.8S2 9.8 2 5.6A3.2 3.2 0 0 1 8 4a3.2 3.2 0 0 1 6 1.6c0 4.2-6 8.2-6 8.2z" fill="#fb7185" stroke="#881337" stroke-width="1.2"/></svg>`;

  function renderPixelBallSvg(ballId = 'poke_ball') {
    let topDecor = `<path d="M3 16a13 13 0 0 1 26 0z" fill="#e11d48"/>
      <path d="M6.5 11.5a9.5 9.5 0 0 1 9.5-6.2" fill="none" stroke="#fda4af" stroke-width="2" stroke-linecap="round" opacity="0.7"/>`;
    if (ballId === 'great_ball') {
      topDecor = `<path d="M3 16a13 13 0 0 1 26 0z" fill="#2563eb"/>
        <path d="M5.5 9.5l5.5 3.6-1.8 2.6-5.2-3.2z" fill="#ef4444" stroke="#18222d" stroke-width="0.9"/>
        <path d="M26.5 9.5l-5.5 3.6 1.8 2.6 5.2-3.2z" fill="#ef4444" stroke="#18222d" stroke-width="0.9"/>
        <path d="M10.5 6.8a8.5 8.5 0 0 1 11 0" fill="none" stroke="#93c5fd" stroke-width="1.8" stroke-linecap="round" opacity="0.65"/>`;
    } else if (ballId === 'ultra_ball') {
      topDecor = `<path d="M3 16a13 13 0 0 1 26 0z" fill="#1e293b"/>
        <path d="M10.5 4.2h3v8.5h-3zM18.5 4.2h3v8.5h-3zM11 4.2h10v2.6H11z" fill="#facc15"/>
        <path d="M6.5 11a9 9 0 0 1 3-3.8" fill="none" stroke="#64748b" stroke-width="1.6" stroke-linecap="round"/>`;
    } else if (ballId === 'master_ball') {
      topDecor = `<path d="M3 16a13 13 0 0 1 26 0z" fill="#7c3aed"/>
        <ellipse cx="9.2" cy="9.4" rx="3.4" ry="2.4" transform="rotate(-24 9.2 9.4)" fill="#f472b6" stroke="#18222d" stroke-width="0.9"/>
        <ellipse cx="22.8" cy="9.4" rx="3.4" ry="2.4" transform="rotate(24 22.8 9.4)" fill="#f472b6" stroke="#18222d" stroke-width="0.9"/>
        <path d="M13 12.2V7.8l3 2.5 3-2.5v4.4" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    return `<svg class="pk-ball-svg" viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
      <circle cx="16" cy="16" r="13.2" fill="#f8fafc"/>
      <path d="M4.2 19a12.8 12.8 0 0 0 23.6 0 13 13 0 0 1-23.6 0z" fill="#cbd5e1" opacity="0.75"/>
      ${topDecor}
      <line x1="2.8" y1="16" x2="29.2" y2="16" stroke="#141e28" stroke-width="2.8"/>
      <circle cx="16" cy="16" r="13.2" fill="none" stroke="#141e28" stroke-width="2.4"/>
      <circle cx="16" cy="16" r="4.6" fill="#f8fafc" stroke="#141e28" stroke-width="2.2"/>
      <circle class="pk-svg-btn-core" cx="16" cy="16" r="2.1" fill="#e2e8f0"/>
    </svg>`;
  }

  function wildStatusBadgesHtml(w, st, isZh) {
    const parts = [];
    if (st) parts.push(statusPillHtml(st, isZh));
    if (w.fedBerry) parts.push(`<span class="pk-tag-pill berry">${isZh ? '温顺' : 'CALM'}</span>`);
    if (w.weakened) parts.push(`<span class="pk-tag-pill low">${isZh ? '濒危' : 'LOW'}</span>`);
    return parts.join('');
  }

  function catIconHtml(cat) {
    return cat === 'spec' ? SVG_CAT_SPEC : cat === 'status' ? SVG_CAT_STATUS : SVG_CAT_PHYS;
  }

  function boostPillsHtml(boosts, isZh) {
    if (!boosts) return '';
    const labels = isZh
      ? { atk: '攻', def: '防', spa: '特攻', spd: '特防', spe: '速' }
      : { atk: 'ATK', def: 'DEF', spa: 'SPA', spd: 'SPD', spe: 'SPE' };
    const chips = [];
    for (const [k, v] of Object.entries(boosts)) {
      if (!v) continue;
      chips.push(`<span class="pk-boost-pill ${v > 0 ? 'up' : 'dn'}">${labels[k] || k}${v > 0 ? `+${v}` : v}</span>`);
    }
    return chips.join('');
  }

  function renderBattleBackdropSvg(zoneId) {
    if (zoneId === 'cerulean_cave') {
      return `<svg class="pk-bg-svg" viewBox="0 0 600 300" preserveAspectRatio="none">
        <defs>
          <linearGradient id="cgSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f1d35"/><stop offset="56%" stop-color="#22456e"/><stop offset="100%" stop-color="#19304f"/></linearGradient>
          <linearGradient id="cgFlr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2e4d70"/><stop offset="100%" stop-color="#182a40"/></linearGradient>
        </defs>
        <rect width="600" height="300" fill="url(#cgSky)"/>
        <polygon points="0,0 55,0 32,78 0,55" fill="#162b47"/><polygon points="95,0 165,0 132,96" fill="#1b3557"/>
        <polygon points="430,0 510,0 470,88" fill="#18304f"/><polygon points="520,0 600,0 600,70 558,95" fill="#12233b"/>
        <polygon points="180,158 220,76 260,158" fill="#2c5f8f" opacity=".6"/><polygon points="212,158 240,98 268,158" fill="#67e8f9" opacity=".32"/>
        <polygon points="488,162 522,82 558,162" fill="#2c5f8f" opacity=".55"/><polygon points="512,162 534,104 556,162" fill="#67e8f9" opacity=".28"/>
        <rect y="154" width="600" height="146" fill="url(#cgFlr)"/>
        <ellipse cx="300" cy="158" rx="320" ry="16" fill="#38bdf8" opacity=".18"/>
        <circle cx="110" cy="64" r="2.5" fill="#bae6fd" opacity=".75"/><circle cx="340" cy="48" r="2" fill="#67e8f9" opacity=".8"/><circle cx="448" cy="108" r="3" fill="#bae6fd" opacity=".6"/>
      </svg>`;
    }
    if (zoneId === 'victory_road') {
      return `<svg class="pk-bg-svg" viewBox="0 0 600 300" preserveAspectRatio="none">
        <defs>
          <linearGradient id="vrSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7c2d12"/><stop offset="48%" stop-color="#ea580c"/><stop offset="100%" stop-color="#fde68a"/></linearGradient>
          <linearGradient id="vrFlr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#b47b52"/><stop offset="100%" stop-color="#6b4428"/></linearGradient>
        </defs>
        <rect width="600" height="162" fill="url(#vrSky)"/>
        <circle cx="320" cy="118" r="46" fill="#fef08a" opacity=".72"/>
        <path d="M0 160 L75 72 L150 132 L245 58 L350 142 L452 64 L540 125 L600 84 L600 160 Z" fill="#9a4a2a" opacity=".72"/>
        <path d="M0 162 L110 105 L210 148 L330 98 L445 144 L545 96 L600 132 L600 162 Z" fill="#7c381f" opacity=".88"/>
        <rect y="156" width="600" height="144" fill="url(#vrFlr)"/>
        <ellipse cx="300" cy="160" rx="340" ry="14" fill="#fde68a" opacity=".2"/>
      </svg>`;
    }
    if (zoneId === 'paldea_crater') {
      return `<svg class="pk-bg-svg" viewBox="0 0 600 300" preserveAspectRatio="none">
        <defs>
          <linearGradient id="azSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f102e"/><stop offset="58%" stop-color="#312e81"/><stop offset="100%" stop-color="#6366f1"/></linearGradient>
          <linearGradient id="azFlr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4338ca"/><stop offset="100%" stop-color="#1e1b4b"/></linearGradient>
        </defs>
        <rect width="600" height="162" fill="url(#azSky)"/>
        <polygon points="60,160 112,56 155,160" fill="#818cf8" opacity=".45"/><polygon points="440,160 492,48 548,160" fill="#c084fc" opacity=".42"/>
        <polygon points="270,160 304,88 336,160" fill="#38bdf8" opacity=".35"/>
        <circle cx="95" cy="40" r="2.2" fill="#fff"/><circle cx="210" cy="28" r="1.8" fill="#e0e7ff"/><circle cx="380" cy="44" r="2.5" fill="#fde047"/><circle cx="515" cy="34" r="2" fill="#fff"/>
        <rect y="156" width="600" height="144" fill="url(#azFlr)"/>
        <ellipse cx="300" cy="158" rx="330" ry="18" fill="#a5b4fc" opacity=".25"/>
      </svg>`;
    }
    // Viridian Forest — sunlit meadow, rolling hills, forest treeline, drifting clouds & sunbeams!
    return `<svg class="pk-bg-svg" viewBox="0 0 600 300" preserveAspectRatio="none">
      <defs>
        <linearGradient id="vfSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#38a3f1"/><stop offset="55%" stop-color="#8cd8ff"/><stop offset="100%" stop-color="#dff6ff"/></linearGradient>
        <linearGradient id="vfHill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#58b865"/><stop offset="100%" stop-color="#3a8f49"/></linearGradient>
        <linearGradient id="vfFlr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#86d668"/><stop offset="48%" stop-color="#64bc56"/><stop offset="100%" stop-color="#459843"/></linearGradient>
      </defs>
      <rect width="600" height="164" fill="url(#vfSky)"/>
      <g fill="#ffffff" opacity=".82">
        <ellipse cx="115" cy="44" rx="44" ry="14"/><ellipse cx="145" cy="39" rx="30" ry="13"/>
        <ellipse cx="455" cy="36" rx="52" ry="15"/><ellipse cx="490" cy="32" rx="32" ry="12"/>
        <ellipse cx="290" cy="64" rx="34" ry="10" opacity=".6"/>
      </g>
      <path d="M0 156 Q95 96 210 136 T430 122 T600 142 L600 162 L0 162 Z" fill="#77cc83" opacity=".75"/>
      <path d="M0 162 Q65 118 145 148 Q240 108 345 144 Q460 112 600 148 L600 164 L0 164 Z" fill="url(#vfHill)"/>
      <g fill="#2e7d3b" opacity=".55">
        <circle cx="42" cy="144" r="18"/><circle cx="72" cy="148" r="14"/><circle cx="535" cy="142" r="20"/><circle cx="568" cy="148" r="16"/>
      </g>
      <rect y="156" width="600" height="144" fill="url(#vfFlr)"/>
      <path d="M0 176 Q150 166 300 176 T600 176 L600 186 Q450 178 300 186 T0 186 Z" fill="#9ee67c" opacity=".36"/>
      <path d="M0 226 Q180 214 360 228 T600 224 L600 238 Q420 228 240 238 T0 236 Z" fill="#3a8a3e" opacity=".24"/>
    </svg>`;
  }

  function renderTrainerBallsHtml(wildObj, isZh = true) {
    if (!wildObj?.isTrainer) return '';
    const total = Math.max(1, Math.min(6, Number(wildObj.trainerTeamTotal || wildObj.trainerParty?.length || 1)));
    const curAlive = (wildObj.hp ?? wildObj.maxHp ?? 1) > 0;
    const alive = wildObj.trainerTeamAlive !== undefined
      ? Math.max(0, Math.min(total, Number(wildObj.trainerTeamAlive)))
      : (curAlive ? total : Math.max(0, total - 1));
    const faintedCount = Math.max(0, total - alive);
    let html = '';
    for (let i = 0; i < 6; i++) {
      if (i < alive) {
        html += `<span class="pk-pball filled" title="${isZh ? '对方存活宝可梦' : 'Opponent active Pokémon'}">${SVG_POKEBALL_MINI}</span>`;
      } else if (i < alive + faintedCount) {
        html += `<span class="pk-pball fainted" title="${isZh ? '已失去战斗能力' : 'Fainted'}">${SVG_POKEBALL_MINI}</span>`;
      } else {
        html += `<span class="pk-pball empty"></span>`;
      }
    }
    html += `<span class="pk-enemy-cnt" title="${isZh ? `对方剩余宝可梦 ${alive}/${total}` : `Opponent Pokémon ${alive}/${total}`}">${alive}/${total}</span>`;
    return html;
  }

  function renderPartyBallsHtml(st) {
    const party = st?.party || [];
    let html = '';
    for (let i = 0; i < 6; i++) {
      if (i < party.length) {
        const p = party[i];
        const hp = p.hp ?? p.maxHp ?? 1;
        const maxHp = p.maxHp || 1;
        const fainted = hp <= 0;
        const tip = `${p.species?.zh || ''} HP ${hp}/${maxHp}`;
        html += `<span class="pk-pball ${fainted ? 'fainted' : 'filled'}" title="${esc(tip)}">${SVG_POKEBALL_MINI}</span>`;
      } else {
        html += `<span class="pk-pball empty"></span>`;
      }
    }
    return html;
  }

  // Authentic 16×22 GBA FireRed / NDS HeartGold Red Trainer SVG (back view walking into tall grass!)
  const SVG_TRAINER_PIXEL = `<svg class="enc-trainer-svg" viewBox="0 0 16 22" width="48" height="66" shape-rendering="crispEdges">
    <path d="M5 0h6v1h2v1h1v2h1v4h-1v2h-1v1h1v4h-1v2h-1v3h-3v-3h-2v3H4v-3H3v-2H2v-4h1v-1H2V8H1V4h1V2h1V1h2z" fill="#161926"/>
    <rect x="5" y="1" width="6" height="1" fill="#ff7066"/><rect x="3" y="2" width="10" height="2" fill="#e53935"/><rect x="2" y="4" width="12" height="1" fill="#b71c1c"/>
    <rect x="2" y="5" width="12" height="4" fill="#272235"/><rect x="3" y="6" width="2" height="1" fill="#4a4063"/><rect x="11" y="6" width="2" height="1" fill="#4a4063"/>
    <rect x="4" y="11" width="8" height="1" fill="#f8fafc"/><rect x="3" y="12" width="10" height="3" fill="#e53935"/>
    <rect x="5" y="12" width="6" height="4" fill="#e0911f"/><rect x="6" y="13" width="4" height="1" fill="#f8fafc"/><rect x="5" y="15" width="6" height="1" fill="#9a5812"/>
    <rect x="4" y="16" width="3" height="3" fill="#2d6cdf"/><rect x="9" y="16" width="3" height="3" fill="#2d6cdf"/>
    <rect x="4" y="19" width="3" height="1" fill="#f8fafc"/><rect x="9" y="19" width="3" height="1" fill="#f8fafc"/>
    <rect x="4" y="20" width="3" height="1" fill="#e53935"/><rect x="9" y="20" width="3" height="1" fill="#e53935"/>
  </svg>`;

  // Authentic 16×14 GBA/NDS Layered Crown Tall-Grass Pixel SVG
  const SVG_GRASS_TILE = `<svg viewBox="0 0 16 14" width="40" height="35" class="enc-tuft-svg" shape-rendering="crispEdges">
    <rect x="2" y="11" width="12" height="2" fill="#0f3f22"/>
    <path d="M7 0h2v1H7zM2 1h2v1H2zm4 0h4v1H6zm6 0h2v1h-2zM1 2h4v2H1zm5 0h4v2H6zm5 0h4v2h-4zM1 4h14v3H1zM0 6h16v3H0zM1 9h14v2H1z" fill="#14532d"/>
    <path d="M2 3h2v3H2zm5-1h2v4H7zm5 1h2v3h-2zM1 6h3v3H1zm4-1h6v5H5zm7 1h3v3h-3zM3 9h10v2H3z" fill="#22c55e"/>
    <path d="M2 2h1v2H2zm5-1h2v2H7zm6 1h1v2h-1zM1 6h1v2H1zm5-1h1v2H6zm3 0h1v2H9zm5 1h1v2h-1z" fill="#86efac"/>
  </svg>`;

  const SVG_PIXEL_LEAF_CHIP = `<svg viewBox="0 0 6 5" width="16" height="14" shape-rendering="crispEdges">
    <rect x="1" y="2" width="4" height="2" fill="#14532d"/>
    <rect x="1" y="1" width="3" height="2" fill="#22c55e"/>
    <rect x="3" y="0" width="2" height="1" fill="#86efac"/>
  </svg>`;

  const SVG_SHINY_STAR = `<svg viewBox="0 0 7 7" width="20" height="20" shape-rendering="crispEdges">
    <path d="M3 0h1v1H3zm0 6h1v1H3zM0 3h1v1H0zm6 0h1v1H6zM2 2h1v1H2zm2 0h1v1H4zM2 4h1v1H2zm2 0h1v1H4z" fill="#f59e0b"/>
    <path d="M3 1h1v5H3zM1 3h5v1H1z" fill="#fef08a"/>
    <rect x="3" y="3" width="1" height="1" fill="#ffffff"/>
  </svg>`;
  const SVG_SHINY_DIAMOND = `<svg viewBox="0 0 5 5" width="14" height="14" shape-rendering="crispEdges">
    <path d="M2 0h1v1H2zm0 4h1v1H2zM0 2h1v1H0zm4 0h1v1H4z" fill="#f59e0b"/>
    <path d="M1 1h1v1H1zm2 0h1v1H3zM1 3h1v1H1zm2 0h1v1H3z" fill="#fef08a"/>
    <rect x="2" y="2" width="1" height="1" fill="#ffffff"/>
  </svg>`;

  function renderShinyBurstHtml(isZh) {
    const rays = [
      [0, -68, 0], [48, -48, 0.04], [72, 0, 0.08], [48, 48, 0.12],
      [0, 62, 0.16], [-48, 48, 0.2], [-72, 0, 0.24], [-48, -48, 0.28],
    ];
    const outer = [
      [-62, -26, 0.22], [62, -26, 0.26], [-28, -74, 0.3], [30, -72, 0.34],
      [-58, 28, 0.36], [58, 28, 0.4],
    ];
    return `<div class="shiny-burst-fx">
      <div class="shiny-ring r1"></div>
      <div class="shiny-ring r2"></div>
      ${rays.map(([x, y, d]) => `<span class="shiny-sp main" style="--sx:${x}px;--sy:${y}px;--sd:${d}s">${SVG_SHINY_STAR}</span>`).join('')}
      ${outer.map(([x, y, d]) => `<span class="shiny-sp sub" style="--sx:${x}px;--sy:${y}px;--sd:${d}s">${SVG_SHINY_DIAMOND}</span>`).join('')}
      <span class="shiny-banner-pop">${isZh ? '✨ 闪光！' : '✨ SHINY!'}</span>
    </div>`;
  }

  const BATTLE_BG_FILES = {
    viridian_forest: 'battle-viridian.jpg',
    cerulean_cave: 'battle-cerulean.jpg',
    victory_road: 'battle-victory.jpg',
    paldea_crater: 'battle-paldea.jpg',
  };

  function renderBattleBackdropHtml(zoneId, assetBase = '/assets') {
    const file = BATTLE_BG_FILES[zoneId] || BATTLE_BG_FILES.viridian_forest;
    const base = assetBase || '/assets';
    return `${renderBattleBackdropSvg(zoneId)}<img class="pk-bg-img" src="${base}/${file}" alt="" />`;
  }

  function preloadBattleBgs(assetBase = '/assets') {
    if (typeof Image === 'undefined') return;
    const base = assetBase || '/assets';
    Object.values(BATTLE_BG_FILES).forEach((file) => {
      const img = new Image();
      img.src = `${base}/${file}`;
    });
  }

  // Fast GBA/DS Battle Wipe (used right after Trainer walks onto a rustling tile on the 2D overworld map!)
  function playBattleWipe(wild, lead, opts) {
    const isZh = Boolean(opts?.isZh);
    const zoneId = (typeof opts?.getState === 'function' ? opts.getState()?.zoneId : null) || wild.zoneId || 'viridian_forest';
    const leadSp = lead?.species || findSpecies(opts?.catalog, lead?.speciesId);
    const wildSp = wild?.species || findSpecies(opts?.catalog, wild?.speciesId);
    const leadName = lead?.nickname || (leadSp ? (isZh ? leadSp.zh : leadSp.en) : 'Pokémon');
    const wildTitle = wild.isTrainer
      ? (isZh ? (wild.trainer?.titleZh || '地牢训练家') : (wild.trainer?.titleEn || 'Dungeon Trainer'))
      : (wildSp ? (isZh ? `野生 ${wildSp.zh}` : `Wild ${wildSp.en}`) : (isZh ? '野生宝可梦' : 'Wild Pokémon'));
    let done = false;
    const { el, after, close } = mountStage(`
      <div class="pkmn-console enc-console">
        <div class="pkmn-scene enc-overworld zone-${zoneId}">
          <div class="enc-strobe active"></div>
          <div class="enc-shutters" id="wipe-shutters">
            <div class="shutter l"></div><div class="shutter r"></div>
            <div class="shutter l"></div><div class="shutter r"></div>
            <div class="shutter l"></div><div class="shutter r"></div>
            <div class="shutter l"></div><div class="shutter r"></div>
          </div>
        </div>
        <div class="pkmn-bottom">
          <div class="pk-narration-deck">
            <div class="pk-dialogue">
              <div class="pk-dial-text">${wild.isTrainer
                ? (isZh ? `⚔️ <b>${esc(wild.trainer?.titleZh || '地牢训练家')}</b> 向你发起了宝可梦对战！` : `⚔️ <b>${esc(wild.trainer?.titleEn || 'Dungeon Trainer')}</b> wants to battle!`)
                : wild.shiny
                  ? (isZh ? '✨ <b>草丛中闪过异色光芒！野生的宝可梦跳出来了！</b>' : '✨ <b>A dazzling glint! A Shiny wild Pokémon jumped out!</b>')
                  : (isZh ? '❗ <b>野生的宝可梦从草丛中跳出来了！</b>' : '❗ <b>A wild Pokémon jumped out of the tall grass!</b>')}</div>
              <span class="pk-blink-tri">▼</span>
            </div>
            <div class="pk-tele-bar">
              <div class="pk-tele-side">
                <span class="pk-tele-role ally">${isZh ? '首发' : 'LEAD'}</span>
                <b>${esc(leadName)}</b>
                <small>Lv.${lead?.level || 5}</small>
              </div>
              <div class="pk-tele-vs">${wild.isTrainer ? 'EXP ×2' : 'VS'}</div>
              <div class="pk-tele-side foe">
                <b>${esc(wildTitle)}</b>
                <small>Lv.${wild?.level || 5}</small>
                <span class="pk-tele-role enemy">${wild.isTrainer ? (isZh ? '训练家' : 'TRAINER') : (isZh ? '遭遇' : 'WILD')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `, null, { shellClass: 'pkmn-card-shell' });
    const shutters = el.querySelector('#wipe-shutters');
    Sfx.startBattleBgm(Sfx.pickBattleBgmKind(wild, wildSp, zoneId), opts?.assetBase || '/assets');
    Sfx.encounter();
    const go = () => {
      if (done) return;
      done = true;
      close();
      openTurnBattle(wild, lead, { ...opts, introReveal: true });
    };
    el.addEventListener('click', (e) => { if (e.target !== el) go(); });
    after(40, () => { if (shutters) shutters.classList.add('closing'); });
    after(680, go);
    return close;
  }

  // -1. AUTHENTIC POKÉMON WALK-INTO-TALL-GRASS CUTSCENE -> SEAMLESS BATTLE TRANSITION!
  function playTallGrassEncounter(wild, lead, opts) {
    const isZh = Boolean(opts?.isZh);
    const zoneId = (typeof opts?.getState === 'function' ? opts.getState()?.zoneId : null) || wild.zoneId || 'viridian_forest';
    const isShiny = Boolean(wild.shiny);
    const isLeg = (wild.species || findSpecies(opts?.catalog, wild.speciesId))?.rarity === 'legendary';
    let transitioned = false;

    const grassRow = Array.from({ length: 12 }, (_, idx) => {
      const targetCls = idx === 5 || idx === 6 ? 'enc-target-tuft' : '';
      return `<div class="enc-tuft ${targetCls}" style="--d:${(idx % 4) * 0.14}s">${SVG_GRASS_TILE}</div>`;
    }).join('');

    const { el, after, close } = mountStage(`
      <div class="pkmn-console enc-console" title="${isZh ? '点击跳过进入战斗' : 'Click to skip into battle'}">
        <div class="pkmn-scene enc-overworld zone-${zoneId}" id="enc-scene">
          <div class="enc-path-ground"></div>
          <div class="enc-grass-patch ${isShiny ? 'is-shiny' : isLeg ? 'is-leg' : ''}" id="enc-patch">
            <div class="enc-grass-grid">${grassRow}</div>
            <div class="enc-leaves" id="enc-leaves"></div>
            ${isShiny ? `<div class="enc-shiny-aura"><span>${SVG_SHINY_STAR}</span><span>${SVG_SHINY_DIAMOND}</span><span>${SVG_SHINY_STAR}</span></div>` : ''}
          </div>
          <div class="enc-trainer-wrap" id="enc-trainer">
            <div class="enc-excl" id="enc-excl">!</div>
            ${SVG_TRAINER_PIXEL}
            <div class="enc-shadow"></div>
          </div>
          <div class="enc-strobe" id="enc-strobe"></div>
          <div class="enc-shutters" id="enc-shutters">
            <div class="shutter l"></div><div class="shutter r"></div>
            <div class="shutter l"></div><div class="shutter r"></div>
            <div class="shutter l"></div><div class="shutter r"></div>
            <div class="shutter l"></div><div class="shutter r"></div>
          </div>
        </div>
        <div class="pkmn-bottom">
          <div class="pk-narration-deck">
            <div class="pk-dialogue">
              <div class="pk-dial-text" id="enc-dial">${isZh ? '脚步轻轻踏入了沙沙作响的草丛……' : 'Stepping carefully into the rustling tall grass…'}</div>
              <span class="pk-blink-tri">▼</span>
            </div>
            <div class="pk-tele-bar">
              <div class="pk-tele-side">
                <span class="pk-tele-role ally">${isZh ? '首发' : 'LEAD'}</span>
                <b>${esc(lead?.nickname || (isZh ? (lead?.species?.zh || '搭档') : (lead?.species?.en || 'Partner')))}</b>
                <small>Lv.${lead?.level || 5}</small>
              </div>
              <div class="pk-tele-vs">${isShiny ? '★ SHINY' : 'ALERT'}</div>
              <div class="pk-tele-side foe">
                <b>${isZh ? '未知野生气息' : 'Wild Presence'}</b>
                <span class="pk-tele-role enemy">${isZh ? '草丛' : 'GRASS'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `, null, { shellClass: 'pkmn-card-shell' });
    const trainer = el.querySelector('#enc-trainer');
    const patch = el.querySelector('#enc-patch');
    const leaves = el.querySelector('#enc-leaves');
    const excl = el.querySelector('#enc-excl');
    const strobe = el.querySelector('#enc-strobe');
    const shutters = el.querySelector('#enc-shutters');
    const dial = el.querySelector('#enc-dial');

    const enterBattle = () => {
      if (transitioned) return;
      transitioned = true;
      close();
      openTurnBattle(wild, lead, { ...opts, introReveal: true });
    };

    // Allow impatient click / Space / Enter to skip straight into the battle reveal
    el.addEventListener('click', (e) => {
      if (e.target !== el) enterBattle();
    });

    // Step 1: Trainer walks upward into the tall grass!
    after(60, () => {
      trainer.classList.add('walking');
      Sfx.rustle();
    });
    after(320, () => {
      Sfx.rustle();
      patch.classList.add('rustling');
      const burstIcon = isShiny ? SVG_SHINY_STAR : SVG_PIXEL_LEAF_CHIP;
      leaves.innerHTML = `<span class="lf l1">${SVG_PIXEL_LEAF_CHIP}</span><span class="lf l2">${burstIcon}</span><span class="lf l3">${SVG_PIXEL_LEAF_CHIP}</span><span class="lf l4">${burstIcon}</span>`;
    });
    // Step 2: Classic "!" exclamation alert!
    after(640, () => {
      Sfx.alert();
      excl.classList.add('show');
      dial.innerHTML = isShiny
        ? (isZh ? '✨ <b>草丛中闪过一道异色光芒！有什么跳出来了！</b>' : '✨ <b>A dazzling sparkle! Something jumped out of the grass!</b>')
        : (isZh ? '❗ <b>草丛剧烈晃动！野生的宝可梦出现了！</b>' : '❗ <b>The grass rustled wildly! A wild Pokémon appeared!</b>');
    });
    // Step 3: Iconic double white strobe + black shutter battle wipe!
    after(980, () => {
      Sfx.encounter();
      strobe.classList.add('active');
      shutters.classList.add('closing');
    });
    // Step 4: Seamless handoff into the live Battle Screen!
    after(1640, enterBattle);

    return close;
  }

  // 0. AUTHENTIC MAIN-SERIES POKÉMON BATTLE SCREEN (GBA Emerald × DS Platinum/HGSS × BW)
  // Top Screen: Bespoke 16-Bit Pixel-Art Zone Battle Arena + Skewed Metallic DS HUDs + Back/Front Sprites + Canvas Particle VFX
  // Bottom Touch Screen: Authentic DS Dialogue Box + Glossy 4-Color FIGHT/BAG/POKÉMON/RUN + Type-Emblem Move Cartridges!
  function openTurnBattle(initialWild, initialLead, { catalog, isZh, defaultMode = 'ko', introReveal = false, assetBase = '/assets', getState, onTurn, onCatch, onBerry, onSwitch, onMedicine, onRun, onClose }) {
    let wild = initialWild;
    let lead = initialLead;
    let forcedSwitchReason = wild.pendingSwitch ? (wild.switchReason || 'pivot') : null; // null | 'fainted' | 'pivot'
    let menu = forcedSwitchReason ? 'party' : 'root'; // 'root' | 'fight' | 'bag' | 'party' | 'anim' | 'ended'
    let rareKoArmed = false;
    let animating = false;
    let ended = false;
    let hoveredMoveId = null;
    let selectedPartyUid = null;

    const getLeadSp = () => lead.species || findSpecies(catalog, lead.speciesId);
    const getWildSp = () => wild.species || findSpecies(catalog, wild.speciesId);
    const getLeadName = () => lead.nickname || (isZh ? getLeadSp().zh : getLeadSp().en);
    const getWildName = () => isZh ? getWildSp().zh : getWildSp().en;
    const isTrainerBattle = () => Boolean(wild.isTrainer);
    const getTrainerTitle = () => isZh ? (wild.trainer?.titleZh || '地牢训练家') : (wild.trainer?.titleEn || 'Dungeon Trainer');
    const isRareWild = () => Boolean(!wild.isTrainer && (wild.shiny || getWildSp().rarity === 'legendary'));

    const zoneId = (typeof getState === 'function' ? getState()?.zoneId : null) || wild.zoneId || 'viridian_forest';
    const leadInitHp = wild.leadHp ?? wild.leadMaxHp ?? 50;
    const leadMaxHp = wild.leadMaxHp || 50;
    const leadInitStatus = lead.status !== undefined ? lead.status : (wild.leadStatus ?? null);
    const wildInitHp = wild.hp ?? wild.maxHp ?? 50;
    const wildMaxHp = wild.maxHp || 50;
    const expPct = lead.level >= 100 ? 100 : Math.min(100, Math.round(((lead.exp || 0) / Math.max(1, lead.expNext || 100)) * 100));
    const initSt = typeof getState === 'function' ? getState() : null;

    const battleBgmKind = Sfx.pickBattleBgmKind(wild, getWildSp(), zoneId);
    Sfx.startBattleBgm(battleBgmKind, assetBase);
    const onBattleClose = () => {
      Sfx.stopBattleBgm(true, assetBase);
      if (typeof onClose === 'function') onClose();
    };

    const { el, after, close } = mountStage(`
      <div class="pkmn-console">
        <div class="pkmn-scene zone-${zoneId}" id="pk-scene">
          ${renderBattleBackdropHtml(zoneId, assetBase)}
          <div id="pk-weather-fx" class="pk-weather-fx ${wild.weatherInfo?.cls || ''}"></div>
          <div id="pk-weather-hud" class="pk-weather-hud ${wild.weatherInfo ? 'show' : ''}">${wild.weatherInfo ? esc(isZh ? wild.weatherInfo.zh : wild.weatherInfo.en) : ''}</div>
          <div id="pk-ability-banner" class="pk-ability-banner"></div>

          <div class="pkmn-hud enemy-hud pk-slide-l" id="pk-enemy-hud">
            ${wild.isTrainer ? `<div class="pk-trainer-head">
              <div class="pk-trainer-tag">⚔️ ${esc(getTrainerTitle())} · <b>EXP ×2</b></div>
              <div class="pk-party-strip is-enemy" id="pk-enemy-party-strip">${renderTrainerBallsHtml(wild, isZh)}</div>
            </div>` : ''}
            <div class="pk-hud-inner">
              <div class="pk-hud-row1">
                <span class="pk-name" id="pk-wild-name">${(!wild.isTrainer && wild.inPokedex) ? SVG_POKEBALL_MINI : ''}${wild.shiny ? '<span class="pk-shiny-star">★</span>' : ''}${esc(getWildName())} ${genderHtml(wild.gender)}</span>
                <span class="pk-lv" id="pk-wild-lv"><small>Lv.</small>${wild.level}</span>
              </div>
              <div class="pk-hp-wrap">
                <span class="pk-hp-tag">HP</span>
                <div class="pk-hp-track"><div class="pk-hp-fill ${hpBarColorClass(wildInitHp, wildMaxHp)}" id="pk-wild-hp" style="width:${Math.round((wildInitHp / wildMaxHp) * 100)}%"></div></div>
              </div>
              <div class="pk-hud-sub">
                <span id="pk-wild-hp-num" class="pk-hp-mini-num">${wildInitHp} / ${wildMaxHp}</span>
                <span id="pk-wild-status" class="pk-status-slot">${wildStatusBadgesHtml(wild, wild.status, isZh)}</span>
              </div>
              <div id="pk-wild-boosts" class="pk-boost-row">${boostPillsHtml(wild.wildBoosts, isZh)}</div>
            </div>
          </div>

          <button class="pk-sfx-btn" id="pk-sfx-btn" title="${isZh ? '开关战斗音效' : 'Toggle Retro SFX'}">${sfxEnabled ? SVG_SFX_ON : SVG_SFX_OFF}</button>

          <div class="pkmn-enemy-pad pk-enter-r">
            <div class="pk-contact-shadow enemy-shadow"></div>
            <img id="pk-wild-img" class="pk-sprite enemy-sprite ${wild.shiny ? 'shiny-glow' : ''}"
                 src="${spriteUrl(getWildSp(), wild.shiny, true)}" alt="" />
            <div id="pk-enemy-ball-slot" class="pk-enemy-ball-slot"></div>
          </div>

          <div id="pk-vfx-slot"></div>
          <canvas id="pk-vfx-canvas" class="pk-vfx-canvas"></canvas>
          <div id="pk-pop-slot" class="arena-pop-slot"></div>
          <div id="pk-flash" class="capture-flash"></div>
          <div id="pk-shiny-veil" class="pk-shiny-veil"></div>

          <div class="pkmn-player-pad pk-enter-l">
            <div class="pk-contact-shadow player-shadow"></div>
            <img id="pk-lead-img" class="pk-sprite player-sprite ${lead.shiny ? 'shiny-glow' : ''}"
                 src="${backSpriteUrl(getLeadSp(), lead.shiny)}" alt="" />
            <div id="pk-player-fx-slot" class="pk-enemy-ball-slot"></div>
          </div>

          <div class="pkmn-hud player-hud pk-slide-r" id="pk-player-hud">
            <div class="pk-party-strip">${renderPartyBallsHtml(initSt)}</div>
            <div class="pk-hud-inner">
              <div class="pk-hud-row1">
                <span class="pk-name" id="pk-lead-name">${lead.shiny ? '<span class="pk-shiny-star">★</span>' : ''}${esc(getLeadName())} ${genderHtml(lead.gender)} <span id="pk-lead-status">${statusPillHtml(leadInitStatus, isZh)}</span></span>
                <span class="pk-lv" id="pk-lead-lv"><small>Lv.</small>${lead.level}</span>
              </div>
              <div class="pk-hp-wrap">
                <span class="pk-hp-tag">HP</span>
                <div class="pk-hp-track"><div class="pk-hp-fill ${hpBarColorClass(leadInitHp, leadMaxHp)}" id="pk-lead-hp" style="width:${Math.round((leadInitHp / leadMaxHp) * 100)}%"></div></div>
              </div>
              <div class="pk-hud-sub pk-player-hp-row">
                <span id="pk-lead-boosts" class="pk-boost-row inline">${boostPillsHtml(wild.leadBoosts, isZh)}</span>
                <span class="pk-hp-digits" id="pk-lead-hp-num">${leadInitHp} / ${leadMaxHp}</span>
              </div>
              <div class="pk-exp-row">
                <span class="pk-exp-tag">EXP</span>
                <div class="pk-exp-track"><div class="pk-exp-fill" id="pk-exp-bar" style="width:${expPct}%"></div></div>
              </div>
            </div>
          </div>
        </div>

        <div class="pkmn-bottom" id="pk-bottom"></div>
      </div>
    `, onBattleClose, { shellClass: 'pkmn-card-shell', noFade: Boolean(introReveal) });

    const scene = el.querySelector('#pk-scene');
    const leadImg = el.querySelector('#pk-lead-img');
    const wildImg = el.querySelector('#pk-wild-img');
    const leadHpBar = el.querySelector('#pk-lead-hp');
    const wildHpBar = el.querySelector('#pk-wild-hp');
    const leadHpNum = el.querySelector('#pk-lead-hp-num');
    const wildHpNum = el.querySelector('#pk-wild-hp-num');
    const wildNameEl = el.querySelector('#pk-wild-name');
    const wildLvEl = el.querySelector('#pk-wild-lv');
    const wildStatusEl = el.querySelector('#pk-wild-status');
    const leadNameEl = el.querySelector('#pk-lead-name');
    const leadLvEl = el.querySelector('#pk-lead-lv');
    const speCmpEl = el.querySelector('#pk-spe-cmp');
    const expBarEl = el.querySelector('#pk-exp-bar');
    const vfxSlot = el.querySelector('#pk-vfx-slot');
    const vfxCanvas = el.querySelector('#pk-vfx-canvas');
    const popSlot = el.querySelector('#pk-pop-slot');
    const flashEl = el.querySelector('#pk-flash');
    const shinyVeilEl = el.querySelector('#pk-shiny-veil');
    const ballSlot = el.querySelector('#pk-enemy-ball-slot');
    const playerFxSlot = el.querySelector('#pk-player-fx-slot');
    const bottomEl = el.querySelector('#pk-bottom');
    const partyStripEl = el.querySelector('.pk-party-strip:not(.is-enemy)');
    const enemyPartyStripEl = el.querySelector('#pk-enemy-party-strip');
    const weatherFxEl = el.querySelector('#pk-weather-fx');
    const weatherHudEl = el.querySelector('#pk-weather-hud');
    const abilityBannerEl = el.querySelector('#pk-ability-banner');
    const leadBoostsEl = el.querySelector('#pk-lead-boosts');
    const wildBoostsEl = el.querySelector('#pk-wild-boosts');

    // Attach CSP-safe multi-CDN sprite fallbacks & backdrop fallback
    const bgImgEl = el.querySelector('.pk-bg-img');
    if (bgImgEl) {
      bgImgEl.addEventListener('error', () => { bgImgEl.style.display = 'none'; });
      if (bgImgEl.complete && bgImgEl.naturalWidth === 0) bgImgEl.style.display = 'none';
    }
    const initWildSp = (wild.wildTransformedSpeciesId && findSpecies(catalog, wild.wildTransformedSpeciesId)) || getWildSp();
    const initLeadSp = (wild.leadTransformedSpeciesId && findSpecies(catalog, wild.leadTransformedSpeciesId)) || getLeadSp();
    attachSpriteFallback(wildImg, frontSpriteChain(initWildSp, wild.shiny));
    attachSpriteFallback(leadImg, backSpriteChain(initLeadSp, lead.shiny));

    function applyTransformSprite(side) {
      const targetSp = side === 'lead' ? getWildSp() : getLeadSp();
      const targetShiny = side === 'lead' ? Boolean(wild.shiny) : Boolean(lead.shiny);
      const img = side === 'lead' ? leadImg : wildImg;
      if (!img || !targetSp) return;
      const chain = side === 'lead' ? backSpriteChain(targetSp, targetShiny) : frontSpriteChain(targetSp, targetShiny);
      img.classList.remove('pk-transform-flash');
      void img.offsetWidth;
      img.classList.add('pk-transform-flash');
      Sfx.shiny();
      after(190, () => {
        img.src = chain[0] || FALLBACK_POKEBALL_DATA_URI;
        attachSpriteFallback(img, chain);
      });
      after(640, () => {
        img.classList.remove('pk-transform-flash');
      });
    }

    let bannerSeq = 0;
    function showAbilityBanner(side, title, sub, durationMs = 1450) {
      if (!abilityBannerEl) return;
      const seq = ++bannerSeq;
      Sfx.blip();
      abilityBannerEl.className = `pk-ability-banner show side-${side}`;
      abilityBannerEl.innerHTML = `<span class="pk-ab-kicker">${side === 'lead' ? esc(getLeadName()) : esc(getWildName())}</span><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}`;
      after(durationMs, () => {
        if (abilityBannerEl && bannerSeq === seq) abilityBannerEl.classList.remove('show');
      });
    }

    function setSideStatusUi(side, statusCode) {
      if (side === 'wild') {
        wild = { ...wild, status: statusCode || null };
        if (wildStatusEl) wildStatusEl.innerHTML = wildStatusBadgesHtml(wild, statusCode || null, isZh);
      } else {
        const leadStEl = el.querySelector('#pk-lead-status');
        if (leadStEl) leadStEl.innerHTML = statusPillHtml(statusCode || null, isZh);
      }
    }

    function renderMoveInspectorHtml(mv) {
      if (!mv) return '';
      const accTxt = mv.acc === true ? '必中' : `${mv.acc ?? 100}%`;
      const accTxtEn = mv.acc === true ? 'Sure' : `${mv.acc ?? 100}%`;
      const pwrTxt = mv.cat === 'status' ? '—' : mv.power;
      const descTxt = isZh ? (mv.desc || '') : (mv.descEn || mv.desc || '');
      const contactTxt = mv.cat === 'status' || mv.contact === undefined
        ? (isZh ? '变化技' : 'Status')
        : (mv.contact ? (isZh ? '接触类' : 'Contact') : (isZh ? '非接触' : 'Ranged'));
      return `
        <div class="pk-lcd-head">
          <b class="pk-lcd-title">${esc(isZh ? mv.zh : mv.en)}</b>
          <span class="pk-lcd-badges">${typeLabelHtml(mv.type, isZh)}${catIconHtml(mv.cat)}</span>
        </div>
        <div class="pk-lcd-stats">
          <div class="pk-lcd-cell"><small>${isZh ? '威力' : 'PWR'}</small><b>${pwrTxt}</b></div>
          <div class="pk-lcd-cell"><small>${isZh ? '命中' : 'ACC'}</small><b>${isZh ? accTxt : accTxtEn}</b></div>
          <div class="pk-lcd-cell"><small>${isZh ? '判定' : 'TAG'}</small><b>${contactTxt}</b></div>
        </div>
        <div class="pk-side-desc">${esc(descTxt || '—')}</div>
      `;
    }

    function setWeatherUi(wInfo) {
      if (weatherFxEl) weatherFxEl.className = `pk-weather-fx ${wInfo?.cls || ''}`;
      if (weatherHudEl) {
        weatherHudEl.textContent = wInfo ? (isZh ? wInfo.zh : wInfo.en) : '';
        weatherHudEl.classList.toggle('show', Boolean(wInfo));
      }
    }

    function refreshBoostsUi(lb, wb) {
      if (leadBoostsEl) leadBoostsEl.innerHTML = boostPillsHtml(lb, isZh);
      if (wildBoostsEl) wildBoostsEl.innerHTML = boostPillsHtml(wb, isZh);
    }

    function playShinyBurst(side, onDone) {
      const slot = side === 'player' ? playerFxSlot : ballSlot;
      const img = side === 'player' ? leadImg : wildImg;
      Sfx.shiny();
      if (shinyVeilEl) {
        shinyVeilEl.classList.remove('active');
        void shinyVeilEl.offsetWidth;
        shinyVeilEl.classList.add('active');
      }
      if (img) {
        img.classList.remove('shiny-reveal-flash');
        void img.offsetWidth;
        img.classList.add('shiny-reveal-flash');
      }
      if (slot) slot.innerHTML = renderShinyBurstHtml(isZh);
      after(1080, () => {
        if (slot) slot.innerHTML = '';
        if (shinyVeilEl) shinyVeilEl.classList.remove('active');
        if (img) img.classList.remove('shiny-reveal-flash');
        if (onDone) onDone();
      });
    }

    function refreshPartyStrip() {
      if (partyStripEl && typeof getState === 'function') {
        partyStripEl.innerHTML = renderPartyBallsHtml(getState());
      }
      if (enemyPartyStripEl && wild?.isTrainer) {
        enemyPartyStripEl.innerHTML = renderTrainerBallsHtml(wild, isZh);
      }
    }

    function setHpUi(side, hp, maxHp) {
      const pct = Math.max(0, Math.min(100, Math.round((hp / Math.max(1, maxHp)) * 100)));
      const bar = side === 'wild' ? wildHpBar : leadHpBar;
      const txt = side === 'wild' ? wildHpNum : leadHpNum;
      bar.style.width = `${pct}%`;
      bar.classList.remove('hp-low', 'hp-mid');
      const cls = hpBarColorClass(hp, maxHp);
      if (cls) bar.classList.add(cls);
      txt.textContent = side === 'wild' ? `${hp} / ${maxHp}` : `${hp} / ${maxHp}`;
      if (side === 'wild' && wild?.isTrainer) {
        wild = { ...wild, hp };
        if (enemyPartyStripEl) enemyPartyStripEl.innerHTML = renderTrainerBallsHtml(wild, isZh);
      }
    }

    function refreshEnemyHudFromState() {
      const sp = getWildSp();
      if (wildNameEl) {
        wildNameEl.innerHTML = `${(!wild.isTrainer && wild.inPokedex) ? SVG_POKEBALL_MINI : ''}${wild.shiny ? '<span class="pk-shiny-star">★</span>' : ''}${esc(getWildName())} ${genderHtml(wild.gender)}`;
      }
      if (wildLvEl) wildLvEl.innerHTML = `<small>Lv.</small>${wild.level}`;
      wildImg.classList.remove('anim-faint', 'anim-weakened-pulse', 'pk-enter-r');
      void wildImg.offsetWidth;
      wildImg.classList.add('pk-enter-r');
      wildImg.classList.toggle('shiny-glow', Boolean(wild.shiny));
      const chain = frontSpriteChain(sp, wild.shiny);
      wildImg.src = chain[0] || FALLBACK_POKEBALL_DATA_URI;
      attachSpriteFallback(wildImg, chain);
      setHpUi('wild', wild.hp ?? wild.maxHp ?? 50, wild.maxHp ?? 50);
      if (wildStatusEl) wildStatusEl.innerHTML = wildStatusBadgesHtml(wild, wild.status, isZh);
      refreshBoostsUi(wild.leadBoosts, wild.wildBoosts);
      refreshPartyStrip();
    }

    function refreshLeadHudFromState() {
      const sp = getLeadSp();
      const leadStatus = lead.status !== undefined ? lead.status : (wild.leadStatus ?? null);
      leadNameEl.innerHTML = `${lead.shiny ? '<span class="pk-shiny-star">★</span>' : ''}${esc(getLeadName())} ${genderHtml(lead.gender)} <span id="pk-lead-status">${statusPillHtml(leadStatus, isZh)}</span>`;
      leadLvEl.innerHTML = `<small>Lv.</small>${lead.level}`;
      leadImg.classList.remove('fallback-flip', 'anim-faint');
      leadImg.classList.toggle('shiny-glow', Boolean(lead.shiny));
      const leadChain = backSpriteChain(sp, lead.shiny);
      leadImg.src = leadChain[0] || FALLBACK_POKEBALL_DATA_URI;
      attachSpriteFallback(leadImg, leadChain);
      const curHp = lead.hp ?? wild.leadHp ?? wild.leadMaxHp ?? 50;
      const curMax = lead.maxHp ?? wild.leadMaxHp ?? 50;
      setHpUi('lead', curHp, curMax);
      if (speCmpEl) speCmpEl.textContent = `SPD ${wild.leadSpe || 20} vs ${wild.wildSpe || 20}`;
      const newExpPct = lead.level >= 100 ? 100 : Math.min(100, Math.round(((lead.exp || 0) / Math.max(1, lead.expNext || 100)) * 100));
      expBarEl.style.width = `${newExpPct}%`;
      refreshBoostsUi(wild.leadBoosts, wild.wildBoosts);
      setWeatherUi(wild.weatherInfo);
      refreshPartyStrip();
    }

    function handleLeadDown(outcome, expGain = 0, lostCoins = 0) {
      Sfx.faint();
      leadImg.classList.add('anim-faint');
      refreshPartyStrip();
      if (outcome === 'whiteout') {
        ended = true;
        forcedSwitchReason = null;
        const chips = lostCoins > 0 ? [isZh ? `遗失金币 -${lostCoins}` : `Dropped -${lostCoins} Coins`] : [];
        setNarration(
          isZh
            ? `<span class="pk-hl">${esc(getLeadName())}</span> 倒下了，同行队伍已全部失去战斗能力！`
            : `<span class="pk-hl">${esc(getLeadName())}</span> fainted! You have no more usable Pokémon!`,
          true,
          isZh ? '返回精灵中心 ▶' : 'Pokémon Center ▶',
          [isZh ? '已匆忙赶回宝可梦中心恢复体力' : 'Scurried back to the Pokémon Center', ...chips]
        );
      } else {
        setNarration(
          isZh
            ? `<span class="pk-hl">${esc(getLeadName())}</span> 倒下了，请选择下一只宝可梦出战！`
            : `<span class="pk-hl">${esc(getLeadName())}</span> fainted! Choose your next Pokémon!`,
          false,
          '',
          [isZh ? 'HP 归零，需使用活力碎片或前往精灵中心恢复' : '0 HP — heal with Revive or Pokémon Center']
        );
        after(1050, () => {
          animating = false;
          forcedSwitchReason = 'fainted';
          selectedPartyUid = null;
          menu = 'party';
          renderBottom();
        });
      }
    }

    function renderTelemetryBarHtml() {
      const lSp = getLeadSp();
      const wSp = getWildSp();
      const lHp = Math.max(0, lead.hp ?? wild.leadHp ?? lead.maxHp ?? 50);
      const lMax = Math.max(1, lead.maxHp ?? wild.leadMaxHp ?? 50);
      const wHp = Math.max(0, wild.hp ?? wild.maxHp ?? 50);
      const wMax = Math.max(1, wild.maxHp ?? 50);
      const lPct = Math.round((lHp / lMax) * 100);
      const wPct = Math.round((wHp / wMax) * 100);
      const turnNo = (wild.battleTurn || 0) + 1;
      const wxTxt = wild.weatherInfo ? (isZh ? wild.weatherInfo.zh : wild.weatherInfo.en) : (isZh ? `第 ${turnNo} 回合` : `TURN ${turnNo}`);
      return `<div class="pk-tele-bar">
        <div class="pk-tele-mon">
          <img data-tele-side="lead" src="${spriteUrl(lSp, lead.shiny, true)}" alt="" />
          <div class="pk-tele-info">
            <div class="pk-tele-r1"><b>${esc(getLeadName())}</b><small>Lv.${lead.level}</small></div>
            <div class="pk-tele-hp"><div class="pk-hp-track"><div class="pk-hp-fill ${hpBarColorClass(lHp, lMax)}" style="width:${lPct}%"></div></div><span>${lHp}/${lMax}</span></div>
          </div>
        </div>
        <div class="pk-tele-vs">${esc(wxTxt)}</div>
        <div class="pk-tele-mon is-foe">
          <div class="pk-tele-info">
            <div class="pk-tele-r1"><small>Lv.${wild.level}</small><b>${esc(getWildName())}</b></div>
            <div class="pk-tele-hp"><span>${wHp}/${wMax}</span><div class="pk-hp-track"><div class="pk-hp-fill ${hpBarColorClass(wHp, wMax)}" style="width:${wPct}%"></div></div></div>
          </div>
          <img data-tele-side="wild" src="${spriteUrl(wSp, wild.shiny, true)}" alt="" />
        </div>
      </div>`;
    }

    function setNarration(html, showEndBtn = false, btnLabel = '', metaChips = []) {
      const chips = Array.isArray(metaChips) ? metaChips.filter(Boolean) : [];
      if (showEndBtn) {
        const st = typeof getState === 'function' ? getState() : null;
        const party = (st?.party || [lead]).slice(0, 6);
        const chipsGrid = chips.length
          ? `<div class="pk-spoils-chips">${chips.map((c) => `<span class="pk-spoil-tile">${esc(c)}</span>`).join('')}</div>`
          : '';
        const partyMini = `<div class="pk-spoils-party">${party.map((p, pidx) => {
          const pSp = p.species || findSpecies(catalog, p.speciesId);
          const pName = p.nickname || (pSp ? (isZh ? pSp.zh : pSp.en) : '');
          const pHp = Math.max(0, p.hp ?? p.maxHp ?? 1);
          const pMax = Math.max(1, p.maxHp || 1);
          const pct = Math.round((pHp / pMax) * 100);
          const ePct = p.level >= 100 ? 100 : Math.min(100, Math.round(((p.exp || 0) / Math.max(1, p.expNext || 100)) * 100));
          return `<div class="pk-spoil-mon ${pHp <= 0 ? 'is-fnt' : ''}">
            <div class="pk-spoil-mtop"><img data-spoil-idx="${pidx}" src="${spriteUrl(pSp, p.shiny, true)}" alt="" /><small>Lv.${p.level}</small></div>
            <b class="pk-spoil-mname">${esc(pName)}</b>
            <div class="pk-spoil-mbar"><i class="${hpBarColorClass(pHp, pMax)}" style="width:${pct}%"></i></div>
            <div class="pk-spoil-ebar"><i style="width:${ePct}%"></i></div>
          </div>`;
        }).join('')}</div>`;
        bottomEl.innerHTML = `<div class="pk-result-deck">
          <div class="pk-result-top">
            <div class="pk-dial-text">${html}</div>
            <button class="pk-end-btn" data-anim-close="1">${esc(btnLabel || (isZh ? '继续 ▶' : 'Continue ▶'))}</button>
          </div>
          <div class="pk-result-bottom">
            ${chipsGrid}
            ${partyMini}
          </div>
        </div>`;
        bottomEl.querySelectorAll('img[data-spoil-idx]').forEach((imgEl) => {
          const p = party[Number(imgEl.dataset.spoilIdx)];
          const pSp = p && (p.species || findSpecies(catalog, p.speciesId));
          if (pSp) attachSpriteFallback(imgEl, frontSpriteChain(pSp, p.shiny));
        });
        return;
      }

      const chipsHtml = chips.length
        ? `<div class="pk-dial-meta">${chips.map((c) => `<span class="pk-meta-tag">${esc(c)}</span>`).join('')}</div>`
        : '';
      bottomEl.innerHTML = `<div class="pk-narration-deck">
        <div class="pk-dialogue">
          <div class="pk-dial-body">
            <div class="pk-dial-text">${html}</div>
            ${chipsHtml}
          </div>
          <span class="pk-blink-tri">▼</span>
        </div>
        ${renderTelemetryBarHtml()}
      </div>`;
      const tlImg = bottomEl.querySelector('img[data-tele-side="lead"]');
      const twImg = bottomEl.querySelector('img[data-tele-side="wild"]');
      if (tlImg) attachSpriteFallback(tlImg, frontSpriteChain(getLeadSp(), lead.shiny));
      if (twImg) attachSpriteFallback(twImg, frontSpriteChain(getWildSp(), wild.shiny));
    }

    function renderBottom() {
      const st = typeof getState === 'function' ? getState() : null;
      if (menu === 'root') {
        const prompt = isZh
          ? `<b>${esc(getLeadName())}</b> 接下来要做什么？`
          : `What will <b>${esc(getLeadName())}</b> do?`;
        const lSpe = wild.leadSpe || 20;
        const wSpe = wild.wildSpe || 20;
        const speedNote = lSpe > wSpe
          ? (isZh ? `速度占优 ${lSpe}>${wSpe}` : `SPD ${lSpe}>${wSpe}`)
          : lSpe === wSpe
            ? (isZh ? `同速 ${lSpe}=${wSpe}` : `Tie ${lSpe}=${wSpe}`)
            : (isZh ? `敌方更快 ${wSpe}>${lSpe}` : `Foe ${wSpe}>${lSpe}`);
        const moveCnt = (wild.moveMatchups || lead.moves || []).length || 1;
        const bag = st?.bag || {};
        const ballCnt = (bag.poke_ball || 0) + (bag.great_ball || 0) + (bag.ultra_ball || 0) + (bag.master_ball || 0);
        const medCnt = (bag.potion || 0) + (bag.full_restore || 0) + (bag.elixir || 0) + (bag.max_elixir || 0) + (bag.revive || 0);
        const partyArr = st?.party || [lead];
        const aliveCnt = partyArr.filter((p) => (p.hp ?? p.maxHp ?? 1) > 0).length;
        const fightSub = isZh ? `选择招式进攻 (${moveCnt}/4)` : `Choose attack (${moveCnt}/4)`;
        const bagSub = isTrainerBattle()
          ? (isZh ? `伤药与补给 ×${medCnt}` : `Medicine ×${medCnt}`)
          : (isZh ? `精灵球 ×${ballCnt} · 伤药 ×${medCnt}` : `Balls ×${ballCnt} · Meds ×${medCnt}`);
        const partySub = isZh ? `存活 ${aliveCnt}/${partyArr.length} · 查克制换人` : `Alive ${aliveCnt}/${partyArr.length} · Switch`;
        const runSub = isTrainerBattle()
          ? (isZh ? '训练家对战不可逃跑' : 'Blocked in Trainer duel')
          : (isZh ? '安全脱离野生战斗' : 'Flee wild encounter');

        bottomEl.innerHTML = `<div class="pk-root-screen">
          <div class="pk-root-prompt">
            <div class="pk-root-prompt-txt"><span class="pk-prompt-cursor">▶</span>${prompt}</div>
            <div class="pk-root-chips">
              <span class="pk-root-chip">${isZh ? `第 ${(wild.battleTurn || 0) + 1} 回合` : `Turn ${(wild.battleTurn || 0) + 1}`}</span>
              <span class="pk-root-chip spd">${speedNote}</span>
            </div>
          </div>
          <div class="pk-cmd-grid">
            <button class="pk-cmd fight" data-pk-menu="fight">
              ${SVG_POKEBALL_WATERMARK}
              <div class="pk-cmd-main"><span class="pk-tri">▶</span><b>${isZh ? '战斗' : 'FIGHT'}</b></div>
              <small class="pk-cmd-sub">${fightSub}</small>
            </button>
            <button class="pk-cmd bag" data-pk-menu="bag">
              ${SVG_POKEBALL_WATERMARK}
              <div class="pk-cmd-main"><span class="pk-tri">▶</span><b>${isZh ? '背包' : 'BAG'}</b></div>
              <small class="pk-cmd-sub">${bagSub}</small>
            </button>
            <button class="pk-cmd party" data-pk-menu="party">
              ${SVG_POKEBALL_WATERMARK}
              <div class="pk-cmd-main"><span class="pk-tri">▶</span><b>${isZh ? '宝可梦' : 'POKÉMON'}</b></div>
              <small class="pk-cmd-sub">${partySub}</small>
            </button>
            <button class="pk-cmd run ${isTrainerBattle() ? 'is-locked' : ''}" data-pk-run="1">
              ${SVG_POKEBALL_WATERMARK}
              <div class="pk-cmd-main"><span class="pk-tri">▶</span><b>${isZh ? '逃跑' : 'RUN'}</b></div>
              <small class="pk-cmd-sub">${runSub}</small>
            </button>
          </div>
        </div>`;
        return;
      }

      if (menu === 'fight') {
        const moves = wild.moveMatchups || [];
        const disabledSet = new Set(Array.isArray(wild.disabledMoveIds) ? wild.disabledMoveIds : []);
        const activeMv = moves.find((m) => m.id === hoveredMoveId) || moves[0];
        const activeId = activeMv ? activeMv.id : null;
        const effLabel = (m) => {
          if (m.cat === 'status') return isZh ? '变化/强化' : 'Status';
          const eff = m.eff;
          if (eff === 0) return isZh ? '没有效果' : 'No effect';
          if (eff >= 4) return isZh ? '四倍克制!' : '4× Super!';
          if (eff >= 2) return isZh ? '效果拔群!' : 'Super!';
          if (eff < 1) return isZh ? '效果不好' : 'Not very';
          return isZh ? '效果一般' : 'Normal';
        };
        const allOutOfPp = Boolean(wild.allOutOfPp) || (moves.length > 0 && moves.every((m) => (m.pp ?? 15) <= 0));
        const slotHtml = [];
        for (let idx = 0; idx < 4; idx++) {
          const m = moves[idx];
          if (!m) {
            slotHtml.push(`<div class="pk-move-slot-empty" aria-disabled="true">${SVG_POKEBALL_WATERMARK}<span class="pk-empty-dash">${isZh ? '空技能槽' : 'EMPTY SLOT'}</span></div>`);
            continue;
          }
          const effCls = m.cat === 'status' ? 'eff-status' : m.eff === 0 ? 'eff-zero' : m.eff >= 2 ? 'eff-super' : m.eff < 1 ? 'eff-weak' : 'eff-norm';
          const curPp = m.pp ?? m.maxPp ?? 15;
          const maxPp = m.maxPp || 15;
          const ppCls = curPp <= 0 ? 'pp-zero' : (curPp > 0 && curPp <= Math.ceil(maxPp * 0.25) ? 'pp-low' : '');
          const outOfPp = curPp <= 0;
          const isLocked = disabledSet.has(m.id) || Boolean(m.disabled);
          const isDisabled = outOfPp || isLocked;
          const isSelected = m.id === activeId;
          const tInfo = TYPE_LABELS[m.type] || [m.type, String(m.type).toUpperCase(), '#64748b'];
          slotHtml.push(`<button class="pk-move-btn ${effCls}${isLocked ? ' is-locked' : ''}${isSelected ? ' is-selected' : ''}" style="--mv-c:${tInfo[2]}" data-pick-move="${m.id}" ${isDisabled ? 'disabled' : ''}>
            ${SVG_POKEBALL_WATERMARK}
            <div class="pk-mv-r1">
              <span class="pk-mv-name"><kbd class="pk-kbd">${idx + 1}</kbd>${esc(isZh ? m.zh : m.en)}</span>
              <span class="pk-mv-tags">
                ${typeLabelHtml(m.type, isZh)}
                ${catIconHtml(m.cat)}
              </span>
            </div>
            <div class="pk-mv-meter">
              <span class="pk-mv-pp ${ppCls}"><small>PP</small> <b>${curPp}</b>/${maxPp}</span>
              ${m.priority ? `<span class="pk-prio-chip">${m.priority > 0 ? `+${m.priority}` : m.priority}</span>` : ''}
              ${m.falseSwipe ? `<span class="pk-fs-chip">1HP</span>` : ''}
              ${isLocked ? `<span class="pk-prio-chip is-lock">${isZh ? '封' : 'LCK'}</span>` : ''}
              <span class="pk-eff-txt ${effCls}">${effLabel(m)}</span>
            </div>
          </button>`);
        }

        const struggleBtnHtml = allOutOfPp
          ? `<button class="pk-struggle-btn" data-pick-move="struggle">💢 ${isZh ? 'PP 耗尽！使用 挣扎 (反伤1/4)' : 'No PP! Use Struggle (¼ recoil)'}</button>`
          : '';

        const dockLeftHtml = isTrainerBattle()
          ? `<div class="pk-dock-badge is-trainer">🏆 ${isZh ? '训练家对战 · 击败经验 ×2' : 'Trainer Duel · 2× EXP'}</div>`
          : isRareWild()
            ? `<span id="pk-rare-tip" class="pk-rare-banner">✨ ${isZh ? '闪光 / 传说遭遇 · 可使用「点到为止」控血捕获' : 'Shiny / Legendary · Use False Swipe or Balls to catch'}</span>`
            : `<span class="pk-dock-hint">${isZh ? '⌨️ 快捷键 1-4 出招 · 点「背包」投球或用药' : '⌨️ Keys 1-4 to attack · Open BAG for Balls'}</span>`;

        bottomEl.innerHTML = `<div class="pk-fight-screen">${struggleBtnHtml}<div class="pk-fight-grid">
          <div class="pk-moves-2x2">${slotHtml.join('')}</div>
          <div class="pk-move-side">
            <div class="pk-side-info" id="pk-side-info">
              ${renderMoveInspectorHtml(activeMv)}
            </div>
          </div>
        </div>
        <div class="pk-ds-dock">
          <div class="pk-ds-dock-left">${dockLeftHtml}</div>
          <button class="pk-ds-cancel-btn" data-pk-menu="root">↩ ${isZh ? '返回' : 'CANCEL'}</button>
        </div></div>`;
        return;
      }

      if (menu === 'bag') {
        const bag = st?.bag || {};
        const balls = ['poke_ball', 'great_ball', 'ultra_ball', 'master_ball']
          .filter((bid) => (bag[bid] || 0) > 0)
          .map((bid) => {
            const it = catalog.items[bid];
            const tierTag = bid === 'master_ball' ? 'MAX' : `${it.mult}×`;
            return `<button class="pk-ds-bag-btn is-ball ${bid === 'master_ball' ? 'master' : ''}" data-pk-ball="${bid}">
              <span class="mini-css-ball ball-${bid}"><span class="mb-top"></span><span class="mb-band"></span><span class="mb-btn"></span></span>
              <span class="pk-ds-bag-info"><b>${esc(isZh ? it.zh : it.en)}</b><small>×${bag[bid]}</small></span>
              <span class="pk-chance-tag">${tierTag}</span>
            </button>`;
          }).join('');
        const berryBtn = !wild.fedBerry && (bag.razz_berry || 0) > 0
          ? `<button class="pk-ds-bag-btn is-berry" data-pk-berry="1"><span class="pk-ds-item-ico berry">●</span><span class="pk-ds-bag-info"><b>${isZh ? '蔓莓果' : 'Razz Berry'}</b><small>×${bag.razz_berry}</small></span><span class="pk-chance-tag">+28%</span></button>`
          : '';
        const leadHp = lead.hp ?? lead.maxHp ?? 1;
        const leadMax = lead.maxHp || 1;
        const leadNeedsMed = leadHp > 0 && (leadHp < leadMax || Boolean(lead.status));
        const leadNeedsPp = (lead.moveDetails || []).some((m) => (m.curPp ?? m.pp ?? 15) < (m.maxPp ?? m.pp ?? 15))
          || (wild.moveMatchups || []).some((m) => (m.curPp ?? m.pp ?? 15) < (m.maxPp ?? m.pp ?? 15));
        const faintedMate = (st?.party || []).find((p) => (p.hp ?? p.maxHp ?? 1) <= 0);
        const medBtns = [];
        if ((bag.potion || 0) > 0 && leadNeedsMed && catalog.items.potion) {
          const it = catalog.items.potion;
          medBtns.push(`<button class="pk-ds-bag-btn is-med" data-pk-med="potion" data-pk-target="${lead.uid}"><span class="pk-ds-item-ico med">+</span><span class="pk-ds-bag-info"><b>${esc(isZh ? it.zh : it.en)}</b><small>×${bag.potion}</small></span><span class="pk-chance-tag">+50%</span></button>`);
        }
        if ((bag.full_restore || 0) > 0 && leadNeedsMed && catalog.items.full_restore) {
          const it = catalog.items.full_restore;
          medBtns.push(`<button class="pk-ds-bag-btn is-med" data-pk-med="full_restore" data-pk-target="${lead.uid}"><span class="pk-ds-item-ico med">★</span><span class="pk-ds-bag-info"><b>${esc(isZh ? it.zh : it.en)}</b><small>×${bag.full_restore}</small></span><span class="pk-chance-tag">MAX</span></button>`);
        }
        if ((bag.elixir || 0) > 0 && leadNeedsPp && catalog.items.elixir) {
          const it = catalog.items.elixir;
          medBtns.push(`<button class="pk-ds-bag-btn is-med" data-pk-med="elixir" data-pk-target="${lead.uid}"><span class="pk-ds-item-ico pp">PP</span><span class="pk-ds-bag-info"><b>${esc(isZh ? it.zh : it.en)}</b><small>×${bag.elixir}</small></span><span class="pk-chance-tag">+10 PP</span></button>`);
        }
        if ((bag.max_elixir || 0) > 0 && leadNeedsPp && catalog.items.max_elixir) {
          const it = catalog.items.max_elixir;
          medBtns.push(`<button class="pk-ds-bag-btn is-med" data-pk-med="max_elixir" data-pk-target="${lead.uid}"><span class="pk-ds-item-ico pp">MAX</span><span class="pk-ds-bag-info"><b>${esc(isZh ? it.zh : it.en)}</b><small>×${bag.max_elixir}</small></span><span class="pk-chance-tag">${isZh ? 'PP满' : 'FULL'}</span></button>`);
        }
        if ((bag.revive || 0) > 0 && faintedMate && catalog.items.revive) {
          const it = catalog.items.revive;
          const mSp = faintedMate.species;
          const mName = isZh ? mSp.zh : mSp.en;
          medBtns.push(`<button class="pk-ds-bag-btn is-med" data-pk-med="revive" data-pk-target="${faintedMate.uid}"><span class="pk-ds-item-ico revive">◆</span><span class="pk-ds-bag-info"><b>${esc(isZh ? it.zh : it.en)}</b><small>×${bag.revive}</small></span><span class="pk-chance-tag">${esc(mName)}</span></button>`);
        }
        const bagItemsList = [];
        if (!isTrainerBattle() && berryBtn) bagItemsList.push(berryBtn);
        bagItemsList.push(...medBtns);
        if (!isTrainerBattle() && balls) {
          // balls is already joined HTML buttons; count how many ball types exist
          const ballArr = ['poke_ball', 'great_ball', 'ultra_ball', 'master_ball']
            .filter((bid) => (bag[bid] || 0) > 0)
            .map((bid) => {
              const it = catalog.items[bid];
              const tierTag = bid === 'master_ball' ? 'MAX' : `${it.mult}×`;
              return `<button class="pk-ds-bag-btn is-ball ${bid === 'master_ball' ? 'master' : ''}" data-pk-ball="${bid}">
                <span class="mini-css-ball ball-${bid}"><span class="mb-top"></span><span class="mb-band"></span><span class="mb-btn"></span></span>
                <span class="pk-ds-bag-info"><b>${esc(isZh ? it.zh : it.en)}</b><small>×${bag[bid]}</small></span>
                <span class="pk-chance-tag">${tierTag}</span>
              </button>`;
            });
          bagItemsList.push(...ballArr);
        }
        // Pad up to 4 NDS pocket slots (2x2 hardware tray) so Battle Bag never has awkward empty space!
        if (bagItemsList.length === 0) {
          bagItemsList.push(`<div class="pk-bag-slot-empty">${isTrainerBattle()
            ? (isZh ? '💊 队伍体力与PP充沛 · 无需用药' : '💊 Party HP & PP healthy')
            : (isZh ? '🎒 精灵球已耗尽 · 请前往商店补货' : '🎒 Out of Poké Balls — visit Mart')}</div>`);
        }
        if (isTrainerBattle() && bagItemsList.length < 4) {
          bagItemsList.push(`<div class="pk-bag-slot-empty">🚫 ${isZh ? '精灵球口袋（训练家战禁用）' : 'Poké Balls (Blocked vs Trainer)'}</div>`);
        }
        while (bagItemsList.length < 4) {
          bagItemsList.push(`<div class="pk-bag-slot-empty">${SVG_POKEBALL_WATERMARK}<span>${isZh ? '备用道具槽' : 'POCKET SLOT'}</span></div>`);
        }

        bottomEl.innerHTML = `<div class="pk-sub-panel pk-ds-bag-screen">
          <div class="pk-sub-head">
            <span class="pk-ds-pocket-tag">${isTrainerBattle() ? (isZh ? '战斗背包 · 回复药剂口袋' : 'BATTLE BAG · MEDICINE POCKET') : (isZh ? '战斗背包 · 精灵球与伤药口袋' : 'BATTLE BAG · BALLS & MEDICINE')}</span>
            <button class="pk-ds-cancel-btn sm" data-pk-menu="root">↩ ${isZh ? '返回' : 'CANCEL'}</button>
          </div>
          <div class="pk-bag-grid">${bagItemsList.join('')}</div>
          <div class="pk-bag-foot">${isTrainerBattle() ? (isZh ? '提示：使用伤药或PP补给将消耗本回合行动机会' : 'Tip: Using medicine consumes your turn') : (isZh ? '提示：削弱对手体力或附加异常状态可显著提升捕获成功率' : 'Tip: Lowering HP or inflicting status boosts catch rate')}</div>
        </div>`;
        return;
      }

      if (menu === 'party') {
        const party = st?.party || [lead];
        if (!selectedPartyUid || !party.some((p) => p && p.uid === selectedPartyUid)) {
          const firstBench = party.find((p, i) => p && (forcedSwitchReason === 'fainted' || i > 0) && (p.hp ?? p.maxHp ?? 1) > 0);
          selectedPartyUid = firstBench?.uid || party[0]?.uid || null;
        }
        const wildSpObj = getWildSp();
        const typeChart = (typeof window !== 'undefined' && window.RanchTypeChart) || global.RanchTypeChart || null;
        const getMoveEff = (mv) => {
          if (!mv || mv.cat === 'status' || !typeChart || !wildSpObj?.types) return null;
          return typeChart.getTypeEffectiveness(mv.type, wildSpObj.types);
        };
        const effShortHtml = (eff) => {
          if (eff === null || eff === undefined) return '';
          if (eff === 0) return `<span class="pk-sw-eff zero">${isZh ? '无效' : '0×'}</span>`;
          if (eff >= 4) return `<span class="pk-sw-eff super">4×</span>`;
          if (eff >= 2) return `<span class="pk-sw-eff super">${isZh ? '拔群' : '2×'}</span>`;
          if (eff < 1) return `<span class="pk-sw-eff weak">${eff === 0.25 ? '¼×' : '½×'}</span>`;
          return '';
        };

        const slots = [];
        for (let idx = 0; idx < 6; idx++) {
          const p = party[idx];
          if (!p) {
            slots.push(`<div class="ds-slot ds-slot-sm is-empty"><span class="ds-empty-ball"></span></div>`);
            continue;
          }
          const sp = p.species;
          const active = idx === 0 && forcedSwitchReason !== 'fainted';
          const pHp = p.hp ?? p.maxHp ?? 1;
          const pMax = p.maxHp || 1;
          const fainted = pHp <= 0;
          const isSel = p.uid === selectedPartyUid;
          const hpPct = Math.max(0, Math.min(100, Math.round((pHp / pMax) * 100)));
          const hpCls = hpBarColorClass(pHp, pMax);
          const statePill = fainted
            ? `<span class="ds-mini-tag fnt">${isZh ? '濒死' : 'FNT'}</span>`
            : active
              ? `<span class="ds-mini-tag lead">${isZh ? '出战' : 'OUT'}</span>`
              : '';
          slots.push(`<button class="ds-slot ds-slot-sm ${active ? 'is-lead' : ''} ${fainted ? 'is-fainted' : ''} ${isSel ? 'is-selected' : ''}" data-pk-inspect="${p.uid}">
            <div class="ds-slot-ico"><img data-party-idx="${idx}" src="${spriteUrl(sp, p.shiny, true)}" alt="" /></div>
            <div class="ds-slot-body">
              <div class="ds-slot-top">
                <span class="ds-slot-name">${p.shiny ? '<span class="ds-star">★</span>' : ''}${esc(p.nickname || (isZh ? sp.zh : sp.en))} ${genderHtml(p.gender)}</span>
                <span class="ds-slot-lv"><small>Lv.</small>${p.level}</span>
              </div>
              <div class="ds-hp-bar">
                <span class="pk-hp-tag">HP</span>
                <div class="pk-hp-track"><div class="pk-hp-fill ${hpCls}" style="width:${hpPct}%"></div></div>
              </div>
              <div class="ds-slot-foot">
                <span class="ds-slot-tags">${statePill}${statusPillHtml(p.status, isZh)}</span>
                <span class="ds-hp-digits">${pHp}/${pMax}</span>
              </div>
            </div>
          </button>`);
        }

        const selIdx = party.findIndex((p) => p && p.uid === selectedPartyUid);
        const selMon = selIdx >= 0 ? party[selIdx] : party[0];
        let previewHtml = '';
        if (selMon) {
          const sp = selMon.species;
          const selActive = selIdx === 0 && forcedSwitchReason !== 'fainted';
          const selFainted = (selMon.hp ?? selMon.maxHp ?? 1) <= 0;
          const canSend = !selActive && !selFainted;
          const selName = selMon.nickname || (isZh ? sp.zh : sp.en);
          const selMoves = (selMon.moveDetails && selMon.moveDetails.length)
            ? selMon.moveDetails
            : (selMon.moves || []).map((mid) => catalog?.moves?.[mid]).filter(Boolean);
          const movePills = [];
          for (let mi = 0; mi < 4; mi++) {
            const mv = selMoves[mi];
            if (!mv) {
              movePills.push(`<div class="pk-sw-mv is-empty">—</div>`);
              continue;
            }
            const tInfo = TYPE_LABELS[mv.type] || [mv.type, String(mv.type).toUpperCase(), '#64748b'];
            const eff = getMoveEff(mv);
            const pwrLabel = mv.cat === 'status' ? (isZh ? '变化' : 'ST') : mv.power;
            const curPp = mv.curPp ?? selMon.movePp?.[mv.id] ?? mv.pp ?? 15;
            const maxPp = mv.maxPp ?? mv.pp ?? 15;
            const ppCls = curPp <= 0 ? 'pp-zero' : (curPp > 0 && curPp <= Math.ceil(maxPp * 0.25) ? 'pp-low' : '');
            movePills.push(`<div class="pk-sw-mv" style="--mv-c:${tInfo[2]}">
              <div class="pk-sw-mv-r1">
                <span class="pk-sw-mv-name">${esc(isZh ? mv.zh : mv.en)}</span>
                ${effShortHtml(eff)}
              </div>
              <div class="pk-sw-mv-r2">
                ${catIconHtml(mv.cat)}
                <b>${pwrLabel}</b>
                <span class="pk-sw-pp ${ppCls}">${curPp}/${maxPp}</span>
              </div>
            </div>`);
          }
          const selAb = selMon.ability || sp.ability;
          const abName = selAb ? `${selMon.isHiddenAbility ? (isZh ? '✨梦·' : '✨HA·') : ''}${isZh ? selAb.zh : (selAb.en || selAb.zh)}` : '';
          const heldName = selMon.heldItemInfo ? `${selMon.heldItemInfo.icon}${isZh ? selMon.heldItemInfo.zh : selMon.heldItemInfo.en}` : '';
          const ctaLabel = selFainted
            ? (isZh ? '已濒死' : 'Fainted')
            : selActive
              ? (isZh ? '已在场上' : 'Active')
              : (isZh ? `▶ 派出 ${selName}` : `▶ Send ${selName}`);
          const backActionHtml = forcedSwitchReason === 'fainted'
            ? `<button class="pk-ds-cancel-btn sm" data-pk-run="1">${isZh ? '逃跑' : 'RUN'}</button>`
            : forcedSwitchReason === 'pivot'
              ? ''
              : `<button class="pk-ds-cancel-btn sm" data-pk-menu="root">↩ ${isZh ? '返回' : 'CANCEL'}</button>`;

          previewHtml = `<div class="pk-switch-preview">
            <div class="pk-sw-head">
              <div class="pk-sw-id">
                <b>${selMon.shiny ? '<span class="ds-star">★</span>' : ''}${esc(selName)}</b>
                ${(sp.types || []).map((t) => typeLabelHtml(t, isZh)).join('')}
                ${abName ? `<span class="pk-sw-chip">${esc(abName)}</span>` : ''}
                ${heldName ? `<span class="pk-sw-chip held">${esc(heldName)}</span>` : ''}
              </div>
              <div class="pk-sw-actions">
                <button class="pk-sw-confirm ${canSend ? '' : 'is-disabled'}" data-pk-switch="${selMon.uid}" ${canSend ? '' : 'disabled'}>${esc(ctaLabel)}</button>
                ${backActionHtml}
              </div>
            </div>
            <div class="pk-sw-moves">${movePills.join('')}</div>
          </div>`;
        }

        bottomEl.innerHTML = `<div class="pk-sub-panel pk-ds-party-screen">
          <div class="ds-party-grid in-battle-3x2">${slots.join('')}</div>
          ${previewHtml}
        </div>`;
        bottomEl.querySelectorAll('img[data-party-idx]').forEach((imgEl) => {
          const p = party[Number(imgEl.dataset.partyIdx)];
          if (p) attachSpriteFallback(imgEl, frontSpriteChain(p.species, p.shiny));
        });
      }
    }

    const CANT_ICONS = {
      par: '⚡',
      slp: '💤',
      flinch: '💫',
      frz: '❄️',
      recharge: '⏳',
      disable: '🚫',
    };

    function playSingleAction(act, onFinish) {
      const isLeadAtk = act.side === 'lead';
      const atkSide = isLeadAtk ? 'lead' : 'wild';
      const defSide = isLeadAtk ? 'wild' : 'lead';
      const atkImg = isLeadAtk ? leadImg : wildImg;
      const defImg = isLeadAtk ? wildImg : leadImg;
      const atkName = isLeadAtk ? getLeadName() : (isZh ? `野生的 ${getWildName()}` : `Wild ${getWildName()}`);
      const defName = isLeadAtk ? (isZh ? `野生的 ${getWildName()}` : `Wild ${getWildName()}`) : getLeadName();
      const mvName = isZh ? act.move.zh : act.move.en;
      const prioStr = act.priority ? (isZh ? `（先制+${act.priority}）` : ` (Priority +${act.priority})`) : '';

      const executeBody = () => {
        // Unable to move: paralysis / sleep / flinch / freeze / recharge / disabled
        if (act.cant) {
          const reason = act.cantReason || '';
          const ico = CANT_ICONS[reason] || '⚡';
          const fallbackZh = reason === 'slp' ? '正在熟睡中…'
            : reason === 'flinch' ? '畏缩了，无法出招！'
            : reason === 'frz' ? '被冻住了，动弹不得！'
            : reason === 'recharge' ? '正在蓄力恢复中，无法行动！'
            : reason === 'disable' ? '招式被封印了，无法使出！'
            : '身体麻痹，无法行动！';
          const fallbackEn = reason === 'slp' ? 'is fast asleep…'
            : reason === 'flinch' ? 'flinched and couldn\'t move!'
            : reason === 'frz' ? 'is frozen solid!'
            : reason === 'recharge' ? 'must recharge!'
            : reason === 'disable' ? '\'s move is disabled!'
            : 'is paralyzed and cannot move!';
          setNarration(`${ico} <b>${esc(atkName)}</b> ${esc(isZh ? (act.cantZh || fallbackZh) : (act.cantEn || fallbackEn))}`);
          const shouldFlash = reason === 'par' || reason === 'flinch' || reason === 'frz' || !reason;
          if (shouldFlash) atkImg.classList.add('anim-hit');
          after(760, () => {
            if (shouldFlash) atkImg.classList.remove('anim-hit');
            onFinish();
          });
          return;
        }

        // Confusion self-hit
        if (act.selfHit) {
          const selfTxt = isZh
            ? (act.selfHitZh || '在混乱中攻击了自己！')
            : (act.selfHitEn || 'hurt itself in its confusion!');
          setNarration(`🌀 <b>${esc(atkName)}</b> ${esc(selfTxt)} (-${act.damage} HP)`);
          Sfx.hit(1, false);
          atkImg.classList.add('anim-hit');
          scene.classList.add('anim-shake');
          setHpUi(atkSide, act.hpAfter ?? act.attackerHpAfter, act.maxHp ?? act.attackerMaxHp);
          popSlot.innerHTML = `<div class="eff-pop resist">🌀 -${act.damage} HP</div>`;
          after(820, () => {
            scene.classList.remove('anim-shake');
            atkImg.classList.remove('anim-hit');
            popSlot.innerHTML = '';
            onFinish();
          });
          return;
        }

        // 2-turn charge move (Solar Beam / Dig / Fly / Sky Attack, etc.)
        if (act.charging) {
          const chargeTxt = isZh
            ? (act.chargeZh || `⚡ ${atkName} 正在积蓄能量…`)
            : (act.chargeEn || `⚡ ${atkName} is charging up…`);
          setNarration(esc(chargeTxt));
          Sfx.blip();
          atkImg.classList.add(isLeadAtk ? 'pk-lunge-r' : 'pk-lunge-l');
          popSlot.innerHTML = `<div class="reward-pop">${act.move?.icon || '⚡'} ${isZh ? '蓄力中…' : 'Charging…'}</div>`;
          after(820, () => {
            atkImg.classList.remove('pk-lunge-r', 'pk-lunge-l');
            popSlot.innerHTML = '';
            onFinish();
          });
          return;
        }

        setNarration(`<b>${esc(atkName)}</b>${prioStr} ${isZh ? '使出了' : 'used'} <b>${act.move.icon} ${esc(mvName)}</b>！`);
        Sfx.launch();
        atkImg.classList.add(isLeadAtk ? 'pk-lunge-r' : 'pk-lunge-l');
        const vfxEngine = (typeof window !== 'undefined' && window.RanchVfx) || global.RanchVfx;
        let cancelCanvasVfx = null;
        if (vfxEngine && vfxCanvas) {
          cancelCanvasVfx = vfxEngine.playMoveVfx(vfxCanvas, act.move, { reverse: !isLeadAtk, eff: act.eff, crit: act.crit });
        } else {
          vfxSlot.innerHTML = renderVfxHtml(act.move, !isLeadAtk);
        }
        if (act.move.vfx === 'quake') scene.classList.add('anim-shake');

        const isBigHit = act.damage > 0 && (act.eff >= 2 || act.crit);
        if (isBigHit) scene.classList.add('pk-cam-zoom');

        const abTrig = act.abilityTrigger || null;
        const ca = act.contactAbility || null;
        const hasDrain = (act.drainHeal || 0) > 0;
        const hasContactOrSync = Boolean(ca || act.attackerInflictedStatus);
        const totalDuration = (hasDrain && hasContactOrSync) ? 1820 : (hasDrain || hasContactOrSync) ? 1520 : 980;

        const triggerPostImpact = () => {
          if (hasDrain) {
            after(260, () => {
              Sfx.heal();
              if (act.attackerHpAfter !== undefined && act.attackerHpAfter !== null) {
                setHpUi(atkSide, act.attackerHpAfter, act.attackerMaxHp || (isLeadAtk ? (lead.maxHp ?? wild.leadMaxHp ?? 50) : (wild.maxHp ?? 50)));
              }
              popSlot.innerHTML = `<div class="reward-pop">💚 +${act.drainHeal} HP</div>`;
            });
          }
          if (hasContactOrSync) {
            const contactDelay = hasDrain ? 580 : 300;
            after(contactDelay, () => {
              if (ca) {
                const caSide = ca.side || defSide;
                const caTitle = isZh ? `特性·${ca.abilityZh || ca.abilityEn}` : (ca.abilityEn || ca.abilityZh || 'ABILITY!');
                const caSub = isZh ? (ca.textZh || '') : (ca.textEn || ca.textZh || '');
                showAbilityBanner(caSide, caTitle, caSub);
                if (ca.recoilDamage > 0) {
                  Sfx.hit(1, false);
                  atkImg.classList.add('anim-hit');
                  if (ca.attackerHpAfter !== undefined && ca.attackerHpAfter !== null) {
                    setHpUi(atkSide, ca.attackerHpAfter, ca.attackerMaxHp || (isLeadAtk ? (lead.maxHp ?? wild.leadMaxHp ?? 50) : (wild.maxHp ?? 50)));
                  }
                  popSlot.innerHTML = `<div class="eff-pop resist">🦈 -${ca.recoilDamage} HP</div>`;
                }
                const atkInflicted = ca.inflictedStatus || act.attackerInflictedStatus;
                if (atkInflicted) {
                  setSideStatusUi(atkSide, atkInflicted);
                  if (!(ca.recoilDamage > 0)) {
                    popSlot.innerHTML = `<div class="eff-pop super">⚡ ${esc(statusLabel(atkInflicted, isZh))}!</div>`;
                  }
                }
                if (caSub) setNarration(`✨ ${esc(caSub)}`);
              } else if (act.attackerInflictedStatus) {
                const stTxt = statusLabel(act.attackerInflictedStatus, isZh);
                setSideStatusUi(atkSide, act.attackerInflictedStatus);
                const syncMsg = isZh
                  ? (act.attackerInflictedZh || `同步发动！${atkName} 也陷入了${stTxt}状态！`)
                  : (act.attackerInflictedEn || `Synchronize! ${atkName} was also afflicted with ${stTxt}!`);
                showAbilityBanner(defSide, isZh ? '特性·同步' : 'Synchronize', syncMsg);
                setNarration(`✨ ${esc(syncMsg)}`);
                popSlot.innerHTML = `<div class="eff-pop super">⚡ ${esc(stTxt)}!</div>`;
              }
            });
          }
        };

        after(420, () => {
          // Authentic ability trigger banner (uses abTrig.side, never hardcoded defender!)
          if (abTrig) {
            const abSide = abTrig.side || defSide;
            const abTitle = isZh ? `特性·${abTrig.abilityZh || abTrig.abilityEn}` : (abTrig.abilityEn || abTrig.abilityZh || 'ABILITY!');
            const abSub = isZh ? (abTrig.textZh || act.abilityNoteZh || '') : (abTrig.textEn || act.abilityNoteEn || '');
            showAbilityBanner(abSide, abTitle, abSub);
            if (abTrig.abilityEn === 'Transform' || abTrig.abilityEn === 'Imposter') {
              applyTransformSprite(abSide);
            }
          } else if (act.abilityNoteZh) {
            showAbilityBanner(defSide, isZh ? '特性发动!' : 'ABILITY!', isZh ? act.abilityNoteZh : act.abilityNoteEn);
          } else if (act.move?.id === 'transform') {
            applyTransformSprite(atkSide);
          }

          // Ability Heal (Water Absorb / Volt Absorb)
          if (abTrig && abTrig.healAmount > 0) {
            Sfx.heal();
            const healSide = abTrig.side || defSide;
            if (abTrig.targetHpAfter !== undefined && abTrig.targetHpAfter !== null) {
              setHpUi(healSide, abTrig.targetHpAfter, abTrig.targetMaxHp || act.maxHp);
            }
            const abLabel = isZh ? (abTrig.abilityZh || abTrig.abilityEn) : (abTrig.abilityEn || abTrig.abilityZh);
            popSlot.innerHTML = `<div class="reward-pop">💚 +${abTrig.healAmount} HP (${esc(abLabel)})</div>`;
            if (abTrig.textZh || abTrig.textEn) {
              setNarration(`✨ ${esc(isZh ? (abTrig.textZh || abTrig.textEn) : (abTrig.textEn || abTrig.textZh))}`);
            }
            return;
          }

          // Ability Immunity (Levitate / Flash Fire / Lightning Rod)
          if (abTrig && abTrig.immune) {
            Sfx.hit(0, false);
            const abLabel = isZh ? (abTrig.abilityZh || abTrig.abilityEn) : (abTrig.abilityEn || abTrig.abilityZh);
            popSlot.innerHTML = `<div class="eff-pop resist">🛡️ ${esc(abLabel)} ${isZh ? '免疫！' : 'Immune!'}</div>`;
            if (abTrig.textZh || abTrig.textEn) {
              setNarration(`🛡️ ${esc(isZh ? (abTrig.textZh || abTrig.textEn) : (abTrig.textEn || abTrig.textZh))}`);
            }
            return;
          }

          const hasBoosts = (act.boostNotesZh && act.boostNotesZh.length > 0);
          const hasHeal = act.healAmount > 0;
          const isStatusMove = act.move.cat === 'status' || (act.damage === 0 && !abTrig && (hasBoosts || hasHeal || act.inflictedStatus));

          if (isStatusMove) {
            if (hasHeal) {
              Sfx.heal();
              setHpUi(atkSide, act.hpAfter, act.healMaxHp || act.maxHp);
              popSlot.innerHTML = `<div class="reward-pop">💚 +${act.healAmount} HP!</div>`;
            } else if (hasBoosts) {
              Sfx.blip();
              const txt = (isZh ? act.boostNotesZh : act.boostNotesEn).join(' · ');
              popSlot.innerHTML = `<div class="reward-pop">⬆️ ${esc(txt)}</div>`;
            } else if (act.inflictedStatus) {
              Sfx.hit(1, false);
              const stTxt = statusLabel(act.inflictedStatus, isZh);
              setSideStatusUi(defSide, act.inflictedStatus);
              popSlot.innerHTML = `<div class="eff-pop super">⚡ ${esc(stTxt)}!</div>`;
              setNarration(`<b>${esc(defName)}</b> ${isZh ? `陷入了${stTxt}状态！` : `was afflicted with ${stTxt}!`}`);
              triggerPostImpact();
            } else if (act.missed) {
              Sfx.hit(0, false);
              popSlot.innerHTML = `<div class="eff-pop resist">${isZh ? '招式没有命中！' : 'But it failed!'}</div>`;
            } else {
              popSlot.innerHTML = `<div class="eff-pop resist">${isZh ? '状态变化！' : 'Status effect!'}</div>`;
            }
            return;
          }

          if (act.missed) {
            Sfx.hit(0, false);
            popSlot.innerHTML = `<div class="eff-pop resist">${isZh ? '没有命中！' : 'Attack missed!'}</div>`;
          } else if (act.eff === 0 || (act.damage === 0 && !abTrig && !act.abilityNoteZh)) {
            Sfx.hit(0, false);
            popSlot.innerHTML = `<div class="eff-pop resist">${act.move.id === 'splash' ? (isZh ? '💦 什么也没发生…' : '💦 Nothing happened…') : (isZh ? '没有效果！' : "It doesn't affect…")}</div>`;
          } else {
            const applyImpact = () => {
              Sfx.hit(act.eff, act.crit);
              defImg.classList.add('anim-hit');
              scene.classList.add('anim-shake');
              setHpUi(defSide, act.hpAfter, act.maxHp);
              if (act.inflictedStatus) setSideStatusUi(defSide, act.inflictedStatus);
              const isDisguise = abTrig?.abilityEn === 'Disguise';
              const hitStr = act.hitCount > 1 ? ` ×${act.hitCount}${isZh ? '连击' : ' hits'}` : '';
              const critStr = act.crit ? (isZh ? ' ⚡要害!' : ' ⚡CRIT!') : '';
              const effStr = act.eff >= 4 ? (isZh ? ' 四倍克制!' : ' 4× Super!') : act.eff >= 2 ? (isZh ? ' 效果拔群!' : ' Super Effective!') : act.eff < 1 ? (isZh ? ' 效果不好' : ' Resisted') : '';
              const stStr = act.inflictedStatus ? ` · ${statusLabel(act.inflictedStatus, isZh)}!` : '';
              const heldStr = act.heldAt1 ? (isZh ? ' · 留1HP!' : ' · Held 1HP!') : '';
              const boostNotes = isZh ? act.boostNotesZh : (act.boostNotesEn || act.boostNotesZh);
              const boostStr = Array.isArray(boostNotes) && boostNotes.length > 0 ? ` · ${boostNotes.join(' / ')}` : '';
              let mainStr;
              if (isDisguise) {
                mainStr = act.damage > 0
                  ? `${isZh ? '🎭 画皮抵挡!' : '🎭 Disguise!'} (-${act.damage} HP)`
                  : (isZh ? '🎭 画皮抵挡!' : '🎭 Disguise!');
              } else if (act.damage === 0 && abTrig) {
                const abLabel = isZh ? (abTrig.abilityZh || abTrig.abilityEn) : (abTrig.abilityEn || abTrig.abilityZh);
                mainStr = `🛡️ ${esc(abLabel)}`;
              } else {
                mainStr = `-${act.damage} HP${hitStr}`;
              }
              popSlot.innerHTML = `<div class="eff-pop ${act.eff >= 2 || act.crit ? 'super' : 'resist'}">${mainStr}${critStr}${effStr}${stStr}${heldStr}${esc(boostStr)}</div>`;
              triggerPostImpact();
            };
            // Hit-stop freeze frame (75ms) on Super Effective or Critical Hits!
            if (isBigHit) {
              scene.classList.add('pk-hitstop');
              flashEl.classList.add('active');
              after(75, () => {
                scene.classList.remove('pk-hitstop');
                flashEl.classList.remove('active');
                applyImpact();
              });
            } else {
              applyImpact();
            }
          }
        });

        after(totalDuration, () => {
          scene.classList.remove('anim-shake', 'pk-cam-zoom', 'pk-hitstop');
          atkImg.classList.remove('pk-lunge-r', 'pk-lunge-l', 'anim-hit');
          defImg.classList.remove('anim-hit');
          vfxSlot.innerHTML = '';
          if (cancelCanvasVfx) cancelCanvasVfx();
          popSlot.innerHTML = '';
          onFinish();
        });
      };

      // Waking up / thawing out before attacking
      if (act.curedStatus || act.wokeUp) {
        const curedFallbackZh = act.curedStatus === 'FRZ'
          ? `☀️ ${atkName} 解冻了！`
          : `☀️ ${atkName} 醒过来了！`;
        const curedFallbackEn = act.curedStatus === 'FRZ'
          ? `☀️ ${atkName} thawed out!`
          : `☀️ ${atkName} woke up!`;
        setNarration(esc(isZh ? (act.curedZh || curedFallbackZh) : (act.curedEn || curedFallbackEn)));
        setSideStatusUi(atkSide, null);
        after(650, executeBody);
        return;
      }

      executeBody();
    }

    function playIntroAbilities(list, onDone) {
      if (!list || list.length === 0) { onDone(); return; }
      const playAt = (idx) => {
        if (idx >= list.length) { onDone(); return; }
        const ab = list[idx];
        const title = isZh ? `特性·${ab.abilityZh || ab.abilityEn}` : (ab.abilityEn || ab.abilityZh || 'ABILITY!');
        const sub = isZh ? (ab.textZh || '') : (ab.textEn || ab.textZh || '');
        showAbilityBanner(ab.side || 'lead', title, sub, 1150);
        if (ab.abilityEn === 'Imposter' || ab.abilityEn === 'Transform') {
          applyTransformSprite(ab.side || 'lead');
        }
        if (sub) setNarration(`✨ ${esc(sub)}`);
        after(1200, () => playAt(idx + 1));
      };
      playAt(0);
    }

    function playActionsSequence(acts, onDone) {
      const list = Array.isArray(acts) ? acts : [];
      const playActionAt = (idx) => {
        if (idx >= list.length) { onDone(); return; }
        playSingleAction(list[idx], () => {
          if (idx + 1 < list.length) {
            after(180, () => playActionAt(idx + 1));
          } else {
            onDone();
          }
        });
      };
      playActionAt(0);
    }

    function runStatusTicks(ticks, done) {
      const list = Array.isArray(ticks) ? ticks : [];
      const runAt = (idx) => {
        if (idx >= list.length) { done(); return; }
        const tk = list[idx];
        const isWildTick = tk.side === 'wild';
        const subjName = isZh
          ? (tk.subjectZh || (isWildTick ? getWildName() : getLeadName()))
          : (tk.subjectEn || (isWildTick ? getWildName() : getLeadName()));

        if (tk.status === 'WEATHER_END') {
          setWeatherUi(null);
          setNarration(esc(isZh ? (tk.textZh || '🌤️ 天气恢复了平静。') : (tk.textEn || '🌤️ The weather subsided.')));
        } else if (tk.status === 'SHED_SKIN') {
          setSideStatusUi(tk.side || 'lead', null);
          const msg = isZh
            ? (tk.textZh || `🐍 ${subjName} 靠蜕皮治愈了异常状态！`)
            : (tk.textEn || `🐍 ${subjName} cured its status with Shed Skin!`);
          showAbilityBanner(tk.side || 'lead', isZh ? '特性·蜕皮' : 'Shed Skin', msg, 1000);
          setNarration(esc(msg));
        } else if (tk.status === 'SPEED_BOOST') {
          Sfx.blip();
          const msg = isZh
            ? (tk.textZh || `💨 ${subjName} 的特性「加速」发动，速度提升了！`)
            : (tk.textEn || `💨 ${subjName}'s Speed Boost raised its Speed!`);
          showAbilityBanner(tk.side || 'lead', isZh ? '特性·加速' : 'Speed Boost', msg, 1000);
          setNarration(esc(msg));
        } else if (tk.status === 'HEAL') {
          if (tk.hpAfter !== undefined && tk.maxHp) setHpUi(isWildTick ? 'wild' : 'lead', tk.hpAfter, tk.maxHp);
          Sfx.heal();
          const gain = Math.abs(tk.damage || 0);
          if (tk.textZh || tk.textEn) {
            setNarration(esc(isZh ? (tk.textZh || tk.textEn) : (tk.textEn || tk.textZh)));
          } else {
            setNarration(isZh
              ? `${esc(tk.labelZh || '🍎 道具')} 为 <b>${esc(subjName)}</b> 回复了 <b>+${gain} HP</b>！`
              : `${esc(tk.labelEn || '🍎 Item')} restored <b>+${gain} HP</b> to <b>${esc(subjName)}</b>!`);
          }
        } else {
          if (tk.hpAfter !== undefined && tk.maxHp) setHpUi(isWildTick ? 'wild' : 'lead', tk.hpAfter, tk.maxHp);
          Sfx.hit(1, false);
          if (tk.textZh || tk.textEn) {
            setNarration(esc(isZh ? (tk.textZh || tk.textEn) : (tk.textEn || tk.textZh)));
          } else {
            const tagZhMap = {
              BRN: '🔥 灼伤',
              PSN: '☠️ 中毒',
              TOX: '🟣 剧毒',
              ORB: '🔮 生命宝珠反伤',
              SAND: '🏜️ 沙暴',
              ROUGH: '🦈 粗糙皮肤',
              RECOIL: '💥 反作用力',
            };
            const tagEnMap = {
              BRN: '🔥 Burn',
              PSN: '☠️ Poison',
              TOX: '🟣 Bad Poison',
              ORB: '🔮 Life Orb recoil',
              SAND: '🏜️ Sandstorm',
              ROUGH: '🦈 Rough Skin',
              RECOIL: '💥 Recoil',
            };
            const tagZh = tagZhMap[tk.status] || '💥 持续伤害';
            const tagEn = tagEnMap[tk.status] || '💥 Residual damage';
            setNarration(isZh
              ? `${tagZh} 对 <b>${esc(subjName)}</b> 造成了 <b>-${tk.damage} HP</b>！`
              : `${tagEn} dealt <b>-${tk.damage} HP</b> to <b>${esc(subjName)}</b>!`);
          }
        }
        after(700, () => runAt(idx + 1));
      };
      runAt(0);
    }

    function playCounterSequence({ counterAnim, counterAction, leadStatus, resState, leadOutcome, lostCoins, skipIntroAbilities = false, expGain = 0, coinBonus = 0, levelUps = [] }) {
      const finalize = () => {
        const nextWild = resState?.wildQueue?.find((w) => w.id === wild.id);
        const nextLead = resState?.party?.[0];
        if (nextWild) wild = nextWild;
        if (nextLead) lead = nextLead;

        const finalOutcome = counterAnim?.outcome || leadOutcome;
        if (nextLead) {
          setHpUi('lead', nextLead.hp ?? counterAnim?.leadEndHp ?? 0, nextLead.maxHp ?? counterAnim?.leadMaxHp ?? 50);
        } else if (counterAnim?.leadEndHp !== undefined) {
          setHpUi('lead', counterAnim.leadEndHp, counterAnim.leadMaxHp ?? lead.maxHp ?? 50);
        }
        if (finalOutcome === 'ko') {
          setHpUi('wild', 0, wild.maxHp ?? counterAnim?.wildMaxHp ?? 50);
        } else if (nextWild) {
          setHpUi('wild', nextWild.hp ?? counterAnim?.wildEndHp ?? wild.hp, nextWild.maxHp ?? counterAnim?.wildMaxHp ?? wild.maxHp);
        } else if (counterAnim?.wildEndHp !== undefined) {
          setHpUi('wild', counterAnim.wildEndHp, counterAnim.wildMaxHp ?? wild.maxHp ?? 50);
        }

        const effLeadStatus = counterAnim && counterAnim.leadStatus !== undefined
          ? counterAnim.leadStatus
          : (leadStatus !== undefined ? leadStatus : (lead.status ?? null));
        setSideStatusUi('lead', effLeadStatus);
        const effWildStatus = counterAnim && counterAnim.wildStatus !== undefined
          ? counterAnim.wildStatus
          : (wild.status ?? null);
        setSideStatusUi('wild', effWildStatus);
        refreshBoostsUi(
          counterAnim?.leadBoosts || wild.leadBoosts,
          counterAnim?.wildBoosts || wild.wildBoosts
        );
        setWeatherUi(
          counterAnim && 'weatherInfo' in counterAnim ? counterAnim.weatherInfo : wild.weatherInfo
        );
        const newExpPct = lead.level >= 100 ? 100 : Math.min(100, Math.round(((lead.exp || 0) / Math.max(1, lead.expNext || 100)) * 100));
        expBarEl.style.width = `${newExpPct}%`;
        leadLvEl.innerHTML = `<small>Lv.</small>${lead.level}`;
        refreshPartyStrip();

        if (finalOutcome === 'whiteout' || finalOutcome === 'fainted') {
          handleLeadDown(finalOutcome, 0, lostCoins || 0);
        } else if (finalOutcome === 'ko') {
          ended = true;
          Sfx.victory();
          wildImg.classList.add('anim-faint');
          const effExp = counterAnim?.expGain ?? expGain ?? 0;
          const effCoins = counterAnim?.coinBonus ?? coinBonus ?? 0;
          const effLevelUps = counterAnim?.levelUps || levelUps || [];
          const koChips = [];
          if (effExp > 0) koChips.push(isZh ? `经验 +${effExp}` : `EXP +${effExp}`);
          if (effCoins > 0) koChips.push(isZh ? `金币 +${effCoins}` : `Coins +${effCoins}`);
          for (const x of effLevelUps) koChips.push(isZh ? `${x.zh} → Lv.${x.level}` : `${x.en} → Lv.${x.level}`);
          if (effExp > 0 || effCoins > 0) {
            popSlot.innerHTML = `<div class="reward-pop">${isZh ? `+${effExp} 经验 · +${effCoins} 金币` : `+${effExp} EXP · +${effCoins} Coins`}</div>`;
          }
          setNarration(
            isZh
              ? `野生的 <span class="pk-hl">${esc(getWildName())}</span> 倒下了！`
              : `Wild <span class="pk-hl">${esc(getWildName())}</span> fainted!`,
            true,
            isZh ? '继续 ▶' : 'Continue ▶',
            koChips
          );
        } else if (counterAnim?.needsSwitch && counterAnim?.switchReason === 'pivot') {
          forcedSwitchReason = 'pivot';
          selectedPartyUid = null;
          animating = false;
          menu = 'party';
          renderBottom();
        } else {
          animating = false;
          menu = 'root';
          renderBottom();
        }
      };

      const introAbilities = !skipIntroAbilities && Array.isArray(counterAnim?.abilityEvents)
        ? counterAnim.abilityEvents.filter((ab) => ab && ab.abilityEn !== 'Disguise' && !ab.duringAction)
        : [];

      const runBody = () => {
        if (counterAnim && (Array.isArray(counterAnim.actions) || Array.isArray(counterAnim.statusTicks))) {
          if ('weatherInfo' in counterAnim) setWeatherUi(counterAnim.weatherInfo);
          playActionsSequence(counterAnim.actions || [], () => runStatusTicks(counterAnim.statusTicks || [], finalize));
        } else if (counterAction) {
          playSingleAction(counterAction, finalize);
        } else {
          finalize();
        }
      };

      if (introAbilities.length > 0) {
        playIntroAbilities(introAbilities, runBody);
      } else {
        runBody();
      }
    }

    // Hover move preview on right info box
    el.addEventListener('mouseover', (e) => {
      const mvBtn = e.target.closest('[data-pick-move]');
      if (!mvBtn || menu !== 'fight') return;
      const mid = mvBtn.dataset.pickMove;
      if (mid === hoveredMoveId) return;
      hoveredMoveId = mid;
      el.querySelectorAll('.pk-move-btn').forEach((b) => b.classList.toggle('is-selected', b.dataset.pickMove === mid));
      const mv = (wild.moveMatchups || []).find((m) => m.id === mid);
      const sideInfo = el.querySelector('#pk-side-info');
      if (mv && sideInfo) {
        sideInfo.innerHTML = renderMoveInspectorHtml(mv);
      }
    });

    // Keyboard shortcuts: 1-4 pick move in FIGHT, F/B/P in root, Esc back/close!
    const onKeyDown = (e) => {
      if (!document.body.contains(el)) { window.removeEventListener('keydown', onKeyDown); return; }
      if (animating) return;
      if (e.key === 'Escape') {
        if (menu !== 'root' && !ended && !forcedSwitchReason) { Sfx.back(); menu = 'root'; renderBottom(); }
        else close();
        return;
      }
      if (ended) { if (e.key === 'Enter' || e.key === ' ') close(); return; }
      if (menu === 'root') {
        if (e.key === '1' || e.key.toLowerCase() === 'f') { Sfx.blip(); menu = 'fight'; renderBottom(); }
        else if (e.key === '2' || e.key.toLowerCase() === 'b') { Sfx.blip(); menu = 'bag'; renderBottom(); }
        else if (e.key === '3' || e.key.toLowerCase() === 'p') { Sfx.blip(); menu = 'party'; renderBottom(); }
      } else if (menu === 'fight' && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const btns = el.querySelectorAll('.pk-move-btn[data-pick-move]');
        if (btns[idx] && !btns[idx].disabled) btns[idx].click();
        else if (e.key === '1') {
          const struggleBtn = el.querySelector('.pk-struggle-btn[data-pick-move="struggle"]');
          if (struggleBtn && !struggleBtn.disabled) struggleBtn.click();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);

    el.addEventListener('click', async (e) => {
      const sfxBtn = e.target.closest('#pk-sfx-btn');
      if (sfxBtn) {
        sfxEnabled = !sfxEnabled;
        try { localStorage.setItem('pokeranch_sfx', sfxEnabled ? '1' : '0'); } catch {}
        sfxBtn.innerHTML = sfxEnabled ? SVG_SFX_ON : SVG_SFX_OFF;
        if (sfxEnabled) Sfx.blip();
        return;
      }
      if (animating) return;

      const menuBtn = e.target.closest('[data-pk-menu]');
      if (menuBtn && !ended) {
        if (menuBtn.dataset.pkMenu === 'root') Sfx.back(); else Sfx.blip();
        menu = menuBtn.dataset.pkMenu;
        if (menu === 'party') selectedPartyUid = null;
        rareKoArmed = false;
        renderBottom();
        return;
      }

      // IN-BATTLE RUN AWAY (Blocked in authentic Trainer Battles!)
      const runBtn = e.target.closest('[data-pk-run]');
      if (runBtn && !ended) {
        if (isTrainerBattle()) {
          Sfx.back();
          animating = true;
          menu = 'anim';
          setNarration(isZh ? '🚫 <b>不行！在训练家对战中是不能逃跑的！</b>' : "🚫 <b>No! There's no running from a Trainer battle!</b>");
          after(950, () => {
            animating = false;
            menu = 'root';
            renderBottom();
          });
          return;
        }
        animating = true;
        ended = true;
        menu = 'anim';
        Sfx.back();
        setNarration(isZh ? '顺利逃跑了！' : 'Got away safely!');
        if (typeof onRun === 'function') {
          try { await onRun(wild.id); } catch {}
        }
        after(520, () => close());
        return;
      }

      // IN-BATTLE PARTY INSPECT (Click to view teammate's 4 moves & effectiveness before switching!)
      const inspectBtn = e.target.closest('[data-pk-inspect]');
      if (inspectBtn && !ended) {
        const uid = inspectBtn.dataset.pkInspect;
        if (uid && uid !== selectedPartyUid) {
          Sfx.blip();
          selectedPartyUid = uid;
          renderBottom();
        }
        return;
      }

      // IN-BATTLE SWITCH POKÉMON (Voluntary / Post-Faint / U-turn Pivot)
      const swBtn = e.target.closest('[data-pk-switch]');
      if (swBtn && !swBtn.disabled && !ended && typeof onSwitch === 'function') {
        const prevForced = forcedSwitchReason;
        forcedSwitchReason = null;
        animating = true;
        menu = 'anim';
        const oldName = getLeadName();

        let res = null;
        try {
          res = await onSwitch(swBtn.dataset.pkSwitch, wild.id);
        } catch (err) {
          forcedSwitchReason = prevForced;
          const errMsg = err?.message || String(err || '');
          if (errMsg) {
            setNarration(`⚠️ ${esc(errMsg)}`);
            after(900, () => {
              animating = false;
              menu = prevForced ? 'party' : 'root';
              renderBottom();
            });
          } else {
            animating = false;
            menu = prevForced ? 'party' : 'root';
            renderBottom();
          }
          return;
        }

        if (!res?.ok) {
          forcedSwitchReason = prevForced;
          const errMsg = isZh ? (res?.error || res?.errorEn) : (res?.errorEn || res?.error);
          if (errMsg) {
            setNarration(`⚠️ ${esc(errMsg)}`);
            after(950, () => {
              animating = false;
              menu = prevForced ? 'party' : 'root';
              renderBottom();
            });
          } else {
            animating = false;
            menu = prevForced ? 'party' : 'root';
            renderBottom();
          }
          return;
        }

        if (prevForced !== 'fainted') {
          setNarration(isZh ? `回来吧，<b>${esc(oldName)}</b>！` : `Come back, <b>${esc(oldName)}</b>!`);
          leadImg.classList.add('anim-absorb');
        } else {
          setNarration(isZh ? `派出下一只宝可梦…` : `Sending out next Pokémon…`);
        }

        after(prevForced === 'fainted' ? 220 : 420, () => {
          const nextLead = res.state?.party?.[0];
          const nextWild = res.state?.wildQueue?.find((w) => w.id === wild.id);
          if (nextLead) lead = nextLead;
          const sp = getLeadSp();
          const startHp = res.leadStartHp ?? nextLead?.hp ?? nextLead?.maxHp ?? 50;
          const startMaxHp = res.leadMaxHp ?? nextLead?.maxHp ?? 50;
          const startStatus = res.leadStartStatus !== undefined ? res.leadStartStatus : (nextLead?.status ?? null);

          leadNameEl.innerHTML = `${lead.shiny ? '<span class="pk-shiny-star">★</span>' : ''}${esc(getLeadName())} ${genderHtml(lead.gender)} <span id="pk-lead-status">${statusPillHtml(startStatus, isZh)}</span>`;
          leadLvEl.innerHTML = `<small>Lv.</small>${lead.level}`;
          leadImg.classList.remove('anim-absorb', 'anim-faint', 'fallback-flip');
          leadImg.classList.toggle('shiny-glow', Boolean(lead.shiny));
          const leadChain = backSpriteChain(sp, lead.shiny);
          leadImg.src = leadChain[0] || FALLBACK_POKEBALL_DATA_URI;
          attachSpriteFallback(leadImg, leadChain);
          setHpUi('lead', startHp, startMaxHp);
          const newExpPct = lead.level >= 100 ? 100 : Math.min(100, Math.round(((lead.exp || 0) / Math.max(1, lead.expNext || 100)) * 100));
          expBarEl.style.width = `${newExpPct}%`;
          hoveredMoveId = null;
          selectedPartyUid = null;
          refreshBoostsUi({ atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, wild.wildBoosts);

          leadImg.classList.add('anim-caught-reveal');
          setNarration(isZh ? `去吧！<b>${esc(getLeadName())}</b>！` : `Go! <b>${esc(getLeadName())}</b>!`);

          const afterSendOut = () => {
            leadImg.classList.remove('anim-caught-reveal');
            const switchAbilities = (res.abilityEvents || []).filter((ab) => ab && ab.abilityEn !== 'Disguise');
            playIntroAbilities(switchAbilities, () => {
              if (res.weatherInfo !== undefined) setWeatherUi(res.weatherInfo);
              if (res.leadBoosts || res.wildBoosts) {
                refreshBoostsUi(
                  res.leadBoosts || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
                  res.wildBoosts || wild.wildBoosts
                );
              }
              const hasCounter = Boolean(
                (res.counterAnim?.actions?.length > 0)
                || (res.counterAnim?.statusTicks?.length > 0)
                || res.counterAction
              );
              if (hasCounter) {
                playCounterSequence({
                  counterAnim: res.counterAnim,
                  counterAction: res.counterAction,
                  leadStatus: res.leadStatus,
                  resState: res.state,
                  leadOutcome: res.leadOutcome || res.outcome,
                  lostCoins: res.lostCoins || 0,
                  expGain: res.expGain || 0,
                  coinBonus: res.coinBonus || 0,
                  levelUps: res.levelUps || [],
                  skipIntroAbilities: true,
                });
              } else {
                if (nextLead) lead = nextLead;
                if (nextWild) wild = nextWild;
                refreshLeadHudFromState();
                refreshBoostsUi(wild.leadBoosts, wild.wildBoosts);
                setWeatherUi(wild.weatherInfo);
                refreshPartyStrip();
                const finalOutcome = res.leadOutcome || res.outcome;
                if (finalOutcome === 'whiteout' || finalOutcome === 'fainted') {
                  handleLeadDown(finalOutcome, res.expGain || 0, res.lostCoins || 0);
                } else if (finalOutcome === 'ko') {
                  ended = true;
                  Sfx.victory();
                  wildImg.classList.add('anim-faint');
                  const koChips = [];
                  if (res.expGain > 0) koChips.push(isZh ? `经验 +${res.expGain}` : `EXP +${res.expGain}`);
                  if (res.coinBonus > 0) koChips.push(isZh ? `金币 +${res.coinBonus}` : `Coins +${res.coinBonus}`);
                  for (const x of (res.levelUps || [])) koChips.push(isZh ? `${x.zh} → Lv.${x.level}` : `${x.en} → Lv.${x.level}`);
                  setNarration(
                    isTrainerBattle()
                      ? (isZh ? `🏆 战胜了 <b>${esc(getTrainerTitle())}</b>！<span class="pk-hl">${esc(getWildName())}</span> 倒下了！` : `🏆 Defeated <b>${esc(getTrainerTitle())}</b>! <span class="pk-hl">${esc(getWildName())}</span> fainted!`)
                      : (isZh ? `野生的 <span class="pk-hl">${esc(getWildName())}</span> 倒下了！` : `Wild <span class="pk-hl">${esc(getWildName())}</span> fainted!`),
                    true,
                    isZh ? '继续 ▶' : 'Continue ▶',
                    koChips
                  );
                } else if (res.needsSwitch && res.switchReason === 'pivot') {
                  forcedSwitchReason = 'pivot';
                  selectedPartyUid = null;
                  animating = false;
                  menu = 'party';
                  renderBottom();
                } else {
                  animating = false;
                  menu = 'root';
                  renderBottom();
                }
              }
            });
          };

          if (lead.shiny) {
            after(240, () => playShinyBurst('player', afterSendOut));
          } else {
            after(620, afterSendOut);
          }
        });
        return;
      }

      // IN-BATTLE RAZZ BERRY (Consumes turn -> Wild may counterattack!)
      const berryBtn = e.target.closest('[data-pk-berry]');
      if (berryBtn && !ended && typeof onBerry === 'function') {
        animating = true;
        menu = 'anim';
        setNarration(isZh ? `向 <span class="pk-hl">${esc(getWildName())}</span> 投出了蔓莓果！` : `Tossed a Razz Berry to <span class="pk-hl">${esc(getWildName())}</span>!`);
        ballSlot.innerHTML = '<div class="pk-berry-orb"></div>';
        let res = null;
        try {
          res = await onBerry(wild.id);
        } catch (err) {
          ballSlot.innerHTML = '';
          const errMsg = err?.message || String(err || '');
          if (errMsg) {
            setNarration(`⚠️ ${esc(errMsg)}`);
            after(800, () => { animating = false; menu = 'bag'; renderBottom(); });
          } else {
            animating = false;
            menu = 'bag';
            renderBottom();
          }
          return;
        }
        if (!res?.ok) {
          ballSlot.innerHTML = '';
          const errMsg = isZh ? (res?.error || res?.errorEn) : (res?.errorEn || res?.error);
          if (errMsg) {
            setNarration(`⚠️ ${esc(errMsg)}`);
            after(800, () => { animating = false; menu = 'bag'; renderBottom(); });
          } else {
            animating = false;
            menu = 'bag';
            renderBottom();
          }
          return;
        }
        after(460, () => {
          wild = { ...wild, fedBerry: true };
          wildStatusEl.innerHTML = wildStatusBadgesHtml(wild, wild.status, isZh);
          wildImg.classList.add('anim-happy-hop');
          ballSlot.innerHTML = `<div class="pk-star-burst"><span class="pk-star s1">${SVG_HEART_MINI}</span><span class="pk-star s2">${SVG_HEART_MINI}</span><span class="pk-star s3">${SVG_HEART_MINI}</span></div>`;
          after(720, () => {
            wildImg.classList.remove('anim-happy-hop');
            ballSlot.innerHTML = '';
            const hasCounter = Boolean(
              (res.counterAnim?.actions?.length > 0)
              || (res.counterAnim?.statusTicks?.length > 0)
              || res.counterAction
            );
            if (hasCounter) {
              playCounterSequence({
                counterAnim: res.counterAnim,
                counterAction: res.counterAction,
                leadStatus: res.leadStatus,
                resState: res.state,
                leadOutcome: res.leadOutcome,
                lostCoins: res.lostCoins || 0,
              });
            } else {
              const nextWild = res.state?.wildQueue?.find((w) => w.id === wild.id);
              const nextLead = res.state?.party?.[0];
              if (nextWild) wild = nextWild;
              if (nextLead) lead = nextLead;
              wildStatusEl.innerHTML = wildStatusBadgesHtml(wild, wild.status, isZh);
              refreshBoostsUi(wild.leadBoosts, wild.wildBoosts);
              setWeatherUi(wild.weatherInfo);
              refreshPartyStrip();
              animating = false;
              menu = 'root';
              renderBottom();
            }
          });
        });
        return;
      }

      // IN-BATTLE MEDICINE (Consumes turn -> Wild counterattacks!)
      const medBtn = e.target.closest('[data-pk-med]');
      if (medBtn && !ended && typeof onMedicine === 'function') {
        const itemId = medBtn.dataset.pkMed;
        const targetUid = medBtn.dataset.pkTarget;
        const medIt = catalog.items[itemId];
        animating = true;
        menu = 'anim';
        Sfx.heal();
        setNarration(isZh ? `使用了 <b>${medIt.icon}${esc(medIt.zh)}</b>！` : `Used <b>${medIt.icon}${esc(medIt.en)}</b>!`);
        let res = null;
        try {
          res = await onMedicine(targetUid, itemId, wild.id);
        } catch (err) {
          const errMsg = err?.message || String(err || '');
          if (errMsg) {
            setNarration(`⚠️ ${esc(errMsg)}`);
            after(800, () => { animating = false; menu = 'bag'; renderBottom(); });
          } else {
            animating = false;
            menu = 'bag';
            renderBottom();
          }
          return;
        }
        if (!res?.ok) {
          const errMsg = isZh ? (res?.error || res?.errorEn) : (res?.errorEn || res?.error);
          if (errMsg) {
            setNarration(`⚠️ ${esc(errMsg)}`);
            after(800, () => { animating = false; menu = 'bag'; renderBottom(); });
          } else {
            animating = false;
            menu = 'bag';
            renderBottom();
          }
          return;
        }
        if (targetUid === lead.uid && res.hpAfterHeal != null) {
          setHpUi('lead', res.hpAfterHeal, res.maxHp);
          if (itemId === 'full_restore') {
            const leadStEl = el.querySelector('#pk-lead-status');
            if (leadStEl) leadStEl.innerHTML = '';
          }
        }
        refreshPartyStrip();
        setNarration(isZh ? esc(res.message) : esc(res.messageEn || res.message));
        after(820, () => {
          const hasCounter = Boolean(
            (res.counterAnim?.actions?.length > 0)
            || (res.counterAnim?.statusTicks?.length > 0)
            || res.counterAction
          );
          if (hasCounter) {
            playCounterSequence({
              counterAnim: res.counterAnim,
              counterAction: res.counterAction,
              leadStatus: res.leadStatus,
              resState: res.state,
              leadOutcome: res.leadOutcome,
              lostCoins: res.lostCoins || 0,
            });
          } else {
            const nextLead = res.state?.party?.[0];
            if (nextLead) lead = nextLead;
            const nextWild = res.state?.wildQueue?.find((w) => w.id === wild.id);
            if (nextWild) wild = nextWild;
            refreshLeadHudFromState();
            animating = false;
            menu = 'root';
            renderBottom();
          }
        });
        return;
      }

      // IN-BATTLE POKÉ BALL THROW (AUTHENTIC 5-STAGE NDS CAPTURE CHOREOGRAPHY!)
      const ballBtn = e.target.closest('[data-pk-ball]');
      if (ballBtn && !ended && typeof onCatch === 'function') {
        const ballId = ballBtn.dataset.pkBall;
        const ballIt = catalog.items[ballId];
        animating = true;
        menu = 'anim';
        setNarration(isZh ? `投出了 <span class="pk-hl">${esc(ballIt.zh)}</span>！` : `Threw a <span class="pk-hl">${esc(ballIt.en)}</span>!`);
        Sfx.ballThrow();
        ballSlot.innerHTML = `<div class="pk-ball-stage">
          <div class="pk-ball-gshadow" id="pk-ball-gshadow"></div>
          <div class="pk-capture-beam" id="pk-capture-beam"></div>
          <div class="pk-ball-wrap phase-throw" id="pk-live-ball">${renderPixelBallSvg(ballId)}</div>
        </div>`;

        let res = null;
        try {
          res = await onCatch(wild.id, ballId);
        } catch {
          ballSlot.innerHTML = '';
          animating = false;
          menu = 'root';
          renderBottom();
          return;
        }
        const ca = res?.anim;
        if (!res?.ok || !ca) {
          ballSlot.innerHTML = '';
          animating = false;
          menu = 'root';
          renderBottom();
          return;
        }
        const liveBall = el.querySelector('#pk-live-ball');
        const beamEl = el.querySelector('#pk-capture-beam');
        const gShadow = el.querySelector('#pk-ball-gshadow');
        const enemyPadShadow = el.querySelector('.enemy-shadow');

        // Stage 2: Ball opens overhead + crimson capture beam absorbs wild Pokémon!
        after(450, () => {
          if (liveBall) { liveBall.classList.remove('phase-throw'); liveBall.classList.add('phase-open'); }
          if (beamEl) beamEl.classList.add('active');
          flashEl.classList.add('active');
          wildImg.classList.add('anim-absorb-up');
          if (enemyPadShadow) enemyPadShadow.style.opacity = '0';
        });

        // Stage 3: Ball closes & drops onto the stone disc with crisp double gravity bounce!
        after(740, () => {
          flashEl.classList.remove('active');
          if (beamEl) beamEl.classList.remove('active');
          if (liveBall) { liveBall.classList.remove('phase-open'); liveBall.classList.add('phase-drop'); }
          if (gShadow) gShadow.classList.add('active');
        });

        // Stage 4: Authentic ground-pivot wiggles!
        const shakes = ca.shakes || 2;
        for (let i = 0; i < shakes; i++) {
          after(1220 + i * 520, () => {
            Sfx.wobble();
            if (liveBall) {
              liveBall.classList.remove('phase-drop', 'phase-wiggle');
              liveBall.classList.add('phase-rest');
              void liveBall.offsetWidth;
              liveBall.classList.add('phase-wiggle');
            }
            const dots = Array.from({ length: 3 }, (_, k) => (k <= i ? '●' : '○')).join(' ');
            setNarration(
              isZh ? `精灵球剧烈摇晃着……` : `The Poké Ball is shaking…`,
              false,
              '',
              [dots]
            );
          });
        }

        // Stage 5: Click-lock capture or dramatic breakout!
        after(1320 + shakes * 520, () => {
          if (ca.caught) {
            ended = true;
            Sfx.gotcha();
            if (liveBall) {
              liveBall.classList.remove('phase-wiggle');
              liveBall.classList.add('phase-rest', 'phase-locked');
            }
            const stageWrap = el.querySelector('.pk-ball-stage');
            if (stageWrap) {
              stageWrap.insertAdjacentHTML('beforeend', `<div class="pk-star-burst"><span class="pk-star s1">${SVG_CAPTURE_STAR}</span><span class="pk-star s2">${SVG_CAPTURE_STAR}</span><span class="pk-star s3">${SVG_CAPTURE_STAR}</span></div>`);
            }
            const destLabel = ca.dest === 'party'
              ? (isZh ? '已加入同行队伍' : 'Added to Party')
              : (isZh ? '已传送至电脑箱' : 'Sent to PC Box');
            refreshPartyStrip();
            setNarration(
              isZh
                ? `好耶！成功收服了 <span class="pk-hl">${ca.wildShiny ? '★ 闪光 ' : ''}${esc(getWildName())}</span> Lv.${ca.wildLevel}！`
                : `Gotcha! <span class="pk-hl">${ca.wildShiny ? '★ Shiny ' : ''}${esc(getWildName())}</span> Lv.${ca.wildLevel} was caught!`,
              true,
              isZh ? '继续 ▶' : 'Continue ▶',
              [destLabel, isZh ? `经验 +${ca.catchExp || 0}` : `EXP +${ca.catchExp || 0}`, isZh ? `金币 +${ca.bonusCoins || 0}` : `Coins +${ca.bonusCoins || 0}`]
            );
          } else {
            Sfx.breakout();
            if (liveBall) liveBall.classList.add('anim-ball-burst');
            if (gShadow) gShadow.classList.remove('active');
            if (enemyPadShadow) enemyPadShadow.style.opacity = '';
            wildImg.classList.remove('anim-absorb-up');
            const nextWild = res.state?.wildQueue?.find((w) => w.id === wild.id);
            if (nextWild) wild = nextWild;
            if (ca.fled) {
              ended = true;
              wildImg.classList.add('anim-flee-dash');
              setNarration(
                isZh ? `野生的 <span class="pk-hl">${esc(getWildName())}</span> 挣脱精灵球逃走了……` : `Wild <span class="pk-hl">${esc(getWildName())}</span> broke free and fled…`,
                true,
                isZh ? '结束战斗 ▶' : 'End Battle ▶'
              );
            } else {
              wildImg.classList.add('anim-breakout');
              setNarration(isZh ? `啊！差一点就抓到了，<span class="pk-hl">${esc(getWildName())}</span> 挣脱了出来！` : `Oh no! <span class="pk-hl">${esc(getWildName())}</span> broke free!`);
              after(820, () => {
                wildImg.classList.remove('anim-breakout');
                ballSlot.innerHTML = '';
                const hasCounter = Boolean(
                  (ca.counterAnim?.actions?.length > 0)
                  || (ca.counterAnim?.statusTicks?.length > 0)
                  || ca.counterAction
                );
                if (hasCounter) {
                  playCounterSequence({
                    counterAnim: ca.counterAnim,
                    counterAction: ca.counterAction,
                    leadStatus: ca.leadStatus,
                    resState: res.state,
                    leadOutcome: ca.leadOutcome,
                    lostCoins: ca.lostCoins || 0,
                  });
                } else {
                  const nextLead = res.state?.party?.[0];
                  if (nextLead) lead = nextLead;
                  const nextWild2 = res.state?.wildQueue?.find((w) => w.id === wild.id);
                  if (nextWild2) wild = nextWild2;
                  refreshBoostsUi(wild.leadBoosts, wild.wildBoosts);
                  setWeatherUi(wild.weatherInfo);
                  refreshPartyStrip();
                  animating = false;
                  menu = 'root';
                  renderBottom();
                }
              });
            }
          }
        });
        return;
      }

      // FIGHT: EXECUTE TURN-BASED MOVE!
      const mvBtn = e.target.closest('[data-pick-move]');
      if (!mvBtn || mvBtn.disabled || ended) return;
      const pickedId = mvBtn.dataset.pickMove;
      const pickedObj = (wild.moveMatchups || []).find((x) => x.id === pickedId);
      const effectiveMode = pickedId === 'struggle' ? 'ko' : (pickedObj?.falseSwipe ? 'weaken' : 'ko');

      if (pickedId !== 'struggle' && isRareWild() && effectiveMode === 'ko' && !rareKoArmed) {
        rareKoArmed = true;
        const tip = el.querySelector('#pk-rare-tip');
        if (tip) {
          tip.textContent = isZh ? '⚠️ 再次点击该技能确认全力击倒闪光/传说！' : '⚠️ Click that move again to confirm KO on Shiny/Legendary!';
        }
        return;
      }

      animating = true;
      menu = 'anim';
      setNarration(isZh ? '战斗进行中…' : 'Executing turn…');

      try {
        const res = await onTurn(pickedId, effectiveMode);
        if (!res || !res.ok || !res.turnAnim) {
          animating = false;
          menu = 'fight';
          renderBottom();
          return;
        }
        const ta = res.turnAnim;
        setWeatherUi(ta.weatherInfo);
        // Queue ALL turn-start switch-in ability banners sequentially (e.g., Vulpix's Drought + Kirlia's Trace)
        const introAbilities = Array.isArray(ta.introAbilities)
          ? ta.introAbilities.filter((ab) => ab && ab.abilityEn !== 'Disguise')
          : (ta.abilityEvents || []).filter((ab) => ab && ab.abilityEn !== 'Disguise' && !ab.duringAction);

        const finishTurn = () => {
          const prevWildName = getWildName();
          const nextWild = res.state?.wildQueue?.find((w) => w.id === wild.id);
          const nextLead = res.state?.party?.[0];
          if (nextLead) lead = nextLead;
          if (nextLead) {
            setHpUi('lead', nextLead.hp ?? ta.leadEndHp ?? 0, nextLead.maxHp ?? ta.leadMaxHp ?? 50);
          } else if (ta.leadEndHp !== undefined) {
            setHpUi('lead', ta.leadEndHp, ta.leadMaxHp ?? lead.maxHp ?? 50);
          }
          const newExpPct = lead.level >= 100 ? 100 : Math.min(100, Math.round(((lead.exp || 0) / Math.max(1, lead.expNext || 100)) * 100));
          expBarEl.style.width = `${newExpPct}%`;
          leadLvEl.innerHTML = `<small>Lv.</small>${lead.level}`;
          const leadStEl = el.querySelector('#pk-lead-status');
          if (leadStEl) leadStEl.innerHTML = statusPillHtml(ta.leadStatus, isZh);

          if (ta.outcome === 'trainer_next' && nextWild) {
            // Defeated one of the Trainer's Pokémon -> play faint + EXP gain, then send out next teammate!
            Sfx.faint();
            setHpUi('wild', 0, ta.wildMaxHp ?? wild.maxHp ?? 50);
            wildImg.classList.add('anim-faint');
            if (ta.expGain > 0) {
              popSlot.innerHTML = `<div class="reward-pop">${isZh ? `+${ta.expGain} 经验 (×2)` : `+${ta.expGain} EXP (2×)`}</div>`;
            }
            const stepChips = [
              isZh ? `双倍经验 +${ta.expGain}` : `2× EXP +${ta.expGain}`,
              ...(ta.levelUps || []).map((x) => isZh ? `${x.zh} → Lv.${x.level}` : `${x.en} → Lv.${x.level}`),
            ];
            setNarration(
              isZh
                ? `⚔️ 击败了 <b>${esc(getTrainerTitle())}</b> 的 <span class="pk-hl">${esc(prevWildName)}</span>！`
                : `⚔️ KO'd <b>${esc(getTrainerTitle())}</b>'s <span class="pk-hl">${esc(prevWildName)}</span>!`,
              false,
              '',
              stepChips
            );
            after(1050, () => {
              wild = nextWild;
              Sfx.blip();
              refreshEnemyHudFromState();
              setWeatherUi(ta.weatherInfo);
              const remTxt = isZh
                ? `剩余宝可梦 ${wild.trainerTeamAlive ?? 1}/${wild.trainerTeamTotal ?? 1}`
                : `${wild.trainerTeamAlive ?? 1}/${wild.trainerTeamTotal ?? 1} Pokémon left`;
              setNarration(
                isZh
                  ? `⚔️ <b>${esc(getTrainerTitle())}</b> 派出了 <span class="pk-hl">${esc(getWildName())}</span> (Lv.${wild.level})！`
                  : `⚔️ <b>${esc(getTrainerTitle())}</b> sent out <span class="pk-hl">${esc(getWildName())}</span> (Lv.${wild.level})!`,
                false,
                '',
                [remTxt]
              );
              after(950, () => {
                animating = false;
                rareKoArmed = false;
                menu = 'root';
                renderBottom();
              });
            });
            return;
          }

          if (nextWild) wild = nextWild;
          if (ta.outcome === 'ko') {
            setHpUi('wild', 0, wild.maxHp ?? ta.wildMaxHp ?? 50);
          } else if (nextWild) {
            setHpUi('wild', nextWild.hp ?? ta.wildEndHp ?? wild.hp, nextWild.maxHp ?? ta.wildMaxHp ?? wild.maxHp);
          } else if (ta.wildEndHp !== undefined) {
            setHpUi('wild', ta.wildEndHp, ta.wildMaxHp ?? wild.maxHp ?? 50);
          }
          wildStatusEl.innerHTML = wildStatusBadgesHtml(wild, ta.wildStatus, isZh);
          refreshBoostsUi(ta.leadBoosts, ta.wildBoosts);
          setWeatherUi(ta.weatherInfo);
          refreshPartyStrip();

          if (ta.outcome === 'ko') {
            ended = true;
            Sfx.victory();
            wildImg.classList.add('anim-faint');
            popSlot.innerHTML = `<div class="reward-pop">${isZh ? `+${ta.expGain} 经验 · +${ta.coinBonus} 金币` : `+${ta.expGain} EXP · +${ta.coinBonus} Coins`}</div>`;
            const koChips = [
              ...(isTrainerBattle() ? [isZh ? '🏆 训练家双倍经验 ×2' : '🏆 Trainer 2× EXP'] : []),
              isZh ? `经验 +${ta.expGain}` : `EXP +${ta.expGain}`,
              isZh ? `金币 +${ta.coinBonus}` : `Coins +${ta.coinBonus}`,
              ...(ta.levelUps || []).map((x) => isZh ? `${x.zh} → Lv.${x.level}` : `${x.en} → Lv.${x.level}`),
            ];
            setNarration(
              isTrainerBattle()
                ? (isZh ? `🏆 战胜了 <b>${esc(getTrainerTitle())}</b>！对方的 <span class="pk-hl">${esc(getWildName())}</span> 倒下了！` : `🏆 Defeated <b>${esc(getTrainerTitle())}</b>! Foe <span class="pk-hl">${esc(getWildName())}</span> fainted!`)
                : (isZh
                  ? `野生的 <span class="pk-hl">${esc(getWildName())}</span> 倒下了！`
                  : `Wild <span class="pk-hl">${esc(getWildName())}</span> fainted!`),
              true,
              isZh ? '继续 ▶' : 'Continue ▶',
              koChips
            );
          } else if (ta.outcome === 'fainted' || ta.outcome === 'whiteout') {
            handleLeadDown(ta.outcome, ta.expGain, ta.lostCoins || 0);
          } else if (ta.outcome === 'ongoing' && ta.needsSwitch && ta.switchReason === 'pivot') {
            forcedSwitchReason = 'pivot';
            selectedPartyUid = null;
            animating = false;
            rareKoArmed = false;
            if (ta.weakened) wildImg.classList.add('anim-weakened-pulse');
            menu = 'party';
            renderBottom();
          } else {
            animating = false;
            rareKoArmed = false;
            if (ta.weakened) wildImg.classList.add('anim-weakened-pulse');
            menu = 'root';
            renderBottom();
          }
        };

        playIntroAbilities(introAbilities, () => {
          setNarration(`<span class="pk-hl">${esc(isZh ? ta.speedReasonZh : ta.speedReasonEn)}</span>`);
          after(260, () => {
            const acts = ta.actions || [];
            if (acts.length === 0) {
              runStatusTicks(ta.statusTicks || [], finishTurn);
              return;
            }
            playActionsSequence(acts, () => runStatusTicks(ta.statusTicks || [], finishTurn));
          });
        });
      } catch {
        animating = false;
        menu = 'root';
        renderBottom();
      }
    });

    if (introReveal) {
      animating = true;
      menu = 'anim';
      if (isTrainerBattle()) {
        const quote = isZh ? (wild.trainer?.quoteZh || '') : (wild.trainer?.quoteEn || '');
        setNarration(
          isZh
            ? `⚔️ <b>${esc(getTrainerTitle())}</b> 派出了 <span class="pk-hl">${esc(getWildName())}</span> (Lv.${wild.level})！`
            : `⚔️ <b>${esc(getTrainerTitle())}</b> sent out <span class="pk-hl">${esc(getWildName())}</span> (Lv.${wild.level})!`,
          false,
          '',
          quote ? [quote] : []
        );
      } else {
        const wildTitle = wild.shiny
          ? (isZh ? `✨ 闪光的野生 <b>${esc(getWildName())}</b>` : `✨ A Shiny wild <b>${esc(getWildName())}</b>`)
          : (isZh ? `野生的 <b>${esc(getWildName())}</b>` : `A wild <b>${esc(getWildName())}</b>`);
        setNarration(isZh ? `${wildTitle} (Lv.${wild.level}) 跳出来了！` : `${wildTitle} (Lv.${wild.level}) appeared!`);
      }

      const sendOutLead = () => {
        setNarration(isZh ? `去吧！<b>${esc(getLeadName())}</b>！` : `Go! <b>${esc(getLeadName())}</b>!`);
        const openMenu = () => {
          animating = false;
          menu = forcedSwitchReason ? 'party' : 'root';
          renderBottom();
        };
        if (lead.shiny) {
          after(220, () => playShinyBurst('player', openMenu));
        } else {
          after(560, openMenu);
        }
      };

      if (wild.shiny) {
        after(260, () => playShinyBurst('enemy', sendOutLead));
      } else {
        after(800, sendOutLead);
      }
    } else {
      menu = forcedSwitchReason ? 'party' : 'root';
      renderBottom();
      if (wild.shiny) after(240, () => playShinyBurst('enemy'));
    }
    return close;
  }

  // 1. BATTLE + SIGNATURE MOVE VFX ANIMATION
  function playBattle(anim, { catalog, isZh, onDone }) {
    const leadSp = findSpecies(catalog, anim.leadId);
    const wildSp = findSpecies(catalog, anim.wildId);
    const leadName = isZh ? anim.leadZh : (anim.leadEn || anim.leadZh);
    const wildName = isZh ? anim.wildZh : (anim.wildEn || anim.wildZh);
    const moveName = isZh ? anim.move.zh : anim.move.en;
    const counterName = isZh ? anim.counterMove.zh : anim.counterMove.en;
    const isKo = anim.mode === 'ko';

    const { el, after, close } = mountStage(`
      <div class="battle-arena" id="anim-arena">
        <div class="arena-top-hud">
          <div class="hp-box">
            <div class="hp-head"><span>${anim.wildShiny ? '✨' : ''}${esc(wildName)}</span><b>Lv.${anim.wildLevel}</b></div>
            <div class="hp-track"><div class="hp-fill" id="wild-hp" style="width:100%"></div></div>
          </div>
          <div class="arena-wild-wrap">
            <div class="pad"></div>
            <img id="anim-wild-img" class="arena-sprite wild-sp ${anim.wildShiny ? 'shiny-glow' : ''}"
                 src="${spriteUrl(wildSp, anim.wildShiny, true)}" alt="" />
          </div>
        </div>
        <div id="anim-vfx-slot"></div>
        <div id="anim-pop-slot" class="arena-pop-slot"></div>
        <div class="arena-bot-hud">
          <div class="arena-lead-wrap">
            <div class="pad"></div>
            <img id="anim-lead-img" class="arena-sprite lead-sp ${anim.leadShiny ? 'shiny-glow' : ''}"
                 src="${spriteUrl(leadSp, anim.leadShiny, true)}" alt="" />
          </div>
          <div class="hp-box">
            <div class="hp-head"><span>${anim.leadShiny ? '✨' : ''}${esc(leadName)}</span><b>Lv.${anim.leadLevel}</b></div>
            <div class="hp-track"><div class="hp-fill" id="lead-hp" style="width:100%"></div></div>
          </div>
        </div>
      </div>
      <div class="anim-caption" id="anim-caption">⚔️ ${esc(leadName)} ${isZh ? '使出了' : 'used'} <b>${anim.move.icon} ${esc(moveName)}</b>!</div>
      <div class="anim-footer">
        <button class="act-btn gold" style="width:100%" data-anim-close="1" id="anim-ok-btn">${isZh ? '跳过动画' : 'Skip'}</button>
      </div>
    `);

    const arena = el.querySelector('#anim-arena');
    const leadImg = el.querySelector('#anim-lead-img');
    const wildImg = el.querySelector('#anim-wild-img');
    attachSpriteFallback(wildImg, frontSpriteChain(wildSp, anim.wildShiny));
    attachSpriteFallback(leadImg, frontSpriteChain(leadSp, anim.leadShiny));
    const wildHp = el.querySelector('#wild-hp');
    const leadHp = el.querySelector('#lead-hp');
    const vfxSlot = el.querySelector('#anim-vfx-slot');
    const popSlot = el.querySelector('#anim-pop-slot');
    const caption = el.querySelector('#anim-caption');
    const okBtn = el.querySelector('#anim-ok-btn');

    // Step 1: Lead lunges + launches signature move
    after(120, () => {
      leadImg.classList.add('anim-lunge-r');
      vfxSlot.innerHTML = renderVfxHtml(anim.move, false);
      if (anim.move.vfx === 'quake') arena.classList.add('anim-shake');
    });

    // Step 2: Impact on Wild Pokémon + effectiveness badge
    after(560, () => {
      wildImg.classList.add('anim-hit');
      arena.classList.add('anim-shake');
      const effText = effBadgeText(anim.leadEff, isZh);
      if (effText) {
        popSlot.innerHTML = `<div class="eff-pop ${anim.leadEff >= 2 ? 'super' : 'resist'}">${effText}</div>`;
      }
      if (anim.won) {
        wildHp.style.width = isKo ? '0%' : '14%';
        wildHp.classList.add(isKo ? 'hp-low' : 'hp-low');
      } else {
        wildHp.style.width = '74%';
      }
    });

    after(980, () => {
      arena.classList.remove('anim-shake');
      wildImg.classList.remove('anim-hit');
      leadImg.classList.remove('anim-lunge-r');
      vfxSlot.innerHTML = '';

      if (anim.won) {
        if (isKo) {
          wildImg.classList.add('anim-faint');
          popSlot.innerHTML = `<div class="reward-pop">💥 +${anim.expGain} EXP · +${anim.coinBonus} 🪙</div>`;
          const lvStr = (anim.levelUps || []).length
            ? (isZh ? ` · 🎉 ${anim.levelUps.map((x) => `${x.zh}→Lv.${x.level}`).join('、')}` : ` · 🎉 ${anim.levelUps.map((x) => `${x.en}→Lv.${x.level}`).join(', ')}`)
            : '';
          caption.innerHTML = isZh
            ? `💥 <b>击倒成功！</b>获得海量练级经验 <b>+${anim.expGain} EXP</b> · <b>+${anim.coinBonus} 金币</b>${esc(lvStr)}`
            : `💥 <b>KO Victory!</b> Massive <b>+${anim.expGain} EXP</b> · <b>+${anim.coinBonus} Coins</b>${esc(lvStr)}`;
        } else {
          wildImg.classList.add('anim-weakened-pulse');
          popSlot.innerHTML = `<div class="reward-pop">${isZh ? '💥 残血虚弱 +35% 捕捉率' : '💥 Weakened! +35% Catch Rate'}</div>`;
          caption.innerHTML = isZh
            ? `⚔️ <b>削弱成功！</b>${esc(wildName)} 进入残血状态（+35% 捕捉率），获 <b>+${anim.expGain} EXP</b>！`
            : `⚔️ <b>Weakened!</b> ${esc(wildName)} is at low HP (+35% catch rate) · <b>+${anim.expGain} EXP</b>!`;
        }
        okBtn.textContent = isZh ? '太棒了！继续' : 'Awesome! Continue';
        if (onDone) onDone();
      } else {
        // Wild counter-attacks!
        caption.innerHTML = `⚠️ ${esc(wildName)} ${isZh ? '反击使出了' : 'countered with'} <b>${anim.counterMove.icon} ${esc(counterName)}</b>!`;
        wildImg.classList.add('anim-lunge-l');
        vfxSlot.innerHTML = renderVfxHtml(anim.counterMove, true);

        after(420, () => {
          leadImg.classList.add('anim-hit');
          arena.classList.add('anim-shake');
          leadHp.style.width = '16%';
          leadHp.classList.add('hp-low');
        });
        after(850, () => {
          arena.classList.remove('anim-shake');
          vfxSlot.innerHTML = '';
          popSlot.innerHTML = `<div class="eff-pop resist">+${anim.expGain} EXP</div>`;
          caption.innerHTML = isZh
            ? `🛡️ <b>暂未打过</b>（对方战力约 ${anim.gap}×）· 获 +${anim.expGain} 实战经验，建议换克制属性首位或升级再战！`
            : `🛡️ <b>Too strong</b> (~${anim.gap}× power) · +${anim.expGain} EXP — switch to a type-advantage lead or level up!`;
          okBtn.textContent = isZh ? '撤退整备' : 'Regroup';
          if (onDone) onDone();
        });
      }
    });

    return close;
  }

  // 2. POKÉ BALL THROW -> ABSORB -> WOBBLE -> STARBURST / BREAK FREE
  function playCatch(anim, { catalog, isZh, onDone }) {
    const sp = findSpecies(catalog, anim.wildId);
    const name = isZh ? anim.wildZh : (anim.wildEn || anim.wildZh);
    const ballCls = `ball-${anim.ballId || 'poke_ball'}`;

    const { el, after, close } = mountStage(`
      <div class="catch-stage" id="catch-stage">
        <div class="pad catch-pad"></div>
        <img id="catch-mon" class="catch-mon ${anim.wildShiny ? 'shiny-glow' : ''}"
             src="${artUrl(sp, anim.wildShiny)}" alt="${esc(name)}" />
        <div id="catch-flash" class="capture-flash"></div>
        <div id="catch-ball" class="css-pokeball ${ballCls} anim-ball-arc">
          <div class="pb-top"></div>
          <div class="pb-band"></div>
          <div class="pb-btn"></div>
        </div>
        <div id="catch-stars" class="catch-stars"></div>
      </div>
      <div class="anim-caption" id="catch-caption">${isZh ? `丢出了精灵球瞄准 ${esc(name)}…` : `Throwing Poké Ball at ${esc(name)}…`}</div>
      <div id="catch-details" class="anim-subdetails" style="display:none"></div>
      <div class="anim-footer">
        <button class="act-btn gold" style="width:100%" data-anim-close="1" id="catch-ok-btn">${isZh ? '跳过动画' : 'Skip'}</button>
      </div>
    `);

    const mon = el.querySelector('#catch-mon');
    attachSpriteFallback(mon, artSpriteChain(sp, anim.wildShiny));
    const ball = el.querySelector('#catch-ball');
    const flash = el.querySelector('#catch-flash');
    const stars = el.querySelector('#catch-stars');
    const caption = el.querySelector('#catch-caption');
    const details = el.querySelector('#catch-details');
    const okBtn = el.querySelector('#catch-ok-btn');

    // 450ms: Absorb Pokémon into Poké Ball
    after(450, () => {
      flash.classList.add('active');
      mon.classList.add('anim-absorb');
      caption.textContent = isZh ? '吸入精灵球中…' : 'Absorbing into Poké Ball…';
    });

    // 820ms: Ball drops and wobbles (1..3 times)
    after(820, () => {
      flash.classList.remove('active');
      ball.classList.remove('anim-ball-arc');
      ball.classList.add('anim-ball-center');
    });

    const totalShakes = anim.shakes || 2;
    for (let i = 0; i < totalShakes; i++) {
      after(980 + i * 440, () => {
        ball.classList.remove('anim-ball-wobble');
        void ball.offsetWidth;
        ball.classList.add('anim-ball-wobble');
        caption.textContent = (isZh ? '摇晃中' : 'Wiggling') + ' ' + '●'.repeat(i + 1) + '○'.repeat(Math.max(0, 3 - i - 1));
      });
    }

    const resolveAt = 1040 + totalShakes * 440;
    after(resolveAt, () => {
      ball.classList.remove('anim-ball-wobble');
      if (anim.caught) {
        ball.classList.add('pb-locked');
        stars.innerHTML = '<span class="cstar s1">⭐</span><span class="cstar s2">✨</span><span class="cstar s3">⭐</span>';
        caption.innerHTML = isZh
          ? `🎉 <b>收服成功！</b>${anim.wildShiny ? '✨闪光 ' : ''}${esc(name)} (Lv.${anim.wildLevel}) 已加入${anim.dest === 'party' ? '同行队伍' : '电脑箱'}！`
          : `🎉 <b>Gotcha!</b> Caught ${anim.wildShiny ? '✨ Shiny ' : ''}${esc(name)} (Lv.${anim.wildLevel})!`;
        // Reveal proud caught art & IVs right below
        after(450, () => {
          ball.style.opacity = '0';
          mon.classList.remove('anim-absorb');
          mon.classList.add('anim-caught-reveal');
          details.style.display = 'block';
          details.innerHTML = `<div>+${anim.catchExp || 0} EXP · +${anim.bonusCoins || 0} 🪙</div><div style="margin-top:4px">${esc(formatIvs(anim.ivs, isZh))}</div>`;
        });
        okBtn.textContent = isZh ? '太棒了！继续摸鱼' : 'Awesome! Continue';
      } else {
        ball.classList.add('anim-ball-burst');
        mon.classList.remove('anim-absorb');
        mon.classList.add(anim.fled ? 'anim-flee-dash' : 'anim-breakout');
        caption.innerHTML = anim.fled
          ? (isZh ? `💨 <b>${esc(name)} 挣脱并逃进了草丛…</b>` : `💨 <b>${esc(name)} broke free and fled…</b>`)
          : (isZh ? `😅 <b>差点就抓到了！</b>${esc(name)} 挣脱了出来，再丢一颗试试！` : `😅 <b>So close!</b> ${esc(name)} broke free — try another ball!`);
        okBtn.textContent = isZh ? '知道了' : 'OK';
      }
      if (onDone) onDone();
    });

    return close;
  }

  // 3. RAZZ BERRY HEART TOSS (Quick 1.0s juicy mini-animation!)
  function playBerry(anim, { catalog, isZh }) {
    const sp = findSpecies(catalog, anim.wildId);
    const name = isZh ? anim.wildZh : (anim.wildEn || anim.wildZh);
    const { el, after, close } = mountStage(`
      <div class="catch-stage" style="min-height:175px">
        <div class="pad catch-pad"></div>
        <img id="berry-mon" class="catch-mon" src="${artUrl(sp, anim.wildShiny)}" alt="" />
        <div class="berry-fly">🍓</div>
        <div id="berry-hearts" class="catch-stars"></div>
      </div>
      <div class="anim-caption">${isZh ? `🍓 喂了蔓莓果，<b>${esc(name)}</b> 变得温顺了（捕捉率 +28%）！` : `🍓 Fed a Razz Berry! <b>${esc(name)}</b> calmed down (+28% catch rate)!`}</div>
    `);
    attachSpriteFallback(el.querySelector('#berry-mon'), artSpriteChain(sp, anim.wildShiny));
    after(380, () => {
      el.querySelector('#berry-mon').classList.add('anim-happy-hop');
      el.querySelector('#berry-hearts').innerHTML = '<span class="cstar s1">💕</span><span class="cstar s2">🍓</span><span class="cstar s3">💖</span>';
    });
    after(1250, close);
    return close;
  }

  // 4. EVOLUTION WHITE-GLOW SILHOUETTE MORPH
  function playEvolve({ fromId, toId, shiny, level, bst, ivs }, { catalog, isZh, assetBase = '/assets' }) {
    const oldSp = findSpecies(catalog, fromId);
    const newSp = findSpecies(catalog, toId);
    const fromName = isZh ? oldSp.zh : oldSp.en;
    const toName = isZh ? newSp.zh : newSp.en;

    const { el, after, close } = mountStage(`
      <div class="evo-stage">
        <div class="evo-rays" id="evo-rays"></div>
        <img id="evo-img" class="evo-mon anim-evo-glow" src="${artUrl(oldSp, shiny)}" alt="" />
        <div id="evo-flash" class="capture-flash"></div>
      </div>
      <div class="anim-caption" id="evo-caption">✨ ${isZh ? `什么？！<b>${esc(fromName)}</b> 的样子……` : `What?! <b>${esc(fromName)}</b> is evolving…`}</div>
      <div id="evo-details" class="anim-subdetails" style="display:none"></div>
      <div class="anim-footer">
        <button class="act-btn gold" style="width:100%" data-anim-close="1" id="evo-ok-btn">${isZh ? '跳过动画' : 'Skip'}</button>
      </div>
    `);

    const img = el.querySelector('#evo-img');
    attachSpriteFallback(img, artSpriteChain(oldSp, shiny));
    const flash = el.querySelector('#evo-flash');
    const rays = el.querySelector('#evo-rays');
    const caption = el.querySelector('#evo-caption');
    const details = el.querySelector('#evo-details');
    const okBtn = el.querySelector('#evo-ok-btn');

    const stopBgm = Sfx.playEvolveTrack(assetBase);
    Sfx.duckBgm(true, 0.0);
    const closeWithStop = () => { stopBgm(); Sfx.duckBgm(false); close(); };
    el.querySelectorAll('[data-anim-close]').forEach((b) => {
      b.addEventListener('click', () => { stopBgm(); Sfx.duckBgm(false); });
    });

    // Accelerating silhouette morph pulses synced to the Evolution BGM!
    after(780, () => { flash.classList.add('active'); });
    after(920, () => { flash.classList.remove('active'); });
    after(1420, () => { flash.classList.add('active'); });
    after(1540, () => { flash.classList.remove('active'); });
    after(2020, () => { flash.classList.add('active'); });
    after(2250, () => {
      img.src = artUrl(newSp, shiny);
      attachSpriteFallback(img, artSpriteChain(newSp, shiny));
      img.classList.remove('anim-evo-glow');
      img.classList.add('anim-caught-reveal');
      if (shiny) img.classList.add('shiny-glow');
      rays.classList.add('active');
      flash.classList.remove('active');
      if (shiny) after(420, () => Sfx.shiny());
      caption.innerHTML = isZh
        ? `🎉 <b>恭喜！${esc(fromName)} 进化成了 ${esc(toName)}！</b>`
        : `🎉 <b>Congratulations! ${esc(fromName)} evolved into ${esc(toName)}!</b>`;
      after(1900, () => Sfx.duckBgm(false));
      details.style.display = 'block';
      details.innerHTML = `<div>Lv.${level} · ${isZh ? `种族总值跃升至 ${bst || newSp.bst}！` : `BST jumped to ${bst || newSp.bst}!`}</div>${ivs ? `<div style="margin-top:4px">${esc(formatIvs(ivs, isZh))}</div>` : ''}`;
      okBtn.textContent = isZh ? '太棒了！继续摸鱼' : 'Awesome! Continue';
    });

    return closeWithStop;
  }

  // 5. EGG WOBBLE -> CRACK -> BABY HATCH
  function playHatch({ pokemon, dest }, { catalog, isZh }) {
    const sp = findSpecies(catalog, pokemon.speciesId);
    const name = isZh ? sp.zh : sp.en;

    const { el, after, close } = mountStage(`
      <div class="evo-stage">
        <div class="evo-rays" id="hatch-rays"></div>
        <div id="hatch-egg" class="big-egg anim-egg-wobble">🥚</div>
        <img id="hatch-img" class="evo-mon" style="display:none" src="${artUrl(sp, pokemon.shiny)}" alt="" />
        <div id="hatch-flash" class="capture-flash"></div>
      </div>
      <div class="anim-caption" id="hatch-caption">🥚 ${isZh ? '咦？宝可梦蛋好像要破壳了……' : 'Oh? The Pokémon Egg is hatching…'}</div>
      <div id="hatch-details" class="anim-subdetails" style="display:none"></div>
      <div class="anim-footer">
        <button class="act-btn gold" style="width:100%" data-anim-close="1" id="hatch-ok-btn">${isZh ? '跳过动画' : 'Skip'}</button>
      </div>
    `);

    const egg = el.querySelector('#hatch-egg');
    const img = el.querySelector('#hatch-img');
    attachSpriteFallback(img, artSpriteChain(sp, pokemon.shiny));
    const flash = el.querySelector('#hatch-flash');
    const rays = el.querySelector('#hatch-rays');
    const caption = el.querySelector('#hatch-caption');
    const details = el.querySelector('#hatch-details');
    const okBtn = el.querySelector('#hatch-ok-btn');

    Sfx.hatchFanfare();
    after(980, () => { flash.classList.add('active'); });
    after(1180, () => {
      egg.style.display = 'none';
      img.style.display = 'block';
      img.classList.add('anim-caught-reveal');
      if (pokemon.shiny) img.classList.add('shiny-glow');
      rays.classList.add('active');
      flash.classList.remove('active');
      caption.innerHTML = isZh
        ? `🐣 <b>破壳诞生！</b>${pokemon.shiny ? '✨闪光 ' : ''}${esc(name)} (Lv.1 · ${dest === 'party' ? '已入队' : '已入电脑箱'})！`
        : `🐣 <b>Hatched!</b> ${pokemon.shiny ? '✨ Shiny ' : ''}${esc(name)} (Lv.1 · ${dest === 'party' ? 'Joined Party' : 'Sent to Box'})!`;
      details.style.display = 'block';
      details.innerHTML = `<div>${esc(formatIvs(pokemon.ivs, isZh))}</div>`;
      okBtn.textContent = isZh ? '太棒了！继续摸鱼' : 'Awesome! Continue';
    });

    return close;
  }

  const api = { Sfx, frontSpriteChain, backSpriteChain, artSpriteChain, spriteUrl, artUrl, attachSpriteFallback, preloadBattleBgs, playBattleWipe, playTallGrassEncounter, openTurnBattle, playBattle, playCatch, playBerry, playEvolve, playHatch };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.RanchAnim = api;
})(typeof window !== 'undefined' ? window : globalThis);
