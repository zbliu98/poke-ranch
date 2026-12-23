// Authentic Main-Series Pokémon Moves, Species 4-Move Loadouts & TM Compatibility (67 Species)
// TMs can be exchanged using Rare Candies (🍬 神奇糖果), with strict game-accurate species learnsets.
(function (global) {
  const MOVES = {
    // Normal
    tackle:        { id: 'tackle',        zh: '撞击',     en: 'Tackle',         type: 'normal',   cat: 'phys',   power: 40,  pp: 35, contact: true,  icon: '💢', color: '#9ca3af', vfx: 'orb' },
    quick_attack:  { id: 'quick_attack',  zh: '电光一闪', en: 'Quick Attack',   type: 'normal',   cat: 'phys',   power: 40,  pp: 30, priority: 1, contact: true,  icon: '💨', color: '#cbd5e1', vfx: 'slash' },
    body_slam:     { id: 'body_slam',     zh: '泰山压顶', en: 'Body Slam',      type: 'normal',   cat: 'phys',   power: 85,  pp: 15, contact: true,  icon: '💥', color: '#9ca3af', vfx: 'quake' },
    hyper_beam:    { id: 'hyper_beam',    zh: '破坏光线', en: 'Hyper Beam',     type: 'normal',   cat: 'spec',   power: 150, pp: 5,  contact: false, icon: '🌟', color: '#f59e0b', vfx: 'beam' },
    false_swipe:   { id: 'false_swipe',   zh: '点到为止', en: 'False Swipe',    type: 'normal',   cat: 'phys',   power: 40,  pp: 40, contact: true,  icon: '🗡️', color: '#e2e8f0', vfx: 'slash', falseSwipe: true },
    splash:        { id: 'splash',        zh: '跃起',     en: 'Splash',         type: 'normal',   cat: 'status', power: 0,   pp: 40, contact: false, icon: '💦', color: '#93c5fd', vfx: 'ring' },
    transform:     { id: 'transform',     zh: '变身',     en: 'Transform',      type: 'normal',   cat: 'status', power: 0,   pp: 10, contact: false, icon: '🟣', color: '#c084fc', vfx: 'ring' },
    extreme_speed: { id: 'extreme_speed', zh: '神速',     en: 'Extreme Speed',  type: 'normal',   cat: 'phys',   power: 80,  pp: 5,  priority: 2, contact: true,  icon: '⚡', color: '#f8fafc', vfx: 'slash' },

    // Fire
    ember:         { id: 'ember',         zh: '火花',     en: 'Ember',          type: 'fire',     cat: 'spec',   power: 40,  pp: 25, contact: false, icon: '🔥', color: '#fb923c', vfx: 'orb' },
    flamethrower:  { id: 'flamethrower',  zh: '喷射火焰', en: 'Flamethrower',   type: 'fire',     cat: 'spec',   power: 90,  pp: 15, contact: false, icon: '🔥', color: '#f97316', vfx: 'beam' },
    flare_blitz:   { id: 'flare_blitz',   zh: '闪焰冲锋', en: 'Flare Blitz',    type: 'fire',     cat: 'phys',   power: 120, pp: 15, contact: true,  icon: '🔥', color: '#ea580c', vfx: 'orb' },
    fiery_dance:   { id: 'fiery_dance',   zh: '火之舞',   en: 'Fiery Dance',    type: 'fire',     cat: 'spec',   power: 80,  pp: 10, contact: false, icon: '🔥', color: '#f97316', vfx: 'ring' },

    // Water
    water_gun:     { id: 'water_gun',     zh: '水枪',     en: 'Water Gun',      type: 'water',    cat: 'spec',   power: 40,  pp: 25, contact: false, icon: '💧', color: '#60a5fa', vfx: 'beam' },
    surf:          { id: 'surf',          zh: '冲浪',     en: 'Surf',           type: 'water',    cat: 'spec',   power: 90,  pp: 15, contact: false, icon: '🌊', color: '#2563eb', vfx: 'beam' },
    waterfall:     { id: 'waterfall',     zh: '攀瀑',     en: 'Waterfall',      type: 'water',    cat: 'phys',   power: 80,  pp: 15, contact: true,  icon: '🌊', color: '#3b82f6', vfx: 'orb' },
    water_shuriken:{ id: 'water_shuriken',zh: '飞水手里剑', en: 'Water Shuriken', type: 'water',  cat: 'spec',   power: 15,  pp: 20, priority: 1, multiHit: '2-5', contact: false, icon: '💠', color: '#0284c7', vfx: 'slash' },
    hydro_pump:    { id: 'hydro_pump',    zh: '水炮',     en: 'Hydro Pump',     type: 'water',    cat: 'spec',   power: 110, pp: 5,  contact: false, icon: '🌊', color: '#1d4ed8', vfx: 'beam' },

    // Grass
    vine_whip:     { id: 'vine_whip',     zh: '藤鞭',     en: 'Vine Whip',      type: 'grass',    cat: 'phys',   power: 45,  pp: 25, contact: true,  icon: '🌿', color: '#4ade80', vfx: 'slash' },
    razor_leaf:    { id: 'razor_leaf',    zh: '飞叶快刀', en: 'Razor Leaf',     type: 'grass',    cat: 'phys',   power: 55,  pp: 25, contact: false, icon: '🍃', color: '#22c55e', vfx: 'slash' },
    energy_ball:   { id: 'energy_ball',   zh: '能量球',   en: 'Energy Ball',    type: 'grass',    cat: 'spec',   power: 90,  pp: 10, contact: false, icon: '🟢', color: '#16a34a', vfx: 'orb' },
    leaf_blade:    { id: 'leaf_blade',    zh: '叶刃',     en: 'Leaf Blade',     type: 'grass',    cat: 'phys',   power: 90,  pp: 15, contact: true,  icon: '🍃', color: '#15803d', vfx: 'slash' },

    // Electric
    thunderbolt:   { id: 'thunderbolt',   zh: '十万伏特', en: 'Thunderbolt',    type: 'electric', cat: 'spec',   power: 90,  pp: 15, contact: false, icon: '⚡', color: '#eab308', vfx: 'bolt' },
    discharge:     { id: 'discharge',     zh: '放电',     en: 'Discharge',      type: 'electric', cat: 'spec',   power: 80,  pp: 15, contact: false, icon: '⚡', color: '#facc15', vfx: 'bolt' },

    // Ice
    ice_beam:      { id: 'ice_beam',      zh: '急冻光线', en: 'Ice Beam',       type: 'ice',      cat: 'spec',   power: 90,  pp: 10, contact: false, icon: '❄️', color: '#38bdf8', vfx: 'beam' },

    // Fighting
    brick_break:   { id: 'brick_break',   zh: '劈瓦',     en: 'Brick Break',    type: 'fighting', cat: 'phys',   power: 75,  pp: 15, contact: true,  icon: '🥊', color: '#f97316', vfx: 'slash' },
    aura_sphere:   { id: 'aura_sphere',   zh: '波导弹',   en: 'Aura Sphere',    type: 'fighting', cat: 'spec',   power: 80,  pp: 20, contact: false, icon: '🔵', color: '#2563eb', vfx: 'orb' },
    close_combat:  { id: 'close_combat',  zh: '近身战',   en: 'Close Combat',   type: 'fighting', cat: 'phys',   power: 120, pp: 5,  contact: true,  icon: '🥊', color: '#dc2626', vfx: 'slash' },

    // Poison
    sludge_bomb:   { id: 'sludge_bomb',   zh: '污泥炸弹', en: 'Sludge Bomb',    type: 'poison',   cat: 'spec',   power: 90,  pp: 10, contact: false, icon: '☠️', color: '#a855f7', vfx: 'orb' },

    // Ground
    mud_shot:      { id: 'mud_shot',      zh: '泥巴射击', en: 'Mud Shot',       type: 'ground',   cat: 'spec',   power: 55,  pp: 15, contact: false, icon: '🟤', color: '#b45309', vfx: 'orb' },
    dig:           { id: 'dig',           zh: '挖洞',     en: 'Dig',            type: 'ground',   cat: 'phys',   power: 80,  pp: 10, contact: true,  icon: '⛏️', color: '#92400e', vfx: 'quake' },
    earthquake:    { id: 'earthquake',    zh: '地震',     en: 'Earthquake',     type: 'ground',   cat: 'phys',   power: 100, pp: 10, contact: false, icon: '🌋', color: '#b45309', vfx: 'quake' },

    // Flying
    wing_attack:   { id: 'wing_attack',   zh: '翅膀攻击', en: 'Wing Attack',    type: 'flying',   cat: 'phys',   power: 60,  pp: 35, contact: true,  icon: '🪶', color: '#93c5fd', vfx: 'slash' },
    air_slash:     { id: 'air_slash',     zh: '空气斩',   en: 'Air Slash',      type: 'flying',   cat: 'spec',   power: 75,  pp: 15, contact: false, icon: '🌪️', color: '#60a5fa', vfx: 'slash' },
    dragon_ascent: { id: 'dragon_ascent', zh: '画龙点睛', en: 'Dragon Ascent',  type: 'flying',   cat: 'phys',   power: 120, pp: 5,  contact: true,  icon: '🐉', color: '#10b981', vfx: 'beam' },

    // Psychic
    confusion:     { id: 'confusion',     zh: '念力',     en: 'Confusion',      type: 'psychic',  cat: 'spec',   power: 50,  pp: 25, contact: false, icon: '🔮', color: '#f472b6', vfx: 'ring' },
    psychic:       { id: 'psychic',       zh: '精神强念', en: 'Psychic',        type: 'psychic',  cat: 'spec',   power: 90,  pp: 10, contact: false, icon: '🔮', color: '#ec4899', vfx: 'ring' },
    psystrike:     { id: 'psystrike',     zh: '精神击破', en: 'Psystrike',      type: 'psychic',  cat: 'spec',   power: 100, pp: 10, contact: false, icon: '🔮', color: '#db2777', vfx: 'ring' },
    zen_headbutt:  { id: 'zen_headbutt',  zh: '意念头锤', en: 'Zen Headbutt',   type: 'psychic',  cat: 'phys',   power: 80,  pp: 15, contact: true,  icon: '🧠', color: '#e879f9', vfx: 'orb' },

    // Bug
    x_scissor:     { id: 'x_scissor',     zh: '十字剪',   en: 'X-Scissor',      type: 'bug',      cat: 'phys',   power: 80,  pp: 15, contact: true,  icon: '✂️', color: '#84cc16', vfx: 'slash' },
    bug_buzz:      { id: 'bug_buzz',      zh: '虫鸣',     en: 'Bug Buzz',       type: 'bug',      cat: 'spec',   power: 90,  pp: 10, contact: false, icon: '🪲', color: '#65a30d', vfx: 'ring' },
    u_turn:        { id: 'u_turn',        zh: '急速折返', en: 'U-turn',         type: 'bug',      cat: 'phys',   power: 70,  pp: 20, contact: true,  icon: '🔄', color: '#84cc16', vfx: 'slash' },

    // Rock
    rock_slide:    { id: 'rock_slide',    zh: '岩崩',     en: 'Rock Slide',     type: 'rock',     cat: 'phys',   power: 75,  pp: 10, contact: false, icon: '🪨', color: '#a8a29e', vfx: 'quake' },
    stone_edge:    { id: 'stone_edge',    zh: '尖石攻击', en: 'Stone Edge',     type: 'rock',     cat: 'phys',   power: 100, pp: 5,  contact: false, icon: '🪨', color: '#78716c', vfx: 'slash' },

    // Ghost
    shadow_claw:   { id: 'shadow_claw',   zh: '暗影爪',   en: 'Shadow Claw',    type: 'ghost',    cat: 'phys',   power: 70,  pp: 15, contact: true,  icon: '🐾', color: '#7e22ce', vfx: 'slash' },
    shadow_ball:   { id: 'shadow_ball',   zh: '暗影球',   en: 'Shadow Ball',    type: 'ghost',    cat: 'spec',   power: 80,  pp: 15, contact: false, icon: '👻', color: '#6b21a8', vfx: 'orb' },

    // Dragon
    dragon_breath: { id: 'dragon_breath', zh: '龙息',     en: 'Dragon Breath',  type: 'dragon',   cat: 'spec',   power: 60,  pp: 20, contact: false, icon: '🐉', color: '#818cf8', vfx: 'beam' },
    dragon_claw:   { id: 'dragon_claw',   zh: '龙爪',     en: 'Dragon Claw',    type: 'dragon',   cat: 'phys',   power: 80,  pp: 15, contact: true,  icon: '🐉', color: '#6366f1', vfx: 'slash' },
    dragon_darts:  { id: 'dragon_darts',  zh: '龙箭',     en: 'Dragon Darts',   type: 'dragon',   cat: 'phys',   power: 50,  pp: 10, multiHit: '2', contact: false, icon: '🎯', color: '#4f46e5', vfx: 'beam' },
    draco_meteor:  { id: 'draco_meteor',  zh: '流星群',   en: 'Draco Meteor',   type: 'dragon',   cat: 'spec',   power: 130, pp: 5,  contact: false, icon: '☄️', color: '#4338ca', vfx: 'orb' },

    // Dark
    bite:          { id: 'bite',          zh: '咬住',     en: 'Bite',           type: 'dark',     cat: 'phys',   power: 60,  pp: 25, contact: true,  icon: '🦷', color: '#475569', vfx: 'slash' },
    crunch:        { id: 'crunch',        zh: '咬碎',     en: 'Crunch',         type: 'dark',     cat: 'phys',   power: 80,  pp: 15, contact: true,  icon: '🦷', color: '#334155', vfx: 'slash' },
    dark_pulse:    { id: 'dark_pulse',    zh: '恶之波动', en: 'Dark Pulse',     type: 'dark',     cat: 'spec',   power: 80,  pp: 15, contact: false, icon: '🌑', color: '#1e293b', vfx: 'ring' },

    // Steel
    iron_tail:     { id: 'iron_tail',     zh: '铁尾',     en: 'Iron Tail',      type: 'steel',    cat: 'phys',   power: 100, pp: 15, contact: true,  icon: '⚙️', color: '#64748b', vfx: 'slash' },
    bullet_punch:  { id: 'bullet_punch',  zh: '子弹拳',   en: 'Bullet Punch',   type: 'steel',    cat: 'phys',   power: 40,  pp: 30, priority: 1, contact: true,  icon: '🥊', color: '#94a3b8', vfx: 'slash' },
    meteor_mash:   { id: 'meteor_mash',   zh: '彗星拳',   en: 'Meteor Mash',    type: 'steel',    cat: 'phys',   power: 90,  pp: 10, contact: true,  icon: '☄️', color: '#64748b', vfx: 'orb' },
    flash_cannon:  { id: 'flash_cannon',  zh: '加农光炮', en: 'Flash Cannon',   type: 'steel',    cat: 'spec',   power: 80,  pp: 10, contact: false, icon: '✨', color: '#94a3b8', vfx: 'beam' },

    // Fairy
    play_rough:    { id: 'play_rough',    zh: '嬉闹',     en: 'Play Rough',     type: 'fairy',    cat: 'phys',   power: 90,  pp: 10, contact: true,  icon: '🎀', color: '#f472b6', vfx: 'orb' },
    dazzling_gleam:{ id: 'dazzling_gleam',zh: '魔法闪耀', en: 'Dazzling Gleam', type: 'fairy',    cat: 'spec',   power: 80,  pp: 10, contact: false, icon: '✨', color: '#f472b6', vfx: 'ring' },
    moonblast:     { id: 'moonblast',     zh: '月亮之力', en: 'Moonblast',      type: 'fairy',    cat: 'spec',   power: 95,  pp: 15, contact: false, icon: '🌙', color: '#ec4899', vfx: 'ring' },

    // Authentic Status / Setup / Recovery Moves (powered by @pkmn/sim!)
    swords_dance:  { id: 'swords_dance',  zh: '剑舞',     en: 'Swords Dance',   type: 'normal',   cat: 'status', power: 0,   pp: 20, contact: false, icon: '⚔️', color: '#f59e0b', vfx: 'ring' },
    dragon_dance:  { id: 'dragon_dance',  zh: '龙之舞',   en: 'Dragon Dance',   type: 'dragon',   cat: 'status', power: 0,   pp: 20, contact: false, icon: '🐉', color: '#6366f1', vfx: 'ring' },
    calm_mind:     { id: 'calm_mind',     zh: '冥想',     en: 'Calm Mind',      type: 'psychic',  cat: 'status', power: 0,   pp: 20, contact: false, icon: '🧘', color: '#ec4899', vfx: 'ring' },
    thunder_wave:  { id: 'thunder_wave',  zh: '电磁波',   en: 'Thunder Wave',   type: 'electric', cat: 'status', power: 0,   pp: 20, contact: false, icon: '⚡', color: '#eab308', vfx: 'bolt' },
    will_o_wisp:   { id: 'will_o_wisp',   zh: '鬼火',     en: 'Will-O-Wisp',    type: 'fire',     cat: 'status', power: 0,   pp: 15, contact: false, icon: '🔥', color: '#ea580c', vfx: 'orb' },
    toxic:         { id: 'toxic',         zh: '剧毒',     en: 'Toxic',          type: 'poison',   cat: 'status', power: 0,   pp: 10, contact: false, icon: '☠️', color: '#9333ea', vfx: 'orb' },
    sleep_powder:  { id: 'sleep_powder',  zh: '催眠粉',   en: 'Sleep Powder',   type: 'grass',    cat: 'status', power: 0,   pp: 15, contact: false, icon: '🌿', color: '#22c55e', vfx: 'ring' },
    recover:       { id: 'recover',       zh: '自我再生', en: 'Recover',        type: 'normal',   cat: 'status', power: 0,   pp: 5,  contact: false, icon: '💚', color: '#10b981', vfx: 'ring' },

    // Authentic Official Level-Up Moves (Gen 9 learnsets)
    seed_bomb:     { id: 'seed_bomb',     zh: '种子炸弹', en: 'Seed Bomb',      type: 'grass',    cat: 'phys',   power: 80,  pp: 15, contact: false, icon: '🌱', color: '#16a34a', vfx: 'orb' },
    solar_beam:    { id: 'solar_beam',    zh: '日光束',   en: 'Solar Beam',     type: 'grass',    cat: 'spec',   power: 120, pp: 10, contact: false, icon: '☀️', color: '#22c55e', vfx: 'beam' },
    fire_fang:     { id: 'fire_fang',     zh: '火焰牙',   en: 'Fire Fang',      type: 'fire',     cat: 'phys',   power: 65,  pp: 15, contact: true,  icon: '🔥', color: '#f97316', vfx: 'slash' },
    fire_blast:    { id: 'fire_blast',    zh: '大字爆炎', en: 'Fire Blast',     type: 'fire',     cat: 'spec',   power: 110, pp: 5,  contact: false, icon: '🔥', color: '#dc2626', vfx: 'beam' },
    water_pulse:   { id: 'water_pulse',   zh: '水之波动', en: 'Water Pulse',    type: 'water',    cat: 'spec',   power: 60,  pp: 20, contact: false, icon: '💧', color: '#38bdf8', vfx: 'ring' },
    aqua_tail:     { id: 'aqua_tail',     zh: '水流尾',   en: 'Aqua Tail',      type: 'water',    cat: 'phys',   power: 90,  pp: 10, contact: true,  icon: '🌊', color: '#2563eb', vfx: 'slash' },
    thunder_shock: { id: 'thunder_shock', zh: '电击',     en: 'Thunder Shock',  type: 'electric', cat: 'spec',   power: 40,  pp: 30, contact: false, icon: '⚡', color: '#facc15', vfx: 'bolt' },
    spark:         { id: 'spark',         zh: '电光',     en: 'Spark',          type: 'electric', cat: 'phys',   power: 65,  pp: 20, contact: true,  icon: '⚡', color: '#eab308', vfx: 'bolt' },
    thunder:       { id: 'thunder',       zh: '打雷',     en: 'Thunder',        type: 'electric', cat: 'spec',   power: 110, pp: 10, contact: false, icon: '🌩️', color: '#ca8a04', vfx: 'bolt' },
    thunder_fang:  { id: 'thunder_fang',  zh: '雷电牙',   en: 'Thunder Fang',   type: 'electric', cat: 'phys',   power: 65,  pp: 15, contact: true,  icon: '⚡', color: '#eab308', vfx: 'slash' },
    ice_fang:      { id: 'ice_fang',      zh: '冰冻牙',   en: 'Ice Fang',       type: 'ice',      cat: 'phys',   power: 65,  pp: 15, contact: true,  icon: '❄️', color: '#38bdf8', vfx: 'slash' },
    slash:         { id: 'slash',         zh: '劈开',     en: 'Slash',          type: 'normal',   cat: 'phys',   power: 70,  pp: 20, contact: true,  icon: '⚔️', color: '#94a3b8', vfx: 'slash' },
    night_slash:   { id: 'night_slash',   zh: '暗袭要害', en: 'Night Slash',    type: 'dark',     cat: 'phys',   power: 70,  pp: 15, contact: true,  icon: '🌑', color: '#334155', vfx: 'slash' },
    hex:           { id: 'hex',           zh: '祸不单行', en: 'Hex',            type: 'ghost',    cat: 'spec',   power: 65,  pp: 10, contact: false, icon: '👻', color: '#7e22ce', vfx: 'ring' },
    shadow_sneak:  { id: 'shadow_sneak',  zh: '影子偷袭', en: 'Shadow Sneak',   type: 'ghost',    cat: 'phys',   power: 40,  pp: 30, priority: 1, contact: true,  icon: '👻', color: '#6b21a8', vfx: 'slash' },
    psybeam:       { id: 'psybeam',       zh: '幻象光线', en: 'Psybeam',        type: 'psychic',  cat: 'spec',   power: 65,  pp: 20, contact: false, icon: '🔮', color: '#ec4899', vfx: 'beam' },
    draining_kiss: { id: 'draining_kiss', zh: '吸取之吻', en: 'Draining Kiss',  type: 'fairy',    cat: 'spec',   power: 50,  pp: 10, contact: true,  icon: '💋', color: '#f472b6', vfx: 'ring' },
    dragon_rush:   { id: 'dragon_rush',   zh: '龙之俯冲', en: 'Dragon Rush',    type: 'dragon',   cat: 'phys',   power: 100, pp: 10, contact: true,  icon: '🐉', color: '#4f46e5', vfx: 'slash' },
    outrage:       { id: 'outrage',       zh: '逆鳞',     en: 'Outrage',        type: 'dragon',   cat: 'phys',   power: 120, pp: 10, contact: true,  icon: '🐉', color: '#4338ca', vfx: 'slash' },
    double_edge:   { id: 'double_edge',   zh: '舍身冲撞', en: 'Double-Edge',    type: 'normal',   cat: 'phys',   power: 120, pp: 15, contact: true,  icon: '💥', color: '#64748b', vfx: 'quake' },
    take_down:     { id: 'take_down',     zh: '猛撞',     en: 'Take Down',      type: 'normal',   cat: 'phys',   power: 90,  pp: 20, contact: true,  icon: '💥', color: '#94a3b8', vfx: 'slash' },
    swift:         { id: 'swift',         zh: '高速星星', en: 'Swift',          type: 'normal',   cat: 'spec',   power: 60,  pp: 20, contact: false, icon: '⭐', color: '#eab308', vfx: 'beam' },
    hyper_voice:   { id: 'hyper_voice',   zh: '巨声',     en: 'Hyper Voice',    type: 'normal',   cat: 'spec',   power: 90,  pp: 10, contact: false, icon: '🔊', color: '#64748b', vfx: 'ring' },
    rock_throw:    { id: 'rock_throw',    zh: '落石',     en: 'Rock Throw',     type: 'rock',     cat: 'phys',   power: 50,  pp: 15, contact: false, icon: '🪨', color: '#a8a29e', vfx: 'orb' },
    aerial_ace:    { id: 'aerial_ace',    zh: '燕返',     en: 'Aerial Ace',     type: 'flying',   cat: 'phys',   power: 60,  pp: 20, contact: true,  icon: '🌪️', color: '#60a5fa', vfx: 'slash' },
    hurricane:     { id: 'hurricane',     zh: '暴风',     en: 'Hurricane',      type: 'flying',   cat: 'spec',   power: 110, pp: 10, contact: false, icon: '🌪️', color: '#3b82f6', vfx: 'ring' },
  };

  // Official Gen 9 / Main-Series Level-Up Learnsets (exact speciesId -> [[level, moveId], ...])
  const LEVEL_UP_LEARNSETS = {
    1:[[3,'vine_whip'],[12,'razor_leaf'],[15,'sleep_powder'],[18,'seed_bomb'],[21,'take_down'],[33,'double_edge'],[36,'solar_beam']],
    2:[[9,'vine_whip'],[12,'razor_leaf'],[15,'sleep_powder'],[20,'seed_bomb'],[25,'take_down'],[45,'double_edge'],[50,'solar_beam']],
    3:[[12,'razor_leaf'],[15,'sleep_powder'],[20,'seed_bomb'],[25,'take_down'],[51,'double_edge'],[58,'solar_beam']],
    4:[[4,'ember'],[12,'dragon_breath'],[17,'fire_fang'],[20,'slash'],[24,'flamethrower'],[40,'flare_blitz']],
    5:[[12,'dragon_breath'],[19,'fire_fang'],[24,'slash'],[30,'flamethrower'],[54,'flare_blitz']],
    6:[[12,'dragon_breath'],[19,'fire_fang'],[24,'slash'],[30,'flamethrower'],[36,'wing_attack'],[62,'flare_blitz']],
    7:[[3,'water_gun'],[12,'bite'],[15,'water_pulse'],[24,'aqua_tail'],[33,'hydro_pump']],
    8:[[12,'bite'],[13,'water_gun'],[15,'water_pulse'],[30,'aqua_tail'],[45,'hydro_pump']],
    9:[[12,'bite'],[13,'water_gun'],[15,'water_pulse'],[30,'aqua_tail'],[49,'hydro_pump']],
    25:[[4,'thunder_wave'],[10,'quick_attack'],[20,'spark'],[28,'iron_tail'],[32,'discharge'],[36,'thunderbolt'],[44,'thunder']],
    26:[[5,'thunderbolt']],
    37:[[8,'quick_attack'],[24,'will_o_wisp'],[26,'hex'],[32,'flamethrower'],[52,'fire_blast']],
    38:[],
    92:[[24,'hex'],[36,'dark_pulse'],[40,'shadow_ball']],
    93:[[24,'hex'],[42,'dark_pulse'],[48,'shadow_ball']],
    94:[[24,'hex'],[42,'dark_pulse'],[48,'shadow_ball']],
    123:[[8,'false_swipe'],[12,'wing_attack'],[24,'slash'],[36,'air_slash'],[40,'x_scissor'],[44,'swords_dance'],[45,'night_slash']],
    129:[[15,'tackle']],
    130:[[8,'ice_fang'],[20,'bite'],[21,'waterfall'],[24,'crunch'],[32,'aqua_tail'],[36,'dragon_dance'],[40,'hydro_pump'],[44,'hurricane'],[52,'hyper_beam']],
    132:[],
    133:[[10,'quick_attack'],[20,'swift'],[25,'bite'],[40,'take_down'],[50,'double_edge']],
    134:[[9,'water_gun'],[10,'quick_attack'],[25,'water_pulse'],[29,'bite'],[50,'hydro_pump']],
    135:[[9,'thunder_shock'],[10,'quick_attack'],[20,'thunder_wave'],[30,'thunder_fang'],[40,'discharge'],[50,'thunder']],
    136:[[9,'ember'],[10,'quick_attack'],[25,'bite'],[30,'fire_fang'],[45,'fire_blast'],[50,'flare_blitz'],[52,'flamethrower']],
    143:[[16,'bite'],[24,'crunch'],[28,'body_slam'],[51,'hyper_beam']],
    145:[[5,'thunder_shock'],[8,'thunder_wave'],[45,'discharge'],[55,'thunder']],
    147:[[10,'thunder_wave'],[31,'aqua_tail'],[35,'dragon_rush'],[50,'dragon_dance'],[55,'outrage'],[60,'hyper_beam']],
    148:[[33,'aqua_tail'],[39,'dragon_rush'],[60,'dragon_dance'],[67,'outrage'],[74,'hyper_beam']],
    149:[[33,'aqua_tail'],[39,'dragon_rush'],[41,'outrage'],[55,'wing_attack'],[62,'dragon_dance'],[80,'hyper_beam'],[81,'hurricane']],
    150:[[8,'swift'],[40,'aura_sphere'],[48,'psychic'],[72,'psystrike'],[80,'recover']],
    172:[[18,'thunder_wave']],
    183:[[7,'water_gun'],[19,'aqua_tail'],[21,'play_rough'],[30,'hydro_pump'],[33,'double_edge']],
    184:[[21,'aqua_tail'],[25,'play_rough'],[40,'hydro_pump'],[45,'double_edge']],
    196:[[10,'quick_attack'],[20,'psybeam'],[40,'psychic']],
    197:[[10,'quick_attack'],[40,'dark_pulse']],
    212:[[13,'false_swipe'],[24,'slash'],[40,'x_scissor'],[44,'swords_dance'],[45,'night_slash']],
    246:[[3,'rock_throw'],[9,'bite'],[15,'rock_slide'],[24,'dark_pulse'],[27,'crunch'],[31,'earthquake'],[33,'stone_edge'],[42,'hyper_beam']],
    247:[[9,'bite'],[15,'rock_slide'],[24,'dark_pulse'],[27,'crunch'],[33,'earthquake'],[37,'stone_edge'],[52,'hyper_beam']],
    248:[[9,'bite'],[15,'rock_slide'],[24,'dark_pulse'],[27,'crunch'],[33,'earthquake'],[37,'stone_edge'],[52,'hyper_beam']],
    255:[[3,'ember'],[6,'quick_attack'],[18,'aerial_ace'],[21,'slash'],[30,'flamethrower'],[39,'flare_blitz']],
    256:[[20,'aerial_ace'],[25,'quick_attack'],[25,'slash'],[55,'flare_blitz']],
    257:[[20,'aerial_ace'],[25,'quick_attack'],[25,'slash'],[56,'flare_blitz']],
    258:[[3,'water_gun'],[9,'rock_throw'],[18,'water_pulse'],[21,'rock_slide'],[24,'take_down'],[30,'surf'],[39,'hydro_pump']],
    259:[[9,'rock_throw'],[16,'mud_shot'],[20,'water_pulse'],[25,'rock_slide'],[30,'take_down'],[48,'earthquake'],[55,'hydro_pump']],
    260:[[9,'rock_throw'],[16,'mud_shot'],[20,'water_pulse'],[25,'rock_slide'],[30,'take_down'],[51,'earthquake'],[63,'hydro_pump']],
    280:[[6,'confusion'],[12,'draining_kiss'],[18,'psybeam'],[27,'calm_mind'],[30,'psychic']],
    281:[[12,'draining_kiss'],[18,'psybeam'],[33,'calm_mind'],[38,'psychic']],
    282:[[12,'draining_kiss'],[18,'psybeam'],[35,'calm_mind'],[42,'psychic'],[49,'moonblast']],
    374:[],
    375:[[6,'zen_headbutt'],[18,'flash_cannon'],[20,'confusion'],[26,'bullet_punch'],[26,'take_down'],[34,'psychic'],[50,'meteor_mash'],[74,'hyper_beam']],
    376:[[6,'zen_headbutt'],[16,'flash_cannon'],[26,'bullet_punch'],[26,'take_down'],[34,'psychic'],[52,'meteor_mash'],[82,'hyper_beam']],
    384:[[9,'crunch'],[18,'dragon_dance'],[20,'dragon_claw'],[27,'extreme_speed'],[30,'air_slash'],[45,'hyper_voice'],[72,'hurricane'],[81,'outrage'],[90,'hyper_beam']],
    443:[[12,'dragon_breath'],[25,'bite'],[30,'slash'],[36,'dragon_claw'],[42,'dig'],[54,'take_down'],[60,'dragon_rush']],
    444:[[27,'bite'],[34,'slash'],[42,'dragon_claw'],[50,'dig'],[66,'take_down'],[74,'dragon_rush']],
    445:[[27,'bite'],[34,'slash'],[42,'dragon_claw'],[48,'crunch'],[52,'dig'],[72,'take_down'],[82,'dragon_rush']],
    446:[[16,'bite'],[28,'body_slam']],
    447:[[40,'swords_dance']],
    448:[[24,'calm_mind'],[40,'swords_dance'],[48,'meteor_mash'],[51,'aura_sphere'],[56,'extreme_speed'],[60,'close_combat']],
    636:[[42,'bug_buzz'],[48,'take_down'],[60,'double_edge'],[66,'flare_blitz']],
    637:[[42,'bug_buzz'],[62,'hurricane'],[70,'fire_blast'],[100,'fiery_dance']],
    656:[[5,'water_gun'],[8,'quick_attack'],[14,'water_pulse'],[48,'hydro_pump']],
    657:[[8,'quick_attack'],[14,'water_pulse'],[56,'hydro_pump']],
    658:[[8,'quick_attack'],[14,'water_pulse'],[23,'shadow_sneak'],[33,'aerial_ace'],[36,'water_shuriken'],[68,'hydro_pump']],
    700:[[10,'quick_attack'],[20,'swift'],[30,'draining_kiss'],[50,'moonblast']],
    778:[[6,'shadow_sneak'],[36,'slash'],[42,'shadow_claw'],[54,'play_rough']],
    885:[],
    886:[[18,'hex'],[36,'u_turn'],[42,'dragon_dance'],[54,'take_down'],[61,'dragon_rush'],[66,'double_edge']],
    887:[[18,'hex'],[36,'u_turn'],[42,'dragon_dance'],[54,'take_down'],[63,'dragon_rush'],[70,'double_edge']],
  };

  // Authentic default 4-move loadouts per species ID (all 67 species)
  const DEFAULT_MOVES = {
    1:   ['vine_whip', 'razor_leaf', 'tackle', 'sludge_bomb'],
    2:   ['razor_leaf', 'energy_ball', 'sludge_bomb', 'tackle'],
    3:   ['energy_ball', 'sludge_bomb', 'razor_leaf', 'earthquake'],
    4:   ['ember', 'quick_attack', 'dragon_breath', 'bite'],
    5:   ['flamethrower', 'dragon_claw', 'shadow_claw', 'ember'],
    6:   ['flamethrower', 'air_slash', 'dragon_claw', 'flare_blitz'],
    7:   ['water_gun', 'bite', 'tackle', 'surf'],
    8:   ['surf', 'bite', 'ice_beam', 'water_gun'],
    9:   ['hydro_pump', 'surf', 'ice_beam', 'flash_cannon'],
    172: ['thunder_shock', 'quick_attack', 'thunder_wave', 'spark'],
    25:  ['thunderbolt', 'quick_attack', 'iron_tail', 'thunder_shock'],
    26:  ['thunderbolt', 'discharge', 'iron_tail', 'quick_attack'],
    37:  ['ember', 'quick_attack', 'flamethrower', 'dazzling_gleam'],
    38:  ['flamethrower', 'energy_ball', 'dazzling_gleam', 'dark_pulse'],
    92:  ['shadow_ball', 'sludge_bomb', 'dark_pulse', 'confusion'],
    93:  ['shadow_ball', 'sludge_bomb', 'dark_pulse', 'dazzling_gleam'],
    94:  ['shadow_ball', 'sludge_bomb', 'dazzling_gleam', 'dark_pulse'],
    123: ['wing_attack', 'x_scissor', 'quick_attack', 'false_swipe'],
    212: ['bullet_punch', 'x_scissor', 'u_turn', 'false_swipe'],
    129: ['splash', 'tackle'],
    130: ['waterfall', 'crunch', 'ice_fang', 'earthquake'],
    132: ['transform'],
    133: ['quick_attack', 'bite', 'tackle', 'shadow_ball'],
    134: ['surf', 'hydro_pump', 'ice_beam', 'shadow_ball'],
    135: ['thunderbolt', 'discharge', 'shadow_ball', 'quick_attack'],
    136: ['flare_blitz', 'flamethrower', 'bite', 'quick_attack'],
    196: ['psychic', 'dazzling_gleam', 'shadow_ball', 'quick_attack'],
    197: ['dark_pulse', 'crunch', 'shadow_ball', 'quick_attack'],
    700: ['moonblast', 'dazzling_gleam', 'shadow_ball', 'quick_attack'],
    143: ['body_slam', 'crunch', 'earthquake', 'ice_beam'],
    446: ['body_slam', 'bite', 'rock_slide', 'tackle'],
    147: ['dragon_breath', 'surf', 'tackle', 'thunderbolt'],
    148: ['dragon_breath', 'surf', 'ice_beam', 'thunderbolt'],
    149: ['dragon_claw', 'extreme_speed', 'earthquake', 'flamethrower'],
    183: ['water_gun', 'play_rough', 'tackle', 'surf'],
    184: ['waterfall', 'play_rough', 'ice_beam', 'brick_break'],
    246: ['rock_slide', 'bite', 'earthquake', 'tackle'],
    247: ['rock_slide', 'crunch', 'earthquake', 'dig'],
    248: ['stone_edge', 'crunch', 'earthquake', 'ice_beam'],
    255: ['ember', 'quick_attack', 'brick_break', 'tackle'],
    256: ['flamethrower', 'brick_break', 'quick_attack', 'rock_slide'],
    257: ['flare_blitz', 'close_combat', 'rock_slide', 'u_turn'],
    258: ['water_gun', 'mud_shot', 'tackle', 'rock_slide'],
    259: ['surf', 'mud_shot', 'rock_slide', 'ice_beam'],
    260: ['waterfall', 'earthquake', 'ice_beam', 'rock_slide'],
    280: ['confusion', 'dazzling_gleam', 'shadow_ball', 'psychic'],
    281: ['psychic', 'dazzling_gleam', 'shadow_ball', 'energy_ball'],
    282: ['psychic', 'moonblast', 'shadow_ball', 'energy_ball'],
    374: ['tackle', 'zen_headbutt'],
    375: ['meteor_mash', 'zen_headbutt', 'bullet_punch', 'rock_slide'],
    376: ['meteor_mash', 'zen_headbutt', 'earthquake', 'bullet_punch'],
    443: ['dragon_breath', 'dig', 'tackle', 'bite'],
    444: ['dragon_claw', 'dig', 'rock_slide', 'crunch'],
    445: ['earthquake', 'dragon_claw', 'crunch', 'stone_edge'],
    447: ['brick_break', 'quick_attack', 'bite', 'bullet_punch'],
    448: ['aura_sphere', 'close_combat', 'bullet_punch', 'flash_cannon'],
    636: ['ember', 'u_turn', 'bug_buzz', 'tackle'],
    637: ['fiery_dance', 'bug_buzz', 'flamethrower', 'psychic'],
    656: ['water_gun', 'quick_attack', 'u_turn', 'surf'],
    657: ['surf', 'water_shuriken', 'u_turn', 'ice_beam'],
    658: ['water_shuriken', 'dark_pulse', 'ice_beam', 'u_turn'],
    778: ['play_rough', 'shadow_claw', 'shadow_ball', 'dazzling_gleam'],
    885: ['quick_attack', 'bite', 'dragon_breath'],
    886: ['dragon_claw', 'shadow_ball', 'u_turn', 'surf'],
    887: ['dragon_darts', 'shadow_ball', 'flamethrower', 'u_turn'],
    145: ['thunderbolt', 'air_slash', 'discharge', 'u_turn'],
    150: ['psystrike', 'shadow_ball', 'aura_sphere', 'ice_beam'],
    384: ['dragon_ascent', 'draco_meteor', 'extreme_speed', 'earthquake'],
  };

  // 16 Iconic Main-Series TMs exchanged with 🍬 Rare Candies, with authentic species compatibility!
  // Note: Ditto (132), Magikarp (129), and Beldum (374) faithfully cannot learn TMs just like the games!
  const TM_LIST = [
    {
      id: 'tm_false_swipe', code: 'TM54', moveId: 'false_swipe', candyCost: 1,
      desc: '抓怪神技！攻击必定留 1 HP 进入削弱(+35%捕捉率)，绝不误杀！',
      descEn: 'Catching essential! Always leaves wild Pokémon weakened (+35% catch) without KO.',
      learners: [1, 2, 3, 4, 5, 6, 7, 8, 9, 123, 212, 443, 444, 445],
    },
    {
      id: 'tm_thunderbolt', code: 'TM24', moveId: 'thunderbolt', candyCost: 2,
      desc: '电系王牌特攻(威力90)，克制水/飞行！',
      descEn: 'Signature Electric special (90 BP), crushes Water & Flying!',
      learners: [25, 26, 92, 93, 94, 130, 135, 143, 145, 147, 148, 149, 150, 248, 280, 281, 282, 384, 446, 778, 886, 887],
    },
    {
      id: 'tm_flamethrower', code: 'TM35', moveId: 'flamethrower', candyCost: 2,
      desc: '火系王牌特攻(威力90)，克制草/虫/钢/冰！',
      descEn: 'Signature Fire special (90 BP), burns Grass, Bug, Steel & Ice!',
      learners: [4, 5, 6, 37, 38, 130, 136, 143, 147, 148, 149, 150, 248, 255, 256, 257, 384, 443, 444, 445, 446, 636, 637, 886, 887],
    },
    {
      id: 'tm_ice_beam', code: 'TM13', moveId: 'ice_beam', candyCost: 2,
      desc: '冰系王牌特攻(威力90)，四倍秒杀烈咬陆鲨/快龙/烈空坐！',
      descEn: 'Signature Ice special (90 BP) — 4× hits Garchomp, Dragonite & Rayquaza!',
      learners: [7, 8, 9, 130, 134, 143, 147, 148, 149, 150, 183, 184, 248, 258, 259, 260, 384, 446, 656, 657, 658],
    },
    {
      id: 'tm_surf', code: 'TM03', moveId: 'surf', candyCost: 2,
      desc: '水系核心特攻(威力90)，克制火/地面/岩石！',
      descEn: 'Core Water special (90 BP), strong against Fire, Ground & Rock!',
      learners: [7, 8, 9, 25, 26, 130, 134, 143, 147, 148, 149, 183, 184, 248, 258, 259, 260, 384, 445, 446, 656, 657, 658, 886, 887],
    },
    {
      id: 'tm_earthquake', code: 'TM26', moveId: 'earthquake', candyCost: 3,
      desc: '地面系神技(威力100)，重型物理输出手必学！',
      descEn: 'Top Ground physical move (100 BP) for heavy hitters!',
      learners: [3, 6, 9, 130, 143, 149, 150, 246, 247, 248, 257, 259, 260, 375, 376, 384, 443, 444, 445, 446, 448],
    },
    {
      id: 'tm_shadow_ball', code: 'TM30', moveId: 'shadow_ball', candyCost: 2,
      desc: '幽灵系王牌特攻(威力80)，打击超梦与幽灵系！',
      descEn: 'Core Ghost special (80 BP), hits Psychic & Ghost types!',
      learners: [37, 38, 92, 93, 94, 133, 134, 135, 136, 143, 150, 196, 197, 280, 281, 282, 376, 446, 448, 700, 778, 886, 887],
    },
    {
      id: 'tm_psychic', code: 'TM29', moveId: 'psychic', candyCost: 2,
      desc: '超能系王牌特攻(威力90)，克制格斗/毒系！',
      descEn: 'Core Psychic special (90 BP), beats Fighting & Poison!',
      learners: [92, 93, 94, 143, 150, 196, 197, 280, 281, 282, 375, 376, 448, 637, 700, 778],
    },
    {
      id: 'tm_energy_ball', code: 'TM53', moveId: 'energy_ball', candyCost: 2,
      desc: '草系王牌特攻(威力90)，克制水/地面/岩石！',
      descEn: 'Core Grass special (90 BP), strong vs Water, Ground & Rock!',
      learners: [1, 2, 3, 37, 38, 92, 93, 94, 150, 280, 281, 282, 384, 637],
    },
    {
      id: 'tm_dragon_claw', code: 'TM02', moveId: 'dragon_claw', candyCost: 2,
      desc: '龙系稳定物攻(威力80)，龙族与喷火龙/班基拉斯必学！',
      descEn: 'Reliable Dragon physical (80 BP) for Dragons & clawed sweepers!',
      learners: [4, 5, 6, 149, 248, 384, 443, 444, 445, 887],
    },
    {
      id: 'tm_dazzling_gleam', code: 'TM99', moveId: 'dazzling_gleam', candyCost: 2,
      desc: '妖精系特攻(威力80)，克制龙/恶/格斗！',
      descEn: 'Fairy special (80 BP), punishes Dragon, Dark & Fighting!',
      learners: [25, 26, 37, 38, 92, 93, 94, 150, 196, 280, 281, 282, 700, 778],
    },
    {
      id: 'tm_aura_sphere', code: 'TM52', moveId: 'aura_sphere', candyCost: 2,
      desc: '格斗系必中特攻(威力80)，克制岩石/钢/恶/冰！',
      descEn: 'Fighting special (80 BP), breaks Rock, Steel, Dark & Ice!',
      learners: [9, 150, 257, 282, 448],
    },
    {
      id: 'tm_flash_cannon', code: 'TM91', moveId: 'flash_cannon', candyCost: 2,
      desc: '钢系特攻(威力80)，克制妖精/岩石/冰！',
      descEn: 'Steel special (80 BP), beats Fairy, Rock & Ice!',
      learners: [9, 212, 375, 376, 448],
    },
    {
      id: 'tm_sludge_bomb', code: 'TM36', moveId: 'sludge_bomb', candyCost: 2,
      desc: '毒系特攻(威力90)，克制草/妖精！',
      descEn: 'Poison special (90 BP), beats Grass & Fairy!',
      learners: [1, 2, 3, 92, 93, 94, 260, 658],
    },
    {
      id: 'tm_rock_slide', code: 'TM80', moveId: 'rock_slide', candyCost: 1,
      desc: '岩石系物攻(威力75)，克制火/飞行/虫/冰！',
      descEn: 'Rock physical (75 BP), strong vs Fire, Flying, Bug & Ice!',
      learners: [4, 5, 6, 7, 8, 9, 143, 149, 150, 246, 247, 248, 255, 256, 257, 258, 259, 260, 375, 376, 384, 443, 444, 445, 446, 447, 448],
    },
    {
      id: 'tm_u_turn', code: 'TM89', moveId: 'u_turn', candyCost: 1,
      desc: '虫系灵巧物攻(威力70)，克制超能/草/恶！',
      descEn: 'Agile Bug physical (70 BP), hits Psychic, Grass & Dark!',
      learners: [25, 26, 123, 145, 212, 257, 384, 636, 637, 656, 657, 658, 886, 887],
    },
    {
      id: 'tm_swords_dance', code: 'TM75', moveId: 'swords_dance', candyCost: 2,
      desc: '强化神技！大幅提升物攻 +2 级，暴力推队核心！',
      descEn: 'Setup staple! Sharply raises Attack by +2 stages.',
      learners: [1, 2, 3, 4, 5, 6, 123, 212, 255, 256, 257, 443, 444, 445, 447, 448, 778],
    },
    {
      id: 'tm_dragon_dance', code: 'TM100', moveId: 'dragon_dance', candyCost: 2,
      desc: '龙系强化神技！同时提升物攻 +1、速度 +1！',
      descEn: 'Signature setup! Raises both Attack and Speed by +1 stage.',
      learners: [4, 5, 6, 130, 147, 148, 149, 246, 247, 248, 384, 886, 887],
    },
    {
      id: 'tm_calm_mind', code: 'TM04', moveId: 'calm_mind', candyCost: 2,
      desc: '特攻强化技！同时提升特攻 +1、特防 +1！',
      descEn: 'Special setup! Raises Sp. Atk and Sp. Def by +1 stage.',
      learners: [37, 38, 150, 196, 280, 281, 282, 448, 637, 700],
    },
    {
      id: 'tm_thunder_wave', code: 'TM73', moveId: 'thunder_wave', candyCost: 1,
      desc: '让对手陷入麻痹（速度减半+抓怪更轻松）！',
      descEn: 'Paralyzes the foe (halves Speed & makes catching easier)!',
      learners: [25, 26, 94, 130, 135, 145, 147, 148, 149, 150, 196, 248, 280, 281, 282, 376, 384, 778, 887],
    },
    {
      id: 'tm_will_o_wisp', code: 'TM61', moveId: 'will_o_wisp', candyCost: 1,
      desc: '让对手陷入灼伤（每回合扣血且物攻减半）！',
      descEn: 'Burns the foe (halves physical damage & deals residual HP)!',
      learners: [4, 5, 6, 37, 38, 92, 93, 94, 136, 150, 255, 256, 257, 280, 281, 282, 636, 637, 778, 886, 887],
    },
  ];

  const TM_BY_ID = new Map(TM_LIST.map((t) => {
    const price = t.price || (t.candyCost >= 3 ? 2800 : t.candyCost === 2 ? 1800 : 1200);
    t.price = price;
    return [t.id, t];
  }));

  // Authentic Lv.1 Base Moves per species (used with LEVEL_UP_LEARNSETS to generate level-accurate movesets!)
  const BASE_MOVES = {
    1: ['tackle', 'vine_whip'], 2: ['tackle', 'vine_whip'], 3: ['tackle', 'vine_whip'],
    4: ['tackle', 'ember'], 5: ['tackle', 'ember'], 6: ['tackle', 'ember'],
    7: ['tackle', 'water_gun'], 8: ['tackle', 'water_gun'], 9: ['tackle', 'water_gun'],
    172: ['thunder_shock'], 25: ['thunder_shock', 'quick_attack'], 26: ['thunder_shock', 'quick_attack', 'thunderbolt'],
    37: ['ember', 'quick_attack'], 38: ['ember', 'quick_attack', 'flamethrower', 'will_o_wisp'],
    92: ['shadow_sneak', 'sludge_bomb'], 93: ['shadow_sneak', 'hex'], 94: ['shadow_sneak', 'hex'],
    123: ['quick_attack', 'wing_attack'], 212: ['quick_attack', 'bullet_punch'],
    129: ['splash'], 130: ['bite', 'water_gun'],
    132: ['transform'],
    133: ['tackle', 'quick_attack'],
    134: ['tackle', 'water_gun'], 135: ['tackle', 'thunder_shock'], 136: ['tackle', 'ember'],
    196: ['tackle', 'confusion'], 197: ['tackle', 'bite'], 700: ['tackle', 'draining_kiss'],
    446: ['tackle', 'bite'], 143: ['tackle', 'bite'],
    147: ['tackle', 'dragon_breath'], 148: ['tackle', 'dragon_breath'], 149: ['tackle', 'dragon_breath'],
    183: ['tackle', 'water_gun'], 184: ['tackle', 'water_gun'],
    246: ['tackle', 'rock_throw'], 247: ['tackle', 'rock_throw'], 248: ['tackle', 'rock_throw'],
    255: ['tackle', 'ember'], 256: ['tackle', 'ember'], 257: ['tackle', 'ember'],
    258: ['tackle', 'water_gun'], 259: ['tackle', 'water_gun'], 260: ['tackle', 'water_gun'],
    280: ['confusion'], 281: ['confusion'], 282: ['confusion', 'draining_kiss'],
    374: ['tackle'], 375: ['tackle', 'zen_headbutt'], 376: ['tackle', 'zen_headbutt'],
    443: ['tackle', 'dragon_breath'], 444: ['tackle', 'dragon_breath'], 445: ['tackle', 'dragon_breath'],
    447: ['quick_attack', 'brick_break'], 448: ['quick_attack', 'brick_break', 'bullet_punch'],
    636: ['ember', 'tackle'], 637: ['ember', 'bug_buzz'],
    656: ['tackle', 'water_gun'], 657: ['tackle', 'water_gun'], 658: ['tackle', 'water_gun'],
    778: ['shadow_sneak', 'slash'],
    885: ['quick_attack', 'bite'], 886: ['quick_attack', 'bite', 'dragon_breath'], 887: ['quick_attack', 'dragon_darts'],
    145: ['thunder_shock', 'wing_attack'], 150: ['confusion', 'swift'], 384: ['dragon_breath', 'wing_attack'],
  };

  function getMovesAtLevel(speciesId, level = 5) {
    const id = Number(speciesId);
    const lv = Math.max(1, Number(level) || 5);
    const base = BASE_MOVES[id] || ['tackle'];
    const pool = [...base];
    const entries = LEVEL_UP_LEARNSETS[id] || [];
    for (const [reqLv, mid] of entries) {
      if (reqLv <= lv && MOVES[mid] && !pool.includes(mid)) {
        pool.push(mid);
      }
    }
    return pool.slice(-4);
  }

  function getDefaultMoves(speciesId, level = null) {
    if (level !== null && level !== undefined) {
      return getMovesAtLevel(speciesId, level);
    }
    const list = DEFAULT_MOVES[speciesId] || ['tackle'];
    return list.slice(0, 4);
  }

  function getLevelUpMoves(speciesId, fromLevel, toLevel) {
    const entries = LEVEL_UP_LEARNSETS[Number(speciesId)] || [];
    const seen = new Set();
    const out = [];
    for (const [lv, mid] of entries) {
      if (lv > fromLevel && lv <= toLevel && !seen.has(mid) && MOVES[mid]) {
        seen.add(mid);
        out.push({ level: lv, moveId: mid });
      }
    }
    return out;
  }

  function canLearnTm(speciesId, tmId) {
    const tm = TM_BY_ID.get(tmId);
    if (!tm) return false;
    return tm.learners.includes(Number(speciesId));
  }

  function getMove(moveId) {
    const mv = MOVES[moveId] || MOVES.tackle;
    const defaultPp = mv.power >= 110 ? 5 : mv.power >= 90 ? 15 : mv.power >= 70 ? 20 : 35;
    return { ...mv, pp: mv.pp || defaultPp, contact: Boolean(mv.contact) };
  }

  const api = {
    MOVES,
    TM_LIST,
    TM_BY_ID,
    DEFAULT_MOVES,
    BASE_MOVES,
    LEVEL_UP_LEARNSETS,
    getMovesAtLevel,
    getDefaultMoves,
    getLevelUpMoves,
    canLearnTm,
    getMove,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.RanchMoves = api;
})(typeof window !== 'undefined' ? window : globalThis);
