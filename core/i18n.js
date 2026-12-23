// Bilingual Auto-Adaptive i18n Helper (zh / en) for PokéRanch
// Automatically detects language from saved preference, prompt text, host locale, or system locale.
(function (global) {
  function detectLocaleFromEnv() {
    try {
      const envLang = String(process.env.POKE_RANCH_LANG || process.env.LC_ALL || process.env.LANG || '').toLowerCase();
      if (envLang.startsWith('zh')) return 'zh';
      if (envLang.startsWith('en')) return 'en';
      const intl = Intl.DateTimeFormat().resolvedOptions().locale || '';
      if (intl.toLowerCase().startsWith('zh')) return 'zh';
    } catch {}
    return 'en';
  }

  function detectLangFromText(text, fallback) {
    const t = String(text || '');
    if (/[\u4e00-\u9fff]/.test(t)) return 'zh';
    if (/[a-zA-Z]{3,}/.test(t)) return 'en';
    return fallback || detectLocaleFromEnv();
  }

  function resolveLang(pref, hintLocale, promptText) {
    if (pref === 'zh' || pref === 'en') return pref;
    if (promptText && /[\u4e00-\u9fff]/.test(promptText)) return 'zh';
    if (promptText && /[a-zA-Z]{3,}/.test(promptText) && !/[\u4e00-\u9fff]/.test(promptText)) return 'en';
    if (hintLocale) {
      return String(hintLocale).toLowerCase().startsWith('zh') ? 'zh' : 'en';
    }
    return detectLocaleFromEnv();
  }

  function titleFromSlug(slug) {
    return String(slug || '')
      .split('-')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' ');
  }

  const STRINGS = {
    zh: {
      appTitle: '宝可梦牧场',
      liveListening: '实时监听 Codex & Gemini 提问',
      liveShort: '监听 Codex & Gemini',
      reconnecting: '重连中…',
      prompts: '总提问',
      dex: '图鉴',
      simBtn: '🧪 模拟提问 +1',
      simShort: '🧪 +1',
      refresh: '🔄 刷新',
      openArena: '⚔️ 打开 1v1 竞技场 ↗',
      chooseStarter: '🌟 选择你的初始伙伴（前 3 次提问内可随时更换）',
      tabWild: '🌿 草丛',
      tabParty: '🐾 队伍',
      tabDaycare: '🥚 培育屋',
      tabShop: '🛒 商店',
      tabDex: '📖 图鉴',
      wildTitle: '🌿 草丛遭遇（每次手动提问 65% 概率遇怪）',
      bagLabel: '背包：',
      wildEmpty: '草丛目前静悄悄的～<br>去 <b>Codex</b>、<b>Gemini</b> 或 <b>Claude Code</b> 手动提个问题，野生宝可梦就会自动跳出来陪你解闷！',
      simNow: '🧪 现在模拟 1 次提问试试',
      shinyTag: '✨ 异色闪光',
      legendTag: '👑 传说',
      natureLabel: '性格',
      ivLabel: '个体亮点',
      fedBerry: '🍓 已喂蔓莓果(+28%)',
      weakenedTag: '💥 已削弱(+35%)',
      lvBonusTag: '👑 等级压制(+15%)',
      battleBtn: '⚔️ 选招出战 ({lead})',
      battleEff: '{m}×克制',
      battleFavored: '胜算高',
      battleClose: '势均力敌',
      battleRisky: '偏弱',
      battleTried: '换招/首位可再战',
      koBtn: '💥 击倒练级 (+{exp} EXP)',
      koFinishBtn: '💥 补刀击倒 (+{exp} EXP)',
      koConfirmRare: '⚠️ 再点一次确认击倒稀有/闪光！',
      tmBtn: '💿 技能机',
      tmShopTitle: '💿 技能机兑换处（用 🍬 神奇糖果兑换 · 原作学习面）',
      candyNow: '🍬 当前糖果：',
      tmExchange: '🍬×{n} 兑换',
      tmPartyCan: '队伍 {n} 只可学',
      tmModalTitle: '💿 为 {name} 教授技能机',
      tmChooseSlot: '选择要替换的招式槽位（共 4 招）：',
      tmNoOwned: '背包里还没有技能机，去「🛒 商店」用 🍬 神奇糖果兑换吧！',
      tmCompatYes: '✅ 可学习',
      tmCompatNo: '❌ 原作无法习得',
      tmAlreadyKnows: '已学会',
      tmTeachBtn: '学习',
      tmClose: '完成',
      feedBerryBtn: '🍓 喂蔓莓果',
      noBalls: '精灵球用完了，去商店补货吧！',
      flee: '放走',
      zoneTitle: '🗺️ 切换探索地区（不同区域出没不同准神与传说！）',
      logTitle: '📜 冒险日志（仅人工手动提问触发）',
      partyTitle: '🐾 同行出战队伍',
      partyHint: '首位 100% 经验，其余 60% 共享 · 🍬神奇糖果：',
      boxTitle: '💻 电脑箱',
      boxEmpty: '电脑箱还是空的，超过 6 只抓到的宝可梦会自动存到这里。',
      leadBadge: '首位',
      ivPrefix: '个体：',
      evoCond: '进化条件：',
      evoBtn: '✨ 进化→',
      candyBtn: '🍬 +1级',
      setLead: '设首位',
      toBox: '存入箱子',
      toParty: '加入队伍',
      release: '放生',
      daycareTitle: '🥚 宝可梦培育屋（每 4 次提问产 1 颗蛋）',
      flameBodyOn: '🔥 队伍含火焰之躯：孵蛋速度 ×2！',
      flameBodyTip: '提示：队伍带燃烧虫/火神蛾可孵蛋×2',
      parentA: '亲代 A（不变之石生效位）',
      parentB: '亲代 B（百变怪可万能配对）',
      emptySlot: '空槽位',
      noneOpt: '-- 不放入 --',
      eggGroupLabel: '蛋组：',
      breedProgress: '产蛋进度',
      knotLabel: '🧶 红线遗传5V：',
      everstoneLabel: '🪨 不变之石传性格：',
      notOwned: '未购买(去商店)',
      enabled: '已开启',
      disabled: '未开启',
      eggBoxTitle: '🐣 孵蛋栏',
      eggEmpty: '当前没有正在孵化的蛋。放入一对兼容的亲代（或任意宝可梦 + 百变怪），继续提问 4 次即可产蛋！',
      eggOf: '的蛋',
      inheritedIvs: '遗传 {n} 项个体',
      eggSteps: '孵蛋步数',
      eggReadyHint: '（准备破壳！）',
      hatchBtn: '🐣 点我破壳！',
      hatching: '孵化中…',
      hatchReadyTag: '可破壳!',
      shopTitle: '🛒 友好商店（每次提问自动赚金币）',
      coinsNow: '🪙 当前金币：',
      owned: '持有',
      activeCharm: '✅ 已生效',
      buy: '购买',
      dexTitle: '📖 牧场图鉴（已收服 {c} / {t}）',
      shinyCount: '✨ 闪光收集：',
      modalClose: '太棒了！继续摸鱼',
      connecting: '正在连接本机宝可梦牧场…',
      waitToast: '等待你在 Codex / Gemini / Claude Code 发起下一个手动提问…',
      unitMon: '只',
      genderNone: '无性',
      destParty: '已加入同行队伍',
      destBox: '已送入电脑箱',
      caughtTitle: '🎉 成功收服 {name}！',
      caughtShinyTitle: '✨ 收服了闪光 {name}！',
      hatchTitle: '🐣 破壳！{name} 诞生了！',
      hatchShinyTitle: '✨ 破壳！闪光 {name} 诞生！',
      evolveTitle: '✨ 进化成功！{from} → {to}',
      bstJump: '种族总值跃升至 {bst}！',
      coinsUnit: '金币',
      langSwitch: 'EN',
      sponsorBtn: '☕ 打赏',
      sponsorTitle: '☕ 请作者喝杯咖啡',
      sponsorDesc: 'PokéRanch 永久免费、100% 本地开源。如果它让你在等 AI 写代码时多了一点乐趣，欢迎点个 Star 或请作者喝杯咖啡，支持持续更新更多世代宝可梦与新玩法！',
      sponsorGithub: '💖 GitHub Sponsors 赞助',
      sponsorStar: '⭐ 去 GitHub 点个 Star',
      sponsorQrTip: '微信 / 支付宝扫码打赏',
      sponsorClose: '继续摸鱼',
      healBtn: '🏥 精灵中心回血',
      faintedTag: '😵 濒死',
      leadFaintedWarn: '⚠️ 首位已濒死！请先点「🏥 精灵中心回血」或在队伍中切换健康首位！',
    },
    en: {
      appTitle: 'PokéRanch',
      liveListening: 'Watching Codex & Gemini prompts',
      liveShort: 'Live Codex & Gemini',
      reconnecting: 'Reconnecting…',
      prompts: 'Prompts',
      dex: 'Pokédex',
      simBtn: '🧪 Test Prompt +1',
      simShort: '🧪 +1',
      refresh: '🔄 Refresh',
      openArena: '⚔️ Open 1v1 Arena ↗',
      chooseStarter: '🌟 Choose your starter partner (changeable during first 3 prompts)',
      tabWild: '🌿 Grass',
      tabParty: '🐾 Party',
      tabDaycare: '🥚 Daycare',
      tabShop: '🛒 Mart',
      tabDex: '📖 Pokédex',
      wildTitle: '🌿 Wild Encounters (65% chance per manual prompt)',
      bagLabel: 'Bag:',
      wildEmpty: 'The tall grass is quiet…<br>Send a manual prompt in <b>Codex</b>, <b>Gemini</b>, or <b>Claude Code</b> and a wild Pokémon will jump out!',
      simNow: '🧪 Simulate 1 Prompt Now',
      shinyTag: '✨ Shiny',
      legendTag: '👑 Legendary',
      natureLabel: 'Nature',
      ivLabel: 'Best IVs',
      fedBerry: '🍓 Razz Berry (+28%)',
      weakenedTag: '💥 Weakened (+35%)',
      lvBonusTag: '👑 Lv Bonus (+15%)',
      battleBtn: '⚔️ Fight ({lead})',
      battleEff: '{m}× Eff',
      battleFavored: 'Favored',
      battleClose: 'Close',
      battleRisky: 'Risky',
      battleTried: 'Switch move/lead',
      koBtn: '💥 KO (+{exp} EXP)',
      koFinishBtn: '💥 Finish KO (+{exp} EXP)',
      koConfirmRare: '⚠️ Tap again to KO Shiny/Legendary!',
      tmBtn: '💿 TMs',
      tmShopTitle: '💿 TM Exchange (Trade 🍬 Rare Candies · Authentic Learnsets)',
      candyNow: '🍬 Rare Candies:',
      tmExchange: '🍬×{n} Trade',
      tmPartyCan: '{n} in party can learn',
      tmModalTitle: '💿 Teach a TM to {name}',
      tmChooseSlot: 'Select move slot to replace (4 moves max):',
      tmNoOwned: 'No TMs in bag yet — trade 🍬 Rare Candies in the Mart tab!',
      tmCompatYes: '✅ Compatible',
      tmCompatNo: '❌ Incompatible',
      tmAlreadyKnows: 'Known',
      tmTeachBtn: 'Teach',
      tmClose: 'Done',
      feedBerryBtn: '🍓 Razz Berry',
      noBalls: 'Out of Poké Balls! Restock in the Mart.',
      flee: 'Run',
      zoneTitle: '🗺️ Exploration Zones (Different pseudo-legendaries & legendaries!)',
      logTitle: '📜 Adventure Log (Manual prompts only)',
      partyTitle: '🐾 Active Party',
      partyHint: 'Lead gets 100% EXP, rest share 60% · 🍬 Rare Candy:',
      boxTitle: '💻 PC Box',
      boxEmpty: 'Your PC Box is empty. Pokémon caught beyond 6 are stored here automatically.',
      leadBadge: 'Lead',
      ivPrefix: 'IVs:',
      evoCond: 'Evolves:',
      evoBtn: '✨ Evolve → ',
      candyBtn: '🍬 +1 Lv',
      setLead: 'Set Lead',
      toBox: 'To Box',
      toParty: 'To Party',
      release: 'Release',
      daycareTitle: '🥚 Pokémon Daycare (1 Egg every 4 prompts)',
      flameBodyOn: '🔥 Flame Body active: 2× Egg Hatch Speed!',
      flameBodyTip: 'Tip: Keep Larvesta / Volcarona in party for 2× hatch speed',
      parentA: 'Parent A (Everstone slot)',
      parentB: 'Parent B (Ditto breeds with all)',
      emptySlot: 'Empty Slot',
      noneOpt: '-- None --',
      eggGroupLabel: 'Egg Group:',
      breedProgress: 'Egg progress',
      knotLabel: '🧶 Destiny Knot (5V): ',
      everstoneLabel: '🪨 Everstone (Nature): ',
      notOwned: 'Buy in Mart',
      enabled: 'ON',
      disabled: 'OFF',
      eggBoxTitle: '🐣 Egg Incubator',
      eggEmpty: 'No eggs incubating. Place a compatible pair (or any Pokémon + Ditto) and ask 4 prompts to lay an egg!',
      eggOf: ' Egg',
      inheritedIvs: '{n} inherited IVs',
      eggSteps: 'Steps',
      eggReadyHint: ' (Ready to hatch!)',
      hatchBtn: '🐣 Hatch Now!',
      hatching: 'Incubating…',
      hatchReadyTag: 'Ready!',
      shopTitle: '🛒 Poké Mart (Earn coins on every prompt)',
      coinsNow: '🪙 Coins:',
      owned: 'Owned',
      activeCharm: '✅ Active',
      buy: 'Buy',
      dexTitle: '📖 Pokédex ({c} / {t} Caught)',
      shinyCount: '✨ Shinies:',
      modalClose: 'Awesome! Back to work',
      connecting: 'Connecting to local PokéRanch…',
      waitToast: 'Waiting for your next manual prompt in Codex / Gemini / Claude Code…',
      unitMon: '',
      genderNone: 'Genderless',
      destParty: 'Added to your Party',
      destBox: 'Sent to PC Box',
      caughtTitle: '🎉 Caught {name}!',
      caughtShinyTitle: '✨ Caught Shiny {name}!',
      hatchTitle: '🐣 Hatched {name}!',
      hatchShinyTitle: '✨ Hatched Shiny {name}!',
      evolveTitle: '✨ Evolved! {from} → {to}',
      bstJump: 'Base Stat Total jumped to {bst}!',
      coinsUnit: 'coins',
      langSwitch: '中文',
      sponsorBtn: '☕ Sponsor',
      sponsorTitle: '☕ Buy the Author a Coffee',
      sponsorDesc: 'PokéRanch is 100% free, local & open-source. If it made waiting for AI coding agents more fun, consider starring the repo or sponsoring future generations & features!',
      sponsorGithub: '💖 GitHub Sponsors',
      sponsorStar: '⭐ Star on GitHub',
      sponsorQrTip: 'Scan QR code to tip directly',
      sponsorClose: 'Back to Ranch',
      healBtn: '🏥 Poké Center',
      faintedTag: '😵 FNT',
      leadFaintedWarn: '⚠️ Lead has fainted! Click 🏥 Poké Center or switch to a healthy lead!',
    },
  };

  function t(lang, key, vars) {
    const dict = STRINGS[lang === 'zh' ? 'zh' : 'en'] || STRINGS.en;
    let out = dict[key] !== undefined ? dict[key] : (STRINGS.en[key] || key);
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        out = out.replaceAll(`{${k}}`, String(v));
      }
    }
    return out;
  }

  const api = {
    detectLocaleFromEnv,
    detectLangFromText,
    resolveLang,
    titleFromSlug,
    STRINGS,
    t,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.RanchI18n = api;
})(typeof window !== 'undefined' ? window : globalThis);
