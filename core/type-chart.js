// 18-Type Official Pokémon Type Effectiveness Chart (Gen 6+)
(function (global) {
  const TYPES = {
    normal:   { zh: '一般', color: '#9FA19F', bg: 'rgba(159, 161, 159, 0.22)' },
    fire:     { zh: '火',   color: '#E62829', bg: 'rgba(230, 40, 41, 0.22)' },
    water:    { zh: '水',   color: '#2980EF', bg: 'rgba(41, 128, 239, 0.22)' },
    electric: { zh: '电',   color: '#FAC000', bg: 'rgba(250, 192, 0, 0.22)' },
    grass:    { zh: '草',   color: '#3FA129', bg: 'rgba(63, 161, 41, 0.22)' },
    ice:      { zh: '冰',   color: '#3DCEF3', bg: 'rgba(61, 206, 243, 0.22)' },
    fighting: { zh: '格斗', color: '#FF8000', bg: 'rgba(255, 128, 0, 0.22)' },
    poison:   { zh: '毒',   color: '#9141CB', bg: 'rgba(145, 65, 203, 0.22)' },
    ground:   { zh: '地面', color: '#915121', bg: 'rgba(145, 81, 33, 0.24)' },
    flying:   { zh: '飞行', color: '#81B9EF', bg: 'rgba(129, 185, 239, 0.22)' },
    psychic:  { zh: '超能', color: '#EF4179', bg: 'rgba(239, 65, 121, 0.22)' },
    bug:      { zh: '虫',   color: '#91A119', bg: 'rgba(145, 161, 25, 0.22)' },
    rock:     { zh: '岩石', color: '#AFA981', bg: 'rgba(175, 169, 129, 0.22)' },
    ghost:    { zh: '幽灵', color: '#704170', bg: 'rgba(112, 65, 112, 0.26)' },
    dragon:   { zh: '龙',   color: '#5060E1', bg: 'rgba(80, 96, 225, 0.24)' },
    dark:     { zh: '恶',   color: '#624D4E', bg: 'rgba(124, 98, 100, 0.28)' },
    steel:    { zh: '钢',   color: '#60A1B8', bg: 'rgba(96, 161, 184, 0.22)' },
    fairy:    { zh: '妖精', color: '#EF70EF', bg: 'rgba(239, 112, 239, 0.22)' },
  };

  // Attacking type -> { defendingType: multiplier } (omitted = 1)
  const CHART = {
    normal:   { rock: 0.5, ghost: 0, steel: 0.5 },
    fire:     { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
    water:    { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
    electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
    grass:    { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
    ice:      { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
    fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
    poison:   { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
    ground:   { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
    flying:   { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
    psychic:  { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
    bug:      { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
    rock:     { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
    ghost:    { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
    dragon:   { dragon: 2, steel: 0.5, fairy: 0 },
    dark:     { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
    steel:    { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
    fairy:    { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
  };

  function getTypeEffectiveness(moveType, defenderTypes) {
    const row = CHART[moveType] || {};
    let mult = 1;
    for (const defType of defenderTypes) {
      if (defType && Object.prototype.hasOwnProperty.call(row, defType)) {
        mult *= row[defType];
      }
    }
    return mult;
  }

  function getEffectivenessLabel(mult) {
    if (mult === 0) return { text: '无效 0×', tone: 'immune' };
    if (mult === 0.25) return { text: '极微弱 0.25×', tone: 'resist-4' };
    if (mult === 0.5) return { text: '效果不好 0.5×', tone: 'resist' };
    if (mult === 2) return { text: '效果拔群 2×', tone: 'super' };
    if (mult === 4) return { text: '四倍克制 4×', tone: 'super-4' };
    return { text: '正常 1×', tone: 'neutral' };
  }

  const api = { TYPES, CHART, getTypeEffectiveness, getEffectivenessLabel };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.PokeTypes = api;
})(typeof window !== 'undefined' ? window : globalThis);
