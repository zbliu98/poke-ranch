// Pokémon Ranch Species Database (255 Authentic Pokémon across Gens 1–9,
// real Egg Groups, @pkmn/sim verified base stats, heights/weights, bilingual Pokédex lore, official + shiny sprites, and 4 wild zones)
(function (global) {
  const SPRITE_ROOT = 'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon';
  const GH_SPRITE_ROOT = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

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

  // Authentic @pkmn/sim Base Stats [hp, atk, def, spa, spd, spe] for all 255 species
  const BASE_STATS_RAW = {
    1:[45,49,49,65,65,45], 2:[60,62,63,80,80,60], 3:[80,82,83,100,100,80], 4:[39,52,43,60,50,65], 5:[58,64,58,80,65,80], 6:[78,84,78,109,85,100],
    7:[44,48,65,50,64,43], 8:[59,63,80,65,80,58], 9:[79,83,100,85,105,78], 172:[20,40,15,35,35,60], 25:[35,55,40,50,50,90], 26:[60,90,55,90,80,110],
    37:[38,41,40,50,65,65], 38:[73,76,75,81,100,100], 92:[30,35,30,100,35,80], 93:[45,50,45,115,55,95], 94:[60,65,60,130,75,110], 123:[70,110,80,55,80,105],
    212:[70,130,100,55,80,65], 129:[20,10,55,15,20,80], 130:[95,125,79,60,100,81], 132:[48,48,48,48,48,48], 133:[55,55,50,45,65,55], 134:[130,65,60,110,95,65],
    135:[65,65,60,110,95,130], 136:[65,130,60,95,110,65], 196:[65,65,60,130,95,110], 197:[95,65,110,60,130,65], 700:[95,65,65,110,130,60], 446:[135,85,40,40,85,5],
    143:[160,110,65,65,110,30], 147:[41,64,45,50,50,50], 148:[61,84,65,70,70,70], 149:[91,134,95,100,100,80], 183:[70,20,50,20,50,40], 184:[100,50,80,60,80,50],
    246:[50,64,50,45,50,41], 247:[70,84,70,65,70,51], 248:[100,134,110,95,100,61], 255:[45,60,40,70,50,45], 256:[60,85,60,85,60,55], 257:[80,120,70,110,70,80],
    258:[50,70,50,50,50,40], 259:[70,85,70,60,70,50], 260:[100,110,90,85,90,60], 280:[28,25,25,45,35,40], 281:[38,35,35,65,55,50], 282:[68,65,65,125,115,80],
    374:[40,55,80,35,60,30], 375:[60,75,100,55,80,50], 376:[80,135,130,95,90,70], 443:[58,70,45,40,45,42], 444:[68,90,65,50,55,82], 445:[108,130,95,80,85,102],
    447:[40,70,40,35,40,60], 448:[70,110,70,115,70,90], 636:[55,85,55,50,55,60], 637:[85,60,65,135,105,100], 656:[41,56,40,62,44,71], 657:[54,63,52,83,56,97],
    658:[72,95,67,103,71,122], 778:[55,90,80,50,105,96], 885:[28,60,30,40,30,82], 886:[68,80,50,60,50,102], 887:[88,120,75,100,75,142], 145:[90,90,85,125,90,100],
    150:[106,110,90,154,90,130], 384:[105,150,90,150,90,95], 10:[45,30,35,20,20,45], 11:[50,20,55,25,25,30], 12:[60,45,50,90,80,70], 16:[40,45,40,35,35,56],
    17:[63,60,55,50,50,71], 18:[83,80,75,70,70,101], 43:[45,50,55,75,65,30], 44:[60,65,70,85,75,40], 45:[75,80,85,110,90,50], 58:[55,70,45,70,50,60],
    59:[90,110,80,100,80,95], 60:[40,50,40,40,40,90], 61:[65,65,65,50,50,90], 62:[90,95,95,70,90,70], 63:[25,20,15,105,55,90], 64:[40,35,30,120,70,105],
    65:[55,50,45,135,95,120], 66:[70,80,50,35,35,35], 67:[80,100,70,50,60,45], 68:[90,130,80,65,85,55], 74:[40,80,100,30,30,20], 75:[55,95,115,45,45,35],
    76:[80,120,130,55,65,45], 77:[50,85,55,65,65,90], 78:[65,100,70,80,80,105], 79:[90,65,65,40,40,15], 80:[95,75,110,100,80,30], 81:[25,35,70,95,55,45],
    82:[50,60,95,120,70,70], 462:[70,70,115,130,90,60], 90:[30,65,100,45,25,40], 91:[50,95,180,85,45,70], 95:[35,45,160,30,45,70], 208:[75,85,200,55,65,30],
    104:[50,50,95,40,50,35], 105:[60,80,110,50,80,45], 109:[40,65,95,60,45,35], 110:[65,90,120,85,70,60], 111:[80,85,95,30,30,25], 112:[105,130,120,45,45,40],
    464:[115,140,130,55,55,40], 113:[250,5,5,35,105,50], 242:[255,10,10,75,135,55], 116:[30,40,70,70,25,60], 117:[55,65,95,95,45,85], 230:[75,95,95,95,95,85],
    120:[30,45,55,70,55,85], 121:[60,75,85,100,85,115], 125:[65,83,57,95,85,105], 466:[75,123,67,95,85,95], 126:[65,95,57,100,85,93], 467:[75,95,67,125,95,83],
    131:[130,85,80,85,95,60], 137:[65,60,70,85,75,40], 233:[85,80,90,105,95,60], 474:[85,80,70,135,75,90], 142:[80,105,65,60,75,130], 144:[90,85,100,95,125,85],
    146:[90,100,90,125,85,90], 151:[100,100,100,100,100,100], 152:[45,49,65,49,65,45], 153:[60,62,80,63,80,60], 154:[80,82,100,83,100,80], 155:[39,52,43,60,50,65],
    156:[58,64,58,80,65,80], 157:[78,84,78,109,85,100], 158:[50,65,64,44,48,43], 159:[65,80,80,59,63,58], 160:[85,105,100,79,83,78], 175:[35,20,65,40,65,20],
    176:[55,40,85,80,105,40], 468:[85,50,95,120,115,80], 179:[55,40,40,65,45,35], 180:[70,55,55,80,60,45], 181:[90,75,85,115,90,55], 194:[55,45,45,25,25,15],
    195:[95,85,85,65,65,35], 198:[60,85,42,85,42,91], 430:[100,125,52,105,52,71], 200:[60,60,60,85,85,85], 429:[60,60,60,105,105,105], 207:[65,75,105,35,65,85],
    472:[75,95,125,45,75,95], 214:[80,125,75,40,95,85], 215:[55,95,55,35,75,115], 461:[70,120,65,45,85,125], 220:[50,50,40,30,30,50], 221:[100,100,80,60,60,50],
    473:[110,130,80,70,60,80], 228:[45,60,30,80,50,65], 229:[75,90,50,110,80,95], 249:[106,90,130,90,154,110], 250:[106,130,90,110,154,90], 252:[40,45,35,65,55,70],
    253:[50,65,45,85,65,95], 254:[70,85,65,105,85,120], 285:[60,40,60,40,60,35], 286:[60,130,80,60,60,70], 287:[60,60,60,35,35,30], 288:[80,80,80,55,55,90],
    289:[150,160,100,95,65,100], 304:[50,70,100,40,40,30], 305:[60,90,140,50,50,40], 306:[70,110,180,60,60,50], 328:[45,100,45,45,45,10], 329:[50,70,50,50,50,70],
    330:[80,100,80,80,80,100], 333:[45,40,60,40,75,50], 334:[75,70,90,70,105,80], 349:[20,15,20,10,55,80], 350:[95,60,79,100,125,81], 359:[65,130,60,75,60,75],
    361:[50,50,50,50,50,50], 362:[80,80,80,80,80,80], 478:[70,80,70,80,70,110], 371:[45,75,60,40,30,50], 372:[65,95,100,60,50,50], 373:[95,135,80,110,80,100],
    380:[80,80,90,110,130,110], 381:[80,90,80,130,110,110], 382:[100,100,90,150,140,90], 383:[100,150,140,100,90,90], 387:[55,68,64,45,55,31], 388:[75,89,85,55,65,36],
    389:[95,109,105,75,85,56], 390:[44,58,44,58,44,61], 391:[64,78,52,78,52,81], 392:[76,104,71,104,71,108], 393:[53,51,53,61,56,40], 394:[64,66,68,81,76,50],
    395:[84,86,88,111,101,60], 396:[40,55,30,30,30,60], 397:[55,75,50,40,40,80], 398:[85,120,70,50,60,100], 403:[45,65,34,40,34,45], 404:[60,85,49,60,49,60],
    405:[80,120,79,95,79,70], 406:[40,30,35,50,70,55], 315:[50,60,45,100,80,65], 407:[60,70,65,125,105,90], 475:[68,125,65,65,115,80], 479:[50,50,77,95,77,91],
    483:[100,120,120,150,100,90], 484:[90,120,100,150,120,100], 487:[150,100,120,100,120,90], 491:[70,90,90,135,90,125], 529:[60,85,40,30,45,68], 530:[110,135,60,50,65,88],
    570:[40,65,40,80,40,65], 571:[60,105,60,120,60,105], 607:[50,30,55,65,55,20], 608:[60,40,60,95,60,55], 609:[60,55,90,145,90,80], 610:[46,87,60,30,40,57],
    611:[66,117,70,40,50,67], 612:[76,147,90,60,70,97], 624:[45,85,70,40,40,60], 625:[65,125,100,60,70,70], 983:[100,135,120,60,85,50], 633:[52,65,50,45,50,38],
    634:[72,85,70,65,70,58], 635:[92,105,90,125,90,98], 661:[45,50,43,40,38,62], 662:[62,73,55,56,52,84], 663:[78,81,71,74,69,126], 679:[45,80,100,35,37,28],
    680:[59,110,150,45,49,35], 681:[60,50,140,50,140,60], 704:[45,50,35,55,75,40], 705:[68,75,53,83,113,60], 706:[90,100,70,110,150,80], 722:[68,55,55,50,50,42],
    723:[78,75,75,70,70,52], 724:[78,107,75,100,100,70], 744:[45,65,40,30,40,60], 745:[75,115,65,55,65,112], 821:[38,47,35,33,35,57], 822:[68,67,55,43,55,77],
    823:[98,87,105,53,85,67], 957:[50,45,45,35,64,58], 958:[65,55,55,45,82,78], 959:[85,75,77,70,105,94], 996:[65,75,45,35,45,55], 997:[90,95,66,45,65,62],
    998:[115,145,92,75,86,87], 1005:[105,139,71,55,101,119], 1006:[74,130,90,120,60,116],
  };

  const EGG_GROUP_ZH = {
    monster: '怪兽', grass: '植物', dragon: '龙', water1: '水中1', water2: '水中2', water3: '水中3',
    field: '陆上', fairy: '妖精', amorphous: '不定形', humanlike: '人形',
    bug: '虫', mineral: '矿物', flying: '飞行', ditto: '百变怪', undiscovered: '未发现(不可生蛋)',
  };

  const EGG_GROUP_EN = {
    monster: 'Monster', grass: 'Grass', dragon: 'Dragon', water1: 'Water 1', water2: 'Water 2', water3: 'Water 3',
    field: 'Field', fairy: 'Fairy', amorphous: 'Amorphous', humanlike: 'Human-Like',
    bug: 'Bug', mineral: 'Mineral', flying: 'Flying', ditto: 'Ditto', undiscovered: 'Undiscovered',
  };

  const SPECIES_LIST = [
    {"id":1,"slug":"bulbasaur","en":"Bulbasaur","showdownId":"bulbasaur","zh":"妙蛙种子","types":["grass","poison"],"bst":318,"catchRate":0.45,"rarity":"uncommon","eggGroups":["monster","grass"],"babyId":1,"evo":{"to":2,"level":16},"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"种子宝可梦","genusEn":"Seed Pokémon","heightM":0.7,"weightKg":6.9,"dexZh":"出生时背上就栽种着一颗神秘的植物种子，沐浴阳光后会随着身体一同茁壮成长。","dexEn":"A strange seed was planted on its back at birth. The plant sprouts and grows larger as it bathes in sunlight.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"chlorophyll","zh":"叶绿素","en":"Chlorophyll","slot":"H","hidden":true}]},
    {"id":2,"slug":"ivysaur","en":"Ivysaur","showdownId":"ivysaur","zh":"妙蛙草","types":["grass","poison"],"bst":405,"catchRate":0.25,"rarity":"rare","eggGroups":["monster","grass"],"babyId":1,"evo":{"to":3,"level":32},"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"种子宝可梦","genusEn":"Seed Pokémon","heightM":1,"weightKg":13,"dexZh":"背上的花苞吸收养分后逐渐膨胀，当散发出甜美香气时，就预示着大花即将绽放。","dexEn":"When the bulb on its back grows large and releases a sweet aroma, it is a sign the flower will soon bloom.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"chlorophyll","zh":"叶绿素","en":"Chlorophyll","slot":"H","hidden":true}]},
    {"id":3,"slug":"venusaur","en":"Venusaur","showdownId":"venusaur","zh":"妙蛙花","types":["grass","poison"],"bst":525,"catchRate":0.14,"rarity":"epic","eggGroups":["monster","grass"],"babyId":1,"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"种子宝可梦","genusEn":"Seed Pokémon","heightM":2,"weightKg":100,"dexZh":"背上盛开的巨大花瓣能将阳光转化为充沛能量，雨后飘散的花香可抚平周围生灵的情绪。","dexEn":"Its giant flower petals convert sunlight into energy, releasing a soothing fragrance that calms emotions.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"chlorophyll","zh":"叶绿素","en":"Chlorophyll","slot":"H","hidden":true}]},
    {"id":4,"slug":"charmander","en":"Charmander","showdownId":"charmander","zh":"小火龙","types":["fire"],"bst":309,"catchRate":0.45,"rarity":"uncommon","eggGroups":["monster","dragon"],"babyId":4,"evo":{"to":5,"level":16},"ability":{"id":"blaze","zh":"猛火","en":"Blaze"},"genusZh":"蜥蜴宝可梦","genusEn":"Lizard Pokémon","heightM":0.6,"weightKg":8.5,"dexZh":"尾巴尖端自出生起便燃烧着生命之火，火焰摇曳的强弱直接映照着它的健康与心情。","dexEn":"The flame at the tip of its tail has burned since birth, blazing brightly when it is healthy and spirited.","abilities":[{"id":"blaze","zh":"猛火","en":"Blaze","slot":"0"},{"id":"solar_power","zh":"太阳之力","en":"Solar Power","slot":"H","hidden":true}]},
    {"id":5,"slug":"charmeleon","en":"Charmeleon","showdownId":"charmeleon","zh":"火恐龙","types":["fire"],"bst":405,"catchRate":0.25,"rarity":"rare","eggGroups":["monster","dragon"],"babyId":4,"evo":{"to":6,"level":36},"ability":{"id":"blaze","zh":"猛火","en":"Blaze"},"genusZh":"火焰宝可梦","genusEn":"Flame Pokémon","heightM":1.1,"weightKg":19,"dexZh":"性情好战，遇到强敌时尾部的火焰会转为青白色高温，挥舞锐利利爪撕裂一切阻碍。","dexEn":"Fiercely combative, its tail flame flares bluish-white when excited as it slashes foes with razor claws.","abilities":[{"id":"blaze","zh":"猛火","en":"Blaze","slot":"0"},{"id":"solar_power","zh":"太阳之力","en":"Solar Power","slot":"H","hidden":true}]},
    {"id":6,"slug":"charizard","en":"Charizard","showdownId":"charizard","zh":"喷火龙","types":["fire","flying"],"bst":534,"catchRate":0.14,"rarity":"epic","eggGroups":["monster","dragon"],"babyId":4,"ability":{"id":"blaze","zh":"猛火","en":"Blaze"},"genusZh":"火焰宝可梦","genusEn":"Flame Pokémon","heightM":1.7,"weightKg":90.5,"dexZh":"振翅可飞上千米的苍穹，口中喷出的灼热烈焰足以熔化巨岩，经历苦战越多火焰温度越高。","dexEn":"Soaring high through the skies, it breathes fire hot enough to melt boulders, growing hotter through tough battles.","abilities":[{"id":"blaze","zh":"猛火","en":"Blaze","slot":"0"},{"id":"solar_power","zh":"太阳之力","en":"Solar Power","slot":"H","hidden":true}]},
    {"id":7,"slug":"squirtle","en":"Squirtle","showdownId":"squirtle","zh":"杰尼龟","types":["water"],"bst":314,"catchRate":0.45,"rarity":"uncommon","eggGroups":["monster","water1"],"babyId":7,"evo":{"to":8,"level":16},"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"小龟宝可梦","genusEn":"Tiny Turtle Pokémon","heightM":0.5,"weightKg":9,"dexZh":"圆润坚固的甲壳不仅能弹开攻击，表面的沟槽还能大幅降低水流阻力，在水中高速巡游。","dexEn":"Its rounded shell deflects attacks while grooved contours minimize water resistance for swift swimming.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"rain_dish","zh":"雨盘","en":"Rain Dish","slot":"H","hidden":true}]},
    {"id":8,"slug":"wartortle","en":"Wartortle","showdownId":"wartortle","zh":"卡咪龟","types":["water"],"bst":405,"catchRate":0.25,"rarity":"rare","eggGroups":["monster","water1"],"babyId":7,"evo":{"to":9,"level":36},"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"龟宝可梦","genusEn":"Turtle Pokémon","heightM":1,"weightKg":22.5,"dexZh":"蓬松的毛耳朵与长尾巴能在水中精准保持平衡，被人们视作健康长寿的吉祥象征。","dexEn":"Its furry ears and plush tail maintain balance in churning currents; it is revered as a symbol of longevity.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"rain_dish","zh":"雨盘","en":"Rain Dish","slot":"H","hidden":true}]},
    {"id":9,"slug":"blastoise","en":"Blastoise","showdownId":"blastoise","zh":"水箭龟","types":["water"],"bst":530,"catchRate":0.14,"rarity":"epic","eggGroups":["monster","water1"],"babyId":7,"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"甲壳宝可梦","genusEn":"Shellfish Pokémon","heightM":1.6,"weightKg":85.5,"dexZh":"厚重甲壳上伸出的两门高压水炮威力惊人，喷射出的水流甚至能一击洞穿厚实的钢板。","dexEn":"Pressurized water jets blasting from the cannons on its heavy shell can punch right through thick steel plates.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"rain_dish","zh":"雨盘","en":"Rain Dish","slot":"H","hidden":true}]},
    {"id":172,"slug":"pichu","en":"Pichu","showdownId":"pichu","zh":"皮丘","types":["electric"],"bst":205,"catchRate":0.72,"rarity":"common","eggGroups":["field","fairy"],"babyId":172,"evo":{"to":25,"level":10},"ability":{"id":"static","zh":"静电","en":"Static"},"genusZh":"小鼠宝可梦","genusEn":"Tiny Mouse Pokémon","heightM":0.3,"weightKg":2,"dexZh":"脸颊上的电囊还很小，稍微受到惊吓或开怀大笑时就会不小心漏电，甚至把自己电麻。","dexEn":"Still unskilled at storing electricity, it discharges sparks whenever startled or amused, often shocking itself.","abilities":[{"id":"static","zh":"静电","en":"Static","slot":"0"},{"id":"lightning_rod","zh":"避雷针","en":"Lightning Rod","slot":"H","hidden":true}]},
    {"id":25,"slug":"pikachu","en":"Pikachu","showdownId":"pikachu","zh":"皮卡丘","types":["electric"],"bst":320,"catchRate":0.58,"rarity":"common","eggGroups":["field","fairy"],"babyId":172,"evo":{"to":26,"stone":"thunder","level":24},"ability":{"id":"static","zh":"静电","en":"Static"},"genusZh":"鼠宝可梦","genusEn":"Mouse Pokémon","heightM":0.4,"weightKg":6,"dexZh":"双颊的红色电囊储存着充沛电力，好几只皮卡丘聚集在一起时甚至会引来真正的雷云。","dexEn":"It stores electricity in its cheek pouches; when several gather together, their charge can summon lightning storms.","abilities":[{"id":"static","zh":"静电","en":"Static","slot":"0"},{"id":"lightning_rod","zh":"避雷针","en":"Lightning Rod","slot":"H","hidden":true}]},
    {"id":26,"slug":"raichu","en":"Raichu","showdownId":"raichu","zh":"雷丘","types":["electric"],"bst":485,"catchRate":0.25,"rarity":"rare","eggGroups":["field","fairy"],"babyId":172,"ability":{"id":"static","zh":"静电","en":"Static"},"genusZh":"鼠宝可梦","genusEn":"Mouse Pokémon","heightM":0.8,"weightKg":30,"dexZh":"体内蓄积的电压可突破十万伏特，战斗时会把长尾巴刺入地面充当接地线以保护自身。","dexEn":"Its electric charge can exceed 100,000 volts; it plants its long tail into the earth as a grounding rod.","abilities":[{"id":"static","zh":"静电","en":"Static","slot":"0"},{"id":"lightning_rod","zh":"避雷针","en":"Lightning Rod","slot":"H","hidden":true}]},
    {"id":37,"slug":"vulpix","en":"Vulpix","showdownId":"vulpix","zh":"六尾","types":["fire"],"bst":299,"catchRate":0.62,"rarity":"common","eggGroups":["field"],"babyId":37,"evo":{"to":38,"stone":"fire","level":22},"ability":{"id":"flash_fire","zh":"引火","en":"Flash Fire"},"genusZh":"狐狸宝可梦","genusEn":"Fox Pokémon","heightM":0.6,"weightKg":9.9,"dexZh":"刚出生时只有一条雪白的尾巴，随着成长会分叉成六条，并操纵飘忽不定的鬼火迷惑对手。","dexEn":"Born with a single white tail that splits into six sleek curls as it grows, it manipulates ghostly wisps of flame.","abilities":[{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"0"},{"id":"drought","zh":"日照","en":"Drought","slot":"H","hidden":true}]},
    {"id":38,"slug":"ninetales","en":"Ninetales","showdownId":"ninetales","zh":"九尾","types":["fire"],"bst":505,"catchRate":0.22,"rarity":"rare","eggGroups":["field"],"babyId":37,"ability":{"id":"flash_fire","zh":"引火","en":"Flash Fire"},"genusZh":"狐狸宝可梦","genusEn":"Fox Pokémon","heightM":1.1,"weightKg":19.9,"dexZh":"金色长尾中的每一条都寄宿着神通灵力，传说拥有千年寿命，贸然触碰其尾巴会招致咒缚。","dexEn":"Each of its nine golden tails holds mystical power, allowing this clever fox to live for a thousand years.","abilities":[{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"0"},{"id":"drought","zh":"日照","en":"Drought","slot":"H","hidden":true}]},
    {"id":92,"slug":"gastly","en":"Gastly","showdownId":"gastly","zh":"鬼斯","types":["ghost","poison"],"bst":310,"catchRate":0.6,"rarity":"common","eggGroups":["amorphous"],"babyId":92,"evo":{"to":93,"level":22},"ability":{"id":"levitate","zh":"漂浮","en":"Levitate"},"genusZh":"气体状宝可梦","genusEn":"Gas Pokémon","heightM":1.3,"weightKg":0.1,"dexZh":"身体几乎完全由剧毒瓦斯构成，能悄无声息地潜入任何缝隙，但遇到强风就会被吹散大半。","dexEn":"Born from poisonous gas, its vaporous body can slip into any crevice, though fierce winds easily scatter it.","abilities":[{"id":"levitate","zh":"漂浮","en":"Levitate","slot":"0"}]},
    {"id":93,"slug":"haunter","en":"Haunter","showdownId":"haunter","zh":"鬼斯通","types":["ghost","poison"],"bst":405,"catchRate":0.35,"rarity":"uncommon","eggGroups":["amorphous"],"babyId":92,"evo":{"to":94,"level":34},"ability":{"id":"levitate","zh":"漂浮","en":"Levitate"},"genusZh":"气体状宝可梦","genusEn":"Gas Pokémon","heightM":1.6,"weightKg":0.1,"dexZh":"漂浮在黑暗中的双手与身体分离，一旦被它那冰冷的气状舌头舔中，生命力便会被不断夺走。","dexEn":"Hiding in total darkness with detached floating hands, a single lick from its gaseous tongue saps vitality.","abilities":[{"id":"levitate","zh":"漂浮","en":"Levitate","slot":"0"}]},
    {"id":94,"slug":"gengar","en":"Gengar","showdownId":"gengar","zh":"耿鬼","types":["ghost","poison"],"bst":500,"catchRate":0.16,"rarity":"epic","eggGroups":["amorphous"],"babyId":92,"ability":{"id":"cursed_body","zh":"诅咒之躯","en":"Cursed Body"},"genusZh":"影子宝可梦","genusEn":"Shadow Pokémon","heightM":1.5,"weightKg":40.5,"dexZh":"潜伏在满月夜的影子深处露出诡异坏笑，它出现的地方四周气温会骤降五度以上。","dexEn":"Lurking inside shadows with a sinister grin, it absorbs surrounding heat and chills the air wherever it hides.","abilities":[{"id":"cursed_body","zh":"诅咒之躯","en":"Cursed Body","slot":"0"}]},
    {"id":123,"slug":"scyther","en":"Scyther","showdownId":"scyther","zh":"飞天螳螂","types":["bug","flying"],"bst":500,"catchRate":0.3,"rarity":"uncommon","eggGroups":["bug"],"babyId":123,"evo":{"to":212,"stone":"metal","level":28},"ability":{"id":"swarm","zh":"虫之预感","en":"Swarm"},"genusZh":"螳螂宝可梦","genusEn":"Mantis Pokémon","heightM":1.5,"weightKg":56,"dexZh":"双臂的锋利镰刀越是斩断硬物就越发锐利，神出鬼没的高速移动在眼中宛如忍者残影。","dexEn":"Moving with ninja-like speed that leaves afterimages, its wickedly sharp scythes slice through thick logs effortlessly.","abilities":[{"id":"swarm","zh":"虫之预感","en":"Swarm","slot":"0"},{"id":"technician","zh":"技术高手","en":"Technician","slot":"1"},{"id":"steadfast","zh":"不屈之心","en":"Steadfast","slot":"H","hidden":true}]},
    {"id":212,"slug":"scizor","en":"Scizor","showdownId":"scizor","zh":"巨钳螳螂","types":["bug","steel"],"bst":500,"catchRate":0.16,"rarity":"epic","eggGroups":["bug"],"babyId":123,"ability":{"id":"swarm","zh":"虫之预感","en":"Swarm"},"genusZh":"钳子宝可梦","genusEn":"Pincer Pokémon","heightM":1.8,"weightKg":118,"dexZh":"全身覆盖着赤红的钢铁铠甲，绘有眼状花纹的沉重巨钳能把任何坚硬岩石夹成碎末。","dexEn":"Clad in crimson steel armor, its eye-patterned pincers crush boulders to dust while its wings fan away excess heat.","abilities":[{"id":"swarm","zh":"虫之预感","en":"Swarm","slot":"0"},{"id":"technician","zh":"技术高手","en":"Technician","slot":"1"},{"id":"light_metal","zh":"轻金属","en":"Light Metal","slot":"H","hidden":true}]},
    {"id":129,"slug":"magikarp","en":"Magikarp","showdownId":"magikarp","zh":"鲤鱼王","types":["water"],"bst":200,"catchRate":0.85,"rarity":"common","eggGroups":["water2","dragon"],"babyId":129,"evo":{"to":130,"level":20},"ability":{"id":"swift_swim","zh":"悠游自如","en":"Swift Swim"},"genusZh":"鱼宝可梦","genusEn":"Fish Pokémon","heightM":0.9,"weightKg":10,"dexZh":"力量与速度都贫弱得可怜，只会不知疲倦地蹦跳，但拥有在任何浑浊水域存活的顽强生命力。","dexEn":"Famous for being helplessly weak and only able to splash around, yet hardy enough to survive in any water.","abilities":[{"id":"swift_swim","zh":"悠游自如","en":"Swift Swim","slot":"0"},{"id":"rattled","zh":"胆怯","en":"Rattled","slot":"H","hidden":true}]},
    {"id":130,"slug":"gyarados","en":"Gyarados","showdownId":"gyarados","zh":"暴鲤龙","types":["water","flying"],"bst":540,"catchRate":0.16,"rarity":"epic","eggGroups":["water2","dragon"],"babyId":129,"ability":{"id":"intimidate","zh":"威吓","en":"Intimidate"},"genusZh":"凶恶宝可梦","genusEn":"Atrocious Pokémon","heightM":6.5,"weightKg":235,"dexZh":"鲤鱼王跃过龙门进化而成的狂暴霸主，一旦被激怒便会掀起巨浪与破坏光线夷平一切。","dexEn":"Once angered, this ferocious sea serpent rampages through storms, unleashing hyper beams until everything is leveled.","abilities":[{"id":"intimidate","zh":"威吓","en":"Intimidate","slot":"0"},{"id":"moxie","zh":"自信过度","en":"Moxie","slot":"H","hidden":true}]},
    {"id":132,"slug":"ditto","en":"Ditto","showdownId":"ditto","zh":"百变怪","types":["normal"],"bst":288,"catchRate":0.38,"rarity":"rare","eggGroups":["ditto"],"babyId":132,"genderRate":"genderless","ability":{"id":"limber","zh":"柔软","en":"Limber"},"genusZh":"变身宝可梦","genusEn":"Transform Pokémon","heightM":0.3,"weightKg":4,"dexZh":"能够自由重组全身细胞结构，将自身完美变成眼前所见任何宝可梦的形态与能力。","dexEn":"Capable of reorganizing its cellular structure at will, it transforms into an exact duplicate of anything it sees.","abilities":[{"id":"limber","zh":"柔软","en":"Limber","slot":"0"},{"id":"imposter","zh":"变身者(万能配种)","en":"Imposter","slot":"H","hidden":true}]},
    {"id":133,"slug":"eevee","en":"Eevee","showdownId":"eevee","zh":"伊布","types":["normal"],"bst":325,"catchRate":0.52,"rarity":"common","eggGroups":["field"],"babyId":133,"evo":[{"to":134,"stone":"water","label":"水之石 → 水伊布"},{"to":135,"stone":"thunder","label":"雷之石 → 雷伊布"},{"to":136,"stone":"fire","label":"火之石 → 火伊布"},{"to":197,"level":22,"label":"Lv.22 → 月亮伊布"},{"to":700,"stone":"fairy","label":"妖精石 → 仙子伊布"},{"to":196,"level":24,"label":"Lv.24 → 太阳伊布"}],"ability":{"id":"run_away","zh":"逃跑","en":"Run Away"},"genusZh":"进化宝可梦","genusEn":"Evolution Pokémon","heightM":0.3,"weightKg":6.5,"dexZh":"拥有极不稳定的遗传基因密码，受到不同环境与进化石辐射的刺激便会觉醒截然不同的姿态。","dexEn":"Its unstable genetic code holds infinite potential, letting it evolve into diverse forms to suit its surroundings.","abilities":[{"id":"run_away","zh":"逃跑","en":"Run Away","slot":"0"},{"id":"adaptability","zh":"适应力","en":"Adaptability","slot":"1"},{"id":"anticipation","zh":"危险预知","en":"Anticipation","slot":"H","hidden":true}]},
    {"id":134,"slug":"vaporeon","en":"Vaporeon","showdownId":"vaporeon","zh":"水伊布","types":["water"],"bst":525,"catchRate":0.18,"rarity":"rare","eggGroups":["field"],"babyId":133,"ability":{"id":"water_absorb","zh":"蓄水","en":"Water Absorb"},"genusZh":"吐泡宝可梦","genusEn":"Bubble Jet Pokémon","heightM":1,"weightKg":29,"dexZh":"细胞分子结构与水高度相似，潜入清澈湖泊后能与水融为一体，令敌人彻底失去踪迹。","dexEn":"With a cell structure similar to water molecules, it can melt invisibly into clear lakes and sense coming rain.","abilities":[{"id":"water_absorb","zh":"蓄水","en":"Water Absorb","slot":"0"},{"id":"hydration","zh":"湿润之躯","en":"Hydration","slot":"H","hidden":true}]},
    {"id":135,"slug":"jolteon","en":"Jolteon","showdownId":"jolteon","zh":"雷伊布","types":["electric"],"bst":525,"catchRate":0.18,"rarity":"rare","eggGroups":["field"],"babyId":133,"ability":{"id":"volt_absorb","zh":"蓄电","en":"Volt Absorb"},"genusZh":"雷宝可梦","genusEn":"Lightning Pokémon","heightM":0.8,"weightKg":24.5,"dexZh":"收集空气中的负离子在体内激发出万伏高压电，全身竖起的毛发犹如一根根带电尖针。","dexEn":"It gathers negative ions from the air to hurl 10,000-volt bolts, bristling its fur into electrified needles.","abilities":[{"id":"volt_absorb","zh":"蓄电","en":"Volt Absorb","slot":"0"},{"id":"quick_feet","zh":"飞毛腿","en":"Quick Feet","slot":"H","hidden":true}]},
    {"id":136,"slug":"flareon","en":"Flareon","showdownId":"flareon","zh":"火伊布","types":["fire"],"bst":525,"catchRate":0.18,"rarity":"rare","eggGroups":["field"],"babyId":133,"ability":{"id":"flash_fire","zh":"引火","en":"Flash Fire"},"genusZh":"火宝可梦","genusEn":"Flame Pokémon","heightM":0.9,"weightKg":25,"dexZh":"体内设有专门的炎袋，深吸一口气就能把温度升至一千七百度并喷吐出灼热火浪。","dexEn":"Storing inhaled air inside its internal flame sac, it exhales scorching fire reaching over 3,000 degrees Fahrenheit.","abilities":[{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"0"},{"id":"guts","zh":"毅力","en":"Guts","slot":"H","hidden":true}]},
    {"id":196,"slug":"espeon","en":"Espeon","showdownId":"espeon","zh":"太阳伊布","types":["psychic"],"bst":525,"catchRate":0.18,"rarity":"rare","eggGroups":["field"],"babyId":133,"ability":{"id":"synchronize","zh":"同步","en":"Synchronize"},"genusZh":"太阳宝可梦","genusEn":"Sun Pokémon","heightM":0.9,"weightKg":26.5,"dexZh":"天鹅绒般细腻的体毛能感知气流的细微变化，以此精准预判天气以及对手下一步的行动。","dexEn":"Its velvety fur senses minute shifts in air currents to predict the weather and read its opponent’s next move.","abilities":[{"id":"synchronize","zh":"同步","en":"Synchronize","slot":"0"},{"id":"magic_bounce","zh":"魔法镜","en":"Magic Bounce","slot":"H","hidden":true}]},
    {"id":197,"slug":"umbreon","en":"Umbreon","showdownId":"umbreon","zh":"月亮伊布","types":["dark"],"bst":525,"catchRate":0.18,"rarity":"rare","eggGroups":["field"],"babyId":133,"ability":{"id":"synchronize","zh":"同步","en":"Synchronize"},"genusZh":"月光宝可梦","genusEn":"Moonlight Pokémon","heightM":1,"weightKg":27,"dexZh":"沐浴月光波动而觉醒了暗夜之力，兴奋或潜伏突袭时身上的金色圆环纹路会幽幽发光。","dexEn":"Evolved under the moon’s aura, the golden rings on its dark pelt glow faintly before it strikes from the night.","abilities":[{"id":"synchronize","zh":"同步","en":"Synchronize","slot":"0"},{"id":"inner_focus","zh":"精神力","en":"Inner Focus","slot":"H","hidden":true}]},
    {"id":700,"slug":"sylveon","en":"Sylveon","showdownId":"sylveon","zh":"仙子伊布","types":["fairy"],"bst":525,"catchRate":0.18,"rarity":"rare","eggGroups":["field"],"babyId":133,"ability":{"id":"cute_charm","zh":"迷人之躯","en":"Cute Charm"},"genusZh":"连结宝可梦","genusEn":"Intertwining Pokémon","heightM":1,"weightKg":23.5,"dexZh":"飘逸的蝴蝶结状触角能释放消除敌意的柔和波动，总是亲昵地缠绕在心爱训练家的手臂上。","dexEn":"Its ribbonlike feelers emit a soothing aura that erases hostility, gently wrapping around its Trainer’s arm.","abilities":[{"id":"cute_charm","zh":"迷人之躯","en":"Cute Charm","slot":"0"},{"id":"pixilate","zh":"妖精皮肤","en":"Pixilate","slot":"H","hidden":true}]},
    {"id":446,"slug":"munchlax","en":"Munchlax","showdownId":"munchlax","zh":"小卡比兽","types":["normal"],"bst":390,"catchRate":0.45,"rarity":"uncommon","eggGroups":["monster"],"babyId":446,"evo":{"to":143,"level":24},"ability":{"id":"pickup","zh":"捡拾","en":"Pickup"},"genusZh":"大胃王宝可梦","genusEn":"Big Eater Pokémon","heightM":0.6,"weightKg":105,"dexZh":"每天都要吞下与自身体重相当的食物，常把树果藏在蓬松的长毛里，结果转头就忘得一干二净。","dexEn":"It gulps down its own weight in food daily, stashing berries in its shaggy fur and promptly forgetting them.","abilities":[{"id":"pickup","zh":"捡拾","en":"Pickup","slot":"0"},{"id":"thick_fat","zh":"厚脂肪","en":"Thick Fat","slot":"1"},{"id":"gluttony","zh":"贪吃鬼","en":"Gluttony","slot":"H","hidden":true}]},
    {"id":143,"slug":"snorlax","en":"Snorlax","showdownId":"snorlax","zh":"卡比兽","types":["normal"],"bst":540,"catchRate":0.18,"rarity":"epic","eggGroups":["monster"],"babyId":446,"ability":{"id":"immunity","zh":"免疫","en":"Immunity"},"genusZh":"瞌睡宝可梦","genusEn":"Sleeping Pokémon","heightM":2.1,"weightKg":460,"dexZh":"不吃饱四百公斤食物绝不罢休，吃饱后倒头便睡，任凭孩子们在它圆滚滚的肚皮上蹦跳也毫不在意。","dexEn":"Never satisfied until it devours 900 pounds of food, it naps so soundly that children bounce on its belly.","abilities":[{"id":"immunity","zh":"免疫","en":"Immunity","slot":"0"},{"id":"thick_fat","zh":"厚脂肪","en":"Thick Fat","slot":"1"},{"id":"gluttony","zh":"贪吃鬼","en":"Gluttony","slot":"H","hidden":true}]},
    {"id":147,"slug":"dratini","en":"Dratini","showdownId":"dratini","zh":"迷你龙","types":["dragon"],"bst":300,"catchRate":0.36,"rarity":"rare","eggGroups":["water1","dragon"],"babyId":147,"evo":{"to":148,"level":26},"ability":{"id":"shed_skin","zh":"蜕皮","en":"Shed Skin"},"genusZh":"龙宝可梦","genusEn":"Dragon Pokémon","heightM":1.8,"weightKg":3.3,"dexZh":"长年栖息在激流瀑布的水底，体内蕴藏着不断澎湃的生命能量，通过反复蜕皮迅速长大。","dexEn":"Dwelling quietly beneath rushing waterfalls, it brims with growing life energy and sheds its skin repeatedly.","abilities":[{"id":"shed_skin","zh":"蜕皮","en":"Shed Skin","slot":"0"},{"id":"marvel_scale","zh":"神奇鳞片","en":"Marvel Scale","slot":"H","hidden":true}]},
    {"id":148,"slug":"dragonair","en":"Dragonair","showdownId":"dragonair","zh":"哈克龙","types":["dragon"],"bst":420,"catchRate":0.22,"rarity":"epic","eggGroups":["water1","dragon"],"babyId":147,"evo":{"to":149,"level":45},"ability":{"id":"shed_skin","zh":"蜕皮","en":"Shed Skin"},"genusZh":"龙宝可梦","genusEn":"Dragon Pokémon","heightM":4,"weightKg":16.5,"dexZh":"颈部与尾端的水晶宝珠蕴含操纵天象的神圣气场，全身散发光辉时周围天气便会随之改变。","dexEn":"The crystal orbs on its neck and tail command the weather, bathing this graceful serpent in a mystical aura.","abilities":[{"id":"shed_skin","zh":"蜕皮","en":"Shed Skin","slot":"0"},{"id":"marvel_scale","zh":"神奇鳞片","en":"Marvel Scale","slot":"H","hidden":true}]},
    {"id":149,"slug":"dragonite","en":"Dragonite","showdownId":"dragonite","zh":"快龙","types":["dragon","flying"],"bst":600,"catchRate":0.11,"rarity":"epic","eggGroups":["water1","dragon"],"babyId":147,"ability":{"id":"inner_focus","zh":"精神力","en":"Inner Focus"},"genusZh":"龙宝可梦","genusEn":"Dragon Pokémon","heightM":2.2,"weightKg":210,"dexZh":"仅需十六小时便能环绕地球飞行一周，性情温和善良，经常在暴风雨的大海中救助遇难船只。","dexEn":"Kindhearted despite its immense strength, it circles the globe in sixteen hours and guides lost ships to shore.","abilities":[{"id":"inner_focus","zh":"精神力","en":"Inner Focus","slot":"0"},{"id":"multiscale","zh":"多重鳞片","en":"Multiscale","slot":"H","hidden":true}]},
    {"id":183,"slug":"marill","en":"Marill","showdownId":"marill","zh":"玛力露","types":["water","fairy"],"bst":250,"catchRate":0.72,"rarity":"common","eggGroups":["water1","fairy"],"babyId":183,"evo":{"to":184,"level":18},"ability":{"id":"thick_fat","zh":"厚脂肪","en":"Thick Fat"},"genusZh":"水鼠宝可梦","genusEn":"Aqua Mouse Pokémon","heightM":0.4,"weightKg":8.5,"dexZh":"圆球状的尾巴里装满了比水更轻的油脂，充当天然救生圈，即使在湍急溪流中也不会沉没。","dexEn":"Its oil-filled tail acts as a buoyant float, keeping it unsinkable even while diving through rapid streams.","abilities":[{"id":"thick_fat","zh":"厚脂肪","en":"Thick Fat","slot":"0"},{"id":"huge_power","zh":"大力士","en":"Huge Power","slot":"1"},{"id":"sap_sipper","zh":"食草","en":"Sap Sipper","slot":"H","hidden":true}]},
    {"id":184,"slug":"azumarill","en":"Azumarill","showdownId":"azumarill","zh":"玛力露丽","types":["water","fairy"],"bst":420,"catchRate":0.34,"rarity":"uncommon","eggGroups":["water1","fairy"],"babyId":183,"ability":{"id":"thick_fat","zh":"厚脂肪","en":"Thick Fat"},"genusZh":"水兔宝可梦","genusEn":"Aqua Rabbit Pokémon","heightM":0.8,"weightKg":28.5,"dexZh":"身上的泡泡花纹是水中的绝佳保护色，娇小圆润的身躯下隐藏着足以击碎巨岩的惊人怪力。","dexEn":"Its bubble-patterned coat camouflages it underwater, hiding colossal physical power behind an adorable frame.","abilities":[{"id":"thick_fat","zh":"厚脂肪","en":"Thick Fat","slot":"0"},{"id":"huge_power","zh":"大力士","en":"Huge Power","slot":"1"},{"id":"sap_sipper","zh":"食草","en":"Sap Sipper","slot":"H","hidden":true}]},
    {"id":246,"slug":"larvitar","en":"Larvitar","showdownId":"larvitar","zh":"幼基拉斯","types":["rock","ground"],"bst":300,"catchRate":0.36,"rarity":"rare","eggGroups":["monster"],"babyId":246,"evo":{"to":247,"level":26},"ability":{"id":"guts","zh":"毅力","en":"Guts"},"genusZh":"岩石肤宝可梦","genusEn":"Rock Skin Pokémon","heightM":0.6,"weightKg":72,"dexZh":"诞生于幽深地底，必须吃光一整座大山的泥土才能积攒足够养分，结蛹迈向下一阶段进化。","dexEn":"Born deep underground, it devours a mountain’s worth of soil before entering dormancy to evolve.","abilities":[{"id":"guts","zh":"毅力","en":"Guts","slot":"0"},{"id":"sand_veil","zh":"沙隐","en":"Sand Veil","slot":"H","hidden":true}]},
    {"id":247,"slug":"pupitar","en":"Pupitar","showdownId":"pupitar","zh":"沙基拉斯","types":["rock","ground"],"bst":410,"catchRate":0.22,"rarity":"epic","eggGroups":["monster"],"babyId":246,"evo":{"to":248,"level":45},"ability":{"id":"shed_skin","zh":"蜕皮","en":"Shed Skin"},"genusZh":"硬壳宝可梦","genusEn":"Hard Shell Pokémon","heightM":1.2,"weightKg":152,"dexZh":"虽是坚硬如铁的蛹却绝不安分，能猛烈喷射体内压缩的气体，像火箭一般横冲直撞。","dexEn":"Far from immobile, this bedrock-hard pupa vents compressed gas to rocket violently across rugged terrain.","abilities":[{"id":"shed_skin","zh":"蜕皮","en":"Shed Skin","slot":"0"}]},
    {"id":248,"slug":"tyranitar","en":"Tyranitar","showdownId":"tyranitar","zh":"班基拉斯","types":["rock","dark"],"bst":600,"catchRate":0.11,"rarity":"epic","eggGroups":["monster"],"babyId":246,"ability":{"id":"sand_stream","zh":"扬沙","en":"Sand Stream"},"genusZh":"铠甲宝可梦","genusEn":"Armor Pokémon","heightM":2,"weightKg":202,"dexZh":"拥有刀枪不入的铁壁身躯与无匹怪力，大发雷霆时单手一挥就能震塌山峦，令地图彻底改观。","dexEn":"Impervious to ordinary attacks, a single rampage from this towering colossus topples mountains and redraws maps.","abilities":[{"id":"sand_stream","zh":"扬沙","en":"Sand Stream","slot":"0"},{"id":"unnerve","zh":"紧张感","en":"Unnerve","slot":"H","hidden":true}]},
    {"id":255,"slug":"torchic","en":"Torchic","showdownId":"torchic","zh":"火稚鸡","types":["fire"],"bst":310,"catchRate":0.48,"rarity":"uncommon","eggGroups":["field"],"babyId":255,"evo":{"to":256,"level":16},"ability":{"id":"blaze","zh":"猛火","en":"Blaze"},"genusZh":"雏鸡宝可梦","genusEn":"Chick Pokémon","heightM":0.4,"weightKg":2.5,"dexZh":"肚子里一直燃烧着温暖的火球，抱起来暖洋洋的就像热水袋，总是摇摇晃晃地紧跟训练家。","dexEn":"A flame sac burns warmly in its belly, making it feel like a cozy hot-water bottle when hugged.","abilities":[{"id":"blaze","zh":"猛火","en":"Blaze","slot":"0"},{"id":"speed_boost","zh":"加速","en":"Speed Boost","slot":"H","hidden":true}]},
    {"id":256,"slug":"combusken","en":"Combusken","showdownId":"combusken","zh":"力壮鸡","types":["fire","fighting"],"bst":405,"catchRate":0.26,"rarity":"rare","eggGroups":["field"],"babyId":255,"evo":{"to":257,"level":36},"ability":{"id":"blaze","zh":"猛火","en":"Blaze"},"genusZh":"幼鸡宝可梦","genusEn":"Young Fowl Pokémon","heightM":0.9,"weightKg":19.5,"dexZh":"每天在山野间奔跑锤炼腰腿，一秒钟能连踢十脚，高亢锐利的鸣叫声能瞬间震慑对手心神。","dexEn":"Honing its legs by sprinting across rough hills, it unleashes ten blistering kicks per second.","abilities":[{"id":"blaze","zh":"猛火","en":"Blaze","slot":"0"},{"id":"speed_boost","zh":"加速","en":"Speed Boost","slot":"H","hidden":true}]},
    {"id":257,"slug":"blaziken","en":"Blaziken","showdownId":"blaziken","zh":"火焰鸡","types":["fire","fighting"],"bst":530,"catchRate":0.14,"rarity":"epic","eggGroups":["field"],"babyId":255,"ability":{"id":"blaze","zh":"猛火","en":"Blaze"},"genusZh":"猛火宝可梦","genusEn":"Blaze Pokémon","heightM":1.9,"weightKg":52,"dexZh":"强健的双腿能轻松跃过三十层高楼，面对劲敌时手腕喷涌的烈焰会化作焚尽一切的火拳。","dexEn":"Capable of clearing a 30-story building in a single bound, fiery plumes erupt from its wrists in heated combat.","abilities":[{"id":"blaze","zh":"猛火","en":"Blaze","slot":"0"},{"id":"speed_boost","zh":"加速","en":"Speed Boost","slot":"H","hidden":true}]},
    {"id":258,"slug":"mudkip","en":"Mudkip","showdownId":"mudkip","zh":"水跃鱼","types":["water"],"bst":310,"catchRate":0.48,"rarity":"uncommon","eggGroups":["monster","water1"],"babyId":258,"evo":{"to":259,"level":16},"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"沼鱼宝可梦","genusEn":"Mud Fish Pokémon","heightM":0.4,"weightKg":7.6,"dexZh":"头顶的鳍就像高灵敏雷达般能感知水流与气流变化，在水中能发挥出粉碎岩石的惊人力气。","dexEn":"The fin on its head acts as a sensitive radar to read currents, while its compact body packs boulder-crushing strength.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"damp","zh":"湿气","en":"Damp","slot":"H","hidden":true}]},
    {"id":259,"slug":"marshtomp","en":"Marshtomp","showdownId":"marshtomp","zh":"沼跃鱼","types":["water","ground"],"bst":405,"catchRate":0.26,"rarity":"rare","eggGroups":["monster","water1"],"babyId":258,"evo":{"to":260,"level":36},"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"沼鱼宝可梦","genusEn":"Mud Fish Pokémon","heightM":0.7,"weightKg":28,"dexZh":"长期在泥泞滩涂中生活而锻炼出稳健的下盘，在令对手寸步难行的泥地里反而行动如风。","dexEn":"Sturdy legs forged on muddy flats let it outmaneuver foes effortlessly across treacherous mire.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"damp","zh":"湿气","en":"Damp","slot":"H","hidden":true}]},
    {"id":260,"slug":"swampert","en":"Swampert","showdownId":"swampert","zh":"巨沼怪","types":["water","ground"],"bst":535,"catchRate":0.14,"rarity":"epic","eggGroups":["monster","water1"],"babyId":258,"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"沼鱼宝可梦","genusEn":"Mud Fish Pokémon","heightM":1.5,"weightKg":81.9,"dexZh":"粗壮如岩石的双臂一挥便能击碎巨砾，甚至能拖着大型轮船游动，听见潮声即可预知风暴。","dexEn":"Strong enough to tow a large ship while swimming, its fins sense subtle wave shifts to predict approaching storms.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"damp","zh":"湿气","en":"Damp","slot":"H","hidden":true}]},
    {"id":280,"slug":"ralts","en":"Ralts","showdownId":"ralts","zh":"拉鲁拉丝","types":["psychic","fairy"],"bst":198,"catchRate":0.68,"rarity":"common","eggGroups":["humanlike","amorphous"],"babyId":280,"evo":{"to":281,"level":18},"ability":{"id":"synchronize","zh":"同步","en":"Synchronize"},"genusZh":"心情宝可梦","genusEn":"Feeling Pokémon","heightM":0.4,"weightKg":6.6,"dexZh":"用头上的红角敏锐捕捉人类与宝可梦的情感波动，感受到积极温暖的善意时才会主动现身。","dexEn":"Using its red horns to sense emotions, it shyly hides from hostility and warms up to cheerful hearts.","abilities":[{"id":"synchronize","zh":"同步","en":"Synchronize","slot":"0"},{"id":"trace","zh":"复制","en":"Trace","slot":"1"},{"id":"telepathy","zh":"心灵感应","en":"Telepathy","slot":"H","hidden":true}]},
    {"id":281,"slug":"kirlia","en":"Kirlia","showdownId":"kirlia","zh":"奇鲁莉安","types":["psychic","fairy"],"bst":278,"catchRate":0.4,"rarity":"uncommon","eggGroups":["humanlike","amorphous"],"babyId":280,"evo":[{"to":282,"level":30,"label":"Lv.30 → 沙奈朵"},{"to":475,"stone":"fairy","level":32,"label":"妖精石/Lv.32 → 艾路雷朵"}],"ability":{"id":"synchronize","zh":"同步","en":"Synchronize"},"genusZh":"感情宝可梦","genusEn":"Emotion Pokémon","heightM":0.8,"weightKg":20.2,"dexZh":"训练家心情愉悦时它也会充满能量地踮脚旋转起舞，高度集中的精神力甚至能扭曲周围空间。","dexEn":"Buoyed by its Trainer’s joyful spirit, it pirouettes gracefully while bending surrounding space with psychokinesis.","abilities":[{"id":"synchronize","zh":"同步","en":"Synchronize","slot":"0"},{"id":"trace","zh":"复制","en":"Trace","slot":"1"},{"id":"telepathy","zh":"心灵感应","en":"Telepathy","slot":"H","hidden":true}]},
    {"id":282,"slug":"gardevoir","en":"Gardevoir","showdownId":"gardevoir","zh":"沙奈朵","types":["psychic","fairy"],"bst":518,"catchRate":0.16,"rarity":"epic","eggGroups":["humanlike","amorphous"],"babyId":280,"ability":{"id":"synchronize","zh":"同步","en":"Synchronize"},"genusZh":"包容宝可梦","genusEn":"Embrace Pokémon","heightM":1.6,"weightKg":48.4,"dexZh":"拥有预知未来的超能力，为了守护深爱的训练家不惜倾注全部精神力量，甚至能制造小型黑洞。","dexEn":"Able to see the future, it unleashes its full psychic power—even distorting gravity into a small black hole—to protect its Trainer.","abilities":[{"id":"synchronize","zh":"同步","en":"Synchronize","slot":"0"},{"id":"trace","zh":"复制","en":"Trace","slot":"1"},{"id":"telepathy","zh":"心灵感应","en":"Telepathy","slot":"H","hidden":true}]},
    {"id":374,"slug":"beldum","en":"Beldum","showdownId":"beldum","zh":"铁哑铃","types":["steel","psychic"],"bst":300,"catchRate":0.3,"rarity":"rare","eggGroups":["mineral"],"babyId":374,"genderRate":"genderless","evo":{"to":375,"level":20},"ability":{"id":"clear_body","zh":"恒净之躯","en":"Clear Body"},"genusZh":"铁球宝可梦","genusEn":"Iron Ball Pokémon","heightM":0.6,"weightKg":95.2,"dexZh":"体内流淌的不是血液而是强烈磁力，与大地的地磁相互排斥从而悬浮在半空中高速冲撞。","dexEn":"Strong magnetic pulses course through its cells instead of blood, repelling earth’s magnetism so it levitates.","abilities":[{"id":"clear_body","zh":"恒净之躯","en":"Clear Body","slot":"0"},{"id":"light_metal","zh":"轻金属","en":"Light Metal","slot":"H","hidden":true}]},
    {"id":375,"slug":"metang","en":"Metang","showdownId":"metang","zh":"金属怪","types":["steel","psychic"],"bst":420,"catchRate":0.2,"rarity":"epic","eggGroups":["mineral"],"babyId":374,"genderRate":"genderless","evo":{"to":376,"level":42},"ability":{"id":"clear_body","zh":"恒净之躯","en":"Clear Body"},"genusZh":"铁爪宝可梦","genusEn":"Iron Claw Pokémon","heightM":1.2,"weightKg":202.5,"dexZh":"两只铁哑铃通过磁力神经连结融合而成，超高速飞行时即使正面撞上喷气式飞机也毫发无伤。","dexEn":"Formed when two Beldum link brains via magnetic nerves, its steel body emerges unscathed even from a jet collision.","abilities":[{"id":"clear_body","zh":"恒净之躯","en":"Clear Body","slot":"0"},{"id":"light_metal","zh":"轻金属","en":"Light Metal","slot":"H","hidden":true}]},
    {"id":376,"slug":"metagross","en":"Metagross","showdownId":"metagross","zh":"巨金怪","types":["steel","psychic"],"bst":600,"catchRate":0.11,"rarity":"epic","eggGroups":["mineral"],"babyId":374,"genderRate":"genderless","ability":{"id":"clear_body","zh":"恒净之躯","en":"Clear Body"},"genusZh":"铁足宝可梦","genusEn":"Iron Leg Pokémon","heightM":1.6,"weightKg":550,"dexZh":"四个大脑经磁力网络并联，运算速度超越超级计算机，收起四足悬浮时能以惊人火力压制强敌。","dexEn":"Four linked brains outthink a supercomputer as it folds its heavy iron legs to hover and unleash devastating strikes.","abilities":[{"id":"clear_body","zh":"恒净之躯","en":"Clear Body","slot":"0"},{"id":"light_metal","zh":"轻金属","en":"Light Metal","slot":"H","hidden":true}]},
    {"id":443,"slug":"gible","en":"Gible","showdownId":"gible","zh":"圆陆鲨","types":["dragon","ground"],"bst":300,"catchRate":0.38,"rarity":"rare","eggGroups":["monster","dragon"],"babyId":443,"evo":{"to":444,"level":24},"ability":{"id":"sand_veil","zh":"沙隐","en":"Sand Veil"},"genusZh":"陆鲨宝可梦","genusEn":"Land Shark Pokémon","heightM":0.7,"weightKg":20.5,"dexZh":"栖息在地热温暖的洞窟深处，只要看见移动的东西就会张开大嘴咬上去，磕断牙齿也能很快长齐。","dexEn":"Nesting in geothermally heated caves, it chomps on anything that moves, quickly regrowing any chipped teeth.","abilities":[{"id":"sand_veil","zh":"沙隐","en":"Sand Veil","slot":"0"},{"id":"rough_skin","zh":"粗糙皮肤","en":"Rough Skin","slot":"H","hidden":true}]},
    {"id":444,"slug":"gabite","en":"Gabite","showdownId":"gabite","zh":"尖牙陆鲨","types":["dragon","ground"],"bst":410,"catchRate":0.22,"rarity":"epic","eggGroups":["monster","dragon"],"babyId":443,"evo":{"to":445,"level":44},"ability":{"id":"sand_veil","zh":"沙隐","en":"Sand Veil"},"genusZh":"洞穴宝可梦","genusEn":"Cave Pokémon","heightM":1.4,"weightKg":56,"dexZh":"对闪闪发光的宝石毫无抵抗力，会在巢穴里精心收藏掘出的原石，谁敢觊觎就会遭到利爪猛攻。","dexEn":"Obsessed with sparkling gems, it hoards excavated jewels in its lair and fiercely shreds any intruders.","abilities":[{"id":"sand_veil","zh":"沙隐","en":"Sand Veil","slot":"0"},{"id":"rough_skin","zh":"粗糙皮肤","en":"Rough Skin","slot":"H","hidden":true}]},
    {"id":445,"slug":"garchomp","en":"Garchomp","showdownId":"garchomp","zh":"烈咬陆鲨","types":["dragon","ground"],"bst":600,"catchRate":0.11,"rarity":"epic","eggGroups":["monster","dragon"],"babyId":443,"ability":{"id":"sand_veil","zh":"沙隐","en":"Sand Veil"},"genusZh":"音速宝可梦","genusEn":"Mach Pokémon","heightM":1.9,"weightKg":95,"dexZh":"收拢双臂展开翼鳍后宛如超音速战机，卷起的狂风刀刃能将沿途成排的大树瞬间斩断。","dexEn":"Folding its body and extending its winglike fins, it streaks at sonic speed like a jet fighter to cleave its prey.","abilities":[{"id":"sand_veil","zh":"沙隐","en":"Sand Veil","slot":"0"},{"id":"rough_skin","zh":"粗糙皮肤","en":"Rough Skin","slot":"H","hidden":true}]},
    {"id":447,"slug":"riolu","en":"Riolu","showdownId":"riolu","zh":"利欧路","types":["fighting"],"bst":285,"catchRate":0.5,"rarity":"uncommon","eggGroups":["field","humanlike"],"babyId":447,"evo":{"to":448,"level":22},"ability":{"id":"steadfast","zh":"不屈之心","en":"Steadfast"},"genusZh":"波纹宝可梦","genusEn":"Emanation Pokémon","heightM":0.7,"weightKg":20.2,"dexZh":"能够看见情绪化作的波导波形，娇小却拥有不屈的韧性，一晚上就能翻山越岭奔跑数百公里。","dexEn":"Seeing emotions as ripples of aura, this tireless fighter can sprint across three mountains and two canyons overnight.","abilities":[{"id":"steadfast","zh":"不屈之心","en":"Steadfast","slot":"0"},{"id":"inner_focus","zh":"精神力","en":"Inner Focus","slot":"1"},{"id":"prankster","zh":"恶作剧之心","en":"Prankster","slot":"H","hidden":true}]},
    {"id":448,"slug":"lucario","en":"Lucario","showdownId":"lucario","zh":"路卡利欧","types":["fighting","steel"],"bst":525,"catchRate":0.18,"rarity":"epic","eggGroups":["field","humanlike"],"babyId":447,"ability":{"id":"steadfast","zh":"不屈之心","en":"Steadfast"},"genusZh":"波导宝可梦","genusEn":"Aura Pokémon","heightM":1.2,"weightKg":54,"dexZh":"通过捕捉万物散发的波导，即使隔着一公里也能洞察对手的思绪与动作，凝聚波导弹粉碎巨岩。","dexEn":"Reading the aura of all things from over half a mile away, it channels pure fighting spirit into boulder-shattering spheres.","abilities":[{"id":"steadfast","zh":"不屈之心","en":"Steadfast","slot":"0"},{"id":"inner_focus","zh":"精神力","en":"Inner Focus","slot":"1"},{"id":"justified","zh":"正义之心","en":"Justified","slot":"H","hidden":true}]},
    {"id":636,"slug":"larvesta","en":"Larvesta","showdownId":"larvesta","zh":"燃烧虫","types":["bug","fire"],"bst":360,"catchRate":0.38,"rarity":"rare","eggGroups":["bug"],"babyId":636,"evo":{"to":637,"level":36},"ability":{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","flameBody":true},"genusZh":"火炬宝可梦","genusEn":"Torch Pokémon","heightM":1.1,"weightKg":28.8,"dexZh":"据说诞生于太阳深处，栖息在火山脚下，从五根角喷出烈火击退天敌，进化时会用火海包裹全身。","dexEn":"Said to have been born from the sun, it spouts fire from five horns and shrouds itself in flames when evolving.","abilities":[{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","slot":"0","flameBody":true},{"id":"swarm","zh":"虫之预感","en":"Swarm","slot":"H","hidden":true}]},
    {"id":637,"slug":"volcarona","en":"Volcarona","showdownId":"volcarona","zh":"火神蛾","types":["bug","fire"],"bst":550,"catchRate":0.14,"rarity":"epic","eggGroups":["bug"],"babyId":636,"ability":{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","flameBody":true},"genusZh":"太阳宝可梦","genusEn":"Sun Pokémon","heightM":1.6,"weightKg":46,"dexZh":"传说当火山灰遮蔽天空、大地陷入严寒之际，它扇动六片火翼播撒灼热鳞粉，代替太阳照亮人间。","dexEn":"When volcanic ash once darkened the skies, its six blazing wings scattered fiery scales to serve as a second sun.","abilities":[{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","slot":"0","flameBody":true},{"id":"swarm","zh":"虫之预感","en":"Swarm","slot":"H","hidden":true}]},
    {"id":656,"slug":"froakie","en":"Froakie","showdownId":"froakie","zh":"呱呱泡蛙","types":["water"],"bst":314,"catchRate":0.48,"rarity":"uncommon","eggGroups":["water1"],"babyId":656,"evo":{"to":657,"level":16},"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"泡蛙宝可梦","genusEn":"Bubble Frog Pokémon","heightM":0.3,"weightKg":7,"dexZh":"胸前与背部分泌的柔韧泡沫既能缓冲冲击，也能抛向对手遮挡视线，看似随性实则时刻洞察四周。","dexEn":"Elastic bubbles wrapping its neck cushion blows; behind its carefree gaze, it watches its surroundings keenly.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"protean","zh":"变幻自如","en":"Protean","slot":"H","hidden":true}]},
    {"id":657,"slug":"frogadier","en":"Frogadier","showdownId":"frogadier","zh":"呱头蛙","types":["water"],"bst":405,"catchRate":0.26,"rarity":"rare","eggGroups":["water1"],"babyId":656,"evo":{"to":658,"level":36},"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"泡蛙宝可梦","genusEn":"Bubble Frog Pokémon","heightM":0.6,"weightKg":10.9,"dexZh":"身手矫健得一分钟就能跃上六百米高塔，能将小石子裹进泡沫弹射出去，精准命中百步外的目标。","dexEn":"Scaling a 2,000-foot tower in under a minute, it flings bubble-coated pebbles with pinpoint accuracy.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"protean","zh":"变幻自如","en":"Protean","slot":"H","hidden":true}]},
    {"id":658,"slug":"greninja","en":"Greninja","showdownId":"greninja","zh":"甲贺忍蛙","types":["water","dark"],"bst":530,"catchRate":0.14,"rarity":"epic","eggGroups":["water1"],"babyId":656,"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"忍者宝可梦","genusEn":"Ninja Pokémon","heightM":1.5,"weightKg":40,"dexZh":"如忍者般隐匿于夜色幻影之中，能压缩水流搓成高速旋转的飞水手里剑，瞬间劈开坚硬金属。","dexEn":"Vanishing and reappearing like a ninja, it compresses water into spinning shurikens sharp enough to split metal.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"protean","zh":"变幻自如","en":"Protean","slot":"H","hidden":true}]},
    {"id":778,"slug":"mimikyu","en":"Mimikyu","showdownId":"mimikyu","zh":"谜拟丘","types":["ghost","fairy"],"bst":476,"catchRate":0.28,"rarity":"rare","eggGroups":["amorphous"],"babyId":778,"ability":{"id":"disguise","zh":"画皮","en":"Disguise"},"genusZh":"画皮宝可梦","genusEn":"Disguise Pokémon","heightM":0.2,"weightKg":0.7,"dexZh":"害怕寂寞而披着自己模仿皮卡丘画出的破布偶装，绝不能偷看破布下的真身，否则会招来怪病。","dexEn":"Lonely and craving friendship, it wears a rag crudely drawn to resemble Pikachu to hide its terrifying true form.","abilities":[{"id":"disguise","zh":"画皮","en":"Disguise","slot":"0"}]},
    {"id":885,"slug":"dreepy","en":"Dreepy","showdownId":"dreepy","zh":"多龙梅西亚","types":["dragon","ghost"],"bst":270,"catchRate":0.36,"rarity":"rare","eggGroups":["amorphous","dragon"],"babyId":885,"evo":{"to":886,"level":28},"ability":{"id":"clear_body","zh":"恒净之躯","en":"Clear Body"},"genusZh":"怨念宝可梦","genusEn":"Lingering Pokémon","heightM":0.5,"weightKg":2,"dexZh":"远古海洋栖息的龙系生物重生成幽灵宝可梦，每到黄昏便成群结队在曾经的大海上空高速游弋。","dexEn":"Reborn as a ghost of a prehistoric sea creature, it drifts above ancient seabeds at dusk in playful swarms.","abilities":[{"id":"clear_body","zh":"恒净之躯","en":"Clear Body","slot":"0"},{"id":"infiltrator","zh":"穿透","en":"Infiltrator","slot":"1"},{"id":"cursed_body","zh":"诅咒之躯","en":"Cursed Body","slot":"H","hidden":true}]},
    {"id":886,"slug":"drakloak","en":"Drakloak","showdownId":"drakloak","zh":"多龙奇","types":["dragon","ghost"],"bst":410,"catchRate":0.22,"rarity":"epic","eggGroups":["amorphous","dragon"],"babyId":885,"evo":{"to":887,"level":48},"ability":{"id":"clear_body","zh":"恒净之躯","en":"Clear Body"},"genusZh":"保姆宝可梦","genusEn":"Caretaker Pokémon","heightM":1.4,"weightKg":11,"dexZh":"能以两百公里时速在空中滑翔，总是把多龙梅西亚稳稳顶在头上悉心照料，倘若弄丢就会慌乱不已。","dexEn":"Cruising at over 120 mph, it dotes on the Dreepy perched atop its head and panics until it finds one to care for.","abilities":[{"id":"clear_body","zh":"恒净之躯","en":"Clear Body","slot":"0"},{"id":"infiltrator","zh":"穿透","en":"Infiltrator","slot":"1"},{"id":"cursed_body","zh":"诅咒之躯","en":"Cursed Body","slot":"H","hidden":true}]},
    {"id":887,"slug":"dragapult","en":"Dragapult","showdownId":"dragapult","zh":"多龙巴鲁托","types":["dragon","ghost"],"bst":600,"catchRate":0.11,"rarity":"epic","eggGroups":["amorphous","dragon"],"babyId":885,"ability":{"id":"clear_body","zh":"恒净之躯","en":"Clear Body"},"genusZh":"隐形宝可梦","genusEn":"Stealth Pokémon","heightM":3,"weightKg":50,"dexZh":"头顶双角的空洞里住着两只多龙梅西亚，开战时会以音速将它们如导弹般发射出去，它们也乐在其中。","dexEn":"Two Dreepy ride inside its horn hollows, eagerly waiting to be launched like supersonic missiles in battle.","abilities":[{"id":"clear_body","zh":"恒净之躯","en":"Clear Body","slot":"0"},{"id":"infiltrator","zh":"穿透","en":"Infiltrator","slot":"1"},{"id":"cursed_body","zh":"诅咒之躯","en":"Cursed Body","slot":"H","hidden":true}]},
    {"id":145,"slug":"zapdos","en":"Zapdos","showdownId":"zapdos","zh":"闪电鸟","types":["electric","flying"],"bst":580,"catchRate":0.08,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":145,"genderRate":"genderless","ability":{"id":"pressure","zh":"压迫感","en":"Pressure"},"genusZh":"电击宝可梦","genusEn":"Electric Pokémon","heightM":1.6,"weightKg":52.6,"dexZh":"栖息在漆黑雷云之中的传说飞鸟，每次振翅都会发出噼啪爆响并降下撕裂天幕的狂暴落雷。","dexEn":"A legendary bird reigning within thunderclouds; every flap of its jagged wings unleashes crackling bolts of lightning.","abilities":[{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"0"},{"id":"static","zh":"静电","en":"Static","slot":"H","hidden":true}]},
    {"id":150,"slug":"mewtwo","en":"Mewtwo","showdownId":"mewtwo","zh":"超梦","types":["psychic"],"bst":680,"catchRate":0.06,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":150,"genderRate":"genderless","ability":{"id":"pressure","zh":"压迫感","en":"Pressure"},"genusZh":"基因宝可梦","genusEn":"Genetic Pokémon","heightM":2,"weightKg":122,"dexZh":"重组梦幻遗传基因诞生的最强超能宝可梦，为纯粹战斗而生的冷酷心智蕴藏着震撼天地的精神风暴。","dexEn":"Engineered by recombining Mew’s genes for ultimate combat power, its cold focus unleashes unmatched psychic storms.","abilities":[{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"0"},{"id":"unnerve","zh":"紧张感","en":"Unnerve","slot":"H","hidden":true}]},
    {"id":384,"slug":"rayquaza","en":"Rayquaza","showdownId":"rayquaza","zh":"烈空坐","types":["dragon","flying"],"bst":680,"catchRate":0.06,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":384,"genderRate":"genderless","ability":{"id":"air_lock","zh":"气闸","en":"Air Lock"},"genusZh":"天空宝可梦","genusEn":"Sky High Pokémon","heightM":7,"weightKg":206.5,"dexZh":"数亿年来一直在云海之上的臭氧层翱翔，吞食陨石积蓄能量，唯在大地与海洋争斗时降临平息灾厄。","dexEn":"Dwelling in the ozone layer for hundreds of millions of years, it feeds on meteoroids and descends to quell cataclysms.","abilities":[{"id":"air_lock","zh":"气闸","en":"Air Lock","slot":"0"}]},
    {"id":10,"slug":"caterpie","en":"Caterpie","showdownId":"caterpie","zh":"绿毛虫","types":["bug"],"bst":195,"catchRate":0.82,"rarity":"common","eggGroups":["bug"],"babyId":10,"evo":{"to":11,"level":7},"ability":{"id":"shield_dust","zh":"鳞粉","en":"Shield Dust"},"genusZh":"虫宝宝宝可梦","genusEn":"Worm Pokémon","heightM":0.3,"weightKg":2.9,"dexZh":"脚上的小吸盘能轻松爬上陡峭树干，遇到危险时会从头顶的红色触角释放强烈臭味驱赶天敌。","dexEn":"Suction-padded feet let it climb any tree effortlessly, while its red antenna releases a sharp odor to repel predators.","abilities":[{"id":"shield_dust","zh":"鳞粉","en":"Shield Dust","slot":"0"},{"id":"run_away","zh":"逃跑","en":"Run Away","slot":"H","hidden":true}]},
    {"id":11,"slug":"metapod","en":"Metapod","showdownId":"metapod","zh":"铁甲蛹","types":["bug"],"bst":205,"catchRate":0.55,"rarity":"common","eggGroups":["bug"],"babyId":10,"evo":{"to":12,"level":10},"ability":{"id":"shed_skin","zh":"蜕皮","en":"Shed Skin"},"genusZh":"蛹宝可梦","genusEn":"Cocoon Pokémon","heightM":0.7,"weightKg":9.9,"dexZh":"外壳坚硬如铁板，为了保护内部正在重塑羽化的柔软身躯，在破茧成蝶前几乎一动不动地忍耐冲击。","dexEn":"Its steel-hard shell shields a tender body undergoing metamorphosis, remaining motionless while awaiting evolution.","abilities":[{"id":"shed_skin","zh":"蜕皮","en":"Shed Skin","slot":"0"}]},
    {"id":12,"slug":"butterfree","en":"Butterfree","showdownId":"butterfree","zh":"巴大蝶","types":["bug","flying"],"bst":395,"catchRate":0.28,"rarity":"uncommon","eggGroups":["bug"],"babyId":10,"ability":{"id":"compound_eyes","zh":"复眼","en":"Compound Eyes"},"genusZh":"蝴蝶宝可梦","genusEn":"Butterfly Pokémon","heightM":1.1,"weightKg":32,"dexZh":"洁白双翼覆满防水的剧毒与催眠鳞粉，即使在雨天也能自由穿梭花丛，采集十公里外的甜美花蜜。","dexEn":"Water-repellent scales dust its wings, scattering sleep-inducing powder as it seeks nectar miles away.","abilities":[{"id":"compound_eyes","zh":"复眼","en":"Compound Eyes","slot":"0"},{"id":"tinted_lens","zh":"有色眼镜","en":"Tinted Lens","slot":"H","hidden":true}]},
    {"id":16,"slug":"pidgey","en":"Pidgey","showdownId":"pidgey","zh":"波波","types":["normal","flying"],"bst":251,"catchRate":0.8,"rarity":"common","eggGroups":["flying"],"babyId":16,"evo":{"to":17,"level":18},"ability":{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye"},"genusZh":"小鸟宝可梦","genusEn":"Tiny Bird Pokémon","heightM":0.3,"weightKg":1.8,"dexZh":"性情温顺不喜争斗，但在草丛中遭到袭击时会用力拍打翅膀卷起滚滚沙尘，趁机脱身飞走。","dexEn":"Docile by nature, it avoids conflict in forests and fields by whipping up blinding clouds of sand with its wings.","abilities":[{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye","slot":"0"},{"id":"tangled_feet","zh":"蹒跚","en":"Tangled Feet","slot":"1"},{"id":"big_pecks","zh":"健壮胸肌","en":"Big Pecks","slot":"H","hidden":true}]},
    {"id":17,"slug":"pidgeotto","en":"Pidgeotto","showdownId":"pidgeotto","zh":"比比鸟","types":["normal","flying"],"bst":349,"catchRate":0.45,"rarity":"uncommon","eggGroups":["flying"],"babyId":16,"evo":{"to":18,"level":36},"ability":{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye"},"genusZh":"鸟宝可梦","genusEn":"Bird Pokémon","heightM":1.1,"weightKg":30,"dexZh":"拥有方圆百公里的辽阔领空与敏锐视力，会用发达的利爪精准擒住猎物并带回遥远的巢穴。","dexEn":"Patrolling a sprawling territory from high aloft, its keen eyesight and powerful talons never let prey escape.","abilities":[{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye","slot":"0"},{"id":"tangled_feet","zh":"蹒跚","en":"Tangled Feet","slot":"1"},{"id":"big_pecks","zh":"健壮胸肌","en":"Big Pecks","slot":"H","hidden":true}]},
    {"id":18,"slug":"pidgeot","en":"Pidgeot","showdownId":"pidgeot","zh":"大比鸟","types":["normal","flying"],"bst":479,"catchRate":0.2,"rarity":"rare","eggGroups":["flying"],"babyId":16,"ability":{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye"},"genusZh":"鸟宝可梦","genusEn":"Bird Pokémon","heightM":1.5,"weightKg":39.5,"dexZh":"绚丽光滑的羽冠令无数训练家倾心，全力振翅时能以两倍音速掠过水面，掀起足以弯折大树的暴风。","dexEn":"With glossy plumage and muscular chest wings, it skims over water at Mach 2 and whips up tree-bending gales.","abilities":[{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye","slot":"0"},{"id":"tangled_feet","zh":"蹒跚","en":"Tangled Feet","slot":"1"},{"id":"big_pecks","zh":"健壮胸肌","en":"Big Pecks","slot":"H","hidden":true}]},
    {"id":43,"slug":"oddish","en":"Oddish","showdownId":"oddish","zh":"走路草","types":["grass","poison"],"bst":320,"catchRate":0.75,"rarity":"common","eggGroups":["grass"],"babyId":43,"evo":{"to":44,"level":21},"ability":{"id":"chlorophyll","zh":"叶绿素","en":"Chlorophyll"},"genusZh":"杂草宝可梦","genusEn":"Weed Pokémon","heightM":0.5,"weightKg":5.4,"dexZh":"白天将身体埋进湿润肥沃的泥土吸收养分，到了夜晚沐浴月光便会苏醒，迈开双脚四处播种。","dexEn":"Burying itself in rich soil by day to avoid the sun, it awakens under moonlight to wander and scatter seeds.","abilities":[{"id":"chlorophyll","zh":"叶绿素","en":"Chlorophyll","slot":"0"},{"id":"run_away","zh":"逃跑","en":"Run Away","slot":"H","hidden":true}]},
    {"id":44,"slug":"gloom","en":"Gloom","showdownId":"gloom","zh":"臭臭花","types":["grass","poison"],"bst":395,"catchRate":0.42,"rarity":"uncommon","eggGroups":["grass"],"babyId":43,"evo":{"to":45,"level":34},"ability":{"id":"chlorophyll","zh":"叶绿素","en":"Chlorophyll"},"genusZh":"杂草宝可梦","genusEn":"Weed Pokémon","heightM":0.8,"weightKg":8.6,"dexZh":"嘴角滴落的粘稠蜜液虽会散发令两公里外都头晕的浓烈气味，但精炼后却是极品高级香料的原料。","dexEn":"The sticky nectar drooling from its mouth smells overwhelmingly pungent from a mile away, yet refines into rare perfume.","abilities":[{"id":"chlorophyll","zh":"叶绿素","en":"Chlorophyll","slot":"0"},{"id":"stench","zh":"恶臭","en":"Stench","slot":"H","hidden":true}]},
    {"id":45,"slug":"vileplume","en":"Vileplume","showdownId":"vileplume","zh":"霸王花","types":["grass","poison"],"bst":490,"catchRate":0.2,"rarity":"rare","eggGroups":["grass"],"babyId":43,"ability":{"id":"chlorophyll","zh":"叶绿素","en":"Chlorophyll"},"genusZh":"花宝可梦","genusEn":"Flower Pokémon","heightM":1.2,"weightKg":18.6,"dexZh":"头顶盛开着世界最大的艳红花瓣，每走一步摇晃花冠就会播撒漫天麻痹与催眠的金色花粉云。","dexEn":"Crowned with the world’s largest petals, every heavy step shakes loose clouds of toxic, sleep-inducing pollen.","abilities":[{"id":"chlorophyll","zh":"叶绿素","en":"Chlorophyll","slot":"0"},{"id":"effect_spore","zh":"孢子","en":"Effect Spore","slot":"H","hidden":true}]},
    {"id":58,"slug":"growlithe","en":"Growlithe","showdownId":"growlithe","zh":"卡蒂狗","types":["fire"],"bst":350,"catchRate":0.52,"rarity":"common","eggGroups":["field"],"babyId":58,"evo":{"to":59,"stone":"fire","level":28},"ability":{"id":"intimidate","zh":"威吓","en":"Intimidate"},"genusZh":"小狗宝可梦","genusEn":"Puppy Pokémon","heightM":0.7,"weightKg":19,"dexZh":"对训练家无比忠诚勇敢，一旦嗅出陌生强敌踏入领地，就算对方体型再庞大也会毫不畏惧地吠叫逼退。","dexEn":"Fiercely loyal and fearless, it barks and charges larger foes without hesitation to defend its beloved Trainer.","abilities":[{"id":"intimidate","zh":"威吓","en":"Intimidate","slot":"0"},{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"1"},{"id":"justified","zh":"正义之心","en":"Justified","slot":"H","hidden":true}]},
    {"id":59,"slug":"arcanine","en":"Arcanine","showdownId":"arcanine","zh":"风速狗","types":["fire"],"bst":555,"catchRate":0.16,"rarity":"epic","eggGroups":["field"],"babyId":58,"ability":{"id":"intimidate","zh":"威吓","en":"Intimidate"},"genusZh":"传说宝可梦","genusEn":"Legendary Pokémon","heightM":1.9,"weightKg":155,"dexZh":"自古出现在东方古老画卷中的威严神骏，迎风飞驰时犹如贴地疾掠一样，一昼夜便能狂奔一万公里。","dexEn":"Celebrated in ancient scrolls for its regal mane, it runs across prairies as if on wings—covering 6,200 miles in a day.","abilities":[{"id":"intimidate","zh":"威吓","en":"Intimidate","slot":"0"},{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"1"},{"id":"justified","zh":"正义之心","en":"Justified","slot":"H","hidden":true}]},
    {"id":60,"slug":"poliwag","en":"Poliwag","showdownId":"poliwag","zh":"蚊香蝌蚪","types":["water"],"bst":300,"catchRate":0.75,"rarity":"common","eggGroups":["water1"],"babyId":60,"evo":{"to":61,"level":25},"ability":{"id":"water_absorb","zh":"蓄水","en":"Water Absorb"},"genusZh":"蝌蚪宝可梦","genusEn":"Tadpole Pokémon","heightM":0.6,"weightKg":12.4,"dexZh":"腹部半透明而富有弹性的薄皮下清晰可见螺旋状内脏，刚长出的双脚走路不稳，在水中却游得飞快。","dexEn":"Its spiral organs show clearly through thin, elastic belly skin; clumsy on land, it darts swiftly through ponds.","abilities":[{"id":"water_absorb","zh":"蓄水","en":"Water Absorb","slot":"0"},{"id":"damp","zh":"湿气","en":"Damp","slot":"1"},{"id":"swift_swim","zh":"悠游自如","en":"Swift Swim","slot":"H","hidden":true}]},
    {"id":61,"slug":"poliwhirl","en":"Poliwhirl","showdownId":"poliwhirl","zh":"蚊香君","types":["water"],"bst":385,"catchRate":0.42,"rarity":"uncommon","eggGroups":["water1"],"babyId":60,"evo":{"to":62,"stone":"water","level":36},"ability":{"id":"water_absorb","zh":"蓄水","en":"Water Absorb"},"genusZh":"蝌蚪宝可梦","genusEn":"Tadpole Pokémon","heightM":1,"weightKg":20,"dexZh":"水陆两栖的健将，遇到危险时会缓缓转动腹部的漩涡纹路，让紧盯着看的对手不知不觉陷入昏睡。","dexEn":"Equally at home on land or underwater, it subtly undulations its belly spiral to lull staring foes into slumber.","abilities":[{"id":"water_absorb","zh":"蓄水","en":"Water Absorb","slot":"0"},{"id":"damp","zh":"湿气","en":"Damp","slot":"1"},{"id":"swift_swim","zh":"悠游自如","en":"Swift Swim","slot":"H","hidden":true}]},
    {"id":62,"slug":"poliwrath","en":"Poliwrath","showdownId":"poliwrath","zh":"蚊香泳士","types":["water","fighting"],"bst":510,"catchRate":0.18,"rarity":"rare","eggGroups":["water1"],"babyId":60,"ability":{"id":"water_absorb","zh":"蓄水","en":"Water Absorb"},"genusZh":"蝌蚪宝可梦","genusEn":"Tadpole Pokémon","heightM":1.3,"weightKg":54,"dexZh":"浑身肌肉千锤百炼且从不疲倦，仅靠强壮双臂划水就能横渡太平洋，重拳甚至能轰碎漂流的冰山。","dexEn":"Tireless muscles let this master swimmer cross entire oceans and smash drifting ice floes with thunderous punches.","abilities":[{"id":"water_absorb","zh":"蓄水","en":"Water Absorb","slot":"0"},{"id":"damp","zh":"湿气","en":"Damp","slot":"1"},{"id":"swift_swim","zh":"悠游自如","en":"Swift Swim","slot":"H","hidden":true}]},
    {"id":63,"slug":"abra","en":"Abra","showdownId":"abra","zh":"凯西","types":["psychic"],"bst":310,"catchRate":0.55,"rarity":"uncommon","eggGroups":["humanlike"],"babyId":63,"evo":{"to":64,"level":16},"ability":{"id":"synchronize","zh":"同步","en":"Synchronize"},"genusZh":"念力宝可梦","genusEn":"Psi Pokémon","heightM":0.9,"weightKg":19.5,"dexZh":"每天必须沉睡十八个小时以恢复超能力消耗，即便在睡梦中一旦察觉危险也能瞬间移动逃之夭夭。","dexEn":"Sleeping eighteen hours a day to sustain its psychic mind, it teleports to safety instantly even while fast asleep.","abilities":[{"id":"synchronize","zh":"同步","en":"Synchronize","slot":"0"},{"id":"inner_focus","zh":"精神力","en":"Inner Focus","slot":"1"},{"id":"magic_guard","zh":"魔法防守","en":"Magic Guard","slot":"H","hidden":true}]},
    {"id":64,"slug":"kadabra","en":"Kadabra","showdownId":"kadabra","zh":"勇基拉","types":["psychic"],"bst":400,"catchRate":0.3,"rarity":"rare","eggGroups":["humanlike"],"babyId":63,"evo":{"to":65,"level":36},"ability":{"id":"synchronize","zh":"同步","en":"Synchronize"},"genusZh":"念力宝可梦","genusEn":"Psi Pokémon","heightM":1.3,"weightKg":56.5,"dexZh":"紧握银汤匙增幅脑内释放的阿尔法波，靠近它时周围的精密时钟都会因强大精神力场而倒转停摆。","dexEn":"Channeling alpha waves through its silver spoon, its sheer psychic presence makes nearby clocks run backward.","abilities":[{"id":"synchronize","zh":"同步","en":"Synchronize","slot":"0"},{"id":"inner_focus","zh":"精神力","en":"Inner Focus","slot":"1"},{"id":"magic_guard","zh":"魔法防守","en":"Magic Guard","slot":"H","hidden":true}]},
    {"id":65,"slug":"alakazam","en":"Alakazam","showdownId":"alakazam","zh":"胡地","types":["psychic"],"bst":500,"catchRate":0.15,"rarity":"epic","eggGroups":["humanlike"],"babyId":63,"ability":{"id":"synchronize","zh":"同步","en":"Synchronize"},"genusZh":"念力宝可梦","genusEn":"Psi Pokémon","heightM":1.5,"weightKg":48,"dexZh":"脑细胞无限增殖使智商突破五千，世间发生的一切事物皆铭记于心，全靠超能力支撑并悬浮身体。","dexEn":"Infinite multiplying brain cells grant it an IQ of 5,000, remembering everything since birth while floating via telekinesis.","abilities":[{"id":"synchronize","zh":"同步","en":"Synchronize","slot":"0"},{"id":"inner_focus","zh":"精神力","en":"Inner Focus","slot":"1"},{"id":"magic_guard","zh":"魔法防守","en":"Magic Guard","slot":"H","hidden":true}]},
    {"id":66,"slug":"machop","en":"Machop","showdownId":"machop","zh":"腕力","types":["fighting"],"bst":305,"catchRate":0.68,"rarity":"common","eggGroups":["humanlike"],"babyId":66,"evo":{"to":67,"level":28},"ability":{"id":"guts","zh":"毅力","en":"Guts"},"genusZh":"怪力宝可梦","genusEn":"Superpower Pokémon","heightM":0.8,"weightKg":19.5,"dexZh":"天生热爱锻炼肌肉且永不酸痛，即便体型像小孩一样，也能轻而易举地抱起数百斤巨石反复深蹲。","dexEn":"Its muscles never grow sore no matter how hard it trains, letting this Pint-sized fighter hurl boulders all day.","abilities":[{"id":"guts","zh":"毅力","en":"Guts","slot":"0"},{"id":"no_guard","zh":"无防守","en":"No Guard","slot":"1"},{"id":"steadfast","zh":"不屈之心","en":"Steadfast","slot":"H","hidden":true}]},
    {"id":67,"slug":"machoke","en":"Machoke","showdownId":"machoke","zh":"豪力","types":["fighting"],"bst":405,"catchRate":0.36,"rarity":"uncommon","eggGroups":["humanlike"],"babyId":66,"evo":{"to":68,"level":38},"ability":{"id":"guts","zh":"毅力","en":"Guts"},"genusZh":"怪力宝可梦","genusEn":"Superpower Pokémon","heightM":1.5,"weightKg":70.5,"dexZh":"钢铁般隆起的肌肉蕴含着可怕爆发力，平日佩戴着特制力量限制腰带以精准调控自身输出。","dexEn":"So prodigiously strong that it wears a power-save belt to regulate its movements and prevent accidental destruction.","abilities":[{"id":"guts","zh":"毅力","en":"Guts","slot":"0"},{"id":"no_guard","zh":"无防守","en":"No Guard","slot":"1"},{"id":"steadfast","zh":"不屈之心","en":"Steadfast","slot":"H","hidden":true}]},
    {"id":68,"slug":"machamp","en":"Machamp","showdownId":"machamp","zh":"怪力","types":["fighting"],"bst":505,"catchRate":0.16,"rarity":"epic","eggGroups":["humanlike"],"babyId":66,"ability":{"id":"guts","zh":"毅力","en":"Guts"},"genusZh":"怪力宝可梦","genusEn":"Superpower Pokémon","heightM":1.6,"weightKg":130,"dexZh":"四条粗壮手臂的反射速度比思考还快，短短两秒内便可轰出上千记重拳，单手一推就能挪动整座山丘。","dexEn":"Its four muscular arms react faster than thought, unleashing a thousand punches in two seconds flat.","abilities":[{"id":"guts","zh":"毅力","en":"Guts","slot":"0"},{"id":"no_guard","zh":"无防守","en":"No Guard","slot":"1"},{"id":"steadfast","zh":"不屈之心","en":"Steadfast","slot":"H","hidden":true}]},
    {"id":74,"slug":"geodude","en":"Geodude","showdownId":"geodude","zh":"小拳石","types":["rock","ground"],"bst":300,"catchRate":0.78,"rarity":"common","eggGroups":["mineral"],"babyId":74,"evo":{"to":75,"level":25},"ability":{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head"},"genusZh":"岩石宝可梦","genusEn":"Rock Pokémon","heightM":0.4,"weightKg":20,"dexZh":"安静趴在山间小路上时与普通石头别无二致，不知情的登山客要是不小心踩到它就会挨上一记重拳。","dexEn":"Resting along mountain trails, it looks indistinguishable from an ordinary rock until stepped on by careless hikers.","abilities":[{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"0"},{"id":"sturdy","zh":"结实","en":"Sturdy","slot":"1"},{"id":"sand_veil","zh":"沙隐","en":"Sand Veil","slot":"H","hidden":true}]},
    {"id":75,"slug":"graveler","en":"Graveler","showdownId":"graveler","zh":"隆隆石","types":["rock","ground"],"bst":390,"catchRate":0.42,"rarity":"uncommon","eggGroups":["mineral"],"babyId":74,"evo":{"to":76,"level":36},"ability":{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head"},"genusZh":"岩石宝可梦","genusEn":"Rock Pokémon","heightM":1,"weightKg":105,"dexZh":"最爱吃布满青苔的岩石，从险峻山顶移动时会把身体蜷成圆球一路轰隆隆滚下山坡，撞碎沿途阻碍。","dexEn":"Feeding on mossy boulders, it travels down steep mountain slopes by curling up and tumbling at breakneck speed.","abilities":[{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"0"},{"id":"sturdy","zh":"结实","en":"Sturdy","slot":"1"},{"id":"sand_veil","zh":"沙隐","en":"Sand Veil","slot":"H","hidden":true}]},
    {"id":76,"slug":"golem","en":"Golem","showdownId":"golem","zh":"隆隆岩","types":["rock","ground"],"bst":495,"catchRate":0.18,"rarity":"rare","eggGroups":["mineral"],"babyId":74,"ability":{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head"},"genusZh":"重量级宝可梦","genusEn":"Megaton Pokémon","heightM":1.4,"weightKg":300,"dexZh":"岩石甲壳坚硬到连炸药爆破都伤不到分毫，每年蜕壳一次让身体继续长大，甚至会引爆自身借力飞跃山谷。","dexEn":"Encased in a boulder shell tougher than dynamite blasts, it sheds its rocky hide once a year to grow even heavier.","abilities":[{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"0"},{"id":"sturdy","zh":"结实","en":"Sturdy","slot":"1"},{"id":"sand_veil","zh":"沙隐","en":"Sand Veil","slot":"H","hidden":true}]},
    {"id":77,"slug":"ponyta","en":"Ponyta","showdownId":"ponyta","zh":"小火马","types":["fire"],"bst":410,"catchRate":0.55,"rarity":"common","eggGroups":["field"],"babyId":77,"evo":{"to":78,"level":40},"ability":{"id":"run_away","zh":"逃跑","en":"Run Away"},"genusZh":"火马宝可梦","genusEn":"Fire Horse Pokémon","heightM":1,"weightKg":30,"dexZh":"马蹄比钻石还要坚硬十倍，背上燃烧的火焰鬃毛只会灼伤敌人，对它认可的骑手却温暖柔和毫不烫手。","dexEn":"With hooves ten times harder than diamond, its blazing mane never burns a Rider who has earned its complete trust.","abilities":[{"id":"run_away","zh":"逃跑","en":"Run Away","slot":"0"},{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"1"},{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","slot":"H","hidden":true,"flameBody":true}]},
    {"id":78,"slug":"rapidash","en":"Rapidash","showdownId":"rapidash","zh":"烈焰马","types":["fire"],"bst":500,"catchRate":0.22,"rarity":"rare","eggGroups":["field"],"babyId":77,"ability":{"id":"run_away","zh":"逃跑","en":"Run Away"},"genusZh":"火马宝可梦","genusEn":"Fire Horse Pokémon","heightM":1.7,"weightKg":95,"dexZh":"看见高速飞驰的东西就会燃起斗志追逐竞速，只需十步便能加速至每小时二百四十公里，如火流星掠过草原。","dexEn":"Reaching 150 mph in just ten strides, its fiery mane streams behind it like a blazing comet across open plains.","abilities":[{"id":"run_away","zh":"逃跑","en":"Run Away","slot":"0"},{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"1"},{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","slot":"H","hidden":true,"flameBody":true}]},
    {"id":79,"slug":"slowpoke","en":"Slowpoke","showdownId":"slowpoke","zh":"呆呆兽","types":["water","psychic"],"bst":315,"catchRate":0.68,"rarity":"common","eggGroups":["monster","water1"],"babyId":79,"evo":{"to":80,"level":37},"ability":{"id":"oblivious","zh":"迟钝","en":"Oblivious"},"genusZh":"憨憨宝可梦","genusEn":"Dopey Pokémon","heightM":1.2,"weightKg":36,"dexZh":"整天趴在水边把渗出甜液的尾巴垂进河里发呆钓鱼，反应迟钝到被咬住尾巴五秒后才会感觉到疼。","dexEn":"Lounging lazily at water’s edge, it dips its sweet-oozing tail to fish and takes five seconds to notice pain.","abilities":[{"id":"oblivious","zh":"迟钝","en":"Oblivious","slot":"0"},{"id":"own_tempo","zh":"我行我素","en":"Own Tempo","slot":"1"},{"id":"regenerator","zh":"再生力","en":"Regenerator","slot":"H","hidden":true}]},
    {"id":80,"slug":"slowbro","en":"Slowbro","showdownId":"slowbro","zh":"呆壳兽","types":["water","psychic"],"bst":490,"catchRate":0.22,"rarity":"rare","eggGroups":["monster","water1"],"babyId":79,"ability":{"id":"oblivious","zh":"迟钝","en":"Oblivious"},"genusZh":"寄居蟹宝可梦","genusEn":"Hermit Crab Pokémon","heightM":1.6,"weightKg":78.5,"dexZh":"大舌贝死死咬住尾巴后促使它双足直立进化，平日依旧一脸呆相，唯有大舌贝紧咬刺激时才会灵光一闪。","dexEn":"After a Shellder latched onto its tail, it stood upright—gaining flashes of psychic brilliance whenever the shell bites down.","abilities":[{"id":"oblivious","zh":"迟钝","en":"Oblivious","slot":"0"},{"id":"own_tempo","zh":"我行我素","en":"Own Tempo","slot":"1"},{"id":"regenerator","zh":"再生力","en":"Regenerator","slot":"H","hidden":true}]},
    {"id":81,"slug":"magnemite","en":"Magnemite","showdownId":"magnemite","zh":"小磁怪","types":["electric","steel"],"bst":325,"catchRate":0.65,"rarity":"common","eggGroups":["mineral"],"babyId":81,"genderRate":"genderless","evo":{"to":82,"level":30},"ability":{"id":"magnet_pull","zh":"磁力","en":"Magnet Pull"},"genusZh":"磁铁宝可梦","genusEn":"Magnet Pokémon","heightM":0.3,"weightKg":6,"dexZh":"靠左右两侧马蹄铁单元旋转放出的反重力电磁波漂浮空中，常悄悄贴在发电站电线旁吸食电力。","dexEn":"Hovering on anti-gravity waves emitted by its side magnets, it clusters around power lines to feed on electricity.","abilities":[{"id":"magnet_pull","zh":"磁力","en":"Magnet Pull","slot":"0"},{"id":"sturdy","zh":"结实","en":"Sturdy","slot":"1"},{"id":"analytic","zh":"分析","en":"Analytic","slot":"H","hidden":true}]},
    {"id":82,"slug":"magneton","en":"Magneton","showdownId":"magneton","zh":"三合一磁怪","types":["electric","steel"],"bst":465,"catchRate":0.34,"rarity":"uncommon","eggGroups":["mineral"],"babyId":81,"genderRate":"genderless","evo":{"to":462,"stone":"thunder","level":42},"ability":{"id":"magnet_pull","zh":"磁力","en":"Magnet Pull"},"genusZh":"磁铁宝可梦","genusEn":"Magnet Pokémon","heightM":1,"weightKg":60,"dexZh":"三只小磁怪由强力磁力结合而成，太阳黑子活跃时大量出现，放出的怪异电波能令周围气温升高两度。","dexEn":"Three Magnemite linked by intense magnetism emit radio waves powerful enough to dry moisture and disrupt electronics.","abilities":[{"id":"magnet_pull","zh":"磁力","en":"Magnet Pull","slot":"0"},{"id":"sturdy","zh":"结实","en":"Sturdy","slot":"1"},{"id":"analytic","zh":"分析","en":"Analytic","slot":"H","hidden":true}]},
    {"id":462,"slug":"magnezone","en":"Magnezone","showdownId":"magnezone","zh":"自爆磁怪","types":["electric","steel"],"bst":535,"catchRate":0.14,"rarity":"epic","eggGroups":["mineral"],"babyId":81,"genderRate":"genderless","ability":{"id":"magnet_pull","zh":"磁力","en":"Magnet Pull"},"genusZh":"磁场宝可梦","genusEn":"Magnet Area Pokémon","heightM":1.2,"weightKg":180,"dexZh":"沐浴特殊磁场而使分子结构重组进化，头顶天线不断向宇宙收发神秘电波，常被误认为外星飞碟。","dexEn":"Restructured by exposure to a special magnetic field, its radar antenna exchanges mysterious signals with outer space.","abilities":[{"id":"magnet_pull","zh":"磁力","en":"Magnet Pull","slot":"0"},{"id":"sturdy","zh":"结实","en":"Sturdy","slot":"1"},{"id":"analytic","zh":"分析","en":"Analytic","slot":"H","hidden":true}]},
    {"id":90,"slug":"shellder","en":"Shellder","showdownId":"shellder","zh":"大舌贝","types":["water"],"bst":305,"catchRate":0.68,"rarity":"common","eggGroups":["water3"],"babyId":90,"evo":{"to":91,"stone":"water","level":30},"ability":{"id":"shell_armor","zh":"硬壳盔甲","en":"Shell Armor"},"genusZh":"双壳贝宝可梦","genusEn":"Bivalve Pokémon","heightM":0.3,"weightKg":4,"dexZh":"双壳硬度胜过钻石，但内部肉体十分柔软，即使在合拢外壳睡觉时也总会把粉红大舌头露在外面。","dexEn":"Clamped inside a shell harder than diamond, it jets backward by snapping its valves and leaves its tongue sticking out.","abilities":[{"id":"shell_armor","zh":"硬壳盔甲","en":"Shell Armor","slot":"0"},{"id":"skill_link","zh":"连续招式","en":"Skill Link","slot":"1"},{"id":"overcoat","zh":"防尘","en":"Overcoat","slot":"H","hidden":true}]},
    {"id":91,"slug":"cloyster","en":"Cloyster","showdownId":"cloyster","zh":"刺甲贝","types":["water","ice"],"bst":525,"catchRate":0.2,"rarity":"rare","eggGroups":["water3"],"babyId":90,"ability":{"id":"shell_armor","zh":"硬壳盔甲","en":"Shell Armor"},"genusZh":"双壳贝宝可梦","genusEn":"Bivalve Pokémon","heightM":1.5,"weightKg":132.5,"dexZh":"深海激流锤炼出的多层尖刺重甲连导弹都炸不开，一旦闭壳防御便固若金汤，反击时连射锋利冰锥。","dexEn":"Protected by a multi-layered spiky shell impervious even to bombs, it fires volleys of razor-sharp icicle spears.","abilities":[{"id":"shell_armor","zh":"硬壳盔甲","en":"Shell Armor","slot":"0"},{"id":"skill_link","zh":"连续招式","en":"Skill Link","slot":"1"},{"id":"overcoat","zh":"防尘","en":"Overcoat","slot":"H","hidden":true}]},
    {"id":95,"slug":"onix","en":"Onix","showdownId":"onix","zh":"大岩蛇","types":["rock","ground"],"bst":385,"catchRate":0.45,"rarity":"uncommon","eggGroups":["mineral"],"babyId":95,"evo":{"to":208,"stone":"metal","level":34},"ability":{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head"},"genusZh":"岩蛇宝可梦","genusEn":"Rock Snake Pokémon","heightM":8.8,"weightKg":210,"dexZh":"脑中内置天然磁铁罗盘，在地下绝不会迷失方向，扭动巨大岩躯能以八十公里时速在地底掘出隧道。","dexEn":"Guided by an internal magnetic compass, this massive rock serpent bores tunnels underground at 50 mph.","abilities":[{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"0"},{"id":"sturdy","zh":"结实","en":"Sturdy","slot":"1"},{"id":"weak_armor","zh":"碎裂铠甲","en":"Weak Armor","slot":"H","hidden":true}]},
    {"id":208,"slug":"steelix","en":"Steelix","showdownId":"steelix","zh":"大钢蛇","types":["steel","ground"],"bst":510,"catchRate":0.16,"rarity":"epic","eggGroups":["mineral"],"babyId":95,"ability":{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head"},"genusZh":"铁蛇宝可梦","genusEn":"Iron Snake Pokémon","heightM":9.2,"weightKg":400,"dexZh":"大岩蛇在地底深处承受百年高压与地热淬炼后全身化作比钻石更硬的金属，黑暗中双眸闪耀寒光。","dexEn":"Tempered under subterranean heat and pressure for over a century, its body shines with metal harder than diamond.","abilities":[{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"0"},{"id":"sturdy","zh":"结实","en":"Sturdy","slot":"1"},{"id":"sheer_force","zh":"强行","en":"Sheer Force","slot":"H","hidden":true}]},
    {"id":104,"slug":"cubone","en":"Cubone","showdownId":"cubone","zh":"卡拉卡拉","types":["ground"],"bst":320,"catchRate":0.65,"rarity":"common","eggGroups":["monster"],"babyId":104,"evo":{"to":105,"level":28},"ability":{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head"},"genusZh":"孤独宝可梦","genusEn":"Lonely Pokémon","heightM":0.4,"weightKg":6.5,"dexZh":"头上一直戴着已故母亲的头骨从不摘下，每逢圆月高悬想起母亲便会悲泣，泪水在头骨上留下斑驳痕迹。","dexEn":"Wearing the skull of its departed mother like a helmet, its lonely cries echo mournfully beneath the full moon.","abilities":[{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"0"},{"id":"lightning_rod","zh":"避雷针","en":"Lightning Rod","slot":"1"},{"id":"battle_armor","zh":"战斗盔甲","en":"Battle Armor","slot":"H","hidden":true}]},
    {"id":105,"slug":"marowak","en":"Marowak","showdownId":"marowak","zh":"嘎啦嘎啦","types":["ground"],"bst":425,"catchRate":0.28,"rarity":"rare","eggGroups":["monster"],"babyId":104,"ability":{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head"},"genusZh":"爱骨宝可梦","genusEn":"Bone Keeper Pokémon","heightM":1,"weightKg":45,"dexZh":"跨越悲伤锤炼出坚韧不屈的战士之心，头骨与头部完全融合，投掷骨棒如回旋镖般百发百中击落飞鸟。","dexEn":"Having overcome its grief to forge an indomitable spirit, it flings bone clubs like boomerangs with unerring precision.","abilities":[{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"0"},{"id":"lightning_rod","zh":"避雷针","en":"Lightning Rod","slot":"1"},{"id":"battle_armor","zh":"战斗盔甲","en":"Battle Armor","slot":"H","hidden":true}]},
    {"id":109,"slug":"koffing","en":"Koffing","showdownId":"koffing","zh":"瓦斯弹","types":["poison"],"bst":340,"catchRate":0.68,"rarity":"common","eggGroups":["amorphous"],"babyId":109,"evo":{"to":110,"level":35},"ability":{"id":"levitate","zh":"漂浮","en":"Levitate"},"genusZh":"毒气宝可梦","genusEn":"Poison Gas Pokémon","heightM":0.6,"weightKg":1,"dexZh":"薄薄的气球状身体里混合着比空气更轻的剧毒瓦斯，情绪激动或受热过度时会有猛烈膨胀爆炸的危险。","dexEn":"Lighter-than-air toxic gases fill its thin balloon-like body, threatening to detonate if agitated or overheated.","abilities":[{"id":"levitate","zh":"漂浮","en":"Levitate","slot":"0"},{"id":"neutralizing_gas","zh":"化学变化气体","en":"Neutralizing Gas","slot":"1"},{"id":"stench","zh":"恶臭","en":"Stench","slot":"H","hidden":true}]},
    {"id":110,"slug":"weezing","en":"Weezing","showdownId":"weezing","zh":"双弹瓦斯","types":["poison"],"bst":490,"catchRate":0.26,"rarity":"rare","eggGroups":["amorphous"],"babyId":109,"ability":{"id":"levitate","zh":"漂浮","en":"Levitate"},"genusZh":"毒气宝可梦","genusEn":"Poison Gas Pokémon","heightM":1.2,"weightKg":9.5,"dexZh":"两个身体交替膨胀收缩来极端浓缩体内毒素，一边大口吞食垃圾废气，一边提炼出刺鼻的高纯度毒雾。","dexEn":"By alternately inflating and deflating its twin bodies, it mixes noxious fumes to brew even deadlier toxins.","abilities":[{"id":"levitate","zh":"漂浮","en":"Levitate","slot":"0"},{"id":"neutralizing_gas","zh":"化学变化气体","en":"Neutralizing Gas","slot":"1"},{"id":"stench","zh":"恶臭","en":"Stench","slot":"H","hidden":true}]},
    {"id":111,"slug":"rhyhorn","en":"Rhyhorn","showdownId":"rhyhorn","zh":"独角犀牛","types":["ground","rock"],"bst":345,"catchRate":0.55,"rarity":"common","eggGroups":["monster","field"],"babyId":111,"evo":{"to":112,"level":42},"ability":{"id":"lightning_rod","zh":"避雷针","en":"Lightning Rod"},"genusZh":"尖刺宝可梦","genusEn":"Spikes Pokémon","heightM":1,"weightKg":115,"dexZh":"脑容量虽小只懂直线猛冲，但覆满岩甲的躯体势不可挡，哪怕迎面撞穿整栋钢筋大楼也浑然不觉。","dexEn":"Once it starts charging in a straight line, nothing stops it—smashing clean through steel skyscrapers without pause.","abilities":[{"id":"lightning_rod","zh":"避雷针","en":"Lightning Rod","slot":"0"},{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"1"},{"id":"reckless","zh":"舍身","en":"Reckless","slot":"H","hidden":true}]},
    {"id":112,"slug":"rhydon","en":"Rhydon","showdownId":"rhydon","zh":"钻角犀兽","types":["ground","rock"],"bst":485,"catchRate":0.28,"rarity":"uncommon","eggGroups":["monster","field"],"babyId":111,"evo":{"to":464,"stone":"metal","level":50},"ability":{"id":"lightning_rod","zh":"避雷针","en":"Lightning Rod"},"genusZh":"钻锥宝可梦","genusEn":"Drill Pokémon","heightM":1.9,"weightKg":120,"dexZh":"改用后腿直立行走使前肢解放、智力提升，铠甲般坚韧的皮肤能顶住熔岩高温，旋转钻角可粉碎钻石原石。","dexEn":"Walking upright on hind legs, its armor-like hide withstands molten magma while its spinning horn shatters raw diamonds.","abilities":[{"id":"lightning_rod","zh":"避雷针","en":"Lightning Rod","slot":"0"},{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"1"},{"id":"reckless","zh":"舍身","en":"Reckless","slot":"H","hidden":true}]},
    {"id":464,"slug":"rhyperior","en":"Rhyperior","showdownId":"rhyperior","zh":"超甲狂犀","types":["ground","rock"],"bst":535,"catchRate":0.14,"rarity":"epic","eggGroups":["monster","field"],"babyId":111,"ability":{"id":"lightning_rod","zh":"避雷针","en":"Lightning Rod"},"genusZh":"钻锥宝可梦","genusEn":"Drill Pokémon","heightM":2.4,"weightKg":282.8,"dexZh":"浑身重甲坚不可摧，能将岩石装填进手掌的空洞中，借肌肉瞬间收缩如重炮般连续轰射巨岩弹。","dexEn":"Loading boulders into the holes in its palms, it tenses its muscles to fire rock projectiles like heavy artillery.","abilities":[{"id":"lightning_rod","zh":"避雷针","en":"Lightning Rod","slot":"0"},{"id":"solid_rock","zh":"坚岩","en":"Solid Rock","slot":"1"},{"id":"reckless","zh":"舍身","en":"Reckless","slot":"H","hidden":true}]},
    {"id":113,"slug":"chansey","en":"Chansey","showdownId":"chansey","zh":"吉利蛋","types":["normal"],"bst":450,"catchRate":0.32,"rarity":"rare","eggGroups":["fairy"],"babyId":113,"evo":{"to":242,"level":32},"ability":{"id":"natural_cure","zh":"自然回复","en":"Natural Cure"},"genusZh":"蛋宝可梦","genusEn":"Egg Pokémon","heightM":1.1,"weightKg":34.6,"dexZh":"腹部的口袋里每天都会产下营养满点又美味的蛋，只会把蛋温柔分给心地善良或受伤虚弱的人与宝可梦。","dexEn":"Carrying a nutritious egg in its belly pouch daily, this compassionate Pokémon shares it with injured souls.","abilities":[{"id":"natural_cure","zh":"自然回复","en":"Natural Cure","slot":"0"},{"id":"serene_grace","zh":"天恩","en":"Serene Grace","slot":"1"},{"id":"healer","zh":"治愈之心","en":"Healer","slot":"H","hidden":true}]},
    {"id":242,"slug":"blissey","en":"Blissey","showdownId":"blissey","zh":"幸福蛋","types":["normal"],"bst":540,"catchRate":0.14,"rarity":"epic","eggGroups":["fairy"],"babyId":113,"ability":{"id":"natural_cure","zh":"自然回复","en":"Natural Cure"},"genusZh":"幸福宝可梦","genusEn":"Happiness Pokémon","heightM":1.5,"weightKg":46.8,"dexZh":"蓬松长毛能敏锐察觉悲伤情绪，再远也会奔过去悉心照料，传说吃下一口它的蛋便能让任何恶人展露笑颜。","dexEn":"Sensing sadness with its fluffy coat, it rushes to nurse the sick; one bite of its egg brings a smile to anyone.","abilities":[{"id":"natural_cure","zh":"自然回复","en":"Natural Cure","slot":"0"},{"id":"serene_grace","zh":"天恩","en":"Serene Grace","slot":"1"},{"id":"healer","zh":"治愈之心","en":"Healer","slot":"H","hidden":true}]},
    {"id":116,"slug":"horsea","en":"Horsea","showdownId":"horsea","zh":"墨海马","types":["water"],"bst":295,"catchRate":0.72,"rarity":"common","eggGroups":["water1","dragon"],"babyId":116,"evo":{"to":117,"level":32},"ability":{"id":"swift_swim","zh":"悠游自如","en":"Swift Swim"},"genusZh":"龙宝可梦","genusEn":"Dragon Pokémon","heightM":0.4,"weightKg":8,"dexZh":"遇到急流时会用卷曲的尾巴紧紧缠住珊瑚礁防止被冲走，从管状嘴里精准喷射墨汁或水柱击落飞虫。","dexEn":"Anchoring its coiled tail around coral in strong currents, it snipes flying bugs above water with pinpoint ink jets.","abilities":[{"id":"swift_swim","zh":"悠游自如","en":"Swift Swim","slot":"0"},{"id":"sniper","zh":"狙击手","en":"Sniper","slot":"1"},{"id":"damp","zh":"湿气","en":"Damp","slot":"H","hidden":true}]},
    {"id":117,"slug":"seadra","en":"Seadra","showdownId":"seadra","zh":"海刺龙","types":["water"],"bst":440,"catchRate":0.36,"rarity":"uncommon","eggGroups":["water1","dragon"],"babyId":116,"evo":{"to":230,"level":44},"ability":{"id":"poison_point","zh":"毒刺","en":"Poison Point"},"genusZh":"龙宝可梦","genusEn":"Dragon Pokémon","heightM":1.2,"weightKg":25,"dexZh":"全身尖刺渗出麻痹毒素，高速扇动背鳍与尾鳍卷起激流漩涡，在这个家族中通常由雄性悉心抚育幼崽。","dexEn":"Venomous barbs guard its body while rapid fin beats churn whirlpools; among Seadra, the males raise the young.","abilities":[{"id":"poison_point","zh":"毒刺","en":"Poison Point","slot":"0"},{"id":"sniper","zh":"狙击手","en":"Sniper","slot":"1"},{"id":"damp","zh":"湿气","en":"Damp","slot":"H","hidden":true}]},
    {"id":230,"slug":"kingdra","en":"Kingdra","showdownId":"kingdra","zh":"刺龙王","types":["water","dragon"],"bst":540,"catchRate":0.14,"rarity":"epic","eggGroups":["water1","dragon"],"babyId":116,"ability":{"id":"swift_swim","zh":"悠游自如","en":"Swift Swim"},"genusZh":"龙宝可梦","genusEn":"Dragon Pokémon","heightM":1.8,"weightKg":152,"dexZh":"平时沉睡在万物绝迹的深海海底积蓄龙之力量，传说它苏醒时打个哈欠就能引发吞没海面船只的巨大旋涡。","dexEn":"Slumbering on lifeless ocean floors to gather draconic energy, a mere yawn from it spawns ship-swallowing maelstroms.","abilities":[{"id":"swift_swim","zh":"悠游自如","en":"Swift Swim","slot":"0"},{"id":"sniper","zh":"狙击手","en":"Sniper","slot":"1"},{"id":"damp","zh":"湿气","en":"Damp","slot":"H","hidden":true}]},
    {"id":120,"slug":"staryu","en":"Staryu","showdownId":"staryu","zh":"海星星","types":["water"],"bst":340,"catchRate":0.68,"rarity":"common","eggGroups":["water3"],"babyId":120,"genderRate":"genderless","evo":{"to":121,"stone":"water","level":30},"ability":{"id":"illuminate","zh":"发光","en":"Illuminate"},"genusZh":"星形宝可梦","genusEn":"Star Shape Pokémon","heightM":0.8,"weightKg":34.5,"dexZh":"只要中心的红色核心尚存，哪怕腕足被咬断也能迅速再生，盛夏夜里会浮上海岸与漫天繁星一齐闪烁。","dexEn":"As long as its central red core survives, torn limbs regenerate swiftly; on summer nights it blinks in time with the stars.","abilities":[{"id":"illuminate","zh":"发光","en":"Illuminate","slot":"0"},{"id":"natural_cure","zh":"自然回复","en":"Natural Cure","slot":"1"},{"id":"analytic","zh":"分析","en":"Analytic","slot":"H","hidden":true}]},
    {"id":121,"slug":"starmie","en":"Starmie","showdownId":"starmie","zh":"宝石海星","types":["water","psychic"],"bst":520,"catchRate":0.22,"rarity":"rare","eggGroups":["water3"],"babyId":120,"genderRate":"genderless","ability":{"id":"illuminate","zh":"发光","en":"Illuminate"},"genusZh":"谜团宝可梦","genusEn":"Mysterious Pokémon","heightM":1.1,"weightKg":80,"dexZh":"被誉为海之宝石的中央核心闪耀着七彩虹光，高速旋转几何形星体向夜空宇宙发射未知的神秘电波。","dexEn":"Its geometric body spins like a propeller while its seven-colored jewel core beams mysterious radio signals skyward.","abilities":[{"id":"illuminate","zh":"发光","en":"Illuminate","slot":"0"},{"id":"natural_cure","zh":"自然回复","en":"Natural Cure","slot":"1"},{"id":"analytic","zh":"分析","en":"Analytic","slot":"H","hidden":true}]},
    {"id":125,"slug":"electabuzz","en":"Electabuzz","showdownId":"electabuzz","zh":"电击兽","types":["electric"],"bst":490,"catchRate":0.3,"rarity":"uncommon","eggGroups":["humanlike"],"babyId":125,"evo":{"to":466,"stone":"thunder","level":42},"ability":{"id":"static","zh":"静电","en":"Static"},"genusZh":"电击宝可梦","genusEn":"Electric Pokémon","heightM":1.1,"weightKg":30,"dexZh":"暴风雨来临时会争相爬到高处等待落雷充能，周身流窜着蓝白电弧，黑暗中整具躯体都会发出强光。","dexEn":"Competing for high ground during storms to absorb lightning, blue-white currents crackle across its glowing body.","abilities":[{"id":"static","zh":"静电","en":"Static","slot":"0"},{"id":"vital_spirit","zh":"干劲","en":"Vital Spirit","slot":"H","hidden":true}]},
    {"id":466,"slug":"electivire","en":"Electivire","showdownId":"electivire","zh":"电击魔兽","types":["electric"],"bst":540,"catchRate":0.14,"rarity":"epic","eggGroups":["humanlike"],"babyId":125,"ability":{"id":"motor_drive","zh":"电气引擎","en":"Motor Drive"},"genusZh":"雷电宝可梦","genusEn":"Thunderbolt Pokémon","heightM":1.8,"weightKg":138.6,"dexZh":"单只发电量足以供应整座大都市一整年，战斗时会用背后两条如电缆般的长尾死死抵住敌人灌入两万伏高压。","dexEn":"Generating enough power for an entire city, it presses its twin cable-like tails onto foes to surge 20,000 volts.","abilities":[{"id":"motor_drive","zh":"电气引擎","en":"Motor Drive","slot":"0"},{"id":"vital_spirit","zh":"干劲","en":"Vital Spirit","slot":"H","hidden":true}]},
    {"id":126,"slug":"magmar","en":"Magmar","showdownId":"magmar","zh":"鸭嘴火兽","types":["fire"],"bst":495,"catchRate":0.3,"rarity":"uncommon","eggGroups":["humanlike"],"babyId":126,"evo":{"to":467,"stone":"fire","level":42},"ability":{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","flameBody":true},"genusZh":"吐火宝可梦","genusEn":"Spitfire Pokémon","heightM":1.3,"weightKg":44.5,"dexZh":"诞生于活火山口深处，体温高达一千二百度，受伤时只要跳进滚烫岩浆里泡个澡就能迅速痊愈。","dexEn":"Born inside active volcanic craters, its body shimmers like a heat haze and heals wounds by soaking in magma.","abilities":[{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","slot":"0","flameBody":true},{"id":"vital_spirit","zh":"干劲","en":"Vital Spirit","slot":"H","hidden":true}]},
    {"id":467,"slug":"magmortar","en":"Magmortar","showdownId":"magmortar","zh":"鸭嘴炎兽","types":["fire"],"bst":540,"catchRate":0.14,"rarity":"epic","eggGroups":["humanlike"],"babyId":126,"ability":{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","flameBody":true},"genusZh":"爆炎宝可梦","genusEn":"Blast Pokémon","heightM":1.6,"weightKg":68,"dexZh":"收起手指后双臂可化作重型火炮，深呼吸后连续轰出高达两千摄氏度的炽热火球，将敌人瞬间烧成焦炭。","dexEn":"Transforming its arms into heavy cannons, it blasts 3,600-degree fireballs that incinerate targets to cinders.","abilities":[{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","slot":"0","flameBody":true},{"id":"vital_spirit","zh":"干劲","en":"Vital Spirit","slot":"H","hidden":true}]},
    {"id":131,"slug":"lapras","en":"Lapras","showdownId":"lapras","zh":"拉普拉斯","types":["water","ice"],"bst":535,"catchRate":0.2,"rarity":"epic","eggGroups":["monster","water1"],"babyId":131,"ability":{"id":"water_absorb","zh":"蓄水","en":"Water Absorb"},"genusZh":"乘载宝可梦","genusEn":"Transport Pokémon","heightM":2.5,"weightKg":220,"dexZh":"拥有能听懂人类语言的高超智慧与温柔心灵，最喜欢载着人们渡海远航，心情愉悦时会唱出空灵动听的歌谣。","dexEn":"Gentle and intelligent enough to understand human speech, it ferries travelers across seas while singing haunting melodies.","abilities":[{"id":"water_absorb","zh":"蓄水","en":"Water Absorb","slot":"0"},{"id":"shell_armor","zh":"硬壳盔甲","en":"Shell Armor","slot":"1"},{"id":"hydration","zh":"湿润之躯","en":"Hydration","slot":"H","hidden":true}]},
    {"id":137,"slug":"porygon","en":"Porygon","showdownId":"porygon","zh":"多边兽","types":["normal"],"bst":395,"catchRate":0.38,"rarity":"rare","eggGroups":["mineral"],"babyId":137,"genderRate":"genderless","evo":{"to":233,"level":30},"ability":{"id":"trace","zh":"复制","en":"Trace"},"genusZh":"虚拟宝可梦","genusEn":"Virtual Pokémon","heightM":0.8,"weightKg":36.5,"dexZh":"完全由最尖端计算机程序代码构筑的人工宝可梦，无需呼吸，能在现实空间与网络电子数据空间自由穿梭。","dexEn":"The world’s first artificially coded Pokémon; needing no air to breathe, it converts back into digital data to surf cyberspace.","abilities":[{"id":"trace","zh":"复制","en":"Trace","slot":"0"},{"id":"download","zh":"下载","en":"Download","slot":"1"},{"id":"analytic","zh":"分析","en":"Analytic","slot":"H","hidden":true}]},
    {"id":233,"slug":"porygon2","en":"Porygon2","showdownId":"porygon2","zh":"多边兽Ⅱ","types":["normal"],"bst":515,"catchRate":0.22,"rarity":"rare","eggGroups":["mineral"],"babyId":137,"genderRate":"genderless","evo":{"to":474,"level":44},"ability":{"id":"trace","zh":"复制","en":"Trace"},"genusZh":"虚拟宝可梦","genusEn":"Virtual Pokémon","heightM":0.6,"weightKg":32.5,"dexZh":"为适应宇宙行星开发而装载了人工智能升级补丁，甚至开始展现出程序里原本并未编写的自主情感与举动。","dexEn":"Upgraded with planetary-exploration AI learning software, it sometimes displays curious behaviors never written in its code.","abilities":[{"id":"trace","zh":"复制","en":"Trace","slot":"0"},{"id":"download","zh":"下载","en":"Download","slot":"1"},{"id":"analytic","zh":"分析","en":"Analytic","slot":"H","hidden":true}]},
    {"id":474,"slug":"porygon-z","en":"Porygon-Z","showdownId":"porygonz","zh":"多边兽Ｚ","types":["normal"],"bst":535,"catchRate":0.14,"rarity":"epic","eggGroups":["mineral"],"babyId":137,"genderRate":"genderless","ability":{"id":"adaptability","zh":"适应力","en":"Adaptability"},"genusZh":"虚拟宝可梦","genusEn":"Virtual Pokémon","heightM":0.9,"weightKg":34,"dexZh":"写入来历不明的异次元跨界修正程序后发生奇异变异，脑袋抽搐悬浮却爆发出了压倒性的超常破坏火力。","dexEn":"Modified with experimental interdimensional software, its erratic glitches come paired with explosive offensive power.","abilities":[{"id":"adaptability","zh":"适应力","en":"Adaptability","slot":"0"},{"id":"download","zh":"下载","en":"Download","slot":"1"},{"id":"analytic","zh":"分析","en":"Analytic","slot":"H","hidden":true}]},
    {"id":142,"slug":"aerodactyl","en":"Aerodactyl","showdownId":"aerodactyl","zh":"化石翼龙","types":["rock","flying"],"bst":515,"catchRate":0.18,"rarity":"epic","eggGroups":["flying"],"babyId":142,"ability":{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head"},"genusZh":"化石宝可梦","genusEn":"Fossil Pokémon","heightM":1.8,"weightKg":59,"dexZh":"从琥珀封存的基因中复活的远古天空霸主，张开锯齿状巨颚发出尖锐长啸，自在翱翔于太古苍穹。","dexEn":"Regenerated from prehistoric genetic matter trapped in amber, this fierce king of ancient skies tears prey with sawlike fangs.","abilities":[{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"0"},{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"1"},{"id":"unnerve","zh":"紧张感","en":"Unnerve","slot":"H","hidden":true}]},
    {"id":144,"slug":"articuno","en":"Articuno","showdownId":"articuno","zh":"急冻鸟","types":["ice","flying"],"bst":580,"catchRate":0.08,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":144,"genderRate":"genderless","ability":{"id":"pressure","zh":"压迫感","en":"Pressure"},"genusZh":"冰冻宝可梦","genusEn":"Freeze Pokémon","heightM":1.7,"weightKg":55.4,"dexZh":"冰晶般晶莹半透明的羽翼冻结空气中的水汽，飘逸长尾掠过雪山之巅时便会降下晶莹剔透的鹅毛大雪。","dexEn":"Translucent ice-blue wings freeze moisture in the air, trailing shimmering blizzards over treacherous snowbound peaks.","abilities":[{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"0"},{"id":"snow_cloak","zh":"雪隐","en":"Snow Cloak","slot":"H","hidden":true}]},
    {"id":146,"slug":"moltres","en":"Moltres","showdownId":"moltres","zh":"火焰鸟","types":["fire","flying"],"bst":580,"catchRate":0.08,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":146,"genderRate":"genderless","ability":{"id":"pressure","zh":"压迫感","en":"Pressure"},"genusZh":"火焰宝可梦","genusEn":"Flame Pokémon","heightM":2,"weightKg":60,"dexZh":"每次展翅都会抖落璀璨火星的传说神鸟，据说它从南国飞临之时冰雪消融，会为寒冷北地提前带来明媚春天。","dexEn":"Every beat of its blazing wings showers brilliant embers; legend says its northward flight heralds an early spring.","abilities":[{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"0"},{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","slot":"H","hidden":true,"flameBody":true}]},
    {"id":151,"slug":"mew","en":"Mew","showdownId":"mew","zh":"梦幻","types":["psychic"],"bst":600,"catchRate":0.06,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":151,"genderRate":"genderless","ability":{"id":"synchronize","zh":"同步","en":"Synchronize"},"genusZh":"新种宝可梦","genusEn":"New Species Pokémon","heightM":0.4,"weightKg":4,"dexZh":"体内蕴含着世间所有宝可梦的基因密码，能够学会一切招式，唯有拥有纯洁赤子之心的人才能一睹其真容。","dexEn":"Holding the genetic composition of all Pokémon, it can master any move and reveals itself only to the pure of heart.","abilities":[{"id":"synchronize","zh":"同步","en":"Synchronize","slot":"0"}]},
    {"id":152,"slug":"chikorita","en":"Chikorita","showdownId":"chikorita","zh":"菊草叶","types":["grass"],"bst":318,"catchRate":0.45,"rarity":"uncommon","eggGroups":["monster","grass"],"babyId":152,"evo":{"to":153,"level":16},"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"叶子宝可梦","genusEn":"Leaf Pokémon","heightM":0.9,"weightKg":6.4,"dexZh":"最喜欢在暖阳下午睡，轻轻摇晃头顶的大叶子不仅能测量周围湿度与温度，还会飘散出令人安心的微甜清香。","dexEn":"Waving its large head leaf to gauge temperature and humidity, it releases a gentle sweet aroma that calms aggressive foes.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"leaf_guard","zh":"叶子防守","en":"Leaf Guard","slot":"H","hidden":true}]},
    {"id":153,"slug":"bayleef","en":"Bayleef","showdownId":"bayleef","zh":"月桂叶","types":["grass"],"bst":405,"catchRate":0.25,"rarity":"rare","eggGroups":["monster","grass"],"babyId":152,"evo":{"to":154,"level":32},"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"叶子宝可梦","genusEn":"Leaf Pokémon","heightM":1.2,"weightKg":15.8,"dexZh":"脖子四周环绕的卷叶花蕾里藏着嫩芽，散发出的辛辣草木芬芳能振奋精神、瞬间驱散疲惫并激发昂扬斗志。","dexEn":"The spice-scented buds ringed around its neck emit a invigorating fragrance that perks up spirits and restores pep.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"leaf_guard","zh":"叶子防守","en":"Leaf Guard","slot":"H","hidden":true}]},
    {"id":154,"slug":"meganium","en":"Meganium","showdownId":"meganium","zh":"大竺葵","types":["grass"],"bst":525,"catchRate":0.14,"rarity":"epic","eggGroups":["monster","grass"],"babyId":152,"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"芳草宝可梦","genusEn":"Herb Pokémon","heightM":1.8,"weightKg":100.5,"dexZh":"颈间盛开的粉色大花能平复一切争斗之心，吐出的神奇气息更蕴含复苏生命的力量，令枯萎草木重焕生机。","dexEn":"Its petals soothe any fighting instinct, while its miraculous breath carries the power to revive dead grass and plants.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"leaf_guard","zh":"叶子防守","en":"Leaf Guard","slot":"H","hidden":true}]},
    {"id":155,"slug":"cyndaquil","en":"Cyndaquil","showdownId":"cyndaquil","zh":"火球鼠","types":["fire"],"bst":309,"catchRate":0.45,"rarity":"uncommon","eggGroups":["field"],"babyId":155,"evo":{"to":156,"level":14},"ability":{"id":"blaze","zh":"猛火","en":"Blaze"},"genusZh":"火鼠宝可梦","genusEn":"Fire Mouse Pokémon","heightM":0.5,"weightKg":7.9,"dexZh":"胆小害羞，平时总是把身体蜷缩成球，一旦受到惊吓或发怒时背上的红色斑点就会猛地喷出熊熊护身烈焰。","dexEn":"Timid and often curled into a ball, it flares vigorous flames from the vents on its back whenever startled or cornered.","abilities":[{"id":"blaze","zh":"猛火","en":"Blaze","slot":"0"},{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"H","hidden":true}]},
    {"id":156,"slug":"quilava","en":"Quilava","showdownId":"quilava","zh":"火岩鼠","types":["fire"],"bst":405,"catchRate":0.25,"rarity":"rare","eggGroups":["field"],"babyId":155,"evo":{"to":157,"level":36},"ability":{"id":"blaze","zh":"猛火","en":"Blaze"},"genusZh":"火山宝可梦","genusEn":"Volcano Pokémon","heightM":0.9,"weightKg":19,"dexZh":"全身覆盖着绝对不会燃烧的防火皮毛，对战时会敏捷地扭身背对敌人，用头顶与腰间喷涌的猛火与热浪压制对手。","dexEn":"Covered in completely fireproof fur, it turns its back toward opponents in battle to intimidate them with roaring flames.","abilities":[{"id":"blaze","zh":"猛火","en":"Blaze","slot":"0"},{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"H","hidden":true}]},
    {"id":157,"slug":"typhlosion","en":"Typhlosion","showdownId":"typhlosion","zh":"火暴兽","types":["fire"],"bst":534,"catchRate":0.14,"rarity":"epic","eggGroups":["field"],"babyId":155,"ability":{"id":"blaze","zh":"猛火","en":"Blaze"},"genusZh":"火山宝可梦","genusEn":"Volcano Pokémon","heightM":1.7,"weightKg":79.5,"dexZh":"愤怒至极时滚烫体毛相互摩擦会引爆冲天火柱，灼热气浪扭曲空气化作阳炎迷雾，将自身身影隐藏其中。","dexEn":"Rubbing its blazing fur together triggers explosive blasts, cloaking itself behind a shimmering heat mirage.","abilities":[{"id":"blaze","zh":"猛火","en":"Blaze","slot":"0"},{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"H","hidden":true}]},
    {"id":158,"slug":"totodile","en":"Totodile","showdownId":"totodile","zh":"小锯鳄","types":["water"],"bst":314,"catchRate":0.45,"rarity":"uncommon","eggGroups":["monster","water1"],"babyId":158,"evo":{"to":159,"level":18},"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"大颚宝可梦","genusEn":"Big Jaw Pokémon","heightM":0.6,"weightKg":9.5,"dexZh":"身材虽小却天性活泼好动，看到眼前晃动的东西就会不假思索地张开强力大颚咬住，连训练家也得小心手指。","dexEn":"Small but feisty and rough, its developed jaws can crush anything—even a playful nip can leave a serious mark.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"sheer_force","zh":"强行","en":"Sheer Force","slot":"H","hidden":true}]},
    {"id":159,"slug":"croconaw","en":"Croconaw","showdownId":"croconaw","zh":"蓝鳄","types":["water"],"bst":405,"catchRate":0.25,"rarity":"rare","eggGroups":["monster","water1"],"babyId":158,"evo":{"to":160,"level":30},"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"大颚宝可梦","genusEn":"Big Jaw Pokémon","heightM":1.1,"weightKg":25,"dexZh":"口中四十八颗尖牙像倒钩鱼钩般向内弯曲，一旦死死咬住猎物便绝不松口，就算牙齿崩落也会在次日迅速长出。","dexEn":"Its forty-eight fangs curve backward like barbed fishhooks; once clamped onto prey, there is no escaping its grip.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"sheer_force","zh":"强行","en":"Sheer Force","slot":"H","hidden":true}]},
    {"id":160,"slug":"feraligatr","en":"Feraligatr","showdownId":"feraligatr","zh":"大力鳄","types":["water"],"bst":530,"catchRate":0.14,"rarity":"epic","eggGroups":["monster","water1"],"babyId":158,"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"大颚宝可梦","genusEn":"Big Jaw Pokémon","heightM":2.3,"weightKg":88.8,"dexZh":"平时动作看似沉稳缓慢，一旦锁定猎物时粗壮后腿猛蹬地面便能爆发出骇人疾速，以千钧咬合力瞬间撕碎目标。","dexEn":"Pushing off with powerful hind legs, it lunges at blinding speed despite its bulk to clamp and thrash foes with savage jaws.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"sheer_force","zh":"强行","en":"Sheer Force","slot":"H","hidden":true}]},
    {"id":175,"slug":"togepi","en":"Togepi","showdownId":"togepi","zh":"波克比","types":["fairy"],"bst":245,"catchRate":0.58,"rarity":"uncommon","eggGroups":["flying","fairy"],"babyId":175,"evo":{"to":176,"level":18},"ability":{"id":"hustle","zh":"活力","en":"Hustle"},"genusZh":"针球宝可梦","genusEn":"Spike Ball Pokémon","heightM":0.3,"weightKg":1.5,"dexZh":"花纹蛋壳里装满了满满的幸福能量，传说若能温柔善待它，它便会把幸运与喜悦分享给身旁的心灵纯洁之人。","dexEn":"Its patterned shell is said to be brimming with joy, sharing good fortune whenever treated with gentle kindness.","abilities":[{"id":"hustle","zh":"活力","en":"Hustle","slot":"0"},{"id":"serene_grace","zh":"天恩","en":"Serene Grace","slot":"1"},{"id":"super_luck","zh":"超幸运","en":"Super Luck","slot":"H","hidden":true}]},
    {"id":176,"slug":"togetic","en":"Togetic","showdownId":"togetic","zh":"波克基古","types":["fairy","flying"],"bst":405,"catchRate":0.3,"rarity":"rare","eggGroups":["flying","fairy"],"babyId":175,"evo":{"to":468,"stone":"fairy","level":36},"ability":{"id":"hustle","zh":"活力","en":"Hustle"},"genusZh":"幸福宝可梦","genusEn":"Happiness Pokémon","heightM":0.6,"weightKg":3.2,"dexZh":"即使不扇动小翅膀也能轻盈悬浮在半空，会四处寻找心地善良的人现身，洒下闪耀的幸福光粉予以祝福。","dexEn":"Floating effortlessly without flapping its wings, it seeks out kindhearted people to shower them with glowing joy dust.","abilities":[{"id":"hustle","zh":"活力","en":"Hustle","slot":"0"},{"id":"serene_grace","zh":"天恩","en":"Serene Grace","slot":"1"},{"id":"super_luck","zh":"超幸运","en":"Super Luck","slot":"H","hidden":true}]},
    {"id":468,"slug":"togekiss","en":"Togekiss","showdownId":"togekiss","zh":"波克基斯","types":["fairy","flying"],"bst":545,"catchRate":0.14,"rarity":"epic","eggGroups":["flying","fairy"],"babyId":175,"ability":{"id":"hustle","zh":"活力","en":"Hustle"},"genusZh":"祝福宝可梦","genusEn":"Jubilee Pokémon","heightM":1.5,"weightKg":38,"dexZh":"绝不会出现在充满纷争与恶意的土地上，纯白双翼掠过和平安宁的天空时，会为大地降下无尽恩惠与祥和。","dexEn":"Shunning strife and conflict, this angelic Pokémon graces peaceful lands across the sky to bestow blessings.","abilities":[{"id":"hustle","zh":"活力","en":"Hustle","slot":"0"},{"id":"serene_grace","zh":"天恩","en":"Serene Grace","slot":"1"},{"id":"super_luck","zh":"超幸运","en":"Super Luck","slot":"H","hidden":true}]},
    {"id":179,"slug":"mareep","en":"Mareep","showdownId":"mareep","zh":"咩利羊","types":["electric"],"bst":280,"catchRate":0.75,"rarity":"common","eggGroups":["monster","field"],"babyId":179,"evo":{"to":180,"level":15},"ability":{"id":"static","zh":"静电","en":"Static"},"genusZh":"绵毛宝可梦","genusEn":"Wool Pokémon","heightM":0.6,"weightKg":7.8,"dexZh":"蓬松柔软的羊毛摩擦空气后会不断积蓄静电，电量越充足绒毛涨得越圆滚，尾巴尖端的小灯泡也会越发闪亮。","dexEn":"Fluffy wool swells to double its volume as static charge builds up, lighting the glowing orb on its tail tip.","abilities":[{"id":"static","zh":"静电","en":"Static","slot":"0"},{"id":"plus","zh":"正电","en":"Plus","slot":"H","hidden":true}]},
    {"id":180,"slug":"flaaffy","en":"Flaaffy","showdownId":"flaaffy","zh":"茸茸羊","types":["electric"],"bst":365,"catchRate":0.42,"rarity":"uncommon","eggGroups":["monster","field"],"babyId":179,"evo":{"to":181,"level":30},"ability":{"id":"static","zh":"静电","en":"Static"},"genusZh":"绵毛宝可梦","genusEn":"Wool Pokémon","heightM":0.8,"weightKg":13.3,"dexZh":"由于体内囤积了过量电力导致身体大半不再长毛，光滑粉嫩的橡胶质皮肤绝不导电，可以放心抚摸。","dexEn":"Storing too much electricity caused patches of wool to shed, revealing smooth rubbery pink skin that insulates shock.","abilities":[{"id":"static","zh":"静电","en":"Static","slot":"0"},{"id":"plus","zh":"正电","en":"Plus","slot":"H","hidden":true}]},
    {"id":181,"slug":"ampharos","en":"Ampharos","showdownId":"ampharos","zh":"电龙","types":["electric"],"bst":510,"catchRate":0.18,"rarity":"rare","eggGroups":["monster","field"],"babyId":179,"ability":{"id":"static","zh":"静电","en":"Static"},"genusZh":"灯宝可梦","genusEn":"Light Pokémon","heightM":1.4,"weightKg":61.5,"dexZh":"尾巴尖端迸发的璀璨光芒连远在大海彼岸与大气层外都能清晰望见，自古以来便被航海者奉为守护灯塔。","dexEn":"The brilliant beacon on its tail shines far across stormy seas, cherished since ancient times as a guiding lighthouse.","abilities":[{"id":"static","zh":"静电","en":"Static","slot":"0"},{"id":"plus","zh":"正电","en":"Plus","slot":"H","hidden":true}]},
    {"id":194,"slug":"wooper","en":"Wooper","showdownId":"wooper","zh":"乌波","types":["water","ground"],"bst":210,"catchRate":0.78,"rarity":"common","eggGroups":["water1","field"],"babyId":194,"evo":{"to":195,"level":20},"ability":{"id":"damp","zh":"湿气","en":"Damp"},"genusZh":"水鱼宝可梦","genusEn":"Water Fish Pokémon","heightM":0.4,"weightKg":8.5,"dexZh":"栖息在冰凉清澈的湖水中，傍晚凉爽时分会上岸觅食，全身裹着一层滑溜溜的保湿毒黏膜以防皮肤干裂。","dexEn":"Living in cold waters, it coats its skin in a slick, mildly toxic film so it can stroll across land without drying out.","abilities":[{"id":"damp","zh":"湿气","en":"Damp","slot":"0"},{"id":"water_absorb","zh":"蓄水","en":"Water Absorb","slot":"1"},{"id":"unaware","zh":"纯朴","en":"Unaware","slot":"H","hidden":true}]},
    {"id":195,"slug":"quagsire","en":"Quagsire","showdownId":"quagsire","zh":"沼王","types":["water","ground"],"bst":430,"catchRate":0.34,"rarity":"uncommon","eggGroups":["water1","field"],"babyId":194,"ability":{"id":"damp","zh":"湿气","en":"Damp"},"genusZh":"水鱼宝可梦","genusEn":"Water Fish Pokémon","heightM":1.4,"weightKg":75,"dexZh":"性格悠哉随和到天塌下来也不在乎，游泳时总撞上船底和河里大石也毫不在意，张着大嘴静待猎物自投罗网。","dexEn":"Utterly easygoing, it bumps its head on boulders and boat hulls while swimming and never seems to mind.","abilities":[{"id":"damp","zh":"湿气","en":"Damp","slot":"0"},{"id":"water_absorb","zh":"蓄水","en":"Water Absorb","slot":"1"},{"id":"unaware","zh":"纯朴","en":"Unaware","slot":"H","hidden":true}]},
    {"id":198,"slug":"murkrow","en":"Murkrow","showdownId":"murkrow","zh":"黑暗鸦","types":["dark","flying"],"bst":405,"catchRate":0.45,"rarity":"uncommon","eggGroups":["flying"],"babyId":198,"evo":{"to":430,"level":32},"ability":{"id":"insomnia","zh":"不眠","en":"Insomnia"},"genusZh":"黑暗宝可梦","genusEn":"Darkness Pokémon","heightM":0.5,"weightKg":2.1,"dexZh":"对一切亮晶晶的小物件毫无抵抗力，会在秘密巢穴里与喵喵争夺闪光宝物，也会把亮片送给信赖的训练家。","dexEn":"Drawn irresistibly to anything that sparkles, it stashes shiny trinkets in secret hoards and gifts them to trusted friends.","abilities":[{"id":"insomnia","zh":"不眠","en":"Insomnia","slot":"0"},{"id":"super_luck","zh":"超幸运","en":"Super Luck","slot":"1"},{"id":"prankster","zh":"恶作剧之心","en":"Prankster","slot":"H","hidden":true}]},
    {"id":430,"slug":"honchkrow","en":"Honchkrow","showdownId":"honchkrow","zh":"乌鸦头头","types":["dark","flying"],"bst":505,"catchRate":0.18,"rarity":"rare","eggGroups":["flying"],"babyId":198,"ability":{"id":"insomnia","zh":"不眠","en":"Insomnia"},"genusZh":"大头目宝可梦","genusEn":"Big Boss Pokémon","heightM":0.9,"weightKg":27.3,"dexZh":"被称为召唤黑夜的暗夜首领，只要低沉啼鸣一声，便有上百只黑暗鸦部下应声集结列队，绝不宽恕背叛与失误。","dexEn":"Known as the Summoner of Night, a single deep cry rallies hundreds of Murkrow cronies to do its bidding.","abilities":[{"id":"insomnia","zh":"不眠","en":"Insomnia","slot":"0"},{"id":"super_luck","zh":"超幸运","en":"Super Luck","slot":"1"},{"id":"moxie","zh":"自信过度","en":"Moxie","slot":"H","hidden":true}]},
    {"id":200,"slug":"misdreavus","en":"Misdreavus","showdownId":"misdreavus","zh":"梦妖","types":["ghost"],"bst":435,"catchRate":0.42,"rarity":"uncommon","eggGroups":["amorphous"],"babyId":200,"evo":{"to":429,"level":32},"ability":{"id":"levitate","zh":"漂浮","en":"Levitate"},"genusZh":"夜啼宝可梦","genusEn":"Screech Pokémon","heightM":0.7,"weightKg":1,"dexZh":"最爱在深夜悄然飘到路人背后发出凄厉哭喊恶作剧，并用颈间红宝石般的珠串把对方受惊的恐惧吸收为食粮。","dexEn":"Startling travelers at midnight with eerie wails, it absorbs their fright as nourishment into its red gem necklace.","abilities":[{"id":"levitate","zh":"漂浮","en":"Levitate","slot":"0"}]},
    {"id":429,"slug":"mismagius","en":"Mismagius","showdownId":"mismagius","zh":"梦妖魔","types":["ghost"],"bst":495,"catchRate":0.18,"rarity":"rare","eggGroups":["amorphous"],"babyId":200,"ability":{"id":"levitate","zh":"漂浮","en":"Levitate"},"genusZh":"魔法宝可梦","genusEn":"Magical Pokémon","heightM":0.9,"weightKg":4.4,"dexZh":"吟唱宛如魔法咒语般的低语使听者陷入奇妙幻觉，既会降下头痛欲裂的噩梦，有时也能带来令人陶醉的美梦。","dexEn":"Chanting incantations that weave vivid hallucinations, its spells can torment foes or bless listeners with bliss.","abilities":[{"id":"levitate","zh":"漂浮","en":"Levitate","slot":"0"}]},
    {"id":207,"slug":"gligar","en":"Gligar","showdownId":"gligar","zh":"天蝎","types":["ground","flying"],"bst":430,"catchRate":0.42,"rarity":"uncommon","eggGroups":["bug"],"babyId":207,"evo":{"to":472,"level":34},"ability":{"id":"hyper_cutter","zh":"怪力钳","en":"Hyper Cutter"},"genusZh":"飞蝎宝可梦","genusEn":"FlyScorpion Pokémon","heightM":1.1,"weightKg":64.8,"dexZh":"张开翼膜迎风从悬崖峭壁上无声滑翔而下，出其不意扑向猎物面门，再用带钩的双钳与尾针发起致命一击。","dexEn":"Gliding silently from steep cliffs on outstretched membranes, it latches onto startled prey before striking with its stinger.","abilities":[{"id":"hyper_cutter","zh":"怪力钳","en":"Hyper Cutter","slot":"0"},{"id":"sand_veil","zh":"沙隐","en":"Sand Veil","slot":"1"},{"id":"immunity","zh":"免疫","en":"Immunity","slot":"H","hidden":true}]},
    {"id":472,"slug":"gliscor","en":"Gliscor","showdownId":"gliscor","zh":"天蝎王","types":["ground","flying"],"bst":510,"catchRate":0.16,"rarity":"epic","eggGroups":["bug"],"babyId":207,"ability":{"id":"hyper_cutter","zh":"怪力钳","en":"Hyper Cutter"},"genusZh":"牙蝎宝可梦","genusEn":"Fang Scorp Pokémon","heightM":2,"weightKg":42.5,"dexZh":"仅靠乘上一丝微风便能不振翅环绕地球滑翔，用长尾倒挂树枝潜伏于夜幕中，锁定猎物瞬间无声俯冲制敌。","dexEn":"Riding faint breezes without a single wingbeat, it hangs upside-down in night shadows awaiting a silent ambush.","abilities":[{"id":"hyper_cutter","zh":"怪力钳","en":"Hyper Cutter","slot":"0"},{"id":"sand_veil","zh":"沙隐","en":"Sand Veil","slot":"1"},{"id":"poison_heal","zh":"毒疗","en":"Poison Heal","slot":"H","hidden":true}]},
    {"id":214,"slug":"heracross","en":"Heracross","showdownId":"heracross","zh":"赫拉克罗斯","types":["bug","fighting"],"bst":500,"catchRate":0.24,"rarity":"rare","eggGroups":["bug"],"babyId":214,"ability":{"id":"swarm","zh":"虫之预感","en":"Swarm"},"genusZh":"独角宝可梦","genusEn":"Single Horn Pokémon","heightM":1.5,"weightKg":54,"dexZh":"平日温顺地吸食甜美树汁，可一旦进食被打扰，便会用引以为傲的粗壮巨角把重达自身百倍的强敌一把掀翻。","dexEn":"Gentle while sipping sweet tree sap, it hooks its prized horn beneath intruders to hurl foes a hundred times its weight.","abilities":[{"id":"swarm","zh":"虫之预感","en":"Swarm","slot":"0"},{"id":"guts","zh":"毅力","en":"Guts","slot":"1"},{"id":"moxie","zh":"自信过度","en":"Moxie","slot":"H","hidden":true}]},
    {"id":215,"slug":"sneasel","en":"Sneasel","showdownId":"sneasel","zh":"狃拉","types":["dark","ice"],"bst":430,"catchRate":0.42,"rarity":"uncommon","eggGroups":["field"],"babyId":215,"evo":{"to":461,"level":34},"ability":{"id":"inner_focus","zh":"精神力","en":"Inner Focus"},"genusZh":"钩爪宝可梦","genusEn":"Sharp Claw Pokémon","heightM":0.9,"weightKg":28,"dexZh":"狡黠敏捷的雪夜猎手，平时收起藏在指间的锋利钩爪，能轻松攀上垂直树干并与同伴默契配合智取猎物。","dexEn":"Cunning and swift, it extends hooked claws from its paws to scale sheer ice walls and coordinate pack ambushes.","abilities":[{"id":"inner_focus","zh":"精神力","en":"Inner Focus","slot":"0"},{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye","slot":"1"},{"id":"pickpocket","zh":"顺手牵羊","en":"Pickpocket","slot":"H","hidden":true}]},
    {"id":461,"slug":"weavile","en":"Weavile","showdownId":"weavile","zh":"玛狃拉","types":["dark","ice"],"bst":510,"catchRate":0.16,"rarity":"epic","eggGroups":["field"],"babyId":215,"ability":{"id":"pressure","zh":"压迫感","en":"Pressure"},"genusZh":"钩爪宝可梦","genusEn":"Sharp Claw Pokémon","heightM":1.1,"weightKg":34,"dexZh":"在极寒雪原结成四五只的小队狩猎，进化后智慧更高，会在树木与冰岩上刻下独特爪痕暗号向同伴传递战术。","dexEn":"Hunting across snowy wastes in disciplined packs, it carves secret claw-mark signals into boulders and tree trunks.","abilities":[{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"0"},{"id":"pickpocket","zh":"顺手牵羊","en":"Pickpocket","slot":"H","hidden":true}]},
    {"id":220,"slug":"swinub","en":"Swinub","showdownId":"swinub","zh":"小山猪","types":["ice","ground"],"bst":250,"catchRate":0.75,"rarity":"common","eggGroups":["field"],"babyId":220,"evo":{"to":221,"level":33},"ability":{"id":"oblivious","zh":"迟钝","en":"Oblivious"},"genusZh":"猪宝可梦","genusEn":"Pig Pokémon","heightM":0.4,"weightKg":6.5,"dexZh":"灵敏的鼻子隔着厚厚冻土也能嗅出美味蘑菇的香气，埋头拼命拱地觅食时，有时甚至会意外挖出天然温泉。","dexEn":"Sniffing out buried mushrooms beneath frozen turf, its eager digging occasionally uncovers steaming hot springs.","abilities":[{"id":"oblivious","zh":"迟钝","en":"Oblivious","slot":"0"},{"id":"snow_cloak","zh":"雪隐","en":"Snow Cloak","slot":"1"},{"id":"thick_fat","zh":"厚脂肪","en":"Thick Fat","slot":"H","hidden":true}]},
    {"id":221,"slug":"piloswine","en":"Piloswine","showdownId":"piloswine","zh":"长毛猪","types":["ice","ground"],"bst":450,"catchRate":0.36,"rarity":"uncommon","eggGroups":["field"],"babyId":220,"evo":{"to":473,"level":44},"ability":{"id":"oblivious","zh":"迟钝","en":"Oblivious"},"genusZh":"野猪宝可梦","genusEn":"Swine Pokémon","heightM":1.1,"weightKg":55.8,"dexZh":"厚密蓬松的长毛完全遮住了眼睛，依靠超凡听觉与嗅觉洞察四周动静，带防滑蹄甲的短腿在冰面上冲刺稳如磐石。","dexEn":"Shaggy fur hides its eyes completely, so it relies on acute hearing and rugged hooves to charge surely across ice.","abilities":[{"id":"oblivious","zh":"迟钝","en":"Oblivious","slot":"0"},{"id":"snow_cloak","zh":"雪隐","en":"Snow Cloak","slot":"1"},{"id":"thick_fat","zh":"厚脂肪","en":"Thick Fat","slot":"H","hidden":true}]},
    {"id":473,"slug":"mamoswine","en":"Mamoswine","showdownId":"mamoswine","zh":"象牙猪","types":["ice","ground"],"bst":530,"catchRate":0.14,"rarity":"epic","eggGroups":["field"],"babyId":220,"ability":{"id":"oblivious","zh":"迟钝","en":"Oblivious"},"genusZh":"双牙宝可梦","genusEn":"Twin Tusk Pokémon","heightM":2.5,"weightKg":291,"dexZh":"早在一万年前的冰河时代便盛极一时，完全由高纯度寒冰凝结的巨大双牙坚硬无比，气温越低威力越发惊人。","dexEn":"Thriving since the Ice Age 10,000 years ago, its massive twin tusks of solid ice grow thicker as temperatures plunge.","abilities":[{"id":"oblivious","zh":"迟钝","en":"Oblivious","slot":"0"},{"id":"snow_cloak","zh":"雪隐","en":"Snow Cloak","slot":"1"},{"id":"thick_fat","zh":"厚脂肪","en":"Thick Fat","slot":"H","hidden":true}]},
    {"id":228,"slug":"houndour","en":"Houndour","showdownId":"houndour","zh":"戴鲁比","types":["dark","fire"],"bst":330,"catchRate":0.55,"rarity":"common","eggGroups":["field"],"babyId":228,"evo":{"to":229,"level":24},"ability":{"id":"early_bird","zh":"早起","en":"Early Bird"},"genusZh":"阴暗宝可梦","genusEn":"Dark Pokémon","heightM":0.6,"weightKg":10.8,"dexZh":"拂晓前在荒野间回荡着不同音调的诡异长嚎，以此确认同伴方位并展开天衣无缝的团队包抄围猎。","dexEn":"Eerie howls echo before dawn as the pack communicates positions and corners prey with seamless teamwork.","abilities":[{"id":"early_bird","zh":"早起","en":"Early Bird","slot":"0"},{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"1"},{"id":"unnerve","zh":"紧张感","en":"Unnerve","slot":"H","hidden":true}]},
    {"id":229,"slug":"houndoom","en":"Houndoom","showdownId":"houndoom","zh":"黑鲁加","types":["dark","fire"],"bst":500,"catchRate":0.22,"rarity":"rare","eggGroups":["field"],"babyId":228,"ability":{"id":"early_bird","zh":"早起","en":"Early Bird"},"genusZh":"阴暗宝可梦","genusEn":"Dark Pokémon","heightM":1.4,"weightKg":35,"dexZh":"体内混合毒素燃烧后喷吐出刺鼻魔焰，相传一旦被它的地狱之火灼伤，伤口传来的灼痛感便长久难以消散。","dexEn":"Toxins mixed in its gut fuel foul-smelling flames; legend warns that burns from its fiery breath ache endlessly.","abilities":[{"id":"early_bird","zh":"早起","en":"Early Bird","slot":"0"},{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"1"},{"id":"unnerve","zh":"紧张感","en":"Unnerve","slot":"H","hidden":true}]},
    {"id":249,"slug":"lugia","en":"Lugia","showdownId":"lugia","zh":"洛奇亚","types":["psychic","flying"],"bst":680,"catchRate":0.06,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":249,"genderRate":"genderless","ability":{"id":"pressure","zh":"压迫感","en":"Pressure"},"genusZh":"潜水宝可梦","genusEn":"Diving Pokémon","heightM":5.2,"weightKg":216,"dexZh":"轻轻扇动巨翼便能掀起摧毁房屋、持续四十天的滔天暴风，为避免力量波及世间而独自静卧于深海海沟之底。","dexEn":"Because a light flutter of its wings can trigger forty-day tempests, this sea guardian slumbers quietly in deep trenches.","abilities":[{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"0"},{"id":"multiscale","zh":"多重鳞片","en":"Multiscale","slot":"H","hidden":true}]},
    {"id":250,"slug":"ho-oh","en":"Ho-Oh","showdownId":"hooh","zh":"凤王","types":["fire","flying"],"bst":680,"catchRate":0.06,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":250,"genderRate":"genderless","ability":{"id":"pressure","zh":"压迫感","en":"Pressure"},"genusZh":"虹色宝可梦","genusEn":"Rainbow Pokémon","heightM":3.8,"weightKg":199,"dexZh":"七彩神羽随阳光角度折射出绚烂光辉，飞过的苍穹会架起壮丽彩虹，据说目睹其神姿之人将获得永恒幸福。","dexEn":"Seven-colored plumage trails a brilliant rainbow across the heavens, promising eternal happiness to the purehearted.","abilities":[{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"0"},{"id":"regenerator","zh":"再生力","en":"Regenerator","slot":"H","hidden":true}]},
    {"id":252,"slug":"treecko","en":"Treecko","showdownId":"treecko","zh":"木守宫","types":["grass"],"bst":310,"catchRate":0.48,"rarity":"uncommon","eggGroups":["monster","dragon"],"babyId":252,"evo":{"to":253,"level":16},"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"林蜥宝可梦","genusEn":"Wood Gecko Pokémon","heightM":0.5,"weightKg":5,"dexZh":"脚底密布无数细微倒刺，连光滑玻璃或垂直天花板也能自如行走，沉着冷静，面对体型悬殊的强敌也寸步不退。","dexEn":"Tiny hooks on its soles let it scale vertical walls; cool and collected, it never flinches even before massive foes.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"unburden","zh":"轻装","en":"Unburden","slot":"H","hidden":true}]},
    {"id":253,"slug":"grovyle","en":"Grovyle","showdownId":"grovyle","zh":"森林蜥蜴","types":["grass"],"bst":405,"catchRate":0.26,"rarity":"rare","eggGroups":["monster","dragon"],"babyId":252,"evo":{"to":254,"level":36},"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"林蜥宝可梦","genusEn":"Wood Gecko Pokémon","heightM":0.9,"weightKg":21.6,"dexZh":"发达的大腿肌肉赋予它惊人爆发跳跃力，浑身生长的修长叶片与密林融为一体，在树冠枝叶间如疾风般穿梭。","dexEn":"Powerful thigh muscles propel it from branch to branch at blinding speed while leafy blades camouflage it in dense jungle.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"unburden","zh":"轻装","en":"Unburden","slot":"H","hidden":true}]},
    {"id":254,"slug":"sceptile","en":"Sceptile","showdownId":"sceptile","zh":"蜥蜴王","types":["grass"],"bst":530,"catchRate":0.14,"rarity":"epic","eggGroups":["monster","dragon"],"babyId":252,"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"密林宝可梦","genusEn":"Forest Pokémon","heightM":1.7,"weightKg":52.2,"dexZh":"双臂生长的叶刃锋利如名刀，背上的黄色球体饱含滋养森林的浓郁养分，在丛林主场中拥有天下无双的机动战力。","dexEn":"Razor-edged leaves line its forearms while nutrient orbs on its back revitalize trees; in jungle combat it has no peer.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"unburden","zh":"轻装","en":"Unburden","slot":"H","hidden":true}]},
    {"id":285,"slug":"shroomish","en":"Shroomish","showdownId":"shroomish","zh":"蘑蘑菇","types":["grass"],"bst":295,"catchRate":0.72,"rarity":"common","eggGroups":["fairy","grass"],"babyId":285,"evo":{"to":286,"level":23},"ability":{"id":"effect_spore","zh":"孢子","en":"Effect Spore"},"genusZh":"蘑菇宝可梦","genusEn":"Mushroom Pokémon","heightM":0.4,"weightKg":4.5,"dexZh":"偏爱阴暗潮湿的森林落叶堆，察觉危险逼近时会猛烈抖动身体，从头顶小孔喷洒出令敌人咳嗽流泪的麻痹毒孢子。","dexEn":"Nestling under damp fallen leaves, it shakes its body when threatened to scatter clouds of toxic spores from its crown.","abilities":[{"id":"effect_spore","zh":"孢子","en":"Effect Spore","slot":"0"},{"id":"poison_heal","zh":"毒疗","en":"Poison Heal","slot":"1"},{"id":"quick_feet","zh":"飞毛腿","en":"Quick Feet","slot":"H","hidden":true}]},
    {"id":286,"slug":"breloom","en":"Breloom","showdownId":"breloom","zh":"斗笠菇","types":["grass","fighting"],"bst":460,"catchRate":0.28,"rarity":"rare","eggGroups":["fairy","grass"],"babyId":285,"ability":{"id":"effect_spore","zh":"孢子","en":"Effect Spore"},"genusZh":"蘑菇宝可梦","genusEn":"Mushroom Pokémon","heightM":1.2,"weightKg":39.2,"dexZh":"先撒出孢子封住对手行动，再以灵活轻快的步法逼近，看似短短的手臂在出拳瞬间能如弹簧般猛然伸长重创对手。","dexEn":"Closing in with nimble footwork, its seemingly short arms stretch elastically to deliver rapid jabs rivaling pro boxers.","abilities":[{"id":"effect_spore","zh":"孢子","en":"Effect Spore","slot":"0"},{"id":"poison_heal","zh":"毒疗","en":"Poison Heal","slot":"1"},{"id":"technician","zh":"技术高手","en":"Technician","slot":"H","hidden":true}]},
    {"id":287,"slug":"slakoth","en":"Slakoth","showdownId":"slakoth","zh":"懒人獭","types":["normal"],"bst":280,"catchRate":0.72,"rarity":"common","eggGroups":["field"],"babyId":287,"evo":{"to":288,"level":18},"ability":{"id":"truant","zh":"懒惰","en":"Truant"},"genusZh":"懒人宝可梦","genusEn":"Slacker Pokémon","heightM":0.8,"weightKg":24,"dexZh":"一天有二十个小时都在懒洋洋地躺着睡大觉，每天只吃三片树叶就能饱腹，看着它打哈欠连周围人也会困意袭来。","dexEn":"Lolling about for twenty hours a day and surviving on just three leaves, its drowsy gaze makes onlookers sleepy too.","abilities":[{"id":"truant","zh":"懒惰","en":"Truant","slot":"0"}]},
    {"id":288,"slug":"vigoroth","en":"Vigoroth","showdownId":"vigoroth","zh":"过动猿","types":["normal"],"bst":440,"catchRate":0.36,"rarity":"uncommon","eggGroups":["field"],"babyId":287,"evo":{"to":289,"level":36},"ability":{"id":"vital_spirit","zh":"干劲","en":"Vital Spirit"},"genusZh":"暴猿宝可梦","genusEn":"Wild Monkey Pokémon","heightM":1.4,"weightKg":46.5,"dexZh":"心脏以十倍速剧烈跳动令全身热血沸腾，哪怕停下一秒不活动也会焦躁难安，每天在森林里疯狂奔跑挥爪发泄精力。","dexEn":"Its heart races so fast that standing still for even a minute drives it wild with restless, unstoppable energy.","abilities":[{"id":"vital_spirit","zh":"干劲","en":"Vital Spirit","slot":"0"}]},
    {"id":289,"slug":"slaking","en":"Slaking","showdownId":"slaking","zh":"请假王","types":["normal"],"bst":670,"catchRate":0.14,"rarity":"epic","eggGroups":["field"],"babyId":287,"ability":{"id":"truant","zh":"懒惰","en":"Truant"},"genusZh":"懒惰宝可梦","genusEn":"Lazy Pokémon","heightM":2,"weightKg":130.5,"dexZh":"世上最懒散却潜藏着神兽级恐怖怪力的宝可梦，平日侧躺着吃光手边青草，一旦认真蓄力反击便能迸发毁天灭地一击。","dexEn":"The world’s laziest Pokémon hides awe-inspiring power, storing pent-up energy while lounging to unleash earth-shaking blows.","abilities":[{"id":"truant","zh":"懒惰","en":"Truant","slot":"0"}]},
    {"id":304,"slug":"aron","en":"Aron","showdownId":"aron","zh":"可可多拉","types":["steel","rock"],"bst":330,"catchRate":0.65,"rarity":"common","eggGroups":["monster"],"babyId":304,"evo":{"to":305,"level":32},"ability":{"id":"sturdy","zh":"结实","en":"Sturdy"},"genusZh":"铁铠宝可梦","genusEn":"Iron Armor Pokémon","heightM":0.4,"weightKg":60,"dexZh":"靠挖掘啃食铁矿石锻造覆盖全身的钢铁外壳，偶尔下山找不到矿石时甚至会偷啃铁轨和桥梁，令工人们头疼不已。","dexEn":"Forging its steel carapace by eating iron ore, hungry individuals occasionally wander down mountains to chew on railroad tracks.","abilities":[{"id":"sturdy","zh":"结实","en":"Sturdy","slot":"0"},{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"1"},{"id":"heavy_metal","zh":"重金属","en":"Heavy Metal","slot":"H","hidden":true}]},
    {"id":305,"slug":"lairon","en":"Lairon","showdownId":"lairon","zh":"可多拉","types":["steel","rock"],"bst":430,"catchRate":0.34,"rarity":"uncommon","eggGroups":["monster"],"babyId":304,"evo":{"to":306,"level":42},"ability":{"id":"sturdy","zh":"结实","en":"Sturdy"},"genusZh":"铁铠宝可梦","genusEn":"Iron Armor Pokémon","heightM":0.9,"weightKg":120,"dexZh":"常饮富含矿物质的深山清泉使钢甲越发坚韧，领地争夺战中全力相撞迸射出的耀眼火花能照亮整座漆黑山谷。","dexEn":"Drinking mineral-rich spring water tempers its armor; it slams against boulders to send dazzling sparks flying as a show of might.","abilities":[{"id":"sturdy","zh":"结实","en":"Sturdy","slot":"0"},{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"1"},{"id":"heavy_metal","zh":"重金属","en":"Heavy Metal","slot":"H","hidden":true}]},
    {"id":306,"slug":"aggron","en":"Aggron","showdownId":"aggron","zh":"波士可多拉","types":["steel","rock"],"bst":530,"catchRate":0.14,"rarity":"epic","eggGroups":["monster"],"babyId":304,"ability":{"id":"sturdy","zh":"结实","en":"Sturdy"},"genusZh":"铁铠宝可梦","genusEn":"Iron Armor Pokémon","heightM":2.1,"weightKg":360,"dexZh":"将整座铁矿大山据为领地的重甲霸主，头顶锋利铁角能轻易洞穿厚钢板，山体滑坡后还会亲自搬土植树修复家园。","dexEn":"Claiming an entire mountain as its territory, it mercilessly routs trespassers yet carefully replants trees after landslides.","abilities":[{"id":"sturdy","zh":"结实","en":"Sturdy","slot":"0"},{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"1"},{"id":"heavy_metal","zh":"重金属","en":"Heavy Metal","slot":"H","hidden":true}]},
    {"id":328,"slug":"trapinch","en":"Trapinch","showdownId":"trapinch","zh":"大颚蚁","types":["ground"],"bst":290,"catchRate":0.65,"rarity":"common","eggGroups":["bug","dragon"],"babyId":328,"evo":{"to":329,"level":35},"ability":{"id":"hyper_cutter","zh":"怪力钳","en":"Hyper Cutter"},"genusZh":"蚁狮宝可梦","genusEn":"Ant Pit Pokémon","heightM":0.7,"weightKg":15,"dexZh":"在炎热荒漠里挖出漏斗状流沙陷阱静候猎物滑落，巨大的颚部能轻松咬碎巨岩，却常常因为脑袋太重翻身困难。","dexEn":"Waiting patiently at the bottom of a cone-shaped sand pit, its oversized jaws crush boulders with ease.","abilities":[{"id":"hyper_cutter","zh":"怪力钳","en":"Hyper Cutter","slot":"0"},{"id":"arena_trap","zh":"沙穴","en":"Arena Trap","slot":"1"},{"id":"sheer_force","zh":"强行","en":"Sheer Force","slot":"H","hidden":true}]},
    {"id":329,"slug":"vibrava","en":"Vibrava","showdownId":"vibrava","zh":"超音波幼虫","types":["ground","dragon"],"bst":340,"catchRate":0.34,"rarity":"uncommon","eggGroups":["bug","dragon"],"babyId":328,"evo":{"to":330,"level":45},"ability":{"id":"levitate","zh":"漂浮","en":"Levitate"},"genusZh":"振动宝可梦","genusEn":"Vibration Pokémon","heightM":1.1,"weightKg":15.3,"dexZh":"尚在发育的四片薄翅飞行距离有限，但高速剧烈振动时能激发出令猎物头晕目眩的强烈超声波，再喷吐强酸制敌。","dexEn":"Vibrating its four developing wings at ultrasonic frequencies generates disorienting shockwaves that fell prey instantly.","abilities":[{"id":"levitate","zh":"漂浮","en":"Levitate","slot":"0"}]},
    {"id":330,"slug":"flygon","en":"Flygon","showdownId":"flygon","zh":"沙漠蜻蜓","types":["ground","dragon"],"bst":520,"catchRate":0.14,"rarity":"epic","eggGroups":["bug","dragon"],"babyId":328,"ability":{"id":"levitate","zh":"漂浮","en":"Levitate"},"genusZh":"神秘宝可梦","genusEn":"Mystic Pokémon","heightM":2,"weightKg":82,"dexZh":"振翅卷起遮天沙暴隐去身形，羽翼破风声宛如动听歌声般回荡荒漠，因此被旅人们敬畏地称作“沙漠精灵”。","dexEn":"Whipping up sandstorms whose wingbeats echo like enchanting singing voices, it is hailed in folklore as the Desert Spirit.","abilities":[{"id":"levitate","zh":"漂浮","en":"Levitate","slot":"0"}]},
    {"id":333,"slug":"swablu","en":"Swablu","showdownId":"swablu","zh":"青绵鸟","types":["normal","flying"],"bst":310,"catchRate":0.72,"rarity":"common","eggGroups":["flying","dragon"],"babyId":333,"evo":{"to":334,"level":35},"ability":{"id":"natural_cure","zh":"自然回复","en":"Natural Cure"},"genusZh":"绵鸟宝可梦","genusEn":"Cotton Bird Pokémon","heightM":0.4,"weightKg":1.2,"dexZh":"蓬松洁白的羽毛就像棉花糖云朵一样轻柔，特别爱干净，一看见灰尘就会飞过去整理，还喜欢乖巧停在人头顶当帽子。","dexEn":"Light, cottony wings look just like fluffy clouds; fond of cleanliness, it happily perches atop people’s heads like a hat.","abilities":[{"id":"natural_cure","zh":"自然回复","en":"Natural Cure","slot":"0"},{"id":"cloud_nine","zh":"无关天气","en":"Cloud Nine","slot":"H","hidden":true}]},
    {"id":334,"slug":"altaria","en":"Altaria","showdownId":"altaria","zh":"七夕青鸟","types":["dragon","flying"],"bst":490,"catchRate":0.22,"rarity":"rare","eggGroups":["flying","dragon"],"babyId":333,"ability":{"id":"natural_cure","zh":"自然回复","en":"Natural Cure"},"genusZh":"哼唱宝可梦","genusEn":"Humming Pokémon","heightM":1.1,"weightKg":20.6,"dexZh":"悠然隐没在晴空白云之间随上升气流翱翔，用美妙绝伦的女高音清脆吟唱，令听者仿佛置身飘渺的云端梦境。","dexEn":"Drifting seamlessly among sunlit clouds, it hums in a crystal-clear soprano that transports listeners into dreamlike reverie.","abilities":[{"id":"natural_cure","zh":"自然回复","en":"Natural Cure","slot":"0"},{"id":"cloud_nine","zh":"无关天气","en":"Cloud Nine","slot":"H","hidden":true}]},
    {"id":349,"slug":"feebas","en":"Feebas","showdownId":"feebas","zh":"丑丑鱼","types":["water"],"bst":200,"catchRate":0.65,"rarity":"uncommon","eggGroups":["water1","dragon"],"babyId":349,"evo":{"to":350,"stone":"water","level":32},"ability":{"id":"swift_swim","zh":"悠游自如","en":"Swift Swim"},"genusZh":"鱼宝可梦","genusEn":"Fish Pokémon","heightM":0.6,"weightKg":7.4,"dexZh":"鳍片破旧、外表寒酸而不受瞩目，却拥有在水草污浊溪流中吃任何东西都能顽强活下去的惊人生命力与蜕变潜能。","dexEn":"Though ragged and often overlooked for its shabby fins, this hardy survivor thrives anywhere while hiding breathtaking potential.","abilities":[{"id":"swift_swim","zh":"悠游自如","en":"Swift Swim","slot":"0"},{"id":"oblivious","zh":"迟钝","en":"Oblivious","slot":"1"},{"id":"adaptability","zh":"适应力","en":"Adaptability","slot":"H","hidden":true}]},
    {"id":350,"slug":"milotic","en":"Milotic","showdownId":"milotic","zh":"美纳斯","types":["water"],"bst":540,"catchRate":0.14,"rarity":"epic","eggGroups":["water1","dragon"],"babyId":349,"ability":{"id":"marvel_scale","zh":"神奇鳞片","en":"Marvel Scale"},"genusZh":"慈爱宝可梦","genusEn":"Tender Pokémon","heightM":6.2,"weightKg":162,"dexZh":"被赞誉为世间最美的宝可梦，流光溢彩的虹色鳞片映照天光，每当爆发争端便自湖底浮现，抚平人们狂乱愤怒的心灵。","dexEn":"Revered as the most breathtakingly beautiful Pokémon, its rainbow scales radiate a serene aura that quells anger and conflict.","abilities":[{"id":"marvel_scale","zh":"神奇鳞片","en":"Marvel Scale","slot":"0"},{"id":"competitive","zh":"好胜","en":"Competitive","slot":"1"},{"id":"cute_charm","zh":"迷人之躯","en":"Cute Charm","slot":"H","hidden":true}]},
    {"id":359,"slug":"absol","en":"Absol","showdownId":"absol","zh":"阿勃梭鲁","types":["dark"],"bst":465,"catchRate":0.24,"rarity":"rare","eggGroups":["field"],"babyId":359,"ability":{"id":"pressure","zh":"压迫感","en":"Pressure"},"genusZh":"灾祸宝可梦","genusEn":"Disaster Pokémon","heightM":1.2,"weightKg":47,"dexZh":"弯刀状的独角能敏锐感知天地大气的异变以预知地震与海啸，特地赶往人类村落报信却常被误解为招来灾厄的凶兽。","dexEn":"Sensing impending earthquakes with its crescent horn, it descends from craggy peaks to warn people—often unfairly blamed for disaster.","abilities":[{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"0"},{"id":"super_luck","zh":"超幸运","en":"Super Luck","slot":"1"},{"id":"justified","zh":"正义之心","en":"Justified","slot":"H","hidden":true}]},
    {"id":361,"slug":"snorunt","en":"Snorunt","showdownId":"snorunt","zh":"雪童子","types":["ice"],"bst":300,"catchRate":0.65,"rarity":"common","eggGroups":["fairy","mineral"],"babyId":361,"evo":[{"to":362,"level":42,"label":"Lv.42 → 冰鬼护"},{"to":478,"stone":"fairy","level":36,"label":"妖精石/Lv.36 → 雪妖女"}],"ability":{"id":"inner_focus","zh":"精神力","en":"Inner Focus"},"genusZh":"雪笠宝可梦","genusEn":"Snow Hat Pokémon","heightM":0.7,"weightKg":16.8,"dexZh":"即使在零下一百度的暴风雪中也活蹦乱跳，雪国古老民俗相传，有雪童子造访落脚的屋宅必将世代兴旺富足。","dexEn":"Thriving cheerfully in -150°F blizzards, northern folklore holds that any home visited by a Snorunt will prosper for generations.","abilities":[{"id":"inner_focus","zh":"精神力","en":"Inner Focus","slot":"0"},{"id":"ice_body","zh":"冰冻之躯","en":"Ice Body","slot":"1"},{"id":"moody","zh":"心情不定","en":"Moody","slot":"H","hidden":true}]},
    {"id":362,"slug":"glalie","en":"Glalie","showdownId":"glalie","zh":"冰鬼护","types":["ice"],"bst":480,"catchRate":0.24,"rarity":"rare","eggGroups":["fairy","mineral"],"babyId":361,"ability":{"id":"inner_focus","zh":"精神力","en":"Inner Focus"},"genusZh":"脸宝可梦","genusEn":"Face Pokémon","heightM":1.5,"weightKg":256.5,"dexZh":"将空气中的水分瞬间凝结成坚不可摧的寒冰护甲包裹岩石身躯，连烈火也无法融化，能把猎物冻成冰雕一口咬碎。","dexEn":"Armoring its rocky core in unmelting ice harder than steel, it flash-freezes moisture in the air to immobilize prey.","abilities":[{"id":"inner_focus","zh":"精神力","en":"Inner Focus","slot":"0"},{"id":"ice_body","zh":"冰冻之躯","en":"Ice Body","slot":"1"},{"id":"moody","zh":"心情不定","en":"Moody","slot":"H","hidden":true}]},
    {"id":478,"slug":"froslass","en":"Froslass","showdownId":"froslass","zh":"雪妖女","types":["ice","ghost"],"bst":480,"catchRate":0.18,"rarity":"rare","eggGroups":["fairy","mineral"],"babyId":361,"ability":{"id":"snow_cloak","zh":"雪隐","en":"Snow Cloak"},"genusZh":"雪国宝可梦","genusEn":"Snow Land Pokémon","heightM":1.3,"weightKg":26.6,"dexZh":"相传由雪山遇难者的执念附于冰柱化生而成，在风雪交加之夜飘然现身，吐出零下五十度的冷气将猎物冻作精美冰雕收藏。","dexEn":"Gliding hollow-bodied through howling snowstorms, it exhales -58°F breath to freeze targets into prized ice sculptures.","abilities":[{"id":"snow_cloak","zh":"雪隐","en":"Snow Cloak","slot":"0"},{"id":"cursed_body","zh":"诅咒之躯","en":"Cursed Body","slot":"H","hidden":true}]},
    {"id":371,"slug":"bagon","en":"Bagon","showdownId":"bagon","zh":"宝贝龙","types":["dragon"],"bst":300,"catchRate":0.36,"rarity":"rare","eggGroups":["dragon"],"babyId":371,"evo":{"to":372,"level":30},"ability":{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head"},"genusZh":"石脑袋宝可梦","genusEn":"Rock Head Pokémon","heightM":0.6,"weightKg":42.1,"dexZh":"日思夜想渴望长出翅膀飞上蓝天，每天从高耸悬崖纵身跃下挑战飞行，长年累月的摔落反而练就了钢铁般坚硬的头骨。","dexEn":"Dreaming fiercely of soaring through the sky, it leaps off cliffs daily—forging a skull as hard as tempered steel.","abilities":[{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"0"},{"id":"sheer_force","zh":"强行","en":"Sheer Force","slot":"H","hidden":true}]},
    {"id":372,"slug":"shelgon","en":"Shelgon","showdownId":"shelgon","zh":"甲壳龙","types":["dragon"],"bst":420,"catchRate":0.22,"rarity":"epic","eggGroups":["dragon"],"babyId":371,"evo":{"to":373,"level":50},"ability":{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head"},"genusZh":"忍耐宝可梦","genusEn":"Endurance Pokémon","heightM":1.1,"weightKg":110.5,"dexZh":"在洞窟深处不吃不喝静静忍耐，厚重似铁骨的外壳反弹一切外敌袭击，壳内细胞正澎湃分裂孕育着梦寐以求的巨翼。","dexEn":"Fasting motionless inside heavy bone-like armor, its cells surge with explosive reorganization as wings take shape within.","abilities":[{"id":"rock_head","zh":"坚硬脑袋","en":"Rock Head","slot":"0"},{"id":"overcoat","zh":"防尘","en":"Overcoat","slot":"H","hidden":true}]},
    {"id":373,"slug":"salamence","en":"Salamence","showdownId":"salamence","zh":"暴飞龙","types":["dragon","flying"],"bst":600,"catchRate":0.11,"rarity":"epic","eggGroups":["dragon"],"babyId":371,"ability":{"id":"intimidate","zh":"威吓","en":"Intimidate"},"genusZh":"龙宝可梦","genusEn":"Dragon Pokémon","heightM":1.5,"weightKg":102.6,"dexZh":"长年对天空的执着祈愿终于促使细胞突变绽放出鲜红巨翼，满怀狂喜冲上云霄，喷吐熊熊烈焰将原野化作火海。","dexEn":"Centuries-deep longing finally burst forth as magnificent crimson wings; overjoyed, it wheels through the heavens breathing fire.","abilities":[{"id":"intimidate","zh":"威吓","en":"Intimidate","slot":"0"},{"id":"moxie","zh":"自信过度","en":"Moxie","slot":"H","hidden":true}]},
    {"id":380,"slug":"latias","en":"Latias","showdownId":"latias","zh":"拉帝亚斯","types":["dragon","psychic"],"bst":600,"catchRate":0.08,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":380,"ability":{"id":"levitate","zh":"漂浮","en":"Levitate"},"genusZh":"无限宝可梦","genusEn":"Eon Pokémon","heightM":1.4,"weightKg":40,"dexZh":"玻璃质地的柔顺羽毛包裹全身，能精密折射光线使自身彻底隐形，通过心灵感应倾听并亲近心地温良的人类。","dexEn":"Glass-like down refracts light to cloak its body invisibly while it communicates emotions telepathically with kind souls.","abilities":[{"id":"levitate","zh":"漂浮","en":"Levitate","slot":"0"}]},
    {"id":381,"slug":"latios","en":"Latios","showdownId":"latios","zh":"拉帝欧斯","types":["dragon","psychic"],"bst":600,"catchRate":0.08,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":381,"ability":{"id":"levitate","zh":"漂浮","en":"Levitate"},"genusZh":"无限宝可梦","genusEn":"Eon Pokémon","heightM":2,"weightKg":60,"dexZh":"收折双臂减少风阻后飞行速度超越喷气式客机，厌恶无谓争斗，只会向拥有博爱正义之心的人敞开心扉并共享视野。","dexEn":"Tucking its forelimbs to outspeed jet planes, this noble dragon opens its heart and shares telepathic vision with compassionate allies.","abilities":[{"id":"levitate","zh":"漂浮","en":"Levitate","slot":"0"}]},
    {"id":382,"slug":"kyogre","en":"Kyogre","showdownId":"kyogre","zh":"盖欧卡","types":["water"],"bst":670,"catchRate":0.06,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":382,"genderRate":"genderless","ability":{"id":"drizzle","zh":"降雨","en":"Drizzle"},"genusZh":"海底宝可梦","genusEn":"Sea Basin Pokémon","heightM":4.5,"weightKg":352,"dexZh":"神话中以遮天蔽日的瓢泼大雨与滔天巨浪扩张海洋的超古代霸主，与固拉多殊死决战后沉入万米海沟静静沉睡。","dexEn":"Mythical lord of the oceans said to have expanded the seas with torrential downpours and tidal waves before slumbering in trenches.","abilities":[{"id":"drizzle","zh":"降雨","en":"Drizzle","slot":"0"}]},
    {"id":383,"slug":"groudon","en":"Groudon","showdownId":"groudon","zh":"固拉多","types":["ground"],"bst":670,"catchRate":0.06,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":383,"genderRate":"genderless","ability":{"id":"drought","zh":"日照","en":"Drought"},"genusZh":"大陆宝可梦","genusEn":"Continent Pokémon","heightM":3.5,"weightKg":950,"dexZh":"神话中驱散乌云、以灼热强光与火山喷发蒸发洪水并开拓大陆的化身，平时沉眠于地底奔涌的炽热岩浆脉之中。","dexEn":"Personification of the land itself, this ancient titan evaporated floods with blazing heat and raised continents from magma.","abilities":[{"id":"drought","zh":"日照","en":"Drought","slot":"0"}]},
    {"id":387,"slug":"turtwig","en":"Turtwig","showdownId":"turtwig","zh":"草苗龟","types":["grass"],"bst":318,"catchRate":0.45,"rarity":"uncommon","eggGroups":["monster","grass"],"babyId":387,"evo":{"to":388,"level":18},"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"嫩叶宝可梦","genusEn":"Tiny Leaf Pokémon","heightM":0.4,"weightKg":10.2,"dexZh":"背甲由湿润泥土凝结而成，喝饱清泉后会变得更加坚实，头顶小嫩芽在沐浴阳光进行光合作用时充满生机。","dexEn":"Its soil-formed shell hardens when watered; basking in sunlight, the leafy sprout atop its head conducts photosynthesis.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"shell_armor","zh":"硬壳盔甲","en":"Shell Armor","slot":"H","hidden":true}]},
    {"id":388,"slug":"grotle","en":"Grotle","showdownId":"grotle","zh":"树林龟","types":["grass"],"bst":405,"catchRate":0.25,"rarity":"rare","eggGroups":["monster","grass"],"babyId":387,"evo":{"to":389,"level":32},"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"树丛宝可梦","genusEn":"Grove Pokémon","heightM":1.1,"weightKg":97,"dexZh":"总是知道幽深森林里隐秘甘泉的所在，会善良地背着弱小的森林宝可梦去饮水，背甲灌木上还会结出甘甜树果。","dexEn":"Knowing where pure forest springs bubble forth, it carries smaller Pokémon on its shrub-covered shell to share fresh water.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"shell_armor","zh":"硬壳盔甲","en":"Shell Armor","slot":"H","hidden":true}]},
    {"id":389,"slug":"torterra","en":"Torterra","showdownId":"torterra","zh":"土台龟","types":["grass","ground"],"bst":525,"catchRate":0.14,"rarity":"epic","eggGroups":["monster","grass"],"babyId":387,"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"大陆宝可梦","genusEn":"Continent Pokémon","heightM":2.2,"weightKg":310,"dexZh":"宽阔背甲上生长着苍翠大树与微型生态花园，小宝可梦在此筑巢繁衍直至终老，远古传说曾以为世界之下驮着巨型土台龟。","dexEn":"Small Pokémon nest and spend their whole lives in the verdant canopy on its back, resembling a moving forest.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"shell_armor","zh":"硬壳盔甲","en":"Shell Armor","slot":"H","hidden":true}]},
    {"id":390,"slug":"chimchar","en":"Chimchar","showdownId":"chimchar","zh":"小火焰猴","types":["fire"],"bst":309,"catchRate":0.45,"rarity":"uncommon","eggGroups":["field","humanlike"],"babyId":390,"evo":{"to":391,"level":14},"ability":{"id":"blaze","zh":"猛火","en":"Blaze"},"genusZh":"小猴宝可梦","genusEn":"Chimp Pokémon","heightM":0.5,"weightKg":6.2,"dexZh":"身手矫健地穿梭在险峻断崖峭壁之上，尾端火焰由体内制造的燃气点燃，就算淋了倾盆大雨也不会熄灭，只在入睡时收起。","dexEn":"Scaling sheer cliffs effortlessly, its gas-fueled tail flame defies pouring rain and goes out only when it sleeps safely.","abilities":[{"id":"blaze","zh":"猛火","en":"Blaze","slot":"0"},{"id":"iron_fist","zh":"铁拳","en":"Iron Fist","slot":"H","hidden":true}]},
    {"id":391,"slug":"monferno","en":"Monferno","showdownId":"monferno","zh":"猛火猴","types":["fire","fighting"],"bst":405,"catchRate":0.25,"rarity":"rare","eggGroups":["field","humanlike"],"babyId":390,"evo":{"to":392,"level":36},"ability":{"id":"blaze","zh":"猛火","en":"Blaze"},"genusZh":"顽皮宝可梦","genusEn":"Playful Pokémon","heightM":0.9,"weightKg":22,"dexZh":"巧借墙壁与树顶腾跃施展杂技般的立体攻势，并精准操控尾巴火焰的长短与热度，与强敌始终保持最有利的攻击距离。","dexEn":"Leaping off walls and ceilings for acrobatic strikes, it stretches its fiery tail to keep foes at optimal range.","abilities":[{"id":"blaze","zh":"猛火","en":"Blaze","slot":"0"},{"id":"iron_fist","zh":"铁拳","en":"Iron Fist","slot":"H","hidden":true}]},
    {"id":392,"slug":"infernape","en":"Infernape","showdownId":"infernape","zh":"烈焰猴","types":["fire","fighting"],"bst":534,"catchRate":0.14,"rarity":"epic","eggGroups":["field","humanlike"],"babyId":390,"ability":{"id":"blaze","zh":"猛火","en":"Blaze"},"genusZh":"火焰宝可梦","genusEn":"Flame Pokémon","heightM":1.2,"weightKg":55,"dexZh":"头顶燃烧着永不熄灭的炽热火冠，融汇手脚并用的独门古武术疾如迅雷，电光石火的近身连击令一切对手应接不暇。","dexEn":"Crowned in undying flame, it practices a unique martial art using all four limbs with unmatched speed and ferocity.","abilities":[{"id":"blaze","zh":"猛火","en":"Blaze","slot":"0"},{"id":"iron_fist","zh":"铁拳","en":"Iron Fist","slot":"H","hidden":true}]},
    {"id":393,"slug":"piplup","en":"Piplup","showdownId":"piplup","zh":"波加曼","types":["water"],"bst":314,"catchRate":0.45,"rarity":"uncommon","eggGroups":["water1","field"],"babyId":393,"evo":{"to":394,"level":16},"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"企鹅宝可梦","genusEn":"Penguin Pokémon","heightM":0.4,"weightKg":5.2,"dexZh":"自尊心极强，最讨厌不劳而获接受别人的施舍，走路常摇晃摔跤也会立刻挺起胸膛装作若无其事，潜水捕鱼技术一流。","dexEn":"Fiercely proud and reluctant to accept handouts, it puffs out its chest with dignity even right after tripping on land.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"competitive","zh":"好胜","en":"Competitive","slot":"H","hidden":true}]},
    {"id":394,"slug":"prinplup","en":"Prinplup","showdownId":"prinplup","zh":"波皇子","types":["water"],"bst":405,"catchRate":0.25,"rarity":"rare","eggGroups":["water1","field"],"babyId":393,"evo":{"to":395,"level":36},"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"企鹅宝可梦","genusEn":"Penguin Pokémon","heightM":0.8,"weightKg":23,"dexZh":"每一只都坚信自己才是最了不起的存在，因而从不结群而居，坚韧双翼奋力一挥的劲道足以将百年粗壮大树一击劈断。","dexEn":"Living alone because every Prinplup considers itself the greatest, a single blow from its sturdy wings snaps thick trees.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"competitive","zh":"好胜","en":"Competitive","slot":"H","hidden":true}]},
    {"id":395,"slug":"empoleon","en":"Empoleon","showdownId":"empoleon","zh":"帝王拿波","types":["water","steel"],"bst":530,"catchRate":0.14,"rarity":"epic","eggGroups":["water1","field"],"babyId":393,"ability":{"id":"torrent","zh":"激流","en":"Torrent"},"genusZh":"皇帝宝可梦","genusEn":"Emperor Pokémon","heightM":1.7,"weightKg":84.5,"dexZh":"自鸟喙延伸的三根王冠大角象征着王者威严，从不主动挑起无谓争端，但若有谁胆敢伤其尊严，钢刃般的双翼可一劈两断浮冰。","dexEn":"Three horns extending from its beak proclaim royal authority; its steel-edged wings cleave drifting ice floes in half.","abilities":[{"id":"torrent","zh":"激流","en":"Torrent","slot":"0"},{"id":"competitive","zh":"好胜","en":"Competitive","slot":"H","hidden":true}]},
    {"id":396,"slug":"starly","en":"Starly","showdownId":"starly","zh":"姆克儿","types":["normal","flying"],"bst":245,"catchRate":0.8,"rarity":"common","eggGroups":["flying"],"babyId":396,"evo":{"to":397,"level":14},"ability":{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye"},"genusZh":"椋鸟宝可梦","genusEn":"Starling Pokémon","heightM":0.3,"weightKg":2,"dexZh":"单只体型娇小因而总是结成庞大鸟群行动，振翅力度远超外表，一旦鸟群内部争抢树枝吵起架来就会喧闹得震耳欲聋。","dexEn":"Flocking in huge numbers across fields to offset its small stature, its wingbeats pack surprising force despite noisy squabbles.","abilities":[{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye","slot":"0"},{"id":"reckless","zh":"舍身","en":"Reckless","slot":"H","hidden":true}]},
    {"id":397,"slug":"staravia","en":"Staravia","showdownId":"staravia","zh":"姆克鸟","types":["normal","flying"],"bst":340,"catchRate":0.45,"rarity":"uncommon","eggGroups":["flying"],"babyId":396,"evo":{"to":398,"level":34},"ability":{"id":"intimidate","zh":"威吓","en":"Intimidate"},"genusZh":"椋鸟宝可梦","genusEn":"Starling Pokémon","heightM":0.6,"weightKg":15.5,"dexZh":"深知单打独斗的弱小而统帅庞大族群巡视森林与草原，格外珍视头顶高高翘起的羽冠，一旦遇到同类鸟群便会激烈争夺领空。","dexEn":"Keenly aware of its limits alone, it leads disciplined flocks and fiercely defends its turf whenever rival groups cross paths.","abilities":[{"id":"intimidate","zh":"威吓","en":"Intimidate","slot":"0"},{"id":"reckless","zh":"舍身","en":"Reckless","slot":"H","hidden":true}]},
    {"id":398,"slug":"staraptor","en":"Staraptor","showdownId":"staraptor","zh":"姆克鹰","types":["normal","flying"],"bst":485,"catchRate":0.2,"rarity":"rare","eggGroups":["flying"],"babyId":396,"ability":{"id":"intimidate","zh":"威吓","en":"Intimidate"},"genusZh":"猛禽宝可梦","genusEn":"Predator Pokémon","heightM":1.2,"weightKg":24.9,"dexZh":"进化后脱离族群独自翱翔天际，悍不畏死的凶猛性格让它哪怕身负重伤也敢迎击体型数倍于己的巨敌，双翼肌肉强健无比。","dexEn":"Leaving its flock upon evolving to hunt solo, this fearless raptor challenges colossal foes without regard for its own injuries.","abilities":[{"id":"intimidate","zh":"威吓","en":"Intimidate","slot":"0"},{"id":"reckless","zh":"舍身","en":"Reckless","slot":"H","hidden":true}]},
    {"id":403,"slug":"shinx","en":"Shinx","showdownId":"shinx","zh":"小猫怪","types":["electric"],"bst":263,"catchRate":0.72,"rarity":"common","eggGroups":["field"],"babyId":403,"evo":{"to":404,"level":15},"ability":{"id":"rivalry","zh":"斗争心","en":"Rivalry"},"genusZh":"闪光宝可梦","genusEn":"Flash Pokémon","heightM":0.5,"weightKg":9.5,"dexZh":"前腿肌肉伸缩运动即可源源不断发电，一旦陷入危机全身皮毛便会迸发耀眼强光刺瞎天敌双目，趁对方晕眩时机敏脱身。","dexEn":"Each stretch of its foreleg muscles generates electricity; when cornered, its fur flashes blindingly so it can slip away.","abilities":[{"id":"rivalry","zh":"斗争心","en":"Rivalry","slot":"0"},{"id":"intimidate","zh":"威吓","en":"Intimidate","slot":"1"},{"id":"guts","zh":"毅力","en":"Guts","slot":"H","hidden":true}]},
    {"id":404,"slug":"luxio","en":"Luxio","showdownId":"luxio","zh":"勒克猫","types":["electric"],"bst":363,"catchRate":0.4,"rarity":"uncommon","eggGroups":["field"],"babyId":403,"evo":{"to":405,"level":30},"ability":{"id":"rivalry","zh":"斗争心","en":"Rivalry"},"genusZh":"电火花宝可梦","genusEn":"Spark Pokémon","heightM":0.9,"weightKg":30.5,"dexZh":"锐利爪尖流淌着一击就能电晕壮汉的强劲电流，平日由雌性结群捕猎，并通过前爪轻触传递有节奏的电脉冲与伙伴交流。","dexEn":"Deadly amperage courses through its claws; pride mates communicate silently by tapping forepaws in rhythmic electric pulses.","abilities":[{"id":"rivalry","zh":"斗争心","en":"Rivalry","slot":"0"},{"id":"intimidate","zh":"威吓","en":"Intimidate","slot":"1"},{"id":"guts","zh":"毅力","en":"Guts","slot":"H","hidden":true}]},
    {"id":405,"slug":"luxray","en":"Luxray","showdownId":"luxray","zh":"伦琴猫","types":["electric"],"bst":523,"catchRate":0.18,"rarity":"rare","eggGroups":["field"],"babyId":403,"ability":{"id":"rivalry","zh":"斗争心","en":"Rivalry"},"genusZh":"目光宝可梦","genusEn":"Gleam Eyes Pokémon","heightM":1.4,"weightKg":42,"dexZh":"双眸闪耀金色光芒时即可开启透视一切障碍物的神异视觉，无论是躲在厚墙之后的猎物还是走失的幼崽都绝难逃过它的眼睛。","dexEn":"When its eyes gleam gold, it sees straight through solid walls—tracking hidden prey and guarding its cubs without fail.","abilities":[{"id":"rivalry","zh":"斗争心","en":"Rivalry","slot":"0"},{"id":"intimidate","zh":"威吓","en":"Intimidate","slot":"1"},{"id":"guts","zh":"毅力","en":"Guts","slot":"H","hidden":true}]},
    {"id":406,"slug":"budew","en":"Budew","showdownId":"budew","zh":"含羞苞","types":["grass","poison"],"bst":280,"catchRate":0.72,"rarity":"common","eggGroups":["fairy","grass"],"babyId":406,"evo":{"to":315,"level":16},"ability":{"id":"natural_cure","zh":"自然回复","en":"Natural Cure"},"genusZh":"花苞宝可梦","genusEn":"Bud Pokémon","heightM":0.2,"weightKg":1.2,"dexZh":"寒冬时紧紧闭合花苞抵御严寒，待春暖花开沐浴阳光便会绽放苞片释放花粉，只有在极度澄澈干净的清泉畔才能见到它的身影。","dexEn":"Keeping its bud tightly shut through winter cold, it opens in spring sunshine along crystal-clear ponds to scatter pollen.","abilities":[{"id":"natural_cure","zh":"自然回复","en":"Natural Cure","slot":"0"},{"id":"poison_point","zh":"毒刺","en":"Poison Point","slot":"1"},{"id":"leaf_guard","zh":"叶子防守","en":"Leaf Guard","slot":"H","hidden":true}]},
    {"id":315,"slug":"roselia","en":"Roselia","showdownId":"roselia","zh":"毒蔷薇","types":["grass","poison"],"bst":400,"catchRate":0.4,"rarity":"uncommon","eggGroups":["fairy","grass"],"babyId":406,"evo":{"to":407,"stone":"fairy","level":36},"ability":{"id":"natural_cure","zh":"自然回复","en":"Natural Cure"},"genusZh":"荆棘宝可梦","genusEn":"Thorn Pokémon","heightM":0.3,"weightKg":2,"dexZh":"双臂盛开红蓝双色蔷薇，身体越健康花香就越发馥郁醉人，令对手放松警惕沉醉其中，再射出淬满剧毒的尖刺华丽制胜。","dexEn":"Twin roses on its arms give off a soothing fragrance whose richness reflects its health, hiding venomous thorns beneath.","abilities":[{"id":"natural_cure","zh":"自然回复","en":"Natural Cure","slot":"0"},{"id":"poison_point","zh":"毒刺","en":"Poison Point","slot":"1"},{"id":"leaf_guard","zh":"叶子防守","en":"Leaf Guard","slot":"H","hidden":true}]},
    {"id":407,"slug":"roserade","en":"Roserade","showdownId":"roserade","zh":"罗丝雷朵","types":["grass","poison"],"bst":515,"catchRate":0.16,"rarity":"epic","eggGroups":["fairy","grass"],"babyId":406,"ability":{"id":"natural_cure","zh":"自然回复","en":"Natural Cure"},"genusZh":"花束宝可梦","genusEn":"Bouquet Pokémon","heightM":0.9,"weightKg":14.5,"dexZh":"以甘甜芬芳诱惑猎物靠近，再踏着舞者般优雅华丽的步法挥舞藏于花束之下的剧毒荆棘长鞭，右手速攻、左手重击毫不留情。","dexEn":"Moving with the grace of a masked dancer, it lures foes with sweet aroma before lashing out with poison-barbed whips.","abilities":[{"id":"natural_cure","zh":"自然回复","en":"Natural Cure","slot":"0"},{"id":"poison_point","zh":"毒刺","en":"Poison Point","slot":"1"},{"id":"technician","zh":"技术高手","en":"Technician","slot":"H","hidden":true}]},
    {"id":475,"slug":"gallade","en":"Gallade","showdownId":"gallade","zh":"艾路雷朵","types":["psychic","fighting"],"bst":518,"catchRate":0.16,"rarity":"epic","eggGroups":["humanlike","amorphous"],"babyId":280,"ability":{"id":"steadfast","zh":"不屈之心","en":"Steadfast"},"genusZh":"利刃宝可梦","genusEn":"Blade Pokémon","heightM":1.6,"weightKg":52,"dexZh":"精通礼仪与剑术的骑士宝可梦，能以敏锐精神力抢先读穿对手心思，为守护弱者而伸缩手肘双刃，挥出电光石火的居合斩击。","dexEn":"A master of courtesy and swordsmanship, it reads foes’ thoughts and extends elbow blades fiercely to defend the helpless.","abilities":[{"id":"steadfast","zh":"不屈之心","en":"Steadfast","slot":"0"},{"id":"sharpness","zh":"锋锐","en":"Sharpness","slot":"1"},{"id":"justified","zh":"正义之心","en":"Justified","slot":"H","hidden":true}]},
    {"id":479,"slug":"rotom","en":"Rotom","showdownId":"rotom","zh":"洛托姆","types":["electric","ghost"],"bst":440,"catchRate":0.28,"rarity":"rare","eggGroups":["amorphous"],"babyId":479,"genderRate":"genderless","ability":{"id":"levitate","zh":"漂浮","en":"Levitate"},"genusZh":"等离子宝可梦","genusEn":"Plasma Pokémon","heightM":0.3,"weightKg":0.3,"dexZh":"完全由等离子体构成的调皮精灵，能像幽灵般钻进各式家电马达核心中附身操纵机器，最喜欢设计各种无伤大雅的电气恶作剧。","dexEn":"Composed entirely of crackling plasma, this mischievous spirit infiltrates electronic motors to pull gleeful pranks.","abilities":[{"id":"levitate","zh":"漂浮","en":"Levitate","slot":"0"}]},
    {"id":483,"slug":"dialga","en":"Dialga","showdownId":"dialga","zh":"帝牙卢卡","types":["steel","dragon"],"bst":680,"catchRate":0.06,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":483,"genderRate":"genderless","ability":{"id":"pressure","zh":"压迫感","en":"Pressure"},"genusZh":"时间宝可梦","genusEn":"Temporal Pokémon","heightM":5.4,"weightKg":683,"dexZh":"神奥神话中记载的时间之神，随着它胸前金刚宝珠中那颗心脏每一次搏动，整个世界的时光洪流便随之奔涌向前，也能令时间停滞。","dexEn":"Revered in Sinnoh myth as the deity of time; time itself began flowing at its birth and advances with every beat of its heart.","abilities":[{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"0"},{"id":"telepathy","zh":"心灵感应","en":"Telepathy","slot":"H","hidden":true}]},
    {"id":484,"slug":"palkia","en":"Palkia","showdownId":"palkia","zh":"帕路奇亚","types":["water","dragon"],"bst":680,"catchRate":0.06,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":484,"genderRate":"genderless","ability":{"id":"pressure","zh":"压迫感","en":"Pressure"},"genusZh":"空间宝可梦","genusEn":"Spatial Pokémon","heightM":4.2,"weightKg":336,"dexZh":"栖息于平行空间裂隙之中的空间之神，每一次平稳呼吸都会令三维空间更加稳固，双肩珍珠辉映时甚至能自由扭曲并连接遥远次元。","dexEn":"Dwelling in a parallel spatial rift, every breath it draws stabilizes space itself while granting total mastery over dimensions.","abilities":[{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"0"},{"id":"telepathy","zh":"心灵感应","en":"Telepathy","slot":"H","hidden":true}]},
    {"id":487,"slug":"giratina","en":"Giratina","showdownId":"giratina","zh":"骑拉帝纳","types":["ghost","dragon"],"bst":680,"catchRate":0.06,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":487,"genderRate":"genderless","ability":{"id":"pressure","zh":"压迫感","en":"Pressure"},"genusZh":"反骨宝可梦","genusEn":"Renegade Pokémon","heightM":4.5,"weightKg":750,"dexZh":"因力量过于狂暴而被放逐至世界背面的毁坏的世界，在常识颠倒的反物质空间里静静凝视并守护着现实宇宙的时空平衡。","dexEn":"Banished for its ferocity to the Distortion World on the reverse side of ours, it silently watches over reality from beyond.","abilities":[{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"0"},{"id":"telepathy","zh":"心灵感应","en":"Telepathy","slot":"H","hidden":true}]},
    {"id":491,"slug":"darkrai","en":"Darkrai","showdownId":"darkrai","zh":"达克莱伊","types":["dark"],"bst":600,"catchRate":0.06,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":491,"genderRate":"genderless","ability":{"id":"bad_dreams","zh":"梦魇","en":"Bad Dreams"},"genusZh":"暗黑宝可梦","genusEn":"Pitch-Black Pokémon","heightM":1.5,"weightKg":50.5,"dexZh":"在漆黑无光的新月之夜如暗影般活动，为了保护自身不受侵扰才向靠近它的生灵降下深沉无尽的噩梦，并非出于本心恶意。","dexEn":"Active on moonless nights, it lulls intruders into terrible nightmares purely as a defensive reflex rather than out of malice.","abilities":[{"id":"bad_dreams","zh":"梦魇","en":"Bad Dreams","slot":"0"}]},
    {"id":529,"slug":"drilbur","en":"Drilbur","showdownId":"drilbur","zh":"螺钉地鼠","types":["ground"],"bst":328,"catchRate":0.65,"rarity":"common","eggGroups":["field"],"babyId":529,"evo":{"to":530,"level":31},"ability":{"id":"sand_rush","zh":"拨沙","en":"Sand Rush"},"genusZh":"鼹鼠宝可梦","genusEn":"Mole Pokémon","heightM":0.3,"weightKg":8.5,"dexZh":"将左右双爪合拢并高速旋转身体，便能以每小时五十公里的惊人速度笔直钻透坚硬地层，偶尔误掘农田菜园也总令人哭笑不得。","dexEn":"Bringing its claws together and spinning rapidly like a drill bit, it rockets straight through underground rock at 30 mph.","abilities":[{"id":"sand_rush","zh":"拨沙","en":"Sand Rush","slot":"0"},{"id":"sand_force","zh":"沙之力","en":"Sand Force","slot":"1"},{"id":"mold_breaker","zh":"破格","en":"Mold Breaker","slot":"H","hidden":true}]},
    {"id":530,"slug":"excadrill","en":"Excadrill","showdownId":"excadrill","zh":"龙头地鼠","types":["ground","steel"],"bst":508,"catchRate":0.22,"rarity":"rare","eggGroups":["field"],"babyId":529,"ability":{"id":"sand_rush","zh":"拨沙","en":"Sand Rush"},"genusZh":"地底宝可梦","genusEn":"Subterrene Pokémon","heightM":0.7,"weightKg":40.4,"dexZh":"进化成钢铁材质的头冠与双爪合二为一化作重型钻头，哪怕厚重铁板也能一穿而过，在百米地底构筑迷宫，也是隧道工程的大功臣。","dexEn":"Folding its steel head crest and claws into a single boring drill, it carves labyrinthine tunnels over 300 feet underground.","abilities":[{"id":"sand_rush","zh":"拨沙","en":"Sand Rush","slot":"0"},{"id":"sand_force","zh":"沙之力","en":"Sand Force","slot":"1"},{"id":"mold_breaker","zh":"破格","en":"Mold Breaker","slot":"H","hidden":true}]},
    {"id":570,"slug":"zorua","en":"Zorua","showdownId":"zorua","zh":"索罗亚","types":["dark"],"bst":330,"catchRate":0.45,"rarity":"uncommon","eggGroups":["field"],"babyId":570,"evo":{"to":571,"level":30},"ability":{"id":"illusion","zh":"幻觉","en":"Illusion"},"genusZh":"恶狐宝可梦","genusEn":"Tricky Fox Pokémon","heightM":0.7,"weightKg":12.5,"dexZh":"天性胆小又爱捉弄人，常常幻化成沉默小孩或其他宝可梦的模样隐藏真身，趁对方满脸惊愕困惑时偷偷溜走，保护自己远离危险。","dexEn":"Timid yet mischievous, it disguises itself with lifelike illusions of people or other Pokémon to confound foes and slip away.","abilities":[{"id":"illusion","zh":"幻觉","en":"Illusion","slot":"0"}]},
    {"id":571,"slug":"zoroark","en":"Zoroark","showdownId":"zoroark","zh":"索罗亚克","types":["dark"],"bst":510,"catchRate":0.18,"rarity":"epic","eggGroups":["field"],"babyId":570,"ability":{"id":"illusion","zh":"幻觉","en":"Illusion"},"genusZh":"幻影狐宝可梦","genusEn":"Illusion Fox Pokémon","heightM":1.6,"weightKg":81.1,"dexZh":"能一次性迷惑数百人编织出以假乱真的壮阔幻境来守护巢穴，虽然对闯入者冷酷无情，但对同伴与索罗亚幼崽却有着深厚温情。","dexEn":"Weaving grand illusions capable of fooling crowds at once to hide its den, it fiercely cherishes its pack and bonded allies.","abilities":[{"id":"illusion","zh":"幻觉","en":"Illusion","slot":"0"}]},
    {"id":607,"slug":"litwick","en":"Litwick","showdownId":"litwick","zh":"烛光灵","types":["ghost","fire"],"bst":275,"catchRate":0.65,"rarity":"common","eggGroups":["amorphous"],"babyId":607,"evo":{"to":608,"level":41},"ability":{"id":"flash_fire","zh":"引火","en":"Flash Fire"},"genusZh":"蜡烛宝可梦","genusEn":"Candle Pokémon","heightM":0.3,"weightKg":3.1,"dexZh":"在幽暗古宅里假装为迷路者点亮烛火引路，实则在不知不觉间悄悄吸取跟随者的生命能量，吸取得越充沛头顶紫焰就烧得越旺。","dexEn":"Pretending to guide lost travelers with warm candlelight, it quietly drains their life force to fuel its eerie purple flame.","abilities":[{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"0"},{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","slot":"1","flameBody":true},{"id":"infiltrator","zh":"穿透","en":"Infiltrator","slot":"H","hidden":true}]},
    {"id":608,"slug":"lampent","en":"Lampent","showdownId":"lampent","zh":"灯火幽灵","types":["ghost","fire"],"bst":370,"catchRate":0.34,"rarity":"uncommon","eggGroups":["amorphous"],"babyId":607,"evo":{"to":609,"stone":"fire","level":48},"ability":{"id":"flash_fire","zh":"引火","en":"Flash Fire"},"genusZh":"灯宝可梦","genusEn":"Lamp Pokémon","heightM":0.6,"weightKg":13,"dexZh":"扮作昏黄街灯静静漂浮在暮色城镇的街角巷尾，摇曳不定的诡异冥火总在找寻游荡的能量作为燃料，令人不寒而栗却又着迷。","dexEn":"Drifting quietly through twilight streets disguised as an antique streetlamp, its ghostly flame flickers brightly near stray spirits.","abilities":[{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"0"},{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","slot":"1","flameBody":true},{"id":"infiltrator","zh":"穿透","en":"Infiltrator","slot":"H","hidden":true}]},
    {"id":609,"slug":"chandelure","en":"Chandelure","showdownId":"chandelure","zh":"水晶灯火灵","types":["ghost","fire"],"bst":520,"catchRate":0.14,"rarity":"epic","eggGroups":["amorphous"],"babyId":607,"ability":{"id":"flash_fire","zh":"引火","en":"Flash Fire"},"genusZh":"引诱宝可梦","genusEn":"Luring Pokémon","heightM":1,"weightKg":34.3,"dexZh":"栖息在古老洋馆大堂之上，轻柔摇晃枝形灯臂催眠对手心神，幽紫魔焰并不灼伤肉体，而是直接燃烧精神斗志，威力惊世骇俗。","dexEn":"Swaying its ornate arms inside stately mansions to hypnotize foes, its spectral purple fire sears spirit rather than flesh.","abilities":[{"id":"flash_fire","zh":"引火","en":"Flash Fire","slot":"0"},{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","slot":"1","flameBody":true},{"id":"infiltrator","zh":"穿透","en":"Infiltrator","slot":"H","hidden":true}]},
    {"id":610,"slug":"axew","en":"Axew","showdownId":"axew","zh":"牙牙","types":["dragon"],"bst":320,"catchRate":0.45,"rarity":"rare","eggGroups":["monster","dragon"],"babyId":610,"evo":{"to":611,"level":38},"ability":{"id":"rivalry","zh":"斗争心","en":"Rivalry"},"genusZh":"牙宝可梦","genusEn":"Tusk Pokémon","heightM":0.6,"weightKg":18,"dexZh":"用嘴角两侧的利牙在树干刻痕标记领地并碾碎坚硬树果，哪怕在同伴切磋中折断了牙齿，不久后也会重新长出更加粗壮锋利的新牙。","dexEn":"Cracking hard berries and marking trees with its tusks, each time a tusk snaps off it regrows sturdier and sharper than before.","abilities":[{"id":"rivalry","zh":"斗争心","en":"Rivalry","slot":"0"},{"id":"mold_breaker","zh":"破格","en":"Mold Breaker","slot":"1"},{"id":"unnerve","zh":"紧张感","en":"Unnerve","slot":"H","hidden":true}]},
    {"id":611,"slug":"fraxure","en":"Fraxure","showdownId":"fraxure","zh":"斧牙龙","types":["dragon"],"bst":410,"catchRate":0.25,"rarity":"rare","eggGroups":["monster","dragon"],"babyId":610,"evo":{"to":612,"level":48},"ability":{"id":"rivalry","zh":"斗争心","en":"Rivalry"},"genusZh":"颚斧宝可梦","genusEn":"Axe Jaw Pokémon","heightM":1,"weightKg":36,"dexZh":"进化后的一双巨牙不会再重生，因此每次激战过后它都会跑去清澈河滩边，挑选温润的河卵石一丝不苟地将双牙打磨得吹毛断发。","dexEn":"Because its evolved tusks no longer regrow, it diligently hones and polishes their edges against smooth river stones after every fight.","abilities":[{"id":"rivalry","zh":"斗争心","en":"Rivalry","slot":"0"},{"id":"mold_breaker","zh":"破格","en":"Mold Breaker","slot":"1"},{"id":"unnerve","zh":"紧张感","en":"Unnerve","slot":"H","hidden":true}]},
    {"id":612,"slug":"haxorus","en":"Haxorus","showdownId":"haxorus","zh":"双斧战龙","types":["dragon"],"bst":540,"catchRate":0.12,"rarity":"epic","eggGroups":["monster","dragon"],"babyId":610,"ability":{"id":"rivalry","zh":"斗争心","en":"Rivalry"},"genusZh":"颚斧宝可梦","genusEn":"Axe Jaw Pokémon","heightM":1.8,"weightKg":105.5,"dexZh":"性情其实温和稳重，但一旦领地遭受侵犯便毫不留情，闪烁寒光的引以为傲战斧大牙横扫而过，纵使粗壮钢铁梁柱亦如枯枝般一刀两断。","dexEn":"Kind-natured until its turf is threatened, its prized battle-axe tusks cleave thick steel girders cleanly without chipping.","abilities":[{"id":"rivalry","zh":"斗争心","en":"Rivalry","slot":"0"},{"id":"mold_breaker","zh":"破格","en":"Mold Breaker","slot":"1"},{"id":"unnerve","zh":"紧张感","en":"Unnerve","slot":"H","hidden":true}]},
    {"id":624,"slug":"pawniard","en":"Pawniard","showdownId":"pawniard","zh":"驹刀小兵","types":["dark","steel"],"bst":340,"catchRate":0.55,"rarity":"common","eggGroups":["humanlike"],"babyId":624,"evo":{"to":625,"level":52},"ability":{"id":"defiant","zh":"不服输","en":"Defiant"},"genusZh":"利刃宝可梦","genusEn":"Sharp Blade Pokémon","heightM":0.5,"weightKg":10.2,"dexZh":"全身由锋利刀片拼接而成，无条件服从首领号令结阵冲锋，刀刃变钝时便会去河边寻找心仪的磨刀石精心打磨全身锋芒。","dexEn":"Clad entirely in keen blades, it charges fearlessly at its leader’s command and sharpens dull edges on favorite river stones.","abilities":[{"id":"defiant","zh":"不服输","en":"Defiant","slot":"0"},{"id":"inner_focus","zh":"精神力","en":"Inner Focus","slot":"1"},{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"H","hidden":true}]},
    {"id":625,"slug":"bisharp","en":"Bisharp","showdownId":"bisharp","zh":"劈斩司令","types":["dark","steel"],"bst":490,"catchRate":0.22,"rarity":"rare","eggGroups":["humanlike"],"babyId":624,"evo":{"to":983,"stone":"metal","level":58},"ability":{"id":"defiant","zh":"不服输","en":"Defiant"},"genusZh":"刀刃宝可梦","genusEn":"Sword Blade Pokémon","heightM":1.6,"weightKg":70,"dexZh":"率领成群驹刀小兵驰骋沙场的冷酷统帅，手下包围猎物封死退路后，便由它亲自上前挥落头顶赤红战刃给予一锤定音的决胜一击。","dexEn":"Commanding squads of Pawniard with icy composure, it lets its minions corner prey before stepping forward for the decisive cleave.","abilities":[{"id":"defiant","zh":"不服输","en":"Defiant","slot":"0"},{"id":"inner_focus","zh":"精神力","en":"Inner Focus","slot":"1"},{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"H","hidden":true}]},
    {"id":983,"slug":"kingambit","en":"Kingambit","showdownId":"kingambit","zh":"仆刀将军","types":["dark","steel"],"bst":550,"catchRate":0.11,"rarity":"epic","eggGroups":["humanlike"],"babyId":624,"ability":{"id":"defiant","zh":"不服输","en":"Defiant"},"genusZh":"大刀宝可梦","genusEn":"Big Blade Pokémon","heightM":2,"weightKg":120,"dexZh":"唯有在群雄争霸中立于顶点的劈斩司令方能晋升的大将，不擅复杂奇谋却凭无匹刚猛霸气正面碾压一切，倒下的同伴越多战意越盛。","dexEn":"Only the top Bisharp atop a vast army ascends to this shogun rank, overwhelming foes through sheer might rather than intricate ploys.","abilities":[{"id":"defiant","zh":"不服输","en":"Defiant","slot":"0"},{"id":"supreme_overlord","zh":"大将","en":"Supreme Overlord","slot":"1"},{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"H","hidden":true}]},
    {"id":633,"slug":"deino","en":"Deino","showdownId":"deino","zh":"单首龙","types":["dark","dragon"],"bst":300,"catchRate":0.36,"rarity":"rare","eggGroups":["dragon"],"babyId":633,"evo":{"to":634,"level":50},"ability":{"id":"hustle","zh":"活力","en":"Hustle"},"genusZh":"粗暴宝可梦","genusEn":"Irate Pokémon","heightM":0.8,"weightKg":17.3,"dexZh":"黑色刘海彻底遮蔽双眼而看不见四周，只能靠横冲直撞与张嘴乱咬来摸索世界，因此浑身上下总是布满莽撞留下的勋章伤痕。","dexEn":"Unable to see past its shaggy bangs, it learns its surroundings by tackling and biting everything that moves, collecting constant bruises.","abilities":[{"id":"hustle","zh":"活力","en":"Hustle","slot":"0"}]},
    {"id":634,"slug":"zweilous","en":"Zweilous","showdownId":"zweilous","zh":"双首暴龙","types":["dark","dragon"],"bst":420,"catchRate":0.22,"rarity":"epic","eggGroups":["dragon"],"babyId":633,"evo":{"to":635,"level":64},"ability":{"id":"hustle","zh":"活力","en":"Hustle"},"genusZh":"凶暴宝可梦","genusEn":"Hostile Pokémon","heightM":1.4,"weightKg":50,"dexZh":"长出的两个脑袋关系极差，为了争夺谁吃得更多而终日互相撕咬较劲，把整片领地的食物一扫而空后便会继续迁徙横行。","dexEn":"Its two heads bicker constantly and compete over every scrap of food, devouring everything in their territory before moving on.","abilities":[{"id":"hustle","zh":"活力","en":"Hustle","slot":"0"}]},
    {"id":635,"slug":"hydreigon","en":"Hydreigon","showdownId":"hydreigon","zh":"三首恶龙","types":["dark","dragon"],"bst":600,"catchRate":0.11,"rarity":"epic","eggGroups":["dragon"],"babyId":633,"ability":{"id":"levitate","zh":"漂浮","en":"Levitate"},"genusZh":"凶暴宝可梦","genusEn":"Brutal Pokémon","heightM":1.8,"weightKg":160,"dexZh":"六片漆黑魔翼载着它横扫长空，只有中央的主脑拥有真正思考意识，双臂上的两个副头纯粹遵从破坏本能咬碎视线内的一切动静。","dexEn":"Borne aloft on six dark wings, only its central head holds a true brain while the two arm-heads lunge relentlessly at any motion.","abilities":[{"id":"levitate","zh":"漂浮","en":"Levitate","slot":"0"}]},
    {"id":661,"slug":"fletchling","en":"Fletchling","showdownId":"fletchling","zh":"小箭雀","types":["normal","flying"],"bst":278,"catchRate":0.78,"rarity":"common","eggGroups":["flying"],"babyId":661,"evo":{"to":662,"level":17},"ability":{"id":"big_pecks","zh":"健壮胸肌","en":"Big Pecks"},"genusZh":"知更鸟宝可梦","genusEn":"Tiny Robin Pokémon","heightM":0.3,"weightKg":1.7,"dexZh":"婉转动听的鸣叫与亲近人类的温顺模样深受欢迎，然而一旦有闯入者侵犯领地，它瞬间便会眼神一凛发起毫不留情的凌厉突袭。","dexEn":"Beloved for its melodious chirps and friendly demeanor, it flips instantly into relentless aggression against territory trespassers.","abilities":[{"id":"big_pecks","zh":"健壮胸肌","en":"Big Pecks","slot":"0"},{"id":"gale_wings","zh":"疾风之翼","en":"Gale Wings","slot":"H","hidden":true}]},
    {"id":662,"slug":"fletchinder","en":"Fletchinder","showdownId":"fletchinder","zh":"火箭雀","types":["fire","flying"],"bst":382,"catchRate":0.42,"rarity":"uncommon","eggGroups":["flying"],"babyId":661,"evo":{"to":663,"level":35},"ability":{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","flameBody":true},"genusZh":"火花宝可梦","genusEn":"Ember Pokémon","heightM":0.7,"weightKg":16,"dexZh":"腹中炎袋烧得越炽热，飞行爆发速度就越惊人，擅长把火星吐进草丛惊出藏匿的虫系猎物，待其飞窜而出时一举俯冲捕获。","dexEn":"As its internal flame sac heats up, its flight speed skyrockets; it flings embers into tall grass to flush out startled prey.","abilities":[{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","slot":"0","flameBody":true},{"id":"gale_wings","zh":"疾风之翼","en":"Gale Wings","slot":"H","hidden":true}]},
    {"id":663,"slug":"talonflame","en":"Talonflame","showdownId":"talonflame","zh":"烈箭鹰","types":["fire","flying"],"bst":499,"catchRate":0.18,"rarity":"rare","eggGroups":["flying"],"babyId":661,"ability":{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","flameBody":true},"genusZh":"烈火宝可梦","genusEn":"Scorching Pokémon","heightM":1.2,"weightKg":24.5,"dexZh":"激战正酣时羽翼缝隙会喷涌出绚烂火花，从高空收翼俯冲的时速高达五百公里，防火羽毛在以前甚至被消防队员选作护具材料。","dexEn":"Showering embers from between its fireproof feathers in heated battle, it dives on quarry at over 310 mph for a talon strike.","abilities":[{"id":"flame_body","zh":"火焰之躯","en":"Flame Body","slot":"0","flameBody":true},{"id":"gale_wings","zh":"疾风之翼","en":"Gale Wings","slot":"H","hidden":true}]},
    {"id":679,"slug":"honedge","en":"Honedge","showdownId":"honedge","zh":"独剑鞘","types":["steel","ghost"],"bst":325,"catchRate":0.5,"rarity":"uncommon","eggGroups":["mineral"],"babyId":679,"evo":{"to":680,"level":35},"ability":{"id":"no_guard","zh":"无防守","en":"No Guard"},"genusZh":"刀剑宝可梦","genusEn":"Sword Pokémon","heightM":0.8,"weightKg":2,"dexZh":"相传由古代名剑寄宿幽冥魂魄化生而成，剑柄上的蓝色布带宛如柔韧手臂，若有不知情者贸然握住剑柄便会被它缠住手腕吸走精气。","dexEn":"Born when an ancient spirit inhabited a blade; anyone reckless enough to grasp its hilt finds its blue cloth wrapping their arm.","abilities":[{"id":"no_guard","zh":"无防守","en":"No Guard","slot":"0"}]},
    {"id":680,"slug":"doublade","en":"Doublade","showdownId":"doublade","zh":"双剑鞘","types":["steel","ghost"],"bst":448,"catchRate":0.28,"rarity":"rare","eggGroups":["mineral"],"babyId":679,"evo":{"to":681,"stone":"metal","level":46},"ability":{"id":"no_guard","zh":"无防守","en":"No Guard"},"genusZh":"刀剑宝可梦","genusEn":"Sword Pokémon","heightM":0.8,"weightKg":4.5,"dexZh":"进化分裂成一双浮空魔剑，通过心灵感应达成呼吸般默契的攻防一体连携，此攻彼守的繁复剑舞连最精湛的剑豪也难以招架。","dexEn":"Split into twin blades communicating via telepathy, their intricate offense-and-defense sword dance overwhelms even master fencers.","abilities":[{"id":"no_guard","zh":"无防守","en":"No Guard","slot":"0"}]},
    {"id":681,"slug":"aegislash","en":"Aegislash","showdownId":"aegislash","zh":"坚盾剑怪","types":["steel","ghost"],"bst":500,"catchRate":0.14,"rarity":"epic","eggGroups":["mineral"],"babyId":679,"ability":{"id":"stance_change","zh":"战斗切换","en":"Stance Change"},"genusZh":"王剑宝可梦","genusEn":"Royal Sword Pokémon","heightM":1.7,"weightKg":53,"dexZh":"历代辅佐伟大王者开疆拓土的王家圣剑，能在铜墙铁壁的盾牌形态与斩裂万物的刀剑形态间自如切换，具备识破王者器量的灵性。","dexEn":"Attending generations of kings, it shifts seamlessly between an impenetrable shield stance and an all-cleaving blade stance.","abilities":[{"id":"stance_change","zh":"战斗切换","en":"Stance Change","slot":"0"}]},
    {"id":704,"slug":"goomy","en":"Goomy","showdownId":"goomy","zh":"黏黏宝","types":["dragon"],"bst":300,"catchRate":0.38,"rarity":"rare","eggGroups":["dragon"],"babyId":704,"evo":{"to":705,"level":40},"ability":{"id":"sap_sipper","zh":"食草","en":"Sap Sipper"},"genusZh":"软体动物宝可梦","genusEn":"Soft Tissue Pokémon","heightM":0.3,"weightKg":2.8,"dexZh":"被称为最弱小的龙属性宝可梦，身体九成以上由水分构成，必须待在阴凉湿润的树荫下防止身体风干，靠滑腻黏液滑脱敌人攻击。","dexEn":"Known as the frailest Dragon-type, its 90%-water body must stay in damp shade so its protective slime coat never dries out.","abilities":[{"id":"sap_sipper","zh":"食草","en":"Sap Sipper","slot":"0"},{"id":"hydration","zh":"湿润之躯","en":"Hydration","slot":"1"},{"id":"gooey","zh":"黏滑","en":"Gooey","slot":"H","hidden":true}]},
    {"id":705,"slug":"sliggoo","en":"Sliggoo","showdownId":"sliggoo","zh":"黏美儿","types":["dragon"],"bst":452,"catchRate":0.22,"rarity":"epic","eggGroups":["dragon"],"babyId":704,"evo":{"to":706,"level":50},"ability":{"id":"sap_sipper","zh":"食草","en":"Sap Sipper"},"genusZh":"软体动物宝可梦","genusEn":"Soft Tissue Pokémon","heightM":0.8,"weightKg":17.5,"dexZh":"退化的双眼看不见东西，全靠四根高灵敏触角探测声响与气味，全身覆盖的强效黏液能溶解任何触碰之物，背上的涡卷里收纳着内脏。","dexEn":"Blind eyes leave its four radar-like horns to sense sound and scent, while potent mucus dissolves threats on contact.","abilities":[{"id":"sap_sipper","zh":"食草","en":"Sap Sipper","slot":"0"},{"id":"hydration","zh":"湿润之躯","en":"Hydration","slot":"1"},{"id":"gooey","zh":"黏滑","en":"Gooey","slot":"H","hidden":true}]},
    {"id":706,"slug":"goodra","en":"Goodra","showdownId":"goodra","zh":"黏美龙","types":["dragon"],"bst":600,"catchRate":0.11,"rarity":"epic","eggGroups":["dragon"],"babyId":704,"ability":{"id":"sap_sipper","zh":"食草","en":"Sap Sipper"},"genusZh":"龙宝可梦","genusEn":"Dragon Pokémon","heightM":2,"weightKg":150.5,"dexZh":"极度亲人温柔的准神龙族，一见到最喜欢的训练家就会开心地扑上去紧紧拥抱，把对方弄得满身黏液，伸缩粗角一击威力堪比百名拳手。","dexEn":"Affectionate and gentle, it hugs its beloved Trainer in joyous slime-covered embraces yet packs pro-boxer power in its extendable horns.","abilities":[{"id":"sap_sipper","zh":"食草","en":"Sap Sipper","slot":"0"},{"id":"hydration","zh":"湿润之躯","en":"Hydration","slot":"1"},{"id":"gooey","zh":"黏滑","en":"Gooey","slot":"H","hidden":true}]},
    {"id":722,"slug":"rowlet","en":"Rowlet","showdownId":"rowlet","zh":"木木枭","types":["grass","flying"],"bst":320,"catchRate":0.45,"rarity":"uncommon","eggGroups":["flying"],"babyId":722,"evo":{"to":723,"level":17},"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"草羽宝可梦","genusEn":"Grass Quill Pokémon","heightM":0.3,"weightKg":1.5,"dexZh":"白天沐浴阳光积蓄充沛体力，入夜后不发出一丝振翅声悄然滑翔夜空，脖子能灵活旋转一百八十度向后方训练家投来呆萌目光。","dexEn":"Storing energy via photosynthesis by day, it glides without a whisper at night and rotates its head 180 degrees to await orders.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"long_reach","zh":"远隔","en":"Long Reach","slot":"H","hidden":true}]},
    {"id":723,"slug":"dartrix","en":"Dartrix","showdownId":"dartrix","zh":"投掷枭","types":["grass","flying"],"bst":420,"catchRate":0.25,"rarity":"rare","eggGroups":["flying"],"babyId":722,"evo":{"to":724,"level":34},"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"刃羽宝可梦","genusEn":"Blade Quill Pokémon","heightM":0.7,"weightKg":16,"dexZh":"有点臭美又极其爱惜仪容，稍有空闲就会梳理优雅刘海，一旦羽毛弄脏就会斗志大减，投掷锋利刃羽如飞刀般精准穿刺敌阵要害。","dexEn":"Fastidiously vain about grooming its leafy bangs, it hurls razor-sharp blade quills that curve midair to strike vital spots.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"long_reach","zh":"远隔","en":"Long Reach","slot":"H","hidden":true}]},
    {"id":724,"slug":"decidueye","en":"Decidueye","showdownId":"decidueye","zh":"狙射树枭","types":["grass","ghost"],"bst":530,"catchRate":0.14,"rarity":"epic","eggGroups":["flying"],"babyId":722,"ability":{"id":"overgrow","zh":"茂盛","en":"Overgrow"},"genusZh":"箭羽宝可梦","genusEn":"Arrow Quill Pokémon","heightM":1.6,"weightKg":36.6,"dexZh":"沉着冷峻的丛林神射手，从拔出翼上箭羽到拉藤射穿百米外的小石子仅需零点一秒，甚至能用羽箭将对手的影子死死钉在地面。","dexEn":"Nocking and firing an arrow quill in a tenth of a second, this coolheaded archer pierces targets a hundred yards away—even pinning shadows.","abilities":[{"id":"overgrow","zh":"茂盛","en":"Overgrow","slot":"0"},{"id":"long_reach","zh":"远隔","en":"Long Reach","slot":"H","hidden":true}]},
    {"id":744,"slug":"rockruff","en":"Rockruff","showdownId":"rockruff","zh":"岩狗狗","types":["rock"],"bst":280,"catchRate":0.65,"rarity":"common","eggGroups":["field"],"babyId":744,"evo":{"to":745,"level":25},"ability":{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye"},"genusZh":"小狗宝可梦","genusEn":"Puppy Pokémon","heightM":0.5,"weightKg":9.2,"dexZh":"从小与训练家非常亲昵，喜欢用脖子上的一圈岩石蹭人表达喜爱——虽然蹭起来有点疼；临近进化前会在夜晚对着明月独自远吠。","dexEn":"Affectionate and loyal, it greets its Trainer by rubbing the sharp rocks around its collar against them—a sweet if painful gesture!","abilities":[{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye","slot":"0"},{"id":"vital_spirit","zh":"干劲","en":"Vital Spirit","slot":"1"},{"id":"steadfast","zh":"不屈之心","en":"Steadfast","slot":"H","hidden":true}]},
    {"id":745,"slug":"lycanroc","en":"Lycanroc","showdownId":"lycanroc","zh":"鬃岩狼人","types":["rock"],"bst":487,"catchRate":0.22,"rarity":"rare","eggGroups":["field"],"babyId":744,"ability":{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye"},"genusZh":"狼宝可梦","genusEn":"Wolf Pokémon","heightM":0.8,"weightKg":25,"dexZh":"从幼年便悉心培育的话会成为永不背叛的忠实伙伴，疾驰于险峻山岩间的速度令猎物眼花缭乱，脖颈处尖锐如刀的鬃岩一掠致命。","dexEn":"Raised kindly from youth, it becomes an unshakably loyal partner that darts across crags faster than the eye can follow.","abilities":[{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye","slot":"0"},{"id":"sand_rush","zh":"拨沙","en":"Sand Rush","slot":"1"},{"id":"steadfast","zh":"不屈之心","en":"Steadfast","slot":"H","hidden":true}]},
    {"id":821,"slug":"rookidee","en":"Rookidee","showdownId":"rookidee","zh":"稚山雀","types":["flying"],"bst":245,"catchRate":0.78,"rarity":"common","eggGroups":["flying"],"babyId":821,"evo":{"to":822,"level":18},"ability":{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye"},"genusZh":"小鸟宝可梦","genusEn":"Tiny Bird Pokémon","heightM":0.2,"weightKg":1.8,"dexZh":"娇小身躯里跳动着天不怕地不怕的勇敢心脏，不管对手体型多么庞大都会果断飞扑挑战，就算落败也会在一次次苦战中锤炼变强。","dexEn":"Brave to a fault regardless of its tiny frame, it challenges gargantuan opponents head-on and grows sturdier from every setback.","abilities":[{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye","slot":"0"},{"id":"unnerve","zh":"紧张感","en":"Unnerve","slot":"1"},{"id":"big_pecks","zh":"健壮胸肌","en":"Big Pecks","slot":"H","hidden":true}]},
    {"id":822,"slug":"corvisquire","en":"Corvisquire","showdownId":"corvisquire","zh":"蓝鸦","types":["flying"],"bst":365,"catchRate":0.42,"rarity":"uncommon","eggGroups":["flying"],"babyId":821,"evo":{"to":823,"level":38},"ability":{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye"},"genusZh":"乌鸦宝可梦","genusEn":"Raven Pokémon","heightM":0.8,"weightKg":16,"dexZh":"历经无数实战学会了准确衡量敌我实力，头脑极其聪明，甚至懂得熟练抓起石子投掷或用绳索缠住猎物等巧妙运用工具的战术。","dexEn":"Clever enough to wield tools in combat, it pelts foes from aloft with pebbles or entangles larger opponents using vines and ropes.","abilities":[{"id":"keen_eye","zh":"锐利目光","en":"Keen Eye","slot":"0"},{"id":"unnerve","zh":"紧张感","en":"Unnerve","slot":"1"},{"id":"big_pecks","zh":"健壮胸肌","en":"Big Pecks","slot":"H","hidden":true}]},
    {"id":823,"slug":"corviknight","en":"Corviknight","showdownId":"corviknight","zh":"钢铠鸦","types":["flying","steel"],"bst":495,"catchRate":0.16,"rarity":"epic","eggGroups":["flying"],"babyId":821,"ability":{"id":"pressure","zh":"压迫感","en":"Pressure"},"genusZh":"乌鸦宝可梦","genusEn":"Raven Pokémon","heightM":2.2,"weightKg":75,"dexZh":"漆黑钢甲闪耀寒光的伽勒尔苍穹霸主，振翅翱翔时令群鸟敬畏退避，凭借卓绝智慧与强悍体魄常年担当穿梭城镇的空中计程车重任。","dexEn":"Reigning unchallenged across Galar’s skies in gleaming black steel armor, its intellect and stamina make it an iconic flying taxi.","abilities":[{"id":"pressure","zh":"压迫感","en":"Pressure","slot":"0"},{"id":"unnerve","zh":"紧张感","en":"Unnerve","slot":"1"},{"id":"mirror_armor","zh":"镜甲","en":"Mirror Armor","slot":"H","hidden":true}]},
    {"id":957,"slug":"tinkatink","en":"Tinkatink","showdownId":"tinkatink","zh":"小锻匠","types":["fairy","steel"],"bst":297,"catchRate":0.65,"rarity":"common","eggGroups":["fairy"],"babyId":957,"evo":{"to":958,"level":24},"ability":{"id":"mold_breaker","zh":"破格","en":"Mold Breaker"},"genusZh":"打铁宝可梦","genusEn":"Metalsmith Pokémon","heightM":0.4,"weightKg":8.9,"dexZh":"挥舞手工敲打的铁屑小锤防身，却常被爱吃金属的宝可梦抢走锤子而委屈大哭，擦干眼泪后仍会不屈不挠地继续锻造更坚固的新锤。","dexEn":"Swinging its handmade iron rattle-hammer, it often gets its metal stolen by hungry Pokémon yet tirelessly forges a stronger one.","abilities":[{"id":"mold_breaker","zh":"破格","en":"Mold Breaker","slot":"0"},{"id":"own_tempo","zh":"我行我素","en":"Own Tempo","slot":"1"},{"id":"pickpocket","zh":"顺手牵羊","en":"Pickpocket","slot":"H","hidden":true}]},
    {"id":958,"slug":"tinkatuff","en":"Tinkatuff","showdownId":"tinkatuff","zh":"巧锻匠","types":["fairy","steel"],"bst":380,"catchRate":0.34,"rarity":"uncommon","eggGroups":["fairy"],"babyId":957,"evo":{"to":959,"level":38},"ability":{"id":"mold_breaker","zh":"破格","en":"Mold Breaker"},"genusZh":"锤子宝可梦","genusEn":"Hammer Pokémon","heightM":0.7,"weightKg":59.1,"dexZh":"栖息在废铁成山的栖息地里彼此敲击铁锤测试硬度，为了搜集上乘钢材，甚至会结队突袭劈斩司令的族群来夺取锋利刀片融入锤身。","dexEn":"Testing its hammer’s strength by clashing metal with peers, it raids Bisharp packs to salvage steel blades for its growing weapon.","abilities":[{"id":"mold_breaker","zh":"破格","en":"Mold Breaker","slot":"0"},{"id":"own_tempo","zh":"我行我素","en":"Own Tempo","slot":"1"},{"id":"pickpocket","zh":"顺手牵羊","en":"Pickpocket","slot":"H","hidden":true}]},
    {"id":959,"slug":"tinkaton","en":"Tinkaton","showdownId":"tinkaton","zh":"巨锻匠","types":["fairy","steel"],"bst":506,"catchRate":0.14,"rarity":"epic","eggGroups":["fairy"],"babyId":957,"ability":{"id":"mold_breaker","zh":"破格","en":"Mold Breaker"},"genusZh":"锤子宝可梦","genusEn":"Hammer Pokémon","heightM":0.7,"weightKg":112.8,"dexZh":"娇小机灵却轻松抡起百公斤重的百炼巨锤，性情豪迈大胆，最爱一锤将巨岩像打高尔夫般轰上云霄，狙击正在空中飞行的钢铠鸦。","dexEn":"Effortlessly swinging a 220-pound scrap-forged hammer with glee, this bold fairy bats boulders skyward to snipe flying Corviknight.","abilities":[{"id":"mold_breaker","zh":"破格","en":"Mold Breaker","slot":"0"},{"id":"own_tempo","zh":"我行我素","en":"Own Tempo","slot":"1"},{"id":"pickpocket","zh":"顺手牵羊","en":"Pickpocket","slot":"H","hidden":true}]},
    {"id":996,"slug":"frigibax","en":"Frigibax","showdownId":"frigibax","zh":"凉脊龙","types":["dragon","ice"],"bst":320,"catchRate":0.36,"rarity":"rare","eggGroups":["dragon","mineral"],"babyId":996,"evo":{"to":997,"level":35},"ability":{"id":"thermal_exchange","zh":"热交换","en":"Thermal Exchange"},"genusZh":"冰鳍宝可梦","genusEn":"Ice Fin Pokémon","heightM":0.5,"weightKg":17,"dexZh":"背脊上的冰鳍能够高效吸收热能并逆向转化为极寒冰气，承受的温度越高囤积的冰冻力量就越充沛，栖息在寒冷洞窟中磨砺自我。","dexEn":"Its dorsal fin absorbs surrounding heat and converts it straight into icy energy—the hotter the fire it endures, the stronger it grows.","abilities":[{"id":"thermal_exchange","zh":"热交换","en":"Thermal Exchange","slot":"0"},{"id":"ice_body","zh":"冰冻之躯","en":"Ice Body","slot":"H","hidden":true}]},
    {"id":997,"slug":"arctibax","en":"Arctibax","showdownId":"arctibax","zh":"冻脊龙","types":["dragon","ice"],"bst":423,"catchRate":0.22,"rarity":"epic","eggGroups":["dragon","mineral"],"babyId":996,"evo":{"to":998,"level":54},"ability":{"id":"thermal_exchange","zh":"热交换","en":"Thermal Exchange"},"genusZh":"冰鳍宝可梦","genusEn":"Ice Fin Pokémon","heightM":0.8,"weightKg":30,"dexZh":"冻结周身空气将背鳍化作锋利冰刃，腾空后翻借强健后腿之威倒劈而下，连万年冰川也能一剑斩开。","dexEn":"Freezing the air around its dorsal fin into a razor ice blade, it flips midair with powerful hind legs to cleave foes downward.","abilities":[{"id":"thermal_exchange","zh":"热交换","en":"Thermal Exchange","slot":"0"},{"id":"ice_body","zh":"冰冻之躯","en":"Ice Body","slot":"H","hidden":true}]},
    {"id":998,"slug":"baxcalibur","en":"Baxcalibur","showdownId":"baxcalibur","zh":"戟脊龙","types":["dragon","ice"],"bst":600,"catchRate":0.11,"rarity":"epic","eggGroups":["dragon","mineral"],"babyId":996,"ability":{"id":"thermal_exchange","zh":"热交换","en":"Thermal Exchange"},"genusZh":"冰龙宝可梦","genusEn":"Ice Dragon Pokémon","heightM":2.1,"weightKg":210,"dexZh":"口吐瞬间冰封炽热岩浆的极寒冻气，倒立喷射冷气借反冲之势化作巨剑突进，背上擎天巨戟般的冰刃一击便可将山岩彻底劈碎。","dexEn":"Spewing cryogenic air cold enough to flash-freeze molten lava, it rockets upside-down to cleave anything in half with its colossal dorsal glaive.","abilities":[{"id":"thermal_exchange","zh":"热交换","en":"Thermal Exchange","slot":"0"},{"id":"ice_body","zh":"冰冻之躯","en":"Ice Body","slot":"H","hidden":true}]},
    {"id":1005,"slug":"roaring-moon","en":"Roaring Moon","showdownId":"roaringmoon","zh":"轰鸣月","types":["dragon","dark"],"bst":590,"catchRate":0.08,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":1005,"genderRate":"genderless","ability":{"id":"protosynthesis","zh":"古代活性","en":"Protosynthesis"},"genusZh":"悖谬宝可梦","genusEn":"Paradox Pokémon","heightM":2,"weightKg":380,"dexZh":"与古老探险记中记载的远古神秘生物如出一辙的悖谬霸主，展开弦月般的赤红狂翼席卷天际，散落羽毛伴随着震天怒吼撕裂大地。","dexEn":"Resembling an ancient winged beast chronicled in expedition journals, it scatters feathers while roaring across the skies in primal fury.","abilities":[{"id":"protosynthesis","zh":"古代活性","en":"Protosynthesis","slot":"0"}]},
    {"id":1006,"slug":"iron-valiant","en":"Iron Valiant","showdownId":"ironvaliant","zh":"铁武者","types":["fairy","fighting"],"bst":590,"catchRate":0.08,"rarity":"legendary","eggGroups":["undiscovered"],"babyId":1006,"genderRate":"genderless","ability":{"id":"quark_drive","zh":"夸克充能","en":"Quark Drive"},"genusZh":"悖谬宝可梦","genusEn":"Paradox Pokémon","heightM":1.4,"weightKg":35,"dexZh":"兼具沙奈朵与艾路雷朵双重特征的未来机械骑士，据传是疯狂科学家造就的最强超能战斗兵器，合拢光刃化作双头长戟无情斩敌。","dexEn":"Sharing traits of both Gardevoir and Gallade, this gleaming futuristic warrior links its twin energy blades into a ruthless double-glaive.","abilities":[{"id":"quark_drive","zh":"夸克充能","en":"Quark Drive","slot":"0"}]},
  ].map((s) => {
    const enName = s.en || s.slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    const aniSlug = s.showdownId || s.slug.replace(/-/g, '');
    const arr = BASE_STATS_RAW[s.id] || [60, 60, 60, 60, 60, 60];
    return {
      ...s,
      en: enName,
      baseStats: { hp: arr[0], atk: arr[1], def: arr[2], spa: arr[3], spd: arr[4], spe: arr[5] },
      genderRate: s.genderRate || 'both',
      art: artUrl(s.id, false),
      artShiny: artUrl(s.id, true),
      gif: gifUrl(s.id, false),
      gifShiny: gifUrl(s.id, true),
      backGif: backGifUrl(s.id, false),
      backGifShiny: backGifUrl(s.id, true),
      showdownGif: `https://play.pokemonshowdown.com/sprites/ani/${aniSlug}.gif`,
      showdownGifShiny: `https://play.pokemonshowdown.com/sprites/ani-shiny/${aniSlug}.gif`,
      showdownBackGif: `https://play.pokemonshowdown.com/sprites/ani-back/${aniSlug}.gif`,
      showdownBackGifShiny: `https://play.pokemonshowdown.com/sprites/ani-back-shiny/${aniSlug}.gif`,
      cdnGif: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown/${s.id}.gif`,
      cdnGifShiny: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown/shiny/${s.id}.gif`,
      cdnBackGif: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown/back/${s.id}.gif`,
      cdnBackGifShiny: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown/back/shiny/${s.id}.gif`,
      cdnArt: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${s.id}.png`,
      cdnArtShiny: `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/shiny/${s.id}.png`,
      ghGif: `${GH_SPRITE_ROOT}/other/showdown/${s.id}.gif`,
      ghGifShiny: `${GH_SPRITE_ROOT}/other/showdown/shiny/${s.id}.gif`,
      ghBackGif: `${GH_SPRITE_ROOT}/other/showdown/back/${s.id}.gif`,
      ghBackGifShiny: `${GH_SPRITE_ROOT}/other/showdown/back/shiny/${s.id}.gif`,
      ghArt: `${GH_SPRITE_ROOT}/other/official-artwork/${s.id}.png`,
      ghArtShiny: `${GH_SPRITE_ROOT}/other/official-artwork/shiny/${s.id}.png`,
      pixelPng: `${SPRITE_ROOT}/${s.id}.png`,
      pixelPngShiny: `${SPRITE_ROOT}/shiny/${s.id}.png`,
    };
  });

  const SPECIES_BY_ID = new Map(SPECIES_LIST.map((s) => [s.id, s]));

  // 4 Exploration Zones (each with 42–44 thematic wild species!)
  const ZONES = [
    {
      "id": "viridian_forest",
      "zh": "常磐森林",
      "en": "Viridian Forest",
      "icon": "🌿",
      "desc": "繁茂温和的起始森林：各世代御三家、皮卡丘、伊布、绿毛虫、波克比与梦幻隐藏其中！",
      "descEn": "Lush starter woods teeming with Starters, Pikachu, Eevee, Togepi, Ralts, Scyther & elusive Mew!",
      "minLv": 5,
      "maxLv": 15,
      "expMult": 1,
      "coinMult": 1,
      "pool": [
        {
          "id": 25,
          "w": 19
        },
        {
          "id": 133,
          "w": 19
        },
        {
          "id": 280,
          "w": 17
        },
        {
          "id": 183,
          "w": 16
        },
        {
          "id": 10,
          "w": 19
        },
        {
          "id": 11,
          "w": 10
        },
        {
          "id": 12,
          "w": 5
        },
        {
          "id": 16,
          "w": 19
        },
        {
          "id": 17,
          "w": 7
        },
        {
          "id": 43,
          "w": 17
        },
        {
          "id": 58,
          "w": 13
        },
        {
          "id": 60,
          "w": 16
        },
        {
          "id": 63,
          "w": 12
        },
        {
          "id": 66,
          "w": 14
        },
        {
          "id": 37,
          "w": 12
        },
        {
          "id": 123,
          "w": 8
        },
        {
          "id": 1,
          "w": 2
        },
        {
          "id": 4,
          "w": 2
        },
        {
          "id": 7,
          "w": 2
        },
        {
          "id": 152,
          "w": 2
        },
        {
          "id": 155,
          "w": 2
        },
        {
          "id": 158,
          "w": 2
        },
        {
          "id": 172,
          "w": 14
        },
        {
          "id": 175,
          "w": 10
        },
        {
          "id": 179,
          "w": 16
        },
        {
          "id": 194,
          "w": 16
        },
        {
          "id": 198,
          "w": 10
        },
        {
          "id": 214,
          "w": 3
        },
        {
          "id": 252,
          "w": 2
        },
        {
          "id": 285,
          "w": 14
        },
        {
          "id": 287,
          "w": 13
        },
        {
          "id": 333,
          "w": 14
        },
        {
          "id": 387,
          "w": 2
        },
        {
          "id": 390,
          "w": 2
        },
        {
          "id": 393,
          "w": 2
        },
        {
          "id": 396,
          "w": 17
        },
        {
          "id": 403,
          "w": 16
        },
        {
          "id": 406,
          "w": 14
        },
        {
          "id": 661,
          "w": 17
        },
        {
          "id": 722,
          "w": 2
        },
        {
          "id": 821,
          "w": 17
        },
        {
          "id": 957,
          "w": 12
        },
        {
          "id": 132,
          "w": 2.5
        },
        {
          "id": 151,
          "w": 0.25
        }
      ]
    },
    {
      "id": "cerulean_cave",
      "zh": "华蓝水洞",
      "en": "Cerulean Cave",
      "icon": "🌊",
      "desc": "幽深晶莹的水脉与灵异洞窟：拉普拉斯、丑丑鱼、迷你龙、烛光灵、急冻鸟、洛奇亚、盖欧卡与超梦栖息于此！",
      "descEn": "Mystic subterranean waters & phantoms: Lapras, Feebas, Dratini, Litwick, Articuno, Lugia, Kyogre & Mewtwo!",
      "minLv": 12,
      "maxLv": 26,
      "expMult": 1.5,
      "coinMult": 1.4,
      "pool": [
        {
          "id": 129,
          "w": 19
        },
        {
          "id": 656,
          "w": 2
        },
        {
          "id": 258,
          "w": 2
        },
        {
          "id": 92,
          "w": 18
        },
        {
          "id": 93,
          "w": 9
        },
        {
          "id": 183,
          "w": 12
        },
        {
          "id": 184,
          "w": 6
        },
        {
          "id": 147,
          "w": 2.2
        },
        {
          "id": 778,
          "w": 4
        },
        {
          "id": 132,
          "w": 3.5
        },
        {
          "id": 61,
          "w": 12
        },
        {
          "id": 64,
          "w": 4
        },
        {
          "id": 79,
          "w": 17
        },
        {
          "id": 80,
          "w": 2.5
        },
        {
          "id": 90,
          "w": 16
        },
        {
          "id": 91,
          "w": 2
        },
        {
          "id": 113,
          "w": 3
        },
        {
          "id": 116,
          "w": 16
        },
        {
          "id": 117,
          "w": 7
        },
        {
          "id": 120,
          "w": 16
        },
        {
          "id": 121,
          "w": 2
        },
        {
          "id": 131,
          "w": 1.9
        },
        {
          "id": 134,
          "w": 2
        },
        {
          "id": 159,
          "w": 1
        },
        {
          "id": 195,
          "w": 10
        },
        {
          "id": 200,
          "w": 13
        },
        {
          "id": 215,
          "w": 12
        },
        {
          "id": 220,
          "w": 14
        },
        {
          "id": 349,
          "w": 12
        },
        {
          "id": 350,
          "w": 1
        },
        {
          "id": 361,
          "w": 14
        },
        {
          "id": 478,
          "w": 2
        },
        {
          "id": 394,
          "w": 1
        },
        {
          "id": 479,
          "w": 4
        },
        {
          "id": 570,
          "w": 12
        },
        {
          "id": 607,
          "w": 14
        },
        {
          "id": 657,
          "w": 1
        },
        {
          "id": 704,
          "w": 2.2
        },
        {
          "id": 144,
          "w": 0.3
        },
        {
          "id": 249,
          "w": 0.15
        },
        {
          "id": 382,
          "w": 0.15
        },
        {
          "id": 150,
          "w": 0.3
        }
      ]
    },
    {
      "id": "victory_road",
      "zh": "冠军之路",
      "en": "Victory Road",
      "icon": "⛰️",
      "desc": "险峻熔岩山脉与准神试炼场：圆陆鲨、幼基拉斯、铁哑铃、宝贝龙、大岩蛇、燃烧虫与三圣鸟凤王固拉多！",
      "descEn": "Rugged gauntlet of pseudos & titans: Gible, Larvitar, Beldum, Bagon, Onix, Larvesta, Zapdos, Ho-Oh & Groudon!",
      "minLv": 18,
      "maxLv": 34,
      "expMult": 2,
      "coinMult": 1.8,
      "pool": [
        {
          "id": 443,
          "w": 3.4
        },
        {
          "id": 246,
          "w": 3.4
        },
        {
          "id": 374,
          "w": 3.1
        },
        {
          "id": 371,
          "w": 3.1
        },
        {
          "id": 447,
          "w": 14
        },
        {
          "id": 636,
          "w": 5.5
        },
        {
          "id": 255,
          "w": 2
        },
        {
          "id": 446,
          "w": 10
        },
        {
          "id": 132,
          "w": 3
        },
        {
          "id": 59,
          "w": 1.6
        },
        {
          "id": 67,
          "w": 13
        },
        {
          "id": 74,
          "w": 14
        },
        {
          "id": 75,
          "w": 10
        },
        {
          "id": 77,
          "w": 12
        },
        {
          "id": 78,
          "w": 2.5
        },
        {
          "id": 81,
          "w": 13
        },
        {
          "id": 82,
          "w": 8
        },
        {
          "id": 95,
          "w": 13
        },
        {
          "id": 208,
          "w": 1.3
        },
        {
          "id": 104,
          "w": 12
        },
        {
          "id": 105,
          "w": 3
        },
        {
          "id": 109,
          "w": 11
        },
        {
          "id": 111,
          "w": 13
        },
        {
          "id": 112,
          "w": 7
        },
        {
          "id": 125,
          "w": 9
        },
        {
          "id": 126,
          "w": 9
        },
        {
          "id": 142,
          "w": 1.9
        },
        {
          "id": 207,
          "w": 12
        },
        {
          "id": 228,
          "w": 12
        },
        {
          "id": 229,
          "w": 3
        },
        {
          "id": 286,
          "w": 3.5
        },
        {
          "id": 304,
          "w": 13
        },
        {
          "id": 305,
          "w": 8
        },
        {
          "id": 328,
          "w": 12
        },
        {
          "id": 359,
          "w": 4
        },
        {
          "id": 529,
          "w": 13
        },
        {
          "id": 610,
          "w": 5
        },
        {
          "id": 624,
          "w": 12
        },
        {
          "id": 744,
          "w": 13
        },
        {
          "id": 745,
          "w": 3
        },
        {
          "id": 145,
          "w": 0.3
        },
        {
          "id": 146,
          "w": 0.3
        },
        {
          "id": 250,
          "w": 0.15
        },
        {
          "id": 383,
          "w": 0.15
        }
      ]
    },
    {
      "id": "paldea_crater",
      "zh": "第零区巨坑",
      "en": "Area Zero Crater",
      "icon": "✨",
      "desc": "时空交错的秘境深渊：多龙梅西亚、凉脊龙、单首龙、独剑鞘、轰鸣月、铁武者与时空神兽烈空坐！",
      "descEn": "Spacetime abyss: Dreepy, Frigibax, Deino, Honedge, Roaring Moon, Iron Valiant, Sinnoh Gods & Rayquaza!",
      "minLv": 24,
      "maxLv": 42,
      "expMult": 2.8,
      "coinMult": 2.4,
      "pool": [
        {
          "id": 885,
          "w": 2.7
        },
        {
          "id": 886,
          "w": 1
        },
        {
          "id": 444,
          "w": 1.3
        },
        {
          "id": 148,
          "w": 1.3
        },
        {
          "id": 247,
          "w": 1.3
        },
        {
          "id": 375,
          "w": 1.3
        },
        {
          "id": 372,
          "w": 1.3
        },
        {
          "id": 636,
          "w": 5
        },
        {
          "id": 778,
          "w": 5
        },
        {
          "id": 132,
          "w": 5
        },
        {
          "id": 93,
          "w": 13
        },
        {
          "id": 137,
          "w": 4.5
        },
        {
          "id": 233,
          "w": 2.5
        },
        {
          "id": 176,
          "w": 3.5
        },
        {
          "id": 212,
          "w": 1.6
        },
        {
          "id": 221,
          "w": 13
        },
        {
          "id": 281,
          "w": 15
        },
        {
          "id": 315,
          "w": 13
        },
        {
          "id": 329,
          "w": 13
        },
        {
          "id": 334,
          "w": 3
        },
        {
          "id": 448,
          "w": 1.6
        },
        {
          "id": 530,
          "w": 3
        },
        {
          "id": 571,
          "w": 1.9
        },
        {
          "id": 608,
          "w": 13
        },
        {
          "id": 611,
          "w": 4
        },
        {
          "id": 625,
          "w": 3
        },
        {
          "id": 633,
          "w": 2
        },
        {
          "id": 634,
          "w": 0.8
        },
        {
          "id": 679,
          "w": 19
        },
        {
          "id": 680,
          "w": 3
        },
        {
          "id": 705,
          "w": 1
        },
        {
          "id": 822,
          "w": 13
        },
        {
          "id": 958,
          "w": 15
        },
        {
          "id": 996,
          "w": 2.2
        },
        {
          "id": 997,
          "w": 0.8
        },
        {
          "id": 380,
          "w": 0.15
        },
        {
          "id": 381,
          "w": 0.15
        },
        {
          "id": 1005,
          "w": 0.23
        },
        {
          "id": 1006,
          "w": 0.23
        },
        {
          "id": 483,
          "w": 0.07
        },
        {
          "id": 484,
          "w": 0.07
        },
        {
          "id": 487,
          "w": 0.07
        },
        {
          "id": 491,
          "w": 0.07
        },
        {
          "id": 384,
          "w": 0.15
        }
      ]
    }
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
    thunder_stone:{ id: 'thunder_stone',zh: '雷之石',   en: 'Thunder Stone', icon: '⚡', cat: 'stone', stone: 'thunder', price: 950, desc: '让皮卡丘/伊布/三合一磁怪/电击兽等电系宝可梦进化', descEn: 'Evolves Pikachu, Eevee, Magneton, Electabuzz & more' },
    water_stone:  { id: 'water_stone',  zh: '水之石',   en: 'Water Stone',   icon: '💧', cat: 'stone', stone: 'water',   price: 950, desc: '让伊布/蚊香君/大舌贝/海星星/丑丑鱼等水系宝可梦进化', descEn: 'Evolves Eevee, Poliwhirl, Shellder, Staryu & Feebas' },
    fire_stone:   { id: 'fire_stone',   zh: '火之石',   en: 'Fire Stone',    icon: '🔥', cat: 'stone', stone: 'fire',    price: 950, desc: '让六尾/卡蒂狗/伊布/鸭嘴火兽/灯火幽灵等火系宝可梦进化', descEn: 'Evolves Vulpix, Growlithe, Eevee, Magmar & Lampent' },
    fairy_stone:  { id: 'fairy_stone',  zh: '妖精石',   en: 'Fairy Stone',   icon: '🎀', cat: 'stone', stone: 'fairy',   price: 950, desc: '让伊布/波克基古/毒蔷薇/奇鲁莉安/雪童子觉醒进化', descEn: 'Evolves Eevee, Togetic, Roselia, Kirlia & Snorunt' },
    metal_coat:   { id: 'metal_coat',   zh: '金属膜',   en: 'Metal Coat',    icon: '⚙️', cat: 'stone', stone: 'metal',   price: 1100, desc: '让飞天螳螂/大岩蛇/钻角犀兽/双剑鞘/劈斩司令完成钢系进化', descEn: 'Evolves Scyther, Onix, Rhydon, Doublade & Bisharp' },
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
    backGifUrl,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.RanchSpecies = api;
})(typeof window !== 'undefined' ? window : globalThis);
