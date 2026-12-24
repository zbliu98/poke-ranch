// 16-Bit Pixel-Art Auto-Tile Atlas Generator (LDtk / Tiled 4-bit Auto-Layer Inspired)
// Bakes crisp 16x16 pixel-art tiles per zone into cached offscreen canvases for both
// PixiJS v8 WebGL sprites and 2D Canvas fallback — zero external image dependencies!
(function (global) {
  const PALETTES = {
    viridian_forest: {
      wallTop: '#1d4d32', wallTopHi: '#2f7249', wallTopLo: '#123622',
      wallFace: '#3d3a35', wallFaceHi: '#57524b', wallFaceLo: '#262320', wallTrim: '#4ade80',
      floorA: '#3d6b45', floorB: '#36603e', floorHi: '#4e8355', floorLo: '#294c31',
      pathA: '#b8945e', pathB: '#a68350', pathHi: '#d4b37d', pathLo: '#7c5e36',
      grassLo: '#14532d', grassMid: '#22c55e', grassHi: '#86efac',
      accent: '#fde047', accentGlow: 'rgba(254, 240, 138, 0.35)', propType: 'vine',
    },
    cerulean_cave: {
      wallTop: '#1b2d47', wallTopHi: '#2e4a73', wallTopLo: '#101c2e',
      wallFace: '#2c415e', wallFaceHi: '#44628c', wallFaceLo: '#192638', wallTrim: '#38bdf8',
      floorA: '#304969', floorB: '#283f5c', floorHi: '#405e85', floorLo: '#1f324a',
      pathA: '#5f7796', pathB: '#526885', pathHi: '#7b95b5', pathLo: '#3d5069',
      grassLo: '#0c4a6e', grassMid: '#06b6d4', grassHi: '#a5f3fc',
      accent: '#38bdf8', accentGlow: 'rgba(56, 189, 248, 0.38)', propType: 'crystal',
    },
    victory_road: {
      wallTop: '#5e2918', wallTopHi: '#853c24', wallTopLo: '#3d190e',
      wallFace: '#7a3b22', wallFaceHi: '#9e5232', wallFaceLo: '#4a2112', wallTrim: '#fb923c',
      floorA: '#945b39', floorB: '#855031', floorHi: '#b0714a', floorLo: '#6b3e24',
      pathA: '#cfa06b', pathB: '#bd8f5b', pathHi: '#e6ba85', pathLo: '#8c6438',
      grassLo: '#78350f', grassMid: '#d97706', grassHi: '#fde68a',
      accent: '#fb923c', accentGlow: 'rgba(251, 146, 60, 0.38)', propType: 'ember',
    },
    paldea_crater: {
      wallTop: '#241e54', wallTopHi: '#3d3385', wallTopLo: '#141033',
      wallFace: '#312b6e', wallFaceHi: '#4e44a3', wallFaceLo: '#1b1642', wallTrim: '#c084fc',
      floorA: '#2e2a61', floorB: '#262252', floorHi: '#423c85', floorLo: '#1d1a42',
      pathA: '#7582ab', pathB: '#657299', pathHi: '#97a6d1', pathLo: '#485273',
      grassLo: '#115e59', grassMid: '#10b981', grassHi: '#a7f3d0',
      accent: '#c084fc', accentGlow: 'rgba(192, 132, 252, 0.42)', propType: 'circuit',
    },
  };

  const atlasCache = new Map();

  function makeOffscreen(w, h) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function paintTile16(fn) {
    const c = makeOffscreen(16, 16);
    if (!c) return null;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    fn(ctx);
    return c;
  }

  // Bake crisp 16x16 pixel-art tileset for a zone (cached once per zone!)
  function getZoneTileset(zoneId) {
    const key = PALETTES[zoneId] ? zoneId : 'viridian_forest';
    if (atlasCache.has(key)) return atlasCache.get(key);
    const p = PALETTES[key];

    const floorVariants = [0, 1, 2, 3].map((v) => paintTile16((ctx) => {
      ctx.fillStyle = v % 2 === 0 ? p.floorA : p.floorB;
      ctx.fillRect(0, 0, 16, 16);
      // Subtle beveled flagstone border
      ctx.fillStyle = p.floorHi;
      ctx.fillRect(1, 1, 14, 1);
      ctx.fillRect(1, 1, 1, 14);
      ctx.fillStyle = p.floorLo;
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillRect(15, 0, 1, 16);
      // Organic pixel details per variant
      if (v === 1) {
        ctx.fillStyle = p.floorLo;
        ctx.fillRect(4, 6, 3, 1); ctx.fillRect(6, 7, 2, 1);
        ctx.fillStyle = p.floorHi;
        ctx.fillRect(11, 11, 2, 2);
      } else if (v === 2) {
        ctx.fillStyle = p.floorHi;
        ctx.fillRect(3, 10, 2, 1); ctx.fillRect(10, 4, 2, 2);
        if (p.propType === 'vine') { ctx.fillStyle = '#fef08a'; ctx.fillRect(11, 4, 1, 1); }
        if (p.propType === 'crystal') { ctx.fillStyle = '#7dd3fc'; ctx.fillRect(10, 4, 1, 2); }
      } else if (v === 3) {
        ctx.fillStyle = p.floorLo;
        ctx.fillRect(8, 3, 1, 4); ctx.fillRect(8, 7, 3, 1);
      }
    }));

    const pathVariants = [0, 1].map((v) => paintTile16((ctx) => {
      ctx.fillStyle = v === 0 ? p.pathA : p.pathB;
      ctx.fillRect(0, 0, 16, 16);
      // Carved cobblestone pavers
      ctx.fillStyle = p.pathLo;
      ctx.fillRect(0, 7, 16, 1);
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillRect(v === 0 ? 7 : 10, 0, 1, 8);
      ctx.fillRect(v === 0 ? 12 : 4, 8, 1, 8);
      ctx.fillStyle = p.pathHi;
      ctx.fillRect(1, 1, 5, 1);
      ctx.fillRect(1, 9, 9, 1);
    }));

    // 2.5D Wall Face (walls whose south neighbor is walkable floor)
    const wallFace = paintTile16((ctx) => {
      // Upper parapet cap
      ctx.fillStyle = p.wallTop;
      ctx.fillRect(0, 0, 16, 7);
      ctx.fillStyle = p.wallTopHi;
      ctx.fillRect(0, 6, 16, 2);
      // Vertical masonry cliff face
      ctx.fillStyle = p.wallFace;
      ctx.fillRect(0, 8, 16, 8);
      ctx.fillStyle = p.wallFaceLo;
      ctx.fillRect(0, 11, 16, 1);
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillRect(5, 8, 1, 4);
      ctx.fillRect(12, 12, 1, 4);
      ctx.fillStyle = p.wallFaceHi;
      ctx.fillRect(1, 9, 3, 1);
      ctx.fillRect(7, 9, 5, 1);
      ctx.fillRect(2, 13, 6, 1);
      // Zone-signature trim (vines / crystal / ember / circuit)
      ctx.fillStyle = p.wallTrim;
      if (p.propType === 'vine') {
        ctx.fillRect(2, 6, 2, 4); ctx.fillRect(3, 10, 1, 2);
        ctx.fillRect(11, 6, 2, 3);
      } else if (p.propType === 'crystal') {
        ctx.fillRect(3, 9, 2, 3); ctx.fillStyle = '#e0f2fe'; ctx.fillRect(3, 9, 1, 1);
      } else if (p.propType === 'ember') {
        ctx.fillRect(6, 11, 4, 1); ctx.fillRect(9, 12, 2, 1);
      } else {
        ctx.fillRect(0, 7, 16, 1); ctx.fillRect(7, 8, 2, 6);
      }
    });

    // Solid Interior Wall Top (walls surrounded by wall on south)
    const wallTop = paintTile16((ctx) => {
      ctx.fillStyle = p.wallTop;
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = p.wallTopLo;
      ctx.fillRect(2, 3, 4, 2);
      ctx.fillRect(10, 10, 4, 2);
      ctx.fillStyle = p.wallTopHi;
      ctx.fillRect(3, 2, 3, 1);
      ctx.fillRect(11, 9, 3, 1);
    });

    // Authentic 16×16 GBA/NDS Layered Crown Tall-Grass Pixel Matrices (each row strictly 16 chars)
    const GRASS_IDLE_0 = [
      '................',
      '.......LL.......',
      '..LL..LHHL..LL..',
      '.LHML.LMML.LMHL.',
      '.LMML.LMML.LMML.',
      '..LMMLHMMHLMML..',
      '.LLMMLLMMLLMMLL.',
      'LHMMLLLLLLLLMMHL',
      'LMMMLHML.LMHMMML',
      '.LMMLLMMLMMLLML.',
      '.LMMMMLMMMMLMML.',
      '..LLMMMMMMMMLL..',
      '..LLLLLLLLLLLL..',
      '.dLLLLLLLLLLLLd.',
      '..dddddddddddd..',
      '................',
    ];
    const GRASS_IDLE_1 = [
      '................',
      '........LL......',
      '...LL..LHHL..LL.',
      '..LHML.LMML.LMHL',
      '.LMML..LMML.LMML',
      '..LMMLHMMHLMML..',
      '.LLMMLLMMLLMMLL.',
      'LHMMLLLLLLLLMMHL',
      'LMMMLHML.LMHMMML',
      '.LMMLLMMLMMLLML.',
      '.LMMMMLMMMMLMML.',
      '..LLMMMMMMMMLL..',
      '..LLLLLLLLLLLL..',
      '.dLLLLLLLLLLLLd.',
      '..dddddddddddd..',
      '................',
    ];

    // 4-Frame Poké Radar / Gen 5 Shaking Grass Pixel Matrices (roots anchored at rows 11..14!)
    const RUSTLE_0 = [
      '.......LL.......',
      '..LL..LWWL..LL..',
      '.LWHL.LHHM.LHWL.',
      '.LMML.LMML.LMML.',
      '.LLMMLHMMHLMMLL.',
      'LWMMLLMMMMLLMMWL',
      'LHMML.LMML.LMMHL',
      '.LMMLLHMMHLLMMH.',
      '.LMMMMLMMMMLMML.',
      '.LLMMMMMMMMMMLL.',
      '..LMMMMMMMMMML..',
      '..LLMMMMMMMMLL..',
      '..LLLLLLLLLLLL..',
      '.dLLLLLLLLLLLLd.',
      '..dddddddddddd..',
      '................',
    ];
    const RUSTLE_1 = [
      '.....LL.........',
      'LL..LWWL....HW..',
      'WHL.LHHML..LL...',
      'LMML.LMML.LWHL..',
      '.LMML.LMMLLMML..',
      'LWMMLLMMMMLMMWL.',
      '.LHMML.LMMLLMMHL',
      '.LMMLL.HMMHLMML.',
      '..LMMMMLMMMMLML.',
      '.LLMMMMMMMMMMLL.',
      '..LMMMMMMMMMML..',
      '..LLMMMMMMMMLL..',
      '..LLLLLLLLLLLL..',
      '.dLLLLLLLLLLLLd.',
      '..dddddddddddd..',
      '................',
    ];
    const RUSTLE_2 = [
      '.LL..........LL.',
      'LWWL..LL.LL.LWWL',
      'LHHML.WH.HW.LMHL',
      '.LMML.LM.ML.LMML',
      'LLMMLLML.LMLLMML',
      'WMMLLMM...MMLLMW',
      'LHMMLML...MLMMHL',
      '.LMMLLM...MLLML.',
      '.LMMMMLMMMMLMML.',
      '.LLMMMMMMMMMMLL.',
      '..LMMMMMMMMMML..',
      '..LLMMMMMMMMLL..',
      '..LLLLLLLLLLLL..',
      '.dLLLLLLLLLLLLd.',
      '..dddddddddddd..',
      '................',
    ];
    const RUSTLE_3 = RUSTLE_1.map((row) => row.split('').reverse().join(''));

    const paintGrassMatrix = (rows, cmap, transparentBg = false) => paintTile16((ctx) => {
      if (!transparentBg) {
        ctx.fillStyle = p.floorB;
        ctx.fillRect(0, 0, 16, 16);
      } else {
        ctx.clearRect(0, 0, 16, 16);
      }
      for (let y = 0; y < 16; y++) {
        const line = rows[y];
        for (let x = 0; x < 16; x++) {
          const ch = line[x];
          if (ch === '.' || (transparentBg && ch === 'd') || !cmap[ch]) continue;
          ctx.fillStyle = cmap[ch];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    });

    const baseGrassMap = { d: p.floorLo, L: p.grassLo, M: p.grassMid, H: p.grassHi, W: '#ecfccb' };
    // Vibrant sun-kissed lime contrast for active rustling grass so it pops cleanly from calm grass
    const rustleGrassMap = {
      d: p.floorLo,
      L: p.grassLo,
      M: p.grassHi,
      H: '#d9f99d',
      W: '#fef9c3',
    };
    const shinyGrassMap = { d: p.floorLo, L: '#14532d', M: '#84cc16', H: '#fde047', W: '#ffffff' };
    const legendGrassMap = { d: p.floorLo, L: '#2e1065', M: '#7c3aed', H: '#d8b4fe', W: '#e0f2fe' };

    const grassFrames = [GRASS_IDLE_0, GRASS_IDLE_1].map((g) => paintGrassMatrix(g, baseGrassMap, false));
    // Transparent-background 16×16 OAM grass tuft sprites so floor flagstones stay rock-solid while the bush shakes!
    const rustleFrames = [RUSTLE_0, RUSTLE_1, RUSTLE_2, RUSTLE_3].map((g) => paintGrassMatrix(g, rustleGrassMap, true));
    const shinyRustleFrames = [RUSTLE_0, RUSTLE_1, RUSTLE_2, RUSTLE_3].map((g) => paintGrassMatrix(g, shinyGrassMap, true));
    const legendRustleFrames = [RUSTLE_0, RUSTLE_1, RUSTLE_2, RUSTLE_3].map((g) => paintGrassMatrix(g, legendGrassMap, true));

    // Exit Stairs (Unlocked Golden Rune vs Locked Iron Grate)
    const makeStairs = (unlocked) => paintTile16((ctx) => {
      ctx.fillStyle = '#090e16';
      ctx.fillRect(0, 0, 16, 16);
      const c1 = unlocked ? '#cbd5e1' : '#475569';
      const c2 = unlocked ? '#94a3b8' : '#334155';
      for (let s = 0; s < 4; s++) {
        ctx.fillStyle = s % 2 === 0 ? c1 : c2;
        ctx.fillRect(2 + s, 2 + s * 3, 12 - s * 2, 2);
      }
      ctx.strokeStyle = unlocked ? '#fde047' : '#64748b';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 14, 14);
      if (!unlocked) {
        // Iron lock bars across stairs
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(5, 2, 2, 12);
        ctx.fillRect(9, 2, 2, 12);
      }
    });

    const out = {
      palette: p,
      floorVariants,
      pathVariants,
      wallFace,
      wallTop,
      grassFrames,
      rustleFrames,
      shinyRustleFrames,
      legendRustleFrames,
      stairsOpen: makeStairs(true),
      stairsLocked: makeStairs(false),
    };
    atlasCache.set(key, out);
    return out;
  }

  const api = { PALETTES, getZoneTileset };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.RanchTileset = api;
})(typeof window !== 'undefined' ? window : globalThis);
