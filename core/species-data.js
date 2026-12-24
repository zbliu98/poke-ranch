// Pokémon Ranch Species Database (62 Real Pokémon across full evolution lines,
// real Egg Groups, base stats, PokéAPI IDs, official + shiny sprites, and wild zones)
(function (global) {
  const SPRITE_ROOT = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

  function artUrl(id, shiny) {
    return shiny
      ? `${SPRITE_ROOT}/other/official-artwork/shiny/${id}.png`
      : `${SPRITE_ROOT}/other/official-artwork/${id}.png`;
  }
  function gifUrl(id, shiny) {
    return shiny
      ? `${SPRITE_ROOT}/other/showdown/shiny/${id}.gif`
      : `${SPRITE_ROOT}/other/showdown/${id}.gif`;
  }
  function backGifUrl(id, shiny) {
    return shiny
      ? `${SPRITE_ROOT}/other/showdown/back/shiny/${id}.gif`
      : `${SPRITE_ROOT}/other/showdown/back/${id}.gif`;
  }

  const NATURES = [
    { id: 'adamant', zh: '固执', en: 'Adamant', up: 'atk', down: 'spa', short: '+攻 -特攻', shortEn: '+Atk -SpA' },
    { id: 'jolly',   zh: '爽朗', en: 'Jolly',   up: 'spe', down: 'spa', short: '+速 -特攻', shortEn: '+Spe -SpA' },
    { id: 'modest',  zh: '内敛', en: 'Modest',  up: 'spa', down: 'atk', short: '+特攻 -攻', shortEn: '+SpA -Atk' },
    { id: 'timid',   zh: '胆小', en: 'Timid',   up: 'spe', down: 'atk', short: '+速 -攻',   shortEn: '+Spe -Atk' },
    { id: 'impish',  zh: '淘气', en: 'Impish',  up: 'def', down: 'spa', short: '+防 -特攻', shortEn: '+Def -SpA' },
    { id: 'careful', zh: '慎重', en: 'Careful', up: 'spd', down: 'spa', short: '+特防 -特攻', shortEn: '+SpD -SpA' },
    { id: 'bold',    zh: '大胆', en: 'Bold',    up: 'def', down: 'atk', short: '+防 -攻',   shortEn: '+Def -Atk' },
    { id: 'calm',    zh: '温和', en: 'Calm',    up: 'spd', down: 'atk', short: '+特防 -攻', shortEn: '+SpD -Atk' },
    { id: 'brave',   zh: '勇敢', en: 'Brave',   up: 'atk', down: 'spe', short: '+攻 -速',   shortEn: '+Atk -Spe' },
    { id: 'quiet',   zh: '冷静', en: 'Quiet',   up: 'spa', down: 'spe', short: '+特攻 -速', shortEn: '+SpA -Spe' },
    { id: 'naive',   zh: '天真', en: 'Naive',   up: 'spe', down: 'spd', short: '+速 -特防', shortEn: '+Spe -SpD' },
    { id: 'serious', zh: '认真', en: 'Serious', up: null,  down: null,  short: '平衡',      shortEn: 'Neutral' },
  ];

  // Authentic official Base Stats [hp, atk, def, spa, spd, spe] for all 67 species
  const BASE_STATS_RAW = {
    1:[45,49,49,65,65,45], 2:[60,62,63,80,80,60], 3:[80,82,83,100,100,80],
    4:[39,52,43,60,50,65], 5:[58,64,58,80,65,80], 6:[78,84,78,109,85,100],
    7:[44,48,65,50,64,43], 8:[59,63,80,65,80,58], 9:[79,83,100,85,105,78],
    172:[20,40,15,35,35,60], 25:[35,55,40,50,50,90], 26:[60,90,55,90,80,110],
    37:[38,41,40,50,65,65], 38:[73,76,75,81,100,100],
    92:[30,35,30,100,35,80], 93:[45,50,45,115,55,95], 94:[60,65,60,130,75,110],
    123:[70,110,80,55,80,105], 212:[70,130,100,55,80,65],
    129:[20,10,55,15,20,80], 130:[95,125,79,60,100,81],
    132:[48,48,48,48,48,48],
    133:[55,55,50,45,65,55], 134:[130,65,60,110,95,65], 135:[65,65,60,110,95,130],
    136:[65,130,60,95,110,65], 197:[95,65,110,60,130,65], 700:[95,65,65,110,130,60],
    446:[135,85,40,40,85,5], 143:[160,110,65,65,110,30],
    147:[41,64,45,50,50,50], 148:[61,84,65,70,70,70], 149:[91,134,95,100,100,80],
    183:[70,20,50,20,50,40], 184:[100,50,80,60,80,50],
    246:[50,64,50,45,50,41], 247:[70,84,70,65,70,51], 248:[100,134,110,95,100,61],
    255:[45,60,40,70,50,45], 256:[60,85,60,85,60,55], 257:[80,120,70,110,70,80],
    258:[50,70,50,50,50,40], 259:[70,85,70,60,70,50], 260:[100,110,90,85,90,60],
    280:[28,25,25,45,35,40], 281:[38,35,35,65,55,50], 282:[68,65,65,125,115,80],
    374:[40,55,80,35,60,30], 375:[60,75,100,55,80,50], 376:[80,135,130,95,90,70],
    443:[58,70,45,40,45,42], 444:[68,90,65,50,55,82], 445:[108,130,95,80,85,102],
    447:[40,70,40,35,40,60], 448:[70,110,70,115,70,90],
    636:[55,85,55,50,55,60], 637:[85,60,65,135,105,100],
    656:[41,56,40,62,44,71], 657:[54,63,52,83,56,97], 658:[72,95,67,103,71,122],
    778:[55,90,80,50,105,96],
    885:[28,60,30,40,30,82], 886:[68,80,50,60,50,102], 887:[88,120,75,100,75,142],
    145:[90,90,85,125,90,100], 150:[106,110,90,154,90,130], 384:[105,150,90,150,90,95],
  };

  const EGG_GROUP_ZH = {
    monster: '怪兽', grass: '植物', dragon: '龙', water1: '水中1', water2: '水中2',
    field: '陆上', fairy: '妖精', amorphous: '不定形', humanlike: '人形',
    bug: '虫', mineral: '矿物', ditto: '百变怪', undiscovered: '未发现(不可生蛋)',
  };

  const EGG_GROUP_EN = {
    monster: 'Monster', grass: 'Grass', dragon: 'Dragon', water1: 'Water 1', water2: 'Water 2',
    field: 'Field', fairy: 'Fairy', amorphous: 'Amorphous', humanlike: 'Human-Like',
    bug: 'Bug', mineral: 'Mineral', ditto: 'Ditto', undiscovered: 'Undiscovered',
  };

  // Species format:
  // id, slug, zh, types, bst, catchRate (0.05..0.85), rarity ('common'|'uncommon'|'rare'|'epic'|'legendary'),
  // eggGroups, babyId (species id hatched from egg), genderRate ('both'|'genderless'),
  // evo: { to: id, level?: number, stone?: 'thunder'|'water'|'fire'|'fairy'|'metal' } | array of evos,
  // ability: { id, zh, flameBody?: true }
  const SPECIES_LIST = [
    // Bulbasaur line
    { id: 1, slug: 'bulbasaur', zh: '妙蛙种子', types: ['grass', 'poison'], bst: 318, catchRate: 0.45, rarity: 'uncommon', eggGroups: ['monster', 'grass'], babyId: 1, evo: { to: 2, level: 16 }, ability: { id: 'overgrow', zh: '茂盛' } },
    { id: 2, slug: 'ivysaur', zh: '妙蛙草', types: ['grass', 'poison'], bst: 405, catchRate: 0.25, rarity: 'rare', eggGroups: ['monster', 'grass'], babyId: 1, evo: { to: 3, level: 32 }, ability: { id: 'overgrow', zh: '茂盛' } },
    { id: 3, slug: 'venusaur', zh: '妙蛙花', types: ['grass', 'poison'], bst: 525, catchRate: 0.14, rarity: 'epic', eggGroups: ['monster', 'grass'], babyId: 1, ability: { id: 'chlorophyll', zh: '叶绿素' } },

    // Charmander line
    { id: 4, slug: 'charmander', zh: '小火龙', types: ['fire'], bst: 309, catchRate: 0.45, rarity: 'uncommon', eggGroups: ['monster', 'dragon'], babyId: 4, evo: { to: 5, level: 16 }, ability: { id: 'blaze', zh: '猛火' } },
    { id: 5, slug: 'charmeleon', zh: '火恐龙', types: ['fire'], bst: 405, catchRate: 0.25, rarity: 'rare', eggGroups: ['monster', 'dragon'], babyId: 4, evo: { to: 6, level: 36 }, ability: { id: 'blaze', zh: '猛火' } },
    { id: 6, slug: 'charizard', zh: '喷火龙', types: ['fire', 'flying'], bst: 534, catchRate: 0.14, rarity: 'epic', eggGroups: ['monster', 'dragon'], babyId: 4, ability: { id: 'blaze', zh: '猛火' } },

    // Squirtle line
    { id: 7, slug: 'squirtle', zh: '杰尼龟', types: ['water'], bst: 314, catchRate: 0.45, rarity: 'uncommon', eggGroups: ['monster', 'water1'], babyId: 7, evo: { to: 8, level: 16 }, ability: { id: 'torrent', zh: '激流' } },
    { id: 8, slug: 'wartortle', zh: '卡咪龟', types: ['water'], bst: 405, catchRate: 0.25, rarity: 'rare', eggGroups: ['monster', 'water1'], babyId: 7, evo: { to: 9, level: 36 }, ability: { id: 'torrent', zh: '激流' } },
    { id: 9, slug: 'blastoise', zh: '水箭龟', types: ['water'], bst: 530, catchRate: 0.14, rarity: 'epic', eggGroups: ['monster', 'water1'], babyId: 7, ability: { id: 'torrent', zh: '激流' } },

    // Pikachu line
    { id: 172, slug: 'pichu', zh: '皮丘', types: ['electric'], bst: 205, catchRate: 0.72, rarity: 'common', eggGroups: ['field', 'fairy'], babyId: 172, evo: { to: 25, level: 10 }, ability: { id: 'static', zh: '静电' } },
    { id: 25, slug: 'pikachu', zh: '皮卡丘', types: ['electric'], bst: 320, catchRate: 0.58, rarity: 'common', eggGroups: ['field', 'fairy'], babyId: 172, evo: { to: 26, stone: 'thunder', level: 24 }, ability: { id: 'static', zh: '静电' } },
    { id: 26, slug: 'raichu', zh: '雷丘', types: ['electric'], bst: 485, catchRate: 0.25, rarity: 'rare', eggGroups: ['field', 'fairy'], babyId: 172, ability: { id: 'lightning_rod', zh: '避雷针' } },

    // Vulpix / Ninetales
    { id: 37, slug: 'vulpix', zh: '六尾', types: ['fire'], bst: 299, catchRate: 0.62, rarity: 'common', eggGroups: ['field'], babyId: 37, evo: { to: 38, stone: 'fire', level: 22 }, ability: { id: 'drought', zh: '日照' } },
    { id: 38, slug: 'ninetales', zh: '九尾', types: ['fire'], bst: 505, catchRate: 0.22, rarity: 'rare', eggGroups: ['field'], babyId: 37, ability: { id: 'drought', zh: '日照' } },

    // Gastly line
    { id: 92, slug: 'gastly', zh: '鬼斯', types: ['ghost', 'poison'], bst: 310, catchRate: 0.60, rarity: 'common', eggGroups: ['amorphous'], babyId: 92, evo: { to: 93, level: 22 }, ability: { id: 'levitate', zh: '漂浮' } },
    { id: 93, slug: 'haunter', zh: '鬼斯通', types: ['ghost', 'poison'], bst: 405, catchRate: 0.35, rarity: 'uncommon', eggGroups: ['amorphous'], babyId: 92, evo: { to: 94, level: 34 }, ability: { id: 'levitate', zh: '漂浮' } },
    { id: 94, slug: 'gengar', zh: '耿鬼', types: ['ghost', 'poison'], bst: 500, catchRate: 0.16, rarity: 'epic', eggGroups: ['amorphous'], babyId: 92, ability: { id: 'cursed_body', zh: '诅咒之躯' } },

    // Scyther / Scizor
    { id: 123, slug: 'scyther', zh: '飞天螳螂', types: ['bug', 'flying'], bst: 500, catchRate: 0.30, rarity: 'uncommon', eggGroups: ['bug'], babyId: 123, evo: { to: 212, stone: 'metal', level: 28 }, ability: { id: 'technician', zh: '技术高手' } },
    { id: 212, slug: 'scizor', zh: '巨钳螳螂', types: ['bug', 'steel'], bst: 500, catchRate: 0.16, rarity: 'epic', eggGroups: ['bug'], babyId: 123, ability: { id: 'technician', zh: '技术高手' } },

    // Magikarp / Gyarados
    { id: 129, slug: 'magikarp', zh: '鲤鱼王', types: ['water'], bst: 200, catchRate: 0.85, rarity: 'common', eggGroups: ['water2', 'dragon'], babyId: 129, evo: { to: 130, level: 20 }, ability: { id: 'swift_swim', zh: '悠游自如' } },
    { id: 130, slug: 'gyarados', zh: '暴鲤龙', types: ['water', 'flying'], bst: 540, catchRate: 0.16, rarity: 'epic', eggGroups: ['water2', 'dragon'], babyId: 129, ability: { id: 'intimidate', zh: '威吓' } },

    // Ditto (Universal Breeder!)
    { id: 132, slug: 'ditto', zh: '百变怪', types: ['normal'], bst: 288, catchRate: 0.38, rarity: 'rare', eggGroups: ['ditto'], babyId: 132, genderRate: 'genderless', ability: { id: 'imposter', zh: '变身者(万能配种)' } },

    // Eevee multi-evolution line!
    {
      id: 133, slug: 'eevee', zh: '伊布', types: ['normal'], bst: 325, catchRate: 0.52, rarity: 'common',
      eggGroups: ['field'], babyId: 133,
      evo: [
        { to: 134, stone: 'water', label: '水之石 → 水伊布' },
        { to: 135, stone: 'thunder', label: '雷之石 → 雷伊布' },
        { to: 136, stone: 'fire', label: '火之石 → 火伊布' },
        { to: 197, level: 22, label: 'Lv.22 → 月亮伊布' },
        { to: 700, stone: 'fairy', label: '妖精石 → 仙子伊布' },
      ],
      ability: { id: 'adaptability', zh: '适应力' },
    },
    { id: 134, slug: 'vaporeon', zh: '水伊布', types: ['water'], bst: 525, catchRate: 0.18, rarity: 'rare', eggGroups: ['field'], babyId: 133, ability: { id: 'water_absorb', zh: '蓄水' } },
    { id: 135, slug: 'jolteon', zh: '雷伊布', types: ['electric'], bst: 525, catchRate: 0.18, rarity: 'rare', eggGroups: ['field'], babyId: 133, ability: { id: 'volt_absorb', zh: '蓄电' } },
    { id: 136, slug: 'flareon', zh: '火伊布', types: ['fire'], bst: 525, catchRate: 0.18, rarity: 'rare', eggGroups: ['field'], babyId: 133, ability: { id: 'flash_fire', zh: '引火' } },
    { id: 197, slug: 'umbreon', zh: '月亮伊布', types: ['dark'], bst: 525, catchRate: 0.18, rarity: 'rare', eggGroups: ['field'], babyId: 133, ability: { id: 'synchronize', zh: '同步' } },
    { id: 700, slug: 'sylveon', zh: '仙子伊布', types: ['fairy'], bst: 525, catchRate: 0.18, rarity: 'rare', eggGroups: ['field'], babyId: 133, ability: { id: 'pixilate', zh: '妖精皮肤' } },

    // Snorlax line
    { id: 446, slug: 'munchlax', zh: '小卡比兽', types: ['normal'], bst: 390, catchRate: 0.45, rarity: 'uncommon', eggGroups: ['monster'], babyId: 446, evo: { to: 143, level: 24 }, ability: { id: 'thick_fat', zh: '厚脂肪' } },
    { id: 143, slug: 'snorlax', zh: '卡比兽', types: ['normal'], bst: 540, catchRate: 0.18, rarity: 'epic', eggGroups: ['monster'], babyId: 446, ability: { id: 'thick_fat', zh: '厚脂肪' } },

    // Dratini line (Pseudo-Legendary)
    { id: 147, slug: 'dratini', zh: '迷你龙', types: ['dragon'], bst: 300, catchRate: 0.36, rarity: 'rare', eggGroups: ['water1', 'dragon'], babyId: 147, evo: { to: 148, level: 26 }, ability: { id: 'shed_skin', zh: '蜕皮' } },
    { id: 148, slug: 'dragonair', zh: '哈克龙', types: ['dragon'], bst: 420, catchRate: 0.22, rarity: 'epic', eggGroups: ['water1', 'dragon'], babyId: 147, evo: { to: 149, level: 45 }, ability: { id: 'shed_skin', zh: '蜕皮' } },
    { id: 149, slug: 'dragonite', zh: '快龙', types: ['dragon', 'flying'], bst: 600, catchRate: 0.11, rarity: 'epic', eggGroups: ['water1', 'dragon'], babyId: 147, ability: { id: 'multiscale', zh: '多重鳞片' } },

    // Marill / Azumarill
    { id: 183, slug: 'marill', zh: '玛力露', types: ['water', 'fairy'], bst: 250, catchRate: 0.72, rarity: 'common', eggGroups: ['water1', 'fairy'], babyId: 183, evo: { to: 184, level: 18 }, ability: { id: 'huge_power', zh: '大力士' } },
    { id: 184, slug: 'azumarill', zh: '玛力露丽', types: ['water', 'fairy'], bst: 420, catchRate: 0.34, rarity: 'uncommon', eggGroups: ['water1', 'fairy'], babyId: 183, ability: { id: 'huge_power', zh: '大力士' } },

    // Larvitar line (Pseudo-Legendary)
    { id: 246, slug: 'larvitar', zh: '幼基拉斯', types: ['rock', 'ground'], bst: 300, catchRate: 0.36, rarity: 'rare', eggGroups: ['monster'], babyId: 246, evo: { to: 247, level: 26 }, ability: { id: 'guts', zh: '毅力' } },
    { id: 247, slug: 'pupitar', zh: '沙基拉斯', types: ['rock', 'ground'], bst: 410, catchRate: 0.22, rarity: 'epic', eggGroups: ['monster'], babyId: 246, evo: { to: 248, level: 45 }, ability: { id: 'shed_skin', zh: '蜕皮' } },
    { id: 248, slug: 'tyranitar', zh: '班基拉斯', types: ['rock', 'dark'], bst: 600, catchRate: 0.11, rarity: 'epic', eggGroups: ['monster'], babyId: 246, ability: { id: 'sand_stream', zh: '扬沙' } },

    // Torchic line
    { id: 255, slug: 'torchic', zh: '火稚鸡', types: ['fire'], bst: 310, catchRate: 0.48, rarity: 'uncommon', eggGroups: ['field'], babyId: 255, evo: { to: 256, level: 16 }, ability: { id: 'speed_boost', zh: '加速' } },
    { id: 256, slug: 'combusken', zh: '力壮鸡', types: ['fire', 'fighting'], bst: 405, catchRate: 0.26, rarity: 'rare', eggGroups: ['field'], babyId: 255, evo: { to: 257, level: 36 }, ability: { id: 'speed_boost', zh: '加速' } },
    { id: 257, slug: 'blaziken', zh: '火焰鸡', types: ['fire', 'fighting'], bst: 530, catchRate: 0.14, rarity: 'epic', eggGroups: ['field'], babyId: 255, ability: { id: 'speed_boost', zh: '加速' } },

    // Mudkip line
    { id: 258, slug: 'mudkip', zh: '水跃鱼', types: ['water'], bst: 310, catchRate: 0.48, rarity: 'uncommon', eggGroups: ['monster', 'water1'], babyId: 258, evo: { to: 259, level: 16 }, ability: { id: 'torrent', zh: '激流' } },
    { id: 259, slug: 'marshtomp', zh: '沼跃鱼', types: ['water', 'ground'], bst: 405, catchRate: 0.26, rarity: 'rare', eggGroups: ['monster', 'water1'], babyId: 258, evo: { to: 260, level: 36 }, ability: { id: 'torrent', zh: '激流' } },
    { id: 260, slug: 'swampert', zh: '巨沼怪', types: ['water', 'ground'], bst: 535, catchRate: 0.14, rarity: 'epic', eggGroups: ['monster', 'water1'], babyId: 258, ability: { id: 'torrent', zh: '激流' } },

    // Ralts line
    { id: 280, slug: 'ralts', zh: '拉鲁拉丝', types: ['psychic', 'fairy'], bst: 198, catchRate: 0.68, rarity: 'common', eggGroups: ['humanlike', 'amorphous'], babyId: 280, evo: { to: 281, level: 18 }, ability: { id: 'trace', zh: '复制' } },
    { id: 281, slug: 'kirlia', zh: '奇鲁莉安', types: ['psychic', 'fairy'], bst: 278, catchRate: 0.40, rarity: 'uncommon', eggGroups: ['humanlike', 'amorphous'], babyId: 280, evo: { to: 282, level: 30 }, ability: { id: 'trace', zh: '复制' } },
    { id: 282, slug: 'gardevoir', zh: '沙奈朵', types: ['psychic', 'fairy'], bst: 518, catchRate: 0.16, rarity: 'epic', eggGroups: ['humanlike', 'amorphous'], babyId: 280, ability: { id: 'trace', zh: '复制' } },

    // Beldum line (Pseudo-Legendary)
    { id: 374, slug: 'beldum', zh: '铁哑铃', types: ['steel', 'psychic'], bst: 300, catchRate: 0.30, rarity: 'rare', eggGroups: ['mineral'], babyId: 374, genderRate: 'genderless', evo: { to: 375, level: 20 }, ability: { id: 'clear_body', zh: '恒净之躯' } },
    { id: 375, slug: 'metang', zh: '金属怪', types: ['steel', 'psychic'], bst: 420, catchRate: 0.20, rarity: 'epic', eggGroups: ['mineral'], babyId: 374, genderRate: 'genderless', evo: { to: 376, level: 42 }, ability: { id: 'clear_body', zh: '恒净之躯' } },
    { id: 376, slug: 'metagross', zh: '巨金怪', types: ['steel', 'psychic'], bst: 600, catchRate: 0.11, rarity: 'epic', eggGroups: ['mineral'], babyId: 374, genderRate: 'genderless', ability: { id: 'clear_body', zh: '恒净之躯' } },

    // Gible line (Pseudo-Legendary)
    { id: 443, slug: 'gible', zh: '圆陆鲨', types: ['dragon', 'ground'], bst: 300, catchRate: 0.38, rarity: 'rare', eggGroups: ['monster', 'dragon'], babyId: 443, evo: { to: 444, level: 24 }, ability: { id: 'rough_skin', zh: '粗糙皮肤' } },
    { id: 444, slug: 'gabite', zh: '尖牙陆鲨', types: ['dragon', 'ground'], bst: 410, catchRate: 0.22, rarity: 'epic', eggGroups: ['monster', 'dragon'], babyId: 443, evo: { to: 445, level: 44 }, ability: { id: 'rough_skin', zh: '粗糙皮肤' } },
    { id: 445, slug: 'garchomp', zh: '烈咬陆鲨', types: ['dragon', 'ground'], bst: 600, catchRate: 0.11, rarity: 'epic', eggGroups: ['monster', 'dragon'], babyId: 443, ability: { id: 'rough_skin', zh: '粗糙皮肤' } },

    // Riolu / Lucario
    { id: 447, slug: 'riolu', zh: '利欧路', types: ['fighting'], bst: 285, catchRate: 0.50, rarity: 'uncommon', eggGroups: ['field', 'humanlike'], babyId: 447, evo: { to: 448, level: 22 }, ability: { id: 'inner_focus', zh: '精神力' } },
    { id: 448, slug: 'lucario', zh: '路卡利欧', types: ['fighting', 'steel'], bst: 525, catchRate: 0.18, rarity: 'epic', eggGroups: ['field', 'humanlike'], babyId: 447, ability: { id: 'inner_focus', zh: '精神力' } },

    // Larvesta / Volcarona (FLAME BODY — 2x Egg Hatch Speed!!)
    { id: 636, slug: 'larvesta', zh: '燃烧虫', types: ['bug', 'fire'], bst: 360, catchRate: 0.38, rarity: 'rare', eggGroups: ['bug'], babyId: 636, evo: { to: 637, level: 36 }, ability: { id: 'flame_body', zh: '火焰之躯(孵蛋×2)', flameBody: true } },
    { id: 637, slug: 'volcarona', zh: '火神蛾', types: ['bug', 'fire'], bst: 550, catchRate: 0.14, rarity: 'epic', eggGroups: ['bug'], babyId: 636, ability: { id: 'flame_body', zh: '火焰之躯(孵蛋×2)', flameBody: true } },

    // Froakie line
    { id: 656, slug: 'froakie', zh: '呱呱泡蛙', types: ['water'], bst: 314, catchRate: 0.48, rarity: 'uncommon', eggGroups: ['water1'], babyId: 656, evo: { to: 657, level: 16 }, ability: { id: 'protean', zh: '变幻自如' } },
    { id: 657, slug: 'frogadier', zh: '呱头蛙', types: ['water'], bst: 405, catchRate: 0.26, rarity: 'rare', eggGroups: ['water1'], babyId: 656, evo: { to: 658, level: 36 }, ability: { id: 'protean', zh: '变幻自如' } },
    { id: 658, slug: 'greninja', zh: '甲贺忍蛙', types: ['water', 'dark'], bst: 530, catchRate: 0.14, rarity: 'epic', eggGroups: ['water1'], babyId: 656, ability: { id: 'protean', zh: '变幻自如' } },

    // Mimikyu
    { id: 778, slug: 'mimikyu', zh: '谜拟丘', types: ['ghost', 'fairy'], bst: 476, catchRate: 0.28, rarity: 'rare', eggGroups: ['amorphous'], babyId: 778, ability: { id: 'disguise', zh: '画皮' } },

    // Dreepy line (Pseudo-Legendary)
    { id: 885, slug: 'dreepy', zh: '多龙梅西亚', types: ['dragon', 'ghost'], bst: 270, catchRate: 0.36, rarity: 'rare', eggGroups: ['amorphous', 'dragon'], babyId: 885, evo: { to: 886, level: 28 }, ability: { id: 'clear_body', zh: '恒净之躯' } },
    { id: 886, slug: 'drakloak', zh: '多龙奇', types: ['dragon', 'ghost'], bst: 410, catchRate: 0.22, rarity: 'epic', eggGroups: ['amorphous', 'dragon'], babyId: 885, evo: { to: 887, level: 48 }, ability: { id: 'clear_body', zh: '恒净之躯' } },
    { id: 887, slug: 'dragapult', zh: '多龙巴鲁托', types: ['dragon', 'ghost'], bst: 600, catchRate: 0.11, rarity: 'epic', eggGroups: ['amorphous', 'dragon'], babyId: 885, ability: { id: 'clear_body', zh: '恒净之躯' } },

    // Legendaries (Ultra-rare encounters in high-tier zones!)
    { id: 145, slug: 'zapdos', zh: '闪电鸟', types: ['electric', 'flying'], bst: 580, catchRate: 0.08, rarity: 'legendary', eggGroups: ['undiscovered'], babyId: 145, genderRate: 'genderless', ability: { id: 'static', zh: '静电' } },
    { id: 150, slug: 'mewtwo', zh: '超梦', types: ['psychic'], bst: 680, catchRate: 0.06, rarity: 'legendary', eggGroups: ['undiscovered'], babyId: 150, genderRate: 'genderless', ability: { id: 'pressure', zh: '压迫感' } },
    { id: 384, slug: 'rayquaza', zh: '烈空坐', types: ['dragon', 'flying'], bst: 680, catchRate: 0.06, rarity: 'legendary', eggGroups: ['undiscovered'], babyId: 384, genderRate: 'genderless', ability: { id: 'air_lock', zh: '气闸' } },
  ].map((s) => {
    const enName = s.slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    const abEn = s.ability.id.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    const arr = BASE_STATS_RAW[s.id] || [60, 60, 60, 60, 60, 60];
    return {
      ...s,
      en: enName,
      baseStats: { hp: arr[0], atk: arr[1], def: arr[2], spa: arr[3], spd: arr[4], spe: arr[5] },
      ability: { ...s.ability, en: s.ability.flameBody ? `${abEn} (2× Hatch)` : abEn },
      genderRate: s.genderRate || 'both',
      art: artUrl(s.id, false),
      artShiny: artUrl(s.id, true),
      gif: gifUrl(s.id, false),
      gifShiny: gifUrl(s.id, true),
      backGif: backGifUrl(s.id, false),
      backGifShiny: backGifUrl(s.id, true),
      showdownGif: `https://play.pokemonshowdown.com/sprites/ani/${s.slug}.gif`,
      showdownGifShiny: `https://play.pokemonshowdown.com/sprites/ani-shiny/${s.slug}.gif`,
      showdownBackGif: `https://play.pokemonshowdown.com/sprites/ani-back/${s.slug}.gif`,
      showdownBackGifShiny: `https://play.pokemonshowdown.com/sprites/ani-back-shiny/${s.slug}.gif`,
      cdnGif: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown/${s.id}.gif`,
      cdnGifShiny: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown/shiny/${s.id}.gif`,
      cdnBackGif: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown/back/${s.id}.gif`,
      cdnBackGifShiny: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown/back/shiny/${s.id}.gif`,
      cdnArt: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${s.id}.png`,
      cdnArtShiny: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/shiny/${s.id}.png`,
      pixelPng: `${SPRITE_ROOT}/${s.id}.png`,
      pixelPngShiny: `${SPRITE_ROOT}/shiny/${s.id}.png`,
    };
  });

  const SPECIES_BY_ID = new Map(SPECIES_LIST.map((s) => [s.id, s]));

  // 4 Exploration Zones (switch anytime — different encounter tables & level ranges!)
  const ZONES = [
    {
      id: 'viridian_forest',
      zh: '常磐森林', en: 'Viridian Forest',
      icon: '🌿',
      desc: '温和的新手草丛，御三家、皮卡丘、伊布与拉鲁拉丝常出没。',
      descEn: 'Friendly starter woods: Starters, Pikachu, Eevee, Ralts & Scyther.',
      minLv: 5, maxLv: 15, expMult: 1.0, coinMult: 1.0,
      pool: [
        { id: 25, w: 18 }, { id: 133, w: 18 }, { id: 280, w: 16 }, { id: 183, w: 14 },
        { id: 1, w: 10 }, { id: 4, w: 10 }, { id: 7, w: 10 }, { id: 123, w: 8 },
        { id: 37, w: 10 }, { id: 132, w: 5 },
      ],
    },
    {
      id: 'cerulean_cave',
      zh: '华蓝水洞', en: 'Cerulean Cave',
      icon: '🌊',
      desc: '深邃的水系与幽灵洞窟，藏着鲤鱼王、迷你龙、鬼斯与传说超梦！',
      descEn: 'Mysterious waters & ghosts: Dratini, Gastly, Mimikyu & Legendary Mewtwo!',
      minLv: 12, maxLv: 26, expMult: 1.5, coinMult: 1.4,
      pool: [
        { id: 129, w: 18 }, { id: 656, w: 14 }, { id: 258, w: 14 }, { id: 92, w: 16 },
        { id: 183, w: 10 }, { id: 147, w: 9 }, { id: 778, w: 9 }, { id: 132, w: 8 },
        { id: 150, w: 2 },
      ],
    },
    {
      id: 'victory_road',
      zh: '冠军之路', en: 'Victory Road',
      icon: '⛰️',
      desc: '准神幼体与高战力聚集地：圆陆鲨、幼基拉斯、铁哑铃、燃烧虫(孵蛋神器)！',
      descEn: 'Pseudo-legendaries & heavy hitters: Gible, Larvitar, Beldum, Larvesta & Zapdos!',
      minLv: 18, maxLv: 34, expMult: 2.0, coinMult: 1.8,
      pool: [
        { id: 443, w: 14 }, { id: 246, w: 14 }, { id: 374, w: 13 }, { id: 447, w: 15 },
        { id: 636, w: 13 }, { id: 255, w: 12 }, { id: 446, w: 10 }, { id: 132, w: 7 },
        { id: 145, w: 2 },
      ],
    },
    {
      id: 'paldea_crater',
      zh: '第零区巨坑', en: 'Area Zero Crater',
      icon: '✨',
      desc: '高阶稀有生态区：多龙梅西亚、进阶级准神、百变怪与天空之主烈空坐！',
      descEn: 'High-tier sanctuary: Dreepy, mid-stage pseudos, Ditto & Legendary Rayquaza!',
      minLv: 24, maxLv: 42, expMult: 2.8, coinMult: 2.4,
      pool: [
        { id: 885, w: 16 }, { id: 444, w: 10 }, { id: 148, w: 10 }, { id: 247, w: 10 },
        { id: 375, w: 10 }, { id: 636, w: 12 }, { id: 778, w: 12 }, { id: 132, w: 12 },
        { id: 93, w: 10 }, { id: 384, w: 2 },
      ],
    },
  ];

  const BAG_ITEMS = {
    poke_ball:    { id: 'poke_ball',    zh: '精灵球',   en: 'Poké Ball',     icon: '🔴', cat: 'ball',  mult: 1.0, price: 200,  desc: '标准捕抓球（倍率 1.0×）', descEn: 'Standard capture rate (1.0×)' },
    great_ball:   { id: 'great_ball',   zh: '超级球',   en: 'Great Ball',    icon: '🔵', cat: 'ball',  mult: 1.6, price: 550,  desc: '性能更优的精灵球（倍率 1.6×）', descEn: 'Higher capture rate (1.6×)' },
    ultra_ball:   { id: 'ultra_ball',   zh: '高级球',   en: 'Ultra Ball',    icon: '🟡', cat: 'ball',  mult: 2.3, price: 1100, desc: '高捕捉率精灵球（倍率 2.3×）', descEn: 'High capture rate (2.3×)' },
    master_ball:  { id: 'master_ball',  zh: '大师球',   en: 'Master Ball',   icon: '🟣', cat: 'ball',  mult: 99,  price: 7500, desc: '100% 必定收服任意宝可梦（含闪光/神兽）', descEn: '100% guaranteed catch on any Pokémon' },
    razz_berry:   { id: 'razz_berry',   zh: '蔓莓果',   en: 'Razz Berry',    icon: '🍓', cat: 'berry', price: 240,  desc: '喂给野生宝可梦，本次捕捉率额外 +28%', descEn: 'Boosts capture rate by +28% for this encounter' },
    potion:       { id: 'potion',       zh: '好伤药',   en: 'Super Potion',  icon: '🧪', cat: 'med',   healHp: 60, healPct: 0.5, price: 220, desc: '为单只受伤宝可梦回复 50% HP（至少 +60 HP），战斗内外皆可用', descEn: 'Restores 50% HP (min +60 HP) to an injured Pokémon' },
    full_restore: { id: 'full_restore', zh: '全复药',   en: 'Full Restore',  icon: '💊', cat: 'med',   fullHeal: true, price: 650, desc: '回复单只宝可梦全部 HP 并解除所有异常状态', descEn: 'Fully restores HP & cures all status conditions on one Pokémon' },
    revive:       { id: 'revive',       zh: '活力碎片', en: 'Revive',        icon: '💎', cat: 'med',   revive: true, price: 480, desc: '复活 1 只濒死宝可梦并恢复 50% 体力', descEn: 'Revives a fainted Pokémon with 50% HP' },
    elixir:       { id: 'elixir',       zh: 'PP多项小补剂', en: 'Elixir',    icon: '💧', cat: 'med',   restorePp: 10, price: 420, desc: '为单只宝可梦的全部招式各回复 10 点 PP，战斗内外皆可用', descEn: 'Restores +10 PP to all moves of one Pokémon (in or out of battle)' },
    max_elixir:   { id: 'max_elixir',   zh: 'PP多项全补剂', en: 'Max Elixir',icon: '✨', cat: 'med',   restoreAllPp: true, price: 980, desc: '完全恢复单只宝可梦全部招式的 PP，战斗内外皆可用', descEn: 'Fully restores PP of all moves on one Pokémon (in or out of battle)' },
    rare_candy:   { id: 'rare_candy',   zh: '神奇糖果', en: 'Rare Candy',    icon: '🍬', cat: 'boost', price: 1200, desc: '让指定宝可梦立刻提升 1 级', descEn: 'Instantly raises a Pokémon by +1 Level' },
    destiny_knot: { id: 'destiny_knot', zh: '红线',     en: 'Destiny Knot',  icon: '🧶', cat: 'breed', price: 1800, desc: '培育屋开启红线：生蛋遗传父母 5 项个体值（冲 5V/6V！）', descEn: 'Passes 5 IVs from parents to eggs in Daycare' },
    everstone:    { id: 'everstone',    zh: '不变之石', en: 'Everstone',     icon: '🪨', cat: 'breed', price: 1200, desc: '培育屋开启不变之石：100% 遗传左侧亲代性格', descEn: '100% passes Parent A Nature to eggs' },
    shiny_charm:  { id: 'shiny_charm',  zh: '闪耀护符', en: 'Shiny Charm',   icon: '🌟', cat: 'charm', price: 5500, desc: '永久生效：野生与孵蛋闪光概率提升至 3 倍！', descEn: 'Permanent 3× Shiny odds for wild & eggs!' },
    thunder_stone:{ id: 'thunder_stone',zh: '雷之石',   en: 'Thunder Stone', icon: '⚡', cat: 'stone', stone: 'thunder', price: 950, desc: '让皮卡丘/伊布进化为雷丘/雷伊布', descEn: 'Evolves Pikachu / Eevee' },
    water_stone:  { id: 'water_stone',  zh: '水之石',   en: 'Water Stone',   icon: '💧', cat: 'stone', stone: 'water',   price: 950, desc: '让伊布进化为水伊布', descEn: 'Evolves Eevee into Vaporeon' },
    fire_stone:   { id: 'fire_stone',   zh: '火之石',   en: 'Fire Stone',    icon: '🔥', cat: 'stone', stone: 'fire',    price: 950, desc: '让六尾/伊布进化为九尾/火伊布', descEn: 'Evolves Vulpix / Eevee' },
    fairy_stone:  { id: 'fairy_stone',  zh: '妖精石',   en: 'Fairy Stone',   icon: '🎀', cat: 'stone', stone: 'fairy',   price: 950, desc: '让伊布进化为仙子伊布', descEn: 'Evolves Eevee into Sylveon' },
    metal_coat:   { id: 'metal_coat',   zh: '金属膜',   en: 'Metal Coat',    icon: '⚙️', cat: 'stone', stone: 'metal',   price: 1100, desc: '让飞天螳螂进化为巨钳螳螂', descEn: 'Evolves Scyther into Scizor' },
    // Competitive Held Items (powered by @pkmn/sim!)
    leftovers:    { id: 'leftovers',    zh: '吃剩的东西', en: 'Leftovers',     icon: '🍎', cat: 'held', heldName: 'Leftovers',     price: 1500, desc: '携带道具：每回合结束自动回复 1/16 最大 HP', descEn: 'Held item: Restores 1/16 max HP at end of every turn' },
    life_orb:     { id: 'life_orb',     zh: '生命宝珠',   en: 'Life Orb',      icon: '🔮', cat: 'held', heldName: 'Life Orb',      price: 1800, desc: '携带道具：招式威力 ×1.3，每次攻击扣 10% HP', descEn: 'Held item: Boosts move damage 1.3× (costs 10% HP per attack)' },
    focus_sash:   { id: 'focus_sash',   zh: '气势披带',   en: 'Focus Sash',    icon: '🎀', cat: 'held', heldName: 'Focus Sash',    price: 1350, desc: '携带道具：满血受到致命一击时必定留住 1 HP', descEn: 'Held item: Survives a fatal hit from full HP with 1 HP' },
    choice_band:  { id: 'choice_band',  zh: '讲究头带',   en: 'Choice Band',   icon: '🥊', cat: 'held', heldName: 'Choice Band',   price: 1900, desc: '携带道具：物理攻击威力提升 1.5 倍！', descEn: 'Held item: Boosts Physical Attack by 1.5×!' },
    choice_specs: { id: 'choice_specs', zh: '讲究眼镜',   en: 'Choice Specs',  icon: '👓', cat: 'held', heldName: 'Choice Specs',  price: 1900, desc: '携带道具：特殊攻击威力提升 1.5 倍！', descEn: 'Held item: Boosts Special Attack by 1.5×!' },
    sitrus_berry: { id: 'sitrus_berry', zh: '文柚果',     en: 'Sitrus Berry',  icon: '🍊', cat: 'held', heldName: 'Sitrus Berry',  price: 750,  desc: '携带道具：HP 低于一半时自动吃下回复 25% HP', descEn: 'Held item: Auto-heals 25% HP when below half health' },
  };

  const STARTER_IDS = [4, 1, 7, 25, 133];

  const api = {
    NATURES,
    EGG_GROUP_ZH,
    EGG_GROUP_EN,
    SPECIES_LIST,
    SPECIES_BY_ID,
    ZONES,
    BAG_ITEMS,
    STARTER_IDS,
    artUrl,
    gifUrl,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.RanchSpecies = api;
})(typeof window !== 'undefined' ? window : globalThis);
