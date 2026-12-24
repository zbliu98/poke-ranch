// End-to-end verification of poke-ranch plugin manifests, MCP App stdio server, and prompt hook
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const ROOT = __dirname;

// 1. Validate Antigravity, Codex, and Claude Code manifests + self-contained web server
const pluginJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'plugin.json'), 'utf8'));
assert.strictEqual(pluginJson.name, 'poke-ranch');
assert(fs.existsSync(path.join(ROOT, pluginJson.logo)), 'logo asset must exist');
assert(Array.isArray(pluginJson.suggestedPrompts) && pluginJson.suggestedPrompts.length === 3);

const hooksJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks.json'), 'utf8'));
assert(hooksJson['poke-ranch-prompt']?.PreInvocation?.length === 1);

const mcpJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'mcp_config.json'), 'utf8'));
assert(mcpJson.mcpServers?.ranch, 'mcp_config must declare ranch server');

const codexPlugin = JSON.parse(fs.readFileSync(path.join(ROOT, '.codex-plugin/plugin.json'), 'utf8'));
assert.strictEqual(codexPlugin.name, 'poke-ranch');
assert(codexPlugin.extensions?.['com.openai']?.interface?.displayName, 'Codex interface displayName required');

const codexMarket = JSON.parse(fs.readFileSync(path.join(ROOT, '.agents/plugins/marketplace.json'), 'utf8'));
assert(codexMarket.plugins.some((p) => p.name === 'poke-ranch' && p.source?.path === '.'), 'Codex marketplace entry must point to root');

const claudePlugin = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin/plugin.json'), 'utf8'));
assert.strictEqual(claudePlugin.name, 'poke-ranch');
const claudeMarket = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin/marketplace.json'), 'utf8'));
assert(claudeMarket.plugins.some((p) => p.name === 'poke-ranch'));
const claudeHooks = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks/claude-hooks.json'), 'utf8'));
assert(claudeHooks.hooks?.UserPromptSubmit?.length === 1);
const stdMcp = JSON.parse(fs.readFileSync(path.join(ROOT, '.mcp.json'), 'utf8'));
assert(stdMcp.mcpServers?.['poke-ranch'], '.mcp.json must declare poke-ranch server');

assert(fs.existsSync(path.join(ROOT, 'server/web-server.js')) && fs.existsSync(path.join(ROOT, 'web/index.html')), 'Self-contained web ranch files must exist');

// 2. Test hook contract & strict manual-only filtering
const os = require('os');
const { isManualCodexSession } = require('./core/codex-watcher.js');

const hookScript = path.join(ROOT, 'hooks/on-prompt.js');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'poke-ranch-test-'));
const testSavePath = path.join(tmpDir, 'save.json');
const testEnv = { ...process.env, POKE_RANCH_SAVE: testSavePath, POKE_RANCH_NO_WEB: '1' };

const runHook = (payload, extraEnv = {}) =>
  execFileSync(process.execPath, [hookScript, '--source=gemini'], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    env: { ...testEnv, ...extraEnv },
  }).trim();

// 2a. Skip invocationNum > 0
assert.strictEqual(runHook({ invocationNum: 2, conversationId: 'test', initialNumSteps: 1, lastUserInput: 'hi' }), '{}');

// 2b. Skip system message / timer / empty input
assert.strictEqual(runHook({ invocationNum: 0, conversationId: 'test', initialNumSteps: 1, lastUserInput: '' }), '{}');
assert.strictEqual(runHook({ invocationNum: 0, conversationId: 'test', initialNumSteps: 1, lastUserInput: '<SYSTEM_MESSAGE>timer</SYSTEM_MESSAGE>' }), '{}');
assert.strictEqual(runHook({ invocationNum: 0, conversationId: 'test', initialNumSteps: 1, lastUserInput: '[Scheduled] daily report' }), '{}');

// 2c. Skip subagent / timer wakeup transcript (last step is SYSTEM_MESSAGE, not USER_INPUT)
const subagentTx = path.join(tmpDir, 'subagent.jsonl');
fs.writeFileSync(subagentTx, JSON.stringify({ step_index: 0, type: 'SYSTEM_MESSAGE', content: 'The following is a <SYSTEM_MESSAGE>' }) + '\n');
assert.strictEqual(
  runHook({ invocationNum: 0, conversationId: 'sub-test-1', initialNumSteps: 1, transcriptPath: subagentTx, lastUserInput: 'old prompt' }),
  '{}',
  'Hook must block subagent/timer SYSTEM_MESSAGE transcript'
);

// 2d. Allow real manual USER_INPUT transcript AND verify auto-adaptive bilingual user_markdown + clickable link
const manualTxZh = path.join(tmpDir, 'manual-zh.jsonl');
fs.writeFileSync(manualTxZh, JSON.stringify({ step_index: 42, type: 'USER_INPUT', content: '<USER_REQUEST>帮我写个函数</USER_REQUEST>' }) + '\n');
const manualOutZh = JSON.parse(
  runHook({ invocationNum: 0, conversationId: `manual-zh-${Date.now()}`, initialNumSteps: 43, transcriptPath: manualTxZh, lastUserInput: '帮我写个函数' })
);
const mdZh = manualOutZh?.injectSteps?.[0]?.systemMessage?.metadata?.user_markdown || '';
assert(mdZh.includes('宝可梦牧场'), `Chinese prompt must emit Chinese banner, got: ${mdZh}`);
assert(mdZh.includes('](http://127.0.0.1:8766)') || mdZh.includes('](customization://poke-ranch)'), 'Chinese banner must include clickable link');
assert.strictEqual(manualOutZh.injectSteps[0].systemMessage.systemMessage, '', 'systemMessage must stay empty (0 tokens)');

const manualTxEn = path.join(tmpDir, 'manual-en.jsonl');
fs.writeFileSync(manualTxEn, JSON.stringify({ step_index: 43, type: 'USER_INPUT', content: '<USER_REQUEST>Fix the failing unit test</USER_REQUEST>' }) + '\n');
const manualOutEn = JSON.parse(
  runHook({ invocationNum: 0, conversationId: `manual-en-${Date.now()}`, initialNumSteps: 44, transcriptPath: manualTxEn, lastUserInput: 'Fix the failing unit test' })
);
const mdEn = manualOutEn?.injectSteps?.[0]?.systemMessage?.metadata?.user_markdown || '';
assert(mdEn.includes('PokéRanch'), `English prompt must emit English banner, got: ${mdEn}`);
assert(mdEn.includes('Open Plugin') || mdEn.includes('Open PokéRanch'), `English banner must include English link label, got: ${mdEn}`);
assert.strictEqual(manualOutEn.injectSteps[0].systemMessage.systemMessage, '', 'systemMessage must stay empty (0 tokens)');

// 2e. Codex manual vs subagent/automation session_meta filter
const codexManual = path.join(tmpDir, 'codex-manual.jsonl');
fs.writeFileSync(codexManual, JSON.stringify({ type: 'session_meta', payload: { source: 'vscode', originator: 'Codex Desktop' } }) + '\n');
assert.strictEqual(isManualCodexSession(codexManual), true, 'Codex vscode desktop session must be allowed');

const codexSub = path.join(tmpDir, 'codex-sub.jsonl');
fs.writeFileSync(codexSub, JSON.stringify({ type: 'session_meta', payload: { source: { subagent: { thread_spawn: {} } }, originator: 'Codex Desktop' } }) + '\n');
assert.strictEqual(isManualCodexSession(codexSub), false, 'Codex subagent session must be blocked');

const codexAuto = path.join(tmpDir, 'codex-auto.jsonl');
fs.writeFileSync(codexAuto, JSON.stringify({ type: 'session_meta', payload: { source: 'exec', originator: 'codex-automation' } }) + '\n');
assert.strictEqual(isManualCodexSession(codexAuto), false, 'Codex exec/automation session must be blocked');

// 3. Test MCP App stdio server JSON-RPC 2.0 end-to-end (using isolated test save!)
const child = spawn(process.execPath, [path.join(ROOT, 'server/mcp-server.js')], {
  stdio: ['pipe', 'pipe', 'pipe'],
  env: testEnv,
});

let buf = '';
const pending = new Map();
child.stdout.setEncoding('utf8');
child.stdout.on('data', (chunk) => {
  buf += chunk;
  let nl;
  while ((nl = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  }
});

let reqId = 1;
function rpc(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = reqId++;
    const t = setTimeout(() => reject(new Error(`RPC timeout: ${method}`)), 5000);
    pending.set(id, (msg) => { clearTimeout(t); resolve(msg); });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}

(async () => {
  try {
    const init = await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } });
    assert(init.result?.capabilities?.tools && init.result?.capabilities?.resources, 'Must declare tools & resources capabilities');

    const tools = await rpc('tools/list');
    const openTool = tools.result.tools.find((t) => t.name === 'open_ranch');
    assert(openTool, 'open_ranch tool missing');
    assert.strictEqual(openTool._meta?.ui?.resourceUri, 'ui://poke-ranch/app.html');
    assert.strictEqual(openTool._meta?.['com.google.antigravity/ui']?.entrypoints?.length, 2);

    const resources = await rpc('resources/list');
    assert.strictEqual(resources.result.resources[0].uri, 'ui://poke-ranch/app.html');
    assert.strictEqual(resources.result.resources[0].mimeType, 'text/html;profile=mcp-app');

    const readRes = await rpc('resources/read', { uri: 'ui://poke-ranch/app.html' });
    const html = readRes.result.contents[0].text;
    assert(html.length > 10000 && html.includes('<!doctype html>'), 'MCP App HTML must be bundled & non-empty');
    assert(readRes.result.contents[0]._meta?.ui?.csp?.resourceDomains?.includes('https://raw.githubusercontent.com'));

    const callOpen = await rpc('tools/call', { name: 'open_ranch', arguments: {} });
    const summaryText = callOpen.result?.content?.[0]?.text || '';
    assert(summaryText.includes('宝可梦牧场') || summaryText.includes('PokéRanch'), `open_ranch must return summary text, got: ${summaryText}`);
    assert(callOpen.result?.structuredContent?.state?.party?.length >= 1, 'open_ranch must return structuredContent.state');

    const buyRes = await rpc('tools/call', { name: 'ranch_action', arguments: { type: 'buy_item', itemId: 'poke_ball' } });
    const buySc = buyRes.result?.structuredContent;
    assert.strictEqual(buySc?.ok, true, 'buy_item poke_ball should succeed');
    assert(buySc?.message?.includes('购买') && buySc?.messageEn?.includes('Bought'), 'buy_item must return both Chinese and English messages');

    // Verify ranch_action MCP schema declares pickupId and collect_pickup works end-to-end over MCP RPC!
    const ranchActionTool = tools.result.tools.find((t) => t.name === 'ranch_action');
    assert(ranchActionTool?.inputSchema?.properties?.pickupId, 'ranch_action MCP inputSchema MUST declare pickupId');
    await rpc('tools/call', { name: 'ranch_action', arguments: { type: 'simulate_prompt' } });
    const descRpc = await rpc('tools/call', { name: 'ranch_action', arguments: { type: 'descend_dungeon' } });
    assert.strictEqual(descRpc.result?.structuredContent?.ok, true, 'descend_dungeon over MCP RPC must succeed');
    const firstPickup = descRpc.result?.structuredContent?.state?.mapPickups?.[0];
    assert(firstPickup?.id, 'descend_dungeon must spawn at least 1 floor pickup');
    const collectRpc = await rpc('tools/call', { name: 'ranch_action', arguments: { type: 'collect_pickup', pickupId: firstPickup.id } });
    assert.strictEqual(collectRpc.result?.structuredContent?.ok, true, 'collect_pickup over MCP RPC must succeed with pickupId');
    assert(collectRpc.result?.structuredContent?.reward, 'collect_pickup must return reward object');

    const langEn = await rpc('tools/call', { name: 'ranch_action', arguments: { type: 'set_lang', lang: 'en' } });
    assert.strictEqual(langEn.result?.structuredContent?.state?.lang, 'en', 'set_lang en must persist');
    const openEn = await rpc('tools/call', { name: 'open_ranch', arguments: {} });
    assert(openEn.result?.content?.[0]?.text?.includes('PokéRanch opened'), 'open_ranch must summarize in English when lang=en');

    // 4. Test Zone Coin Multiplier + NO Passive Prompt EXP + TRUE Turn-Based Speed & Priority Battle Engine
    const core = require('./core/game-core.js');
    const simState = core.createInitialSave(7); // Squirtle (Water) Lv.5
    const expBeforePrompts = simState.party[0].exp;
    simState.zoneId = 'viridian_forest';
    const t1 = core.processPromptTick(simState, { source: 'manual', chars: 20 });
    simState.zoneId = 'paldea_crater'; // 2.8x Battle EXP & 2.4x Coins
    const t2 = core.processPromptTick(simState, { source: 'manual', chars: 20 });
    assert.strictEqual(simState.party[0].exp, expBeforePrompts, 'Prompts must NOT grant passive EXP (only KO or Catch grants EXP!)');
    assert.strictEqual(t2.leadSummary.gain, 0, 'Prompt leadSummary.gain must be 0');
    assert(t2.coinGain > t1.coinGain * 2, `Higher zone must scale Coins (${t2.coinGain} vs ${t1.coinGain})`);

    // 4a. Turn-based duel: Lv.12 Squirtle vs Lv.12 Squirtle (neutral mirror) -> both survive Turn 1, BOTH attack & HP persists!
    simState.party[0].level = 12;
    core.healParty(simState);
    simState.wildQueue = [{ id: 'w_duel', speciesId: 7, level: 12, gender: 'M', nature: 'serious', moves: ['tackle'], ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 }, shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'viridian_forest' }];
    const duelRes = core.battleWild(simState, 'w_duel', 'ko', 'tackle');
    assert.strictEqual(duelRes.ok, true);
    assert.strictEqual(duelRes.outcome, 'ongoing', 'Equal-level Tackle duel should continue to Turn 2');
    assert.strictEqual(duelRes.expGain, 0, 'Ongoing battle turn must NOT grant EXP before KO/Catch');
    assert.strictEqual(duelRes.turnAnim.actions.length, 2, 'Both Pokémon must attack in a turn when both survive!');
    assert(duelRes.turnAnim.wildEndHp < duelRes.turnAnim.wildStartHp && duelRes.turnAnim.leadEndHp < duelRes.turnAnim.leadStartHp, 'Both sides must take real HP damage');
    assert.strictEqual(simState.party[0].hp, duelRes.turnAnim.leadEndHp, 'Party lead HP must persist after battle turn!');

    // 4a-2. Authentic Poké Ball breakout in battle -> Wild Pokémon counterattacks Lead!
    const hpBeforeBall = simState.party[0].hp;
    simState.bag.poke_ball = 5;
    const origRandom = Math.random;
    Math.random = () => 0.99; // deterministically break out without fleeing
    let ballRes;
    try {
      ballRes = core.throwBall(simState, 'w_duel', 'poke_ball', true);
    } finally {
      Math.random = origRandom;
    }
    assert.strictEqual(ballRes.ok, true);
    assert.strictEqual(ballRes.caught, false);
    assert(ballRes.counterAction && ballRes.counterAction.damage > 0, 'Missed in-battle Poké Ball must trigger wild counterattack!');
    assert(simState.party[0].hp < hpBeforeBall, 'Counterattack after failed ball throw must reduce persistent Lead HP!');

    // 4b. Priority move (+1 Quick Attack) MUST strike before a faster opponent (Lv.20 Mewtwo)!
    const pika = core.createPokemonInstance(25, { level: 12, nature: 'serious' });
    simState.party[0] = pika;
    simState.wildQueue = [{ id: 'w_prio', speciesId: 150, level: 20, gender: 'none', nature: 'timid', ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'cerulean_cave' }];
    const prioRes = core.battleWild(simState, 'w_prio', 'ko', 'quick_attack');
    assert.strictEqual(prioRes.turnAnim.playerFirst, true, 'Priority +1 Quick Attack must outspeed faster Mewtwo');
    assert.strictEqual(prioRes.turnAnim.actions[0].side, 'lead', 'Lead must execute action 0 with priority move');

    // 4c. Persistent Fainted Lead Protection + Pokémon Center Heal + Whiteout!
    const backup = core.createPokemonInstance(1, { level: 10, nature: 'serious' });
    simState.party = [core.createPokemonInstance(7, { level: 5, nature: 'serious' }), backup];
    simState.wildQueue = [{ id: 'w_mew', speciesId: 150, level: 40, gender: 'none', nature: 'timid', ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'cerulean_cave' }];
    const loseRes = core.battleWild(simState, 'w_mew', 'ko', 'water_gun');
    assert.strictEqual(loseRes.ok, true);
    assert.strictEqual(loseRes.turnAnim.playerFirst, false, 'Lv.40 Mewtwo must outspeed Lv.5 Squirtle');
    assert.strictEqual(loseRes.outcome, 'fainted', 'Lv.5 Squirtle must faint with healthy teammate remaining');
    assert.strictEqual(loseRes.expGain, 0, 'Fainting must grant 0 EXP');
    assert.strictEqual(simState.party[0].hp, 0, 'Fainted Lead must stay at 0 HP (no free auto-heal!)');

    // Re-engaging with 0 HP Lead MUST be blocked!
    const blockedRes = core.battleWild(simState, 'w_mew', 'ko', 'water_gun');
    assert.strictEqual(blockedRes.ok, false, 'Fainted 0-HP Lead must NOT be allowed to battle again!');
    assert(blockedRes.error.includes('濒死') && blockedRes.errorEn.includes('fainted'));

    // Pokémon Center Cooldown + Urgent Paid Heal + Medicine Items + Whiteout 15% Coin Penalty!
    simState.stats.lastCenterHealPrompt = -99; // First heal is free
    const healRes = core.healParty(simState);
    assert.strictEqual(healRes.ok, true);
    assert.strictEqual(healRes.cost, 0, 'First Pokémon Center heal must be free');
    assert.strictEqual(simState.party[0].hp, simState.party[0].maxHp, 'Pokémon Center must restore full HP');
    assert.strictEqual(healRes.cooldownLeft, 3, 'Free heal must start 3-prompt cooldown');

    // Injure Lead again while on cooldown: with 0 coins -> blocked; with enough coins -> Urgent Paid Heal!
    simState.party[0].hp = 0;
    simState.coins = 10;
    const cdBlocked = core.healParty(simState);
    assert.strictEqual(cdBlocked.ok, false, 'Pokémon Center on cooldown with insufficient coins must be blocked');
    assert(cdBlocked.error.includes('冷却') && cdBlocked.errorEn.includes('cooldown'));

    // Revive item revives fainted Pokémon to 50% HP!
    simState.bag.revive = 1;
    const revRes = core.useMedicine(simState, simState.party[0].uid, 'revive');
    assert.strictEqual(revRes.ok, true, 'Revive must revive fainted Pokémon');
    assert(simState.party[0].hp > 0 && simState.party[0].hp < simState.party[0].maxHp, 'Revive restores 50% HP');

    // Super Potion heals injured Pokémon!
    simState.bag.potion = 1;
    const hpBeforePot = simState.party[0].hp;
    const potRes = core.useMedicine(simState, simState.party[0].uid, 'potion');
    assert.strictEqual(potRes.ok, true, 'Super Potion must heal injured Pokémon');
    assert(simState.party[0].hp > hpBeforePot, 'Super Potion must raise HP');

    // Paid Urgent Heal while on cooldown deducts coins and heals!
    simState.party[0].hp = 1;
    simState.coins = 200;
    const urgentRes = core.healParty(simState);
    assert.strictEqual(urgentRes.ok, true, 'Urgent Heal must succeed when player has enough coins');
    assert.strictEqual(urgentRes.wasUrgent, true);
    assert(urgentRes.cost >= 40 && simState.coins === 200 - urgentRes.cost, 'Urgent Heal must deduct exact coin fee');

    // When last standing Pokémon faints -> classic Pokémon Whiteout deducts 15% Coins & heals at Pokémon Center!
    simState.party = [core.createPokemonInstance(7, { level: 5, nature: 'serious' })];
    simState.coins = 1000;
    const whiteoutRes = core.battleWild(simState, 'w_mew', 'ko', 'water_gun');
    assert.strictEqual(whiteoutRes.ok, true);
    assert.strictEqual(whiteoutRes.outcome, 'whiteout', 'Last party member fainting must trigger whiteout');
    assert.strictEqual(whiteoutRes.lostCoins, 150, 'Whiteout must deduct 15% of held coins (150 from 1000)');
    assert.strictEqual(simState.coins, 850, 'Coins after whiteout must equal 850');
    assert.strictEqual(simState.party[0].hp, simState.party[0].maxHp, 'Whiteout rushes to Pokémon Center and restores party HP');

    // 4d. Candy -> TM Exchange + Authentic Compatibility + False Swipe holds at 1 HP & raises catch rate!
    simState.bag.rare_candy = 5;
    const exFs = core.exchangeTm(simState, 'tm_false_swipe');
    assert.strictEqual(exFs.ok, true, 'Exchanging Rare Candy for TM54 False Swipe must succeed');
    assert.strictEqual(simState.bag.rare_candy, 4);
    const exTb = core.exchangeTm(simState, 'tm_thunderbolt');
    assert.strictEqual(exTb.ok, true, 'Exchanging 2 Rare Candies for TM24 Thunderbolt must succeed');
    assert.strictEqual(simState.bag.rare_candy, 2);

    // Squirtle (7) CAN learn TM54 False Swipe, CANNOT learn TM24 Thunderbolt!
    const badTeach = core.teachTm(simState, simState.party[0].uid, 'tm_thunderbolt', 0);
    assert.strictEqual(badTeach.ok, false, 'Squirtle must NOT be allowed to learn TM24 Thunderbolt');
    assert(badTeach.error.includes('无法学习') && badTeach.errorEn.includes('cannot learn'));

    const goodTeach = core.teachTm(simState, simState.party[0].uid, 'tm_false_swipe', 0);
    assert.strictEqual(goodTeach.ok, true, 'Squirtle must be able to learn TM54 False Swipe');
    assert(simState.party[0].moves.includes('false_swipe'), 'Squirtle moves must include False Swipe');

    // Over-leveled Squirtle using False Swipe in KO mode MUST cap wild HP at 1 HP (never KO) and boost catch rate!
    simState.party[0].level = 30;
    simState.wildQueue = [{ id: 'w_fs', speciesId: 25, level: 8, gender: 'M', nature: 'jolly', ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 }, shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'viridian_forest' }];
    const beforeChance = core.enrichStateForClient(simState).wildQueue[0].chances.poke_ball;
    const fsRes = core.battleWild(simState, 'w_fs', 'ko', 'false_swipe');
    assert.strictEqual(fsRes.ok, true);
    assert.strictEqual(fsRes.defeated, false, 'False Swipe must NEVER KO wild Pokémon');
    assert.strictEqual(fsRes.expGain, 0, 'Weakening without KO/Catch must grant 0 EXP');
    assert.strictEqual(simState.wildQueue[0].hp, 1, 'False Swipe must leave wild Pokémon at exactly 1 HP');
    assert.strictEqual(simState.wildQueue[0].weakened, true);
    const afterChance = core.enrichStateForClient(simState).wildQueue[0].chances.poke_ball;
    assert(afterChance > beforeChance, `1-HP catch chance (${afterChance}%) must beat full-HP (${beforeChance}%)`);

    // Finishing KO removes wild Pokémon & grants massive KO EXP!
    // (Clear any paralysis inflicted by Pikachu's real @pkmn/sim Static ability during False Swipe contact so test is deterministic)
    simState.party[0].status = null;
    const koRes = core.battleWild(simState, 'w_fs', 'ko', 'water_gun');
    assert.strictEqual(koRes.ok, true);
    assert.strictEqual(koRes.outcome, 'ko');
    assert.strictEqual(simState.wildQueue.length, 0, 'KO must remove defeated wild Pokémon');
    assert(koRes.expGain > 50, `KO must award high battle EXP, got ${koRes.expGain}`);

    // Catching a wild Pokémon also grants Catch EXP to existing conscious party!
    simState.bag.master_ball = 1;
    simState.wildQueue = [{ id: 'w_catch_exp', speciesId: 25, level: 10, gender: 'F', nature: 'timid', ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 }, shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'viridian_forest' }];
    const leadExpBeforeCatch = simState.party[0].exp;
    const catchRes = core.throwBall(simState, 'w_catch_exp', 'master_ball', false);
    assert.strictEqual(catchRes.ok, true);
    assert.strictEqual(catchRes.caught, true);
    assert(catchRes.catchExp > 0 && simState.party[0].exp > leadExpBeforeCatch, 'Catching a wild Pokémon must grant EXP');

    // 5. Test cross-process Codex watcher atomic dedupe (2 concurrent watchers -> EXACTLY 1 tick!)
    const { createCodexWatcher } = require('./core/codex-watcher.js');
    const mockSessions = path.join(tmpDir, 'codex-sessions');
    const now = new Date();
    const todayDir = path.join(
      mockSessions,
      String(now.getFullYear()),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0')
    );
    fs.mkdirSync(todayDir, { recursive: true });
    const sessFile = path.join(todayDir, 'rollout-test.jsonl');
    fs.writeFileSync(sessFile, JSON.stringify({ type: 'session_meta', payload: { source: 'vscode', originator: 'Codex Desktop' } }) + '\n');
    const claimsDir = path.join(tmpDir, 'codex-claims');
    let totalWatcherHits = 0;
    const w1 = createCodexWatcher(() => { totalWatcherHits += 1; }, { sessionsDir: mockSessions, claimsDir, intervalMs: 60000 });
    const w2 = createCodexWatcher(() => { totalWatcherHits += 1; }, { sessionsDir: mockSessions, claimsDir, intervalMs: 60000 });
    w1.start();
    w2.start();
    fs.appendFileSync(sessFile, JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Refactor auth middleware' }] } }) + '\n');
    w1.pollNow();
    w2.pollNow();
    w1.stop();
    w2.stop();
    assert.strictEqual(totalWatcherHits, 1, `Two concurrent Codex watchers must fire exactly once, got ${totalWatcherHits}`);

    // 6. Test Gemini CLI hook format & dedupe on shared save
    const beforeGemini = core.loadSave(testSavePath).stats.geminiPrompts;
    const gOut1 = execFileSync(process.execPath, [hookScript, '--source=gemini-cli', '--format=gemini-cli'], {
      input: JSON.stringify({ session_id: 'gcli-1', prompt: 'Explain event loop' }),
      encoding: 'utf8',
      env: testEnv,
    }).trim();
    assert.strictEqual(gOut1, '{}');
    const gOut2 = execFileSync(process.execPath, [hookScript, '--source=gemini-cli', '--format=gemini-cli'], {
      input: JSON.stringify({ session_id: 'gcli-1', prompt: 'Explain event loop' }),
      encoding: 'utf8',
      env: testEnv,
    }).trim();
    assert.strictEqual(gOut2, '{}');
    const afterGemini = core.loadSave(testSavePath).stats.geminiPrompts;
    assert.strictEqual(afterGemini, beforeGemini + 1, 'Gemini CLI prompt must increment shared save exactly once');

    // 7. Test Per-Zone 32x18 Terrain Collision Maps, Weighted 2D A* Obstacle Avoidance, and 18-Type Particle VFX
    const overworld = require('./core/overworld-map.js');
    const vfx = require('./core/vfx-particles.js');
    assert.strictEqual(Object.keys(vfx.TYPE_PALETTES).length, 18, 'Particle VFX engine must cover all 18 Pokémon types');
    for (const zid of ['viridian_forest', 'cerulean_cave', 'victory_road', 'paldea_crater']) {
      const m = overworld.generateZoneMap(zid);
      let totalGrass = 0;
      for (let r = 0; r < m.rows; r++) {
        assert.strictEqual(m.grid[r].length, 32, `${zid} row ${r} must be 32 tiles wide`);
        for (let c = 0; c < m.cols; c++) if (m.grid[r][c] === 2) totalGrass++;
      }
      assert.strictEqual(m.reachableGrass.length, totalGrass, `All ${totalGrass} tall-grass tiles in ${zid} must be reachable`);
      const isWalk = (x, y) => { const t = m.grid[y]?.[x]; return t === 0 || t === 1 || t === 2; };
      const target = m.reachableGrass[0];
      const p = overworld.findPathAStar(isWalk, m.cols, m.rows, m.spawn.x, m.spawn.y, target.x, target.y, false);
      assert(p.length > 0, `A* must find a valid path from spawn to tall grass in ${zid}`);
      assert(p.every((st) => isWalk(st.x, st.y)), `A* path in ${zid} must never step on blocked terrain`);
    }
    // Landmark collision checks (signpost, cliffs, boulders, ponds, Victory Road bridge detour)
    const vf = overworld.generateZoneMap('viridian_forest');
    assert.strictEqual(vf.grid[9][15], 3, 'Viridian signpost must block movement');
    assert.strictEqual(vf.grid[13][23], 4, 'Viridian mossy pond must block movement');
    const vr = overworld.generateZoneMap('victory_road');
    assert.strictEqual(vr.grid[7][15], 3, 'Victory Road center cliff wall must block direct climb');
    const vrDetour = overworld.findPathAStar((x, y) => [0, 1, 2].includes(vr.grid[y]?.[x]), vr.cols, vr.rows, vr.spawn.x, vr.spawn.y, 15, 4, false);
    assert(vrDetour.length >= 24, `Victory Road center terrace must detour via stairs + wooden bridge, got ${vrDetour.length} steps`);
    const pc = overworld.generateZoneMap('paldea_crater');
    assert.strictEqual(pc.grid[9][12], 3, 'Paldea central boulder must block movement');
    assert.strictEqual(pc.grid[13][23], 4, 'Paldea crystal lake must block movement');

    // 8. Test 2D Sprite Animation & Spring-Damper Cross-Fade Framework (core/sprite-anim.js)
    const spriteAnim = require('./core/sprite-anim.js');
    assert(Object.keys(spriteAnim.CLIPS).length >= 10, 'SpriteAnim must provide at least 10 animation clips');
    assert.strictEqual(spriteAnim.classifyArchetype({ speciesId: 25, species: { types: ['electric'] } }), 'hopper');
    assert.strictEqual(spriteAnim.classifyArchetype({ speciesId: 94, species: { types: ['ghost', 'poison'] } }), 'floater');
    assert.strictEqual(spriteAnim.classifyArchetype({ speciesId: 143, species: { types: ['normal'] } }), 'heavy');
    const anim = spriteAnim.createAnimator({ speciesId: 25, species: { types: ['electric'] } });
    spriteAnim.transitionClip(anim, 'jump_joy', 0.2, { spin: true, duration: 1.0 });
    spriteAnim.squashImpulse(anim, 0.25);
    let maxLift = 0;
    for (let i = 0; i < 40; i++) {
      const pose = spriteAnim.evaluateAnimator(anim, 0.025, 1);
      if (-pose.ty > maxLift) maxLift = -pose.ty;
      assert(Number.isFinite(pose.sx) && Number.isFinite(pose.sy) && Number.isFinite(pose.rot));
    }
    assert(maxLift > 12, `jump_joy clip must lift sprite clearly off the ground, got ${maxLift}`);

    // 9. Test Pure BSP Room Mystery Dungeon Generator + 1-Prompt-Per-New-Floor Progression & Maze Pickups
    const dungeonGen = require('./core/dungeon-gen.js');
    for (const seed of [104729, 4242, 99991]) {
      const dg = dungeonGen.generateBspDungeon({ seed, cols: 32, rows: 18, zoneId: 'cerulean_cave', floor: 1 });
      assert.strictEqual(dg.grid.length, 18);
      assert.strictEqual(dg.grid[0].length, 32);
      assert(dg.rooms.length >= 4, `BSP dungeon must carve >= 4 rooms, got ${dg.rooms.length}`);
      assert(dg.reachableGrass.length >= 10, `BSP dungeon must have >= 10 reachable tall grass tiles, got ${dg.reachableGrass.length}`);
      assert(dg.pickupSpots.length >= 4, `BSP dungeon must provide >= 4 room treasure spots`);
      const isWalkDg = (x, y) => [0, 1, 2, 5].includes(dg.grid[y]?.[x]);
      const toStairs = overworld.findPathAStar(isWalkDg, 32, 18, dg.spawn.x, dg.spawn.y, dg.stairs.x, dg.stairs.y, false);
      assert(toStairs.length > 0, `BSP dungeon stairs must be strictly reachable via A* from spawn`);
    }

    // Test 1-prompt-unlocks-1-floor loop (credits gated, new floor populates wild Pokémon + item pickups!)
    const pkState = core.createInitialSave(4);
    pkState.dungeon.floorCredits = 0;
    const lockedRes = core.descendDungeonFloor(pkState);
    assert.strictEqual(lockedRes.ok, false, 'Descending with 0 floor credits must be blocked until a prompt is sent');
    assert.strictEqual(lockedRes.needPrompt, true);

    const wildsBeforePrompt = pkState.wildQueue.length;
    const pickupsBeforePrompt = pkState.mapPickups.length;
    core.processPromptTick(pkState, { source: 'gemini', chars: 36, hasCode: true });
    assert.strictEqual(pkState.dungeon.floorCredits, 1, 'Each prompt must grant +1 floor exploration credit');
    assert.strictEqual(pkState.wildQueue.length, wildsBeforePrompt, 'Prompt must NOT spawn wilds mid-floor');
    assert.strictEqual(pkState.mapPickups.length, pickupsBeforePrompt, 'Prompt must NOT spawn item balls mid-floor');

    const descRes = core.descendDungeonFloor(pkState);
    assert.strictEqual(descRes.ok, true, 'Descending with 1 floor credit must succeed');
    assert.strictEqual(pkState.dungeon.floor, 2);
    assert.strictEqual(pkState.dungeon.floorCredits, 0);
    assert(pkState.wildQueue.length >= 1, 'New BSP floor must populate wild Pokémon');
    assert(pkState.mapPickups.length >= 1, 'New BSP floor must populate maze item pickups');

    const colRes = core.collectMapPickup(pkState, pkState.mapPickups[0].id);
    assert.strictEqual(colRes.ok, true, 'Collecting a floor pickup must succeed');

    // 10. Test Upgrade 1 (rot.js Shadowcasting FOV Wall Occlusion) & Upgrade 2 (@pkmn/sim Official Battle Engine + Held Items)
    const rotLite = require('./core/vendor/rot-lite.js');
    assert(rotLite?.FOV?.PreciseShadowcasting, 'rot-lite.js must export ROT.FOV.PreciseShadowcasting');
    // Build a simple synthetic room separated by a solid wall at x=5: origin (2,5) must see wall (5,5) but NOT (7,5) behind wall!
    const synGrid = Array.from({ length: 11 }, (_, y) =>
      Array.from({ length: 11 }, (_, x) => (x === 5 ? 3 : 0))
    );
    const fovVis = overworld.computeShadowcastFov({ cols: 11, rows: 11, grid: synGrid }, 2, 5, 7);
    assert(fovVis.has('2,5') && fovVis.has('4,5') && fovVis.has('5,5'), 'FOV must include origin, floor in front, and wall face');
    assert(!fovVis.has('7,5'), 'rot.js PreciseShadowcasting MUST block vision behind a solid wall!');

    // @pkmn/sim Live Battle Mechanics: Held Item equip + Mimikyu Disguise + Leftovers heal + Swords Dance +2 Atk + Tyranitar Sand Stream!
    const simBattleState = core.createInitialSave(7);
    const azu = core.createPokemonInstance(184, { level: 30, nature: 'adamant', minIv: 25 }); // Azumarill (Huge Power)
    azu.moves = ['waterfall', 'play_rough', 'swords_dance', 'aqua_jet'];
    simBattleState.party = [azu];
    simBattleState.bag.leftovers = 1;
    const eqRes = core.equipHeldItem(simBattleState, azu.uid, 'leftovers');
    assert.strictEqual(eqRes.ok, true, 'equipHeldItem leftovers must succeed');
    assert.strictEqual(azu.heldItem, 'leftovers');
    assert.strictEqual(simBattleState.bag.leftovers, 0);

    simBattleState.wildQueue = [{
      id: 'w_mimikyu', speciesId: 778, level: 25, gender: 'F', nature: 'jolly', moves: ['shadow_ball'],
      ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'cerulean_cave',
    }];
    // Turn 1: Waterfall hits Mimikyu -> Disguise busts!
    const mimiT1 = core.battleWild(simBattleState, 'w_mimikyu', 'ko', 'waterfall');
    assert.strictEqual(mimiT1.ok, true);
    assert.strictEqual(mimiT1.engine, '@pkmn/sim', 'Battle must run on official @pkmn/sim engine');
    assert(mimiT1.turnAnim.abilityEvents.some((e) => e.abilityEn === 'Disguise'), 'Mimikyu Disguise must trigger in @pkmn/sim!');
    assert.strictEqual(simBattleState.wildQueue[0].disguiseBroken, true, 'Mimikyu Disguise broken flag must persist on wild');

    // Turn 2: Swords Dance raises Azumarill Atk by +2!
    const mimiT2 = core.battleWild(simBattleState, 'w_mimikyu', 'ko', 'swords_dance');
    assert.strictEqual(mimiT2.ok, true);
    assert.strictEqual(mimiT2.turnAnim.leadBoosts.atk, 2, 'Swords Dance must boost lead Atk by +2 stages!');

    // Turn 3 (Switch Pokémon!): Switching to Wartortle MUST NOT repair wild Mimikyu's Disguise!
    const wartortle = core.createPokemonInstance(8, { level: 30, nature: 'modest', minIv: 25 });
    wartortle.moves = ['surf'];
    simBattleState.party.unshift(wartortle);
    simBattleState.wildQueue[0].activeBattle = null; // Also simulate after lead fainting!
    const mimiAfterSwitch = core.battleWild(simBattleState, 'w_mimikyu', 'weaken', 'surf');
    assert.strictEqual(mimiAfterSwitch.ok, true);
    assert(!mimiAfterSwitch.turnAnim.abilityEvents.some((e) => e.abilityEn === 'Disguise'), 'Mimikyu Disguise MUST NOT trigger again after switching or fainting!');
    assert(mimiAfterSwitch.turnAnim.actions.some((a) => a.side === 'lead' && a.damage > 10), 'Switched teammate must deal direct damage to already-busted Mimikyu!');

    // Turn 1 Weather Ability: Tyranitar Sand Stream summons Sandstorm!
    const ttar = core.createPokemonInstance(248, { level: 55, nature: 'adamant', minIv: 25 });
    simBattleState.party = [ttar, azu];
    simBattleState.wildQueue = [{
      id: 'w_snorlax', speciesId: 143, level: 50, gender: 'M', nature: 'careful',
      ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
      shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'victory_road',
    }];
    const sandT1 = core.battleWild(simBattleState, 'w_snorlax', 'ko', 'crunch');
    assert.strictEqual(sandT1.ok, true);
    assert.strictEqual(sandT1.turnAnim.weather, 'Sandstorm', 'Tyranitar Sand Stream must summon Sandstorm on Turn 1!');

    // Unequip returns Held Item to bag
    const uneqRes = core.equipHeldItem(simBattleState, azu.uid, null);
    assert.strictEqual(uneqRes.ok, true);
    assert.strictEqual(azu.heldItem, null);
    assert.strictEqual(simBattleState.bag.leftovers, 1);

    // 11. Test Official Level-Up Move Learning Choice + Coin-Buyable Single-Use TM
    const movesData = require('./core/moves-data.js');
    const learnState = core.createInitialSave(1); // Bulbasaur
    learnState.party[0].level = 17;
    learnState.party[0].moves = movesData.getMovesAtLevel(1, 17); // 4 moves: tackle, vine_whip, razor_leaf, sleep_powder
    learnState.bag.rare_candy = 1;
    const candyUp = core.useRareCandy(learnState, learnState.party[0].uid);
    assert.strictEqual(candyUp.ok, true);
    assert.strictEqual(learnState.party[0].level, 18);
    assert(learnState.pendingLearns.some((q) => q.moveId === 'seed_bomb'), 'Bulbasaur Lv.18 MUST queue official Seed Bomb learn prompt!');
    const req = learnState.pendingLearns.find((q) => q.moveId === 'seed_bomb');
    const learnRes = core.resolvePendingLearn(learnState, req.id, 2);
    assert.strictEqual(learnRes.ok, true);
    assert.strictEqual(learnState.party[0].moves[2], 'seed_bomb', 'Resolving learn slot 2 must replace move with Seed Bomb');

    // Coin-buyable single-use TM: buy with Coins -> teach once -> bag count drops to 0!
    learnState.coins = 2000;
    const buyTmRes = core.buyTm(learnState, 'tm_energy_ball');
    assert.strictEqual(buyTmRes.ok, true, 'buyTm with Coins must succeed');
    assert.strictEqual(learnState.bag.tm_energy_ball, 1);
    const teachSingleRes = core.teachTm(learnState, learnState.party[0].uid, 'tm_energy_ball', 0);
    assert.strictEqual(teachSingleRes.ok, true, 'Teaching bought TM must succeed');
    assert.strictEqual(learnState.bag.tm_energy_ball, 0, 'Single-use TM MUST be consumed after teaching once!');

    // 12. Authentic Gen 9 Battle Fidelity Suite (Persistent @pkmn/sim, Contact vs Non-Contact, Drain, Weather, Counterattacks)
    {
      const sim = require('./core/vendor/pkmn-sim.cjs');
      // 12a. All 93 moves match @pkmn/sim Gen 9 Dex on power, cat, pp, priority, contact
      for (const [mid, mv] of Object.entries(movesData.MOVES)) {
        const d = sim.Dex.moves.get(mv.en);
        assert(d && d.exists, `Move ${mid} (${mv.en}) must exist in @pkmn/sim Dex`);
        const dCat = d.category === 'Special' ? 'spec' : d.category === 'Status' ? 'status' : 'phys';
        assert.strictEqual(mv.power, d.basePower, `${mid} basePower mismatch`);
        assert.strictEqual(mv.cat, dCat, `${mid} category mismatch`);
        assert.strictEqual(mv.pp, d.pp, `${mid} pp mismatch`);
        assert.strictEqual(mv.priority || 0, d.priority || 0, `${mid} priority mismatch`);
        assert.strictEqual(Boolean(mv.contact), Boolean(d.flags && d.flags.contact), `${mid} contact flag mismatch`);
      }

      // 12b. Non-contact Confusion (念力) vs Flame Body (Larvesta) MUST NEVER trigger burn!
      for (let trial = 0; trial < 20; trial++) {
        const st = core.createInitialSave(1);
        const kirlia = core.createPokemonInstance(281, { level: 15, nature: 'modest', minIv: 20 });
        kirlia.moves = ['confusion', 'draining_kiss'];
        st.party = [kirlia];
        st.wildQueue = [{
          id: `w_larv_${trial}`, speciesId: 636, level: 25, gender: 'M', nature: 'careful',
          ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
          moves: ['tackle'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'viridian_forest',
        }];
        const r = core.battleWild(st, `w_larv_${trial}`, 'weaken', 'confusion');
        assert.strictEqual(r.ok, true);
        assert.strictEqual(r.engine, '@pkmn/sim');
        assert.strictEqual(kirlia.status, null, 'Non-contact Confusion MUST NEVER trigger Flame Body burn!');
      }

      // 12c. Contact Tackle vs Flame Body attributes burn to ATTACKER (contactAbility), NEVER defender!
      let sawFlameBody = false;
      for (let trial = 0; trial < 40 && !sawFlameBody; trial++) {
        const st = core.createInitialSave(1);
        const kirlia = core.createPokemonInstance(281, { level: 15, nature: 'adamant', minIv: 20 });
        kirlia.moves = ['tackle'];
        st.party = [kirlia];
        st.wildQueue = [{
          id: `w_fb_${trial}`, speciesId: 636, level: 25, gender: 'M', nature: 'careful',
          ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
          moves: ['tackle'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'viridian_forest',
        }];
        const r = core.battleWild(st, `w_fb_${trial}`, 'weaken', 'tackle');
        const leadAct = r.turnAnim.actions.find((a) => a.side === 'lead');
        if (kirlia.status === 'BRN') {
          sawFlameBody = true;
          assert.strictEqual(leadAct.inflictedStatus, null, 'Flame Body must NOT mark defender as burned');
          assert.strictEqual(leadAct.attackerInflictedStatus, 'BRN', 'Flame Body must mark attackerInflictedStatus');
          assert(leadAct.contactAbility && leadAct.contactAbility.abilityEn === 'Flame Body', 'Flame Body must populate contactAbility');
        }
      }
      assert(sawFlameBody, 'Contact Tackle vs Flame Body must trigger attacker burn within 40 trials');

      // 12d. Draining Kiss keeps defender hpAfter separate from attacker drainHeal!
      {
        const st = core.createInitialSave(1);
        const kirlia = core.createPokemonInstance(281, { level: 22, nature: 'modest', minIv: 20 });
        kirlia.moves = ['draining_kiss'];
        core.ensurePokemonHp(kirlia);
        kirlia.hp = Math.max(5, Math.floor(kirlia.maxHp * 0.5));
        const startHp = kirlia.hp;
        st.party = [kirlia];
        st.wildQueue = [{
          id: 'w_snor_dk', speciesId: 143, level: 30, gender: 'M', nature: 'careful',
          ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
          moves: ['splash'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'viridian_forest',
        }];
        const r = core.battleWild(st, 'w_snor_dk', 'weaken', 'draining_kiss');
        const la = r.turnAnim.actions.find((a) => a.side === 'lead');
        assert(la.damage > 0, 'Draining Kiss must deal damage');
        assert(la.drainHeal > 0, 'Draining Kiss must record drainHeal');
        assert(la.attackerHpAfter > startHp, 'Draining Kiss must heal attacker');
        assert.strictEqual(la.hpAfter, r.turnAnim.wildStartHp - la.damage, 'Defender hpAfter must NOT be overwritten by attacker heal');
      }

      // 12e. Persistent 2-turn Solar Beam (charge T1 -> fire T2) & 5-turn Drought weather expiration!
      {
        const st = core.createInitialSave(1);
        const venu = core.createPokemonInstance(3, { level: 35, nature: 'modest', minIv: 20 });
        venu.moves = ['solar_beam', 'tackle'];
        st.party = [venu];
        st.wildQueue = [{
          id: 'w_snor_sb', speciesId: 143, level: 55, gender: 'M', nature: 'careful',
          ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
          moves: ['splash'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'victory_road',
        }];
        const sb1 = core.battleWild(st, 'w_snor_sb', 'weaken', 'solar_beam');
        const la1 = sb1.turnAnim.actions.find((a) => a.side === 'lead');
        assert.strictEqual(la1.charging, true, 'Solar Beam outside sun must charge on Turn 1');
        assert.strictEqual(la1.damage, 0, 'Solar Beam charge turn deals 0 damage');
        const sb2 = core.battleWild(st, 'w_snor_sb', 'weaken', 'solar_beam');
        const la2 = sb2.turnAnim.actions.find((a) => a.side === 'lead');
        assert.strictEqual(la2.charging, false, 'Solar Beam must fire on Turn 2');
        assert(la2.damage > 20, 'Solar Beam Turn 2 must deal real damage');

        // 5-turn Drought (Ninetales Hidden Ability!) fades naturally!
        const stSun = core.createInitialSave(1);
        const ninetales = core.createPokemonInstance(38, { level: 40, nature: 'timid', minIv: 20, abilitySlot: 'H' });
        ninetales.moves = ['tackle'];
        stSun.party = [ninetales];
        stSun.wildQueue = [{
          id: 'w_snor_sun', speciesId: 143, level: 55, gender: 'M', nature: 'careful',
          ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
          moves: ['splash'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'victory_road',
        }];
        let endedWeather = null;
        for (let t = 1; t <= 6; t++) {
          const rt = core.battleWild(stSun, 'w_snor_sun', 'weaken', 'tackle');
          if (rt.turnAnim.weatherEnded) { endedWeather = rt.turnAnim.weatherEnded; break; }
        }
        assert.strictEqual(endedWeather, 'SunnyDay', 'Drought Sun must expire naturally after 5 turns!');
      }

      // 12f. Levitate immune to Earthquake & Water Absorb heals from Water Gun!
      {
        const st = core.createInitialSave(1);
        const garchomp = core.createPokemonInstance(445, { level: 40, nature: 'adamant', minIv: 20 });
        garchomp.moves = ['earthquake'];
        st.party = [garchomp];
        st.wildQueue = [{
          id: 'w_gastly_lev', speciesId: 92, level: 25, gender: 'M', nature: 'timid',
          ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
          moves: ['splash'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'cerulean_cave',
        }];
        const rLev = core.battleWild(st, 'w_gastly_lev', 'weaken', 'earthquake');
        const laLev = rLev.turnAnim.actions.find((a) => a.side === 'lead');
        assert.strictEqual(laLev.damage, 0, 'Levitate Gastly must take 0 damage from Earthquake');
        assert(laLev.abilityTrigger && laLev.abilityTrigger.abilityEn === 'Levitate', 'Levitate immunity must populate abilityTrigger');

        const squirt = core.createPokemonInstance(7, { level: 25, nature: 'modest', minIv: 20 });
        squirt.moves = ['water_gun'];
        st.party = [squirt];
        st.wildQueue = [{
          id: 'w_vap_wa', speciesId: 134, level: 30, gender: 'F', nature: 'calm',
          ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
          hp: 50, maxHp: 120, moves: ['splash'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'cerulean_cave',
        }];
        const rWa = core.battleWild(st, 'w_vap_wa', 'weaken', 'water_gun');
        const laWa = rWa.turnAnim.actions.find((a) => a.side === 'lead');
        assert(laWa.abilityTrigger && laWa.abilityTrigger.abilityEn === 'Water Absorb' && laWa.abilityTrigger.healAmount > 0, 'Water Absorb must heal injured Vaporeon!');
      }

      // 12g. In-battle Medicine & Poké Ball miss counterattacks run through @pkmn/sim!
      {
        const st = core.createInitialSave(1);
        const char = core.createPokemonInstance(6, { level: 30, nature: 'timid', minIv: 20 });
        char.moves = ['tackle'];
        core.ensurePokemonHp(char);
        char.hp = Math.max(10, char.maxHp - 25);
        st.party = [char];
        st.bag.potion = 2;
        st.wildQueue = [{
          id: 'w_snor_med', speciesId: 143, level: 25, gender: 'M', nature: 'adamant',
          ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
          moves: ['body_slam'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'viridian_forest',
        }];
        const medRes = core.useMedicine(st, char.uid, 'potion', 'w_snor_med');
        assert.strictEqual(medRes.ok, true);
        assert.strictEqual(medRes.engine, '@pkmn/sim', 'In-battle medicine counterattack must run through @pkmn/sim!');
        assert(medRes.counterAction && medRes.counterAnim, 'In-battle medicine must return counterAction & counterAnim');
      }

      // 12h. Codex Desktop Watcher regression: 32KB+ session_meta, old date folder resume, partial line flush, subagent block
      {
        const { createCodexWatcher, isManualCodexSession } = require('./core/codex-watcher.js');
        const codexTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'poke-ranch-codex-big-'));
        const oldDir = path.join(codexTmp, '2026', '11', '01');
        fs.mkdirSync(oldDir, { recursive: true });
        const bigInstr = 'x'.repeat(32000);
        const bigManualFile = path.join(oldDir, 'rollout-old-manual.jsonl');
        const bigSubagentFile = path.join(oldDir, 'rollout-old-subagent.jsonl');
        fs.writeFileSync(
          bigManualFile,
          JSON.stringify({ type: 'session_meta', payload: { source: 'vscode', originator: 'Codex Desktop', base_instructions: { text: bigInstr } } }) + '\n',
          'utf8'
        );
        fs.writeFileSync(
          bigSubagentFile,
          JSON.stringify({ type: 'session_meta', payload: { source: { subagent: 'thread_spawn' }, originator: 'Codex Desktop', base_instructions: { text: bigInstr } } }) + '\n',
          'utf8'
        );
        assert.strictEqual(isManualCodexSession(bigManualFile), true, '32KB+ Codex Desktop session_meta MUST be detected as manual!');
        assert.strictEqual(isManualCodexSession(bigSubagentFile), false, '32KB+ Codex subagent session_meta MUST still be rejected!');

        const hits = [];
        const watcher = createCodexWatcher((m) => hits.push(m), {
          sessionsDir: codexTmp,
          claimsDir: path.join(codexTmp, 'claims'),
          intervalMs: 999999,
        });
        watcher.start();
        watcher.stop(); // manual polling via pollNow()
        // Append partial line without newline first -> must NOT drop!
        const userLine = JSON.stringify({ type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: '帮我检查一下代码' }] } });
        fs.appendFileSync(bigManualFile, userLine.slice(0, 40), 'utf8');
        watcher.pollNow();
        assert.strictEqual(hits.length, 0, 'Incomplete line without newline must wait');
        fs.appendFileSync(bigManualFile, userLine.slice(40) + '\n', 'utf8');
        fs.appendFileSync(bigSubagentFile, userLine + '\n', 'utf8');
        watcher.pollNow();
        assert.strictEqual(hits.length, 1, 'Resumed old-folder 32KB Codex Desktop prompt must trigger exactly once (subagent ignored)!');
        assert.strictEqual(hits[0].source, 'codex');
        fs.rmSync(codexTmp, { recursive: true, force: true });
      }
    }

    // 13. Persistent Cross-Battle PP, Pressure, Struggle, Elixir & Tactical Wild Battle AI Suite
    {
      const battleAi = require('./core/battle-ai.js');
      // 13a. Cross-battle persistent PP + Pressure 2-PP drain + Poké Center refill
      const ppState = core.createInitialSave(1);
      const char = core.createPokemonInstance(6, { level: 35, nature: 'timid', minIv: 20 });
      char.moves = ['flamethrower', 'air_slash'];
      core.ensurePokemonPp(char);
      assert.strictEqual(char.movePp.flamethrower, 15);
      ppState.party = [char];
      ppState.wildQueue = [
        { id: 'w_pp_1', speciesId: 143, level: 30, gender: 'M', nature: 'careful', ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 }, moves: ['splash'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'victory_road' },
        { id: 'w_pp_2', speciesId: 150, level: 30, gender: 'N', nature: 'timid', ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 }, moves: ['splash'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'cerulean_cave' },
      ];
      const t1 = core.battleWild(ppState, 'w_pp_1', 'weaken', 'flamethrower');
      assert.strictEqual(t1.ok, true);
      assert.strictEqual(char.movePp.flamethrower, 14, 'PP must persist on lead after Encounter #1');
      assert.strictEqual(core.enrichStateForClient(ppState).partyNeedsHeal, true, 'Depleted PP must light up Poké Center heal');
      // Encounter #2 vs Mewtwo (Pressure) must deduct 2 PP (14 -> 12)!
      const t2 = core.battleWild(ppState, 'w_pp_2', 'weaken', 'flamethrower');
      assert.strictEqual(t2.ok, true);
      assert.strictEqual(char.movePp.flamethrower, 12, 'Mewtwo Pressure must deduct 2 PP persistently (14 -> 12)!');

      // 13b. Elixir (+10 PP) & Max Elixir (full PP) + Struggle at 0 PP
      char.movePp.flamethrower = 0;
      char.movePp.air_slash = 0;
      ppState.wildQueue[0].activeBattle = null;
      const stg = core.battleWild(ppState, 'w_pp_1', 'weaken', 'struggle');
      assert.strictEqual(stg.ok, true, '0-PP Struggle must execute cleanly');
      assert.strictEqual(stg.engine, '@pkmn/sim');
      assert(stg.turnAnim.actions.some((a) => a.side === 'lead' && a.move.id === 'struggle'), 'Lead action must be Struggle');
      assert(stg.turnAnim.statusTicks.some((tk) => tk.side === 'lead' && tk.status === 'RECOIL'), 'Struggle must incur recoil');

      ppState.bag.elixir = 1;
      ppState.bag.max_elixir = 1;
      const elxRes = core.useMedicine(ppState, char.uid, 'elixir', 'w_pp_1');
      assert.strictEqual(elxRes.ok, true, 'In-battle Elixir must succeed');
      assert.strictEqual(elxRes.engine, '@pkmn/sim');
      assert.strictEqual(char.movePp.flamethrower, 10, 'Elixir must restore +10 PP');
      const maxElxRes = core.useMedicine(ppState, char.uid, 'max_elixir');
      assert.strictEqual(maxElxRes.ok, true, 'Out-of-battle Max Elixir must succeed');
      assert.strictEqual(char.movePp.flamethrower, 15, 'Max Elixir must restore full PP');
      assert.strictEqual(char.movePp.air_slash, 15);

      // Poké Center restores depleted PP
      char.movePp.flamethrower = 3;
      const healRes = core.healParty(ppState);
      assert.strictEqual(healRes.ok, true);
      assert.strictEqual(char.movePp.flamethrower, 15, 'Poké Center must restore full PP');

      // 13c. Tactical Wild Battle AI (Levitate, Water Absorb, Flash Fire, Priority KO, Recover, Solar Beam Sun, Out-of-PP Struggle)
      const { SPECIES_BY_ID } = require('./core/species-data.js');
      const garchomp = { speciesId: 445, level: 45, hp: 160, maxHp: 160, moves: ['earthquake', 'dragon_claw'], movePp: { earthquake: 10, dragon_claw: 15 } };
      const gengar = core.createPokemonInstance(92, { level: 35, nature: 'timid', minIv: 20 }); // Levitate
      const aiLev = battleAi.chooseWildMove({
        wild: garchomp, wildSp: SPECIES_BY_ID.get(445), wildStats: { maxHp: 160, atk: 130, def: 95, spa: 80, spd: 85, spe: 102 },
        wildMoves: garchomp.moves, wildMovePp: garchomp.movePp,
        lead: gengar, leadSp: SPECIES_BY_ID.get(92), leadStats: core.calcBattleStats(gengar),
        deterministic: true,
      });
      assert.strictEqual(aiLev.moveId, 'dragon_claw', 'Wild AI must avoid Earthquake into Levitate!');

      const vap = core.createPokemonInstance(134, { level: 35, nature: 'calm', minIv: 20 }); // Water Absorb
      const blastoise = { speciesId: 9, level: 40, hp: 130, maxHp: 130, moves: ['surf', 'bite'], movePp: { surf: 15, bite: 25 } };
      const aiWa = battleAi.chooseWildMove({
        wild: blastoise, wildSp: SPECIES_BY_ID.get(9), wildStats: { maxHp: 130, atk: 83, def: 100, spa: 85, spd: 105, spe: 78 },
        wildMoves: blastoise.moves, wildMovePp: blastoise.movePp,
        lead: vap, leadSp: SPECIES_BY_ID.get(134), leadStats: core.calcBattleStats(vap),
        deterministic: true,
      });
      assert.strictEqual(aiWa.moveId, 'bite', 'Wild AI must avoid Water moves into Water Absorb!');

      // Priority KO finish
      const lowLead = core.createPokemonInstance(25, { level: 35, nature: 'timid', minIv: 20 });
      core.ensurePokemonHp(lowLead);
      lowLead.hp = 12;
      const scizor = { speciesId: 212, level: 35, hp: 100, maxHp: 100, moves: ['bullet_punch', 'x_scissor'], movePp: { bullet_punch: 30, x_scissor: 15 } };
      const aiPrio = battleAi.chooseWildMove({
        wild: scizor, wildSp: SPECIES_BY_ID.get(212), wildStats: { maxHp: 100, atk: 120, def: 90, spa: 50, spd: 70, spe: 55 },
        wildMoves: scizor.moves, wildMovePp: scizor.movePp,
        lead: lowLead, leadSp: SPECIES_BY_ID.get(25), leadStats: core.calcBattleStats(lowLead),
        deterministic: true,
      });
      assert.strictEqual(aiPrio.moveId, 'bullet_punch', 'Wild AI must use Priority Bullet Punch to secure KO against faster low-HP foe!');

      // Solar Beam in Sun vs Non-Sun
      const venu = { speciesId: 3, level: 40, hp: 120, maxHp: 120, moves: ['solar_beam', 'energy_ball'], movePp: { solar_beam: 10, energy_ball: 10 } };
      const snor = core.createPokemonInstance(143, { level: 40, nature: 'careful', minIv: 20 });
      const aiSun = battleAi.chooseWildMove({
        wild: venu, wildSp: SPECIES_BY_ID.get(3), wildStats: { maxHp: 120, atk: 82, def: 83, spa: 100, spd: 100, spe: 80 },
        wildMoves: venu.moves, wildMovePp: venu.movePp,
        lead: snor, leadSp: SPECIES_BY_ID.get(143), leadStats: core.calcBattleStats(snor),
        weather: 'SunnyDay', deterministic: true,
      });
      const aiNoSun = battleAi.chooseWildMove({
        wild: venu, wildSp: SPECIES_BY_ID.get(3), wildStats: { maxHp: 120, atk: 82, def: 83, spa: 100, spd: 100, spe: 80 },
        wildMoves: venu.moves, wildMovePp: venu.movePp,
        lead: snor, leadSp: SPECIES_BY_ID.get(143), leadStats: core.calcBattleStats(snor),
        weather: null, deterministic: true,
      });
      assert.strictEqual(aiSun.moveId, 'solar_beam', 'Wild AI must favor instant Solar Beam in Sun!');
      assert.strictEqual(aiNoSun.moveId, 'energy_ball', 'Wild AI must favor Energy Ball over 2-turn Solar Beam outside Sun!');

      // Out-of-PP Wild -> Struggle
      const dryWild = { speciesId: 143, level: 30, hp: 100, maxHp: 100, moves: ['body_slam'], movePp: { body_slam: 0 } };
      const aiDry = battleAi.chooseWildMove({
        wild: dryWild, wildSp: SPECIES_BY_ID.get(143), wildStats: { maxHp: 100, atk: 90, def: 60, spa: 50, spd: 90, spe: 30 },
        wildMoves: dryWild.moves, wildMovePp: dryWild.movePp,
        lead: snor, leadSp: SPECIES_BY_ID.get(143), leadStats: core.calcBattleStats(snor),
        deterministic: true,
      });
      assert.strictEqual(aiDry.allOutOfPp, true);
      assert.strictEqual(aiDry.moveId, 'struggle', 'Wild AI with 0 PP must return Struggle!');
    }

    // 14. Authentic Gen 9 Turn-Order, Voluntary/Faint/U-turn Switch & Effective Speed Suite
    {
      // 14a. Voluntary Switch (Pre-Turn-1 & Mid-Battle): incoming mon enters FIRST, fires Intimidate, THEN wild attacks!
      const swState = core.createInitialSave(1);
      const pika = core.createPokemonInstance(25, { level: 25, nature: 'timid', minIv: 20 });
      pika.moves = ['thunderbolt'];
      const gyara = core.createPokemonInstance(130, { level: 30, nature: 'adamant', minIv: 25 }); // Intimidate
      gyara.moves = ['waterfall'];
      core.ensurePokemonHp(pika);
      core.ensurePokemonHp(gyara);
      const gyaraFullHp = gyara.hp;
      swState.party = [pika, gyara];
      swState.wildQueue = [{
        id: 'w_sw_vol', speciesId: 143, level: 28, gender: 'M', nature: 'adamant',
        ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
        moves: ['body_slam'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'victory_road',
      }];
      const volSw = core.switchBattlePokemon(swState, 'w_sw_vol', gyara.uid);
      assert.strictEqual(volSw.ok, true);
      assert.strictEqual(volSw.engine, '@pkmn/sim');
      assert.strictEqual(volSw.switchType, 'voluntary');
      assert.strictEqual(volSw.isForcedSwitch, false);
      assert.strictEqual(swState.party[0].uid, gyara.uid, 'Gyarados must become party[0]');
      assert.strictEqual(volSw.leadStartHp, gyaraFullHp, 'leadStartHp must be pre-counterattack HP (zero HP-spoiler!)');
      assert.strictEqual(volSw.wildBoosts.atk, -1, 'Gyarados Intimidate must lower wild Atk to -1 BEFORE wild attacks!');
      assert(volSw.abilityEvents.some((e) => e.abilityEn === 'Intimidate'), 'Switch-in Intimidate banner must emit');
      assert(volSw.counterAnim.actions.some((a) => a.side === 'wild' && a.damage > 0), 'Wild Pokémon MUST immediately attack on voluntary switch!');
      assert(gyara.hp < gyaraFullHp, 'Incoming Gyarados must take damage from wild attack on voluntary switch');

      // 14b. Post-Faint Switch: replacement enters & fires ability, wild does NOT get a free extra attack!
      const fntState = core.createInitialSave(1);
      const lowPika = core.createPokemonInstance(25, { level: 10, nature: 'timid', minIv: 10 });
      lowPika.moves = ['tackle'];
      core.ensurePokemonHp(lowPika);
      lowPika.hp = 1;
      const ninetales = core.createPokemonInstance(38, { level: 30, nature: 'timid', minIv: 20, abilitySlot: 'H' }); // Drought (HA)
      ninetales.moves = ['flamethrower'];
      core.ensurePokemonHp(ninetales);
      const nineFullHp = ninetales.hp;
      fntState.party = [lowPika, ninetales];
      fntState.wildQueue = [{
        id: 'w_sw_fnt', speciesId: 143, level: 35, gender: 'M', nature: 'adamant',
        ivs: { hp: 20, atk: 20, def: 20, spa: 20, spd: 20, spe: 20 },
        moves: ['body_slam'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'victory_road',
      }];
      const fntTurn = core.battleWild(fntState, 'w_sw_fnt', 'ko', 'tackle');
      assert.strictEqual(fntTurn.outcome, 'fainted');
      assert.strictEqual(fntTurn.needsSwitch, true);
      assert.strictEqual(fntTurn.switchReason, 'fainted');
      const fntSw = core.switchBattlePokemon(fntState, 'w_sw_fnt', ninetales.uid);
      assert.strictEqual(fntSw.ok, true);
      assert.strictEqual(fntSw.switchType, 'fainted');
      assert.strictEqual(fntSw.isForcedSwitch, true);
      assert.strictEqual(fntSw.weather, 'SunnyDay', 'Post-faint replacement Ninetales must trigger Drought immediately!');
      assert.strictEqual(fntSw.counterAnim.actions.length, 0, 'Wild Pokémon MUST NOT attack during a post-faint replacement!');
      assert.strictEqual(ninetales.hp, nineFullHp, 'Post-faint replacement must enter unscathed');

      // 14c. Faster U-turn Pivot: Scizor hits with U-turn -> pauses mid-turn -> Gyarados switches in (Intimidate!) -> wild finishes turn!
      const utState = core.createInitialSave(1);
      const scizor = core.createPokemonInstance(212, { level: 38, nature: 'jolly', minIv: 31 });
      scizor.moves = ['u_turn'];
      const gyara2 = core.createPokemonInstance(130, { level: 38, nature: 'impish', minIv: 25 });
      gyara2.moves = ['waterfall'];
      core.ensurePokemonHp(scizor);
      core.ensurePokemonHp(gyara2);
      const gyara2Full = gyara2.hp;
      utState.party = [scizor, gyara2];
      utState.wildQueue = [{
        id: 'w_uturn_fast', speciesId: 143, level: 35, gender: 'M', nature: 'brave',
        ivs: { hp: 25, atk: 20, def: 25, spa: 20, spd: 25, spe: 0 },
        moves: ['body_slam'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'victory_road',
      }];
      const utTurn = core.battleWild(utState, 'w_uturn_fast', 'weaken', 'u_turn');
      assert.strictEqual(utTurn.ok, true);
      assert.strictEqual(utTurn.needsSwitch, true, 'Faster U-turn with bench teammate must request pivot switch');
      assert.strictEqual(utTurn.switchReason, 'pivot');
      assert.strictEqual(utTurn.turnAnim.actions.length, 1, 'Wild has not attacked yet when faster U-turn pauses mid-turn');
      // Attempting another attack before completing U-turn switch must reject cleanly!
      const blockedMove = core.battleWild(utState, 'w_uturn_fast', 'weaken', 'u_turn');
      assert.strictEqual(blockedMove.ok, false, 'Cannot attack before resolving U-turn pivot switch');
      const utSw = core.switchBattlePokemon(utState, 'w_uturn_fast', gyara2.uid);
      assert.strictEqual(utSw.ok, true);
      assert.strictEqual(utSw.switchType, 'pivot');
      assert.strictEqual(utSw.wildBoosts.atk, -1, 'Pivoted-in Gyarados must Intimidate BEFORE wild executes pending move!');
      assert(utSw.counterAnim.actions.some((a) => a.side === 'wild' && a.damage > 0), 'Wild must execute its pending Turn-1 attack on pivoted-in Gyarados');
      assert(gyara2.hp < gyara2Full);

      // 14d. Priority Move Order & speedReasonZh + Outrage Trapped Guard + Effective Speed + In-Battle Berry Counterattack
      const prioSt = core.createInitialSave(1);
      const slowScizor = core.createPokemonInstance(212, { level: 25, nature: 'brave', minIv: 15 });
      slowScizor.moves = ['bullet_punch', 'outrage'];
      const benchMate = core.createPokemonInstance(7, { level: 20, nature: 'bold', minIv: 15 });
      prioSt.party = [slowScizor, benchMate];
      prioSt.bag.razz_berry = 2;
      prioSt.wildQueue = [{
        id: 'w_prio_fast', speciesId: 26, level: 32, gender: 'M', nature: 'timid',
        ivs: { hp: 25, atk: 20, def: 20, spa: 20, spd: 20, spe: 31 },
        moves: ['swift'], shiny: false, fedBerry: false, weakened: false, throws: 0, zoneId: 'victory_road',
      }];
      const prioRes = core.battleWild(prioSt, 'w_prio_fast', 'weaken', 'bullet_punch');
      assert.strictEqual(prioRes.ok, true);
      assert.strictEqual(prioRes.turnAnim.playerFirst, true, 'Slower Scizor using Bullet Punch (+1) MUST move before faster Raichu!');
      assert(prioRes.turnAnim.speedReasonZh.includes('先制'), 'speedReasonZh must explicitly cite Priority (+1)!');

      // In-battle Razz Berry consumes turn and triggers @pkmn/sim wild counterattack
      const berryRes = core.feedBerry(prioSt, 'w_prio_fast', true);
      assert.strictEqual(berryRes.ok, true);
      assert.strictEqual(berryRes.engine, '@pkmn/sim', 'In-battle Razz Berry must run wild counterattack via @pkmn/sim');
      assert(berryRes.counterAction && berryRes.counterAnim);

      // Outrage locks & traps active mon (voluntary switch rejected!)
      const outRes = core.battleWild(prioSt, 'w_prio_fast', 'weaken', 'outrage');
      assert.strictEqual(outRes.ok, true);
      if (outRes.trapped) {
        const trapSw = core.switchBattlePokemon(prioSt, 'w_prio_fast', benchMate.uid);
        assert.strictEqual(trapSw.ok, false, 'Cannot switch out while locked in Outrage');
        assert.strictEqual(trapSw.trapped, true);
      }

      // Effective Speed helper (Dragon Dance +1, PAR 0.5x, Swift Swim 2x in Rain, Chlorophyll 2x in Sun)
      assert.strictEqual(core.calcEffectiveSpeed(100, 1, null, null, null), 150);
      assert.strictEqual(core.calcEffectiveSpeed(100, 0, 'PAR', null, null), 50);
      assert.strictEqual(core.calcEffectiveSpeed(80, 0, null, 'swift_swim', 'RainDance'), 160);
      assert.strictEqual(core.calcEffectiveSpeed(80, 0, null, 'chlorophyll', 'SunnyDay'), 160);
    }

    // 15. Test 180+ Pokédex Lore, Move Descriptions, Large Complex Dungeon, NPC Trainer 2x EXP & 6-Stat Summary
    {
      const speciesData = require('./core/species-data.js');
      assert(speciesData.SPECIES_LIST.length >= 160, `Expected >= 160 Pokémon species, got ${speciesData.SPECIES_LIST.length}`);
      for (const sp of speciesData.SPECIES_LIST) {
        assert(sp.dexZh && sp.dexZh.length >= 12, `Species #${sp.id} (${sp.zh}) must have Pokédex description dexZh`);
        assert(sp.dexEn && sp.dexEn.length >= 15, `Species #${sp.id} (${sp.en}) must have Pokédex description dexEn`);
        assert(sp.genusZh && sp.genusEn, `Species #${sp.id} must have genusZh and genusEn`);
        assert(sp.baseStats && sp.baseStats.hp > 0 && sp.baseStats.spe > 0, `Species #${sp.id} must have valid 6 baseStats`);
      }
      for (const [mid, mv] of Object.entries(movesData.MOVES)) {
        assert(mv.desc && mv.desc.length >= 6, `Move ${mid} must have Chinese description desc`);
        assert(mv.descEn && mv.descEn.length >= 8, `Move ${mid} must have English description descEn`);
        assert(mv.acc === true || (typeof mv.acc === 'number' && mv.acc > 0 && mv.acc <= 100), `Move ${mid} must have valid accuracy acc`);
      }

      // Large complex default BSP dungeon + non-blocking trainerSpots
      const bigDg = dungeonGen.generateBspDungeon({ seed: 20261224, zoneId: 'viridian_forest', floor: 5 });
      assert(bigDg.cols >= 44 && bigDg.rows >= 36, `Default dungeon must be large & vertically extended (>=44x36), got ${bigDg.cols}x${bigDg.rows}`);
      assert(bigDg.rooms.length >= 9, `Complex BSP dungeon must carve >= 9 rooms, got ${bigDg.rooms.length}`);
      assert(Array.isArray(bigDg.trainerSpots) && bigDg.trainerSpots.length >= 2, 'Complex dungeon must provide non-blocking trainerSpots');
      for (const ts of bigDg.trainerSpots) {
        const walkAround = (x, y) => !(x === ts.x && y === ts.y) && [0, 1, 2, 5].includes(bigDg.grid[y]?.[x]);
        const detour = overworld.findPathAStar(walkAround, bigDg.cols, bigDg.rows, bigDg.spawn.x, bigDg.spawn.y, bigDg.stairs.x, bigDg.stairs.y, false);
        assert(detour.length > 0, `Trainer at (${ts.x},${ts.y}) must never hard-block path from spawn to stairs!`);
      }

      // Every descended floor spawns at least 1 Dungeon NPC Trainer; Trainer awards exact 2.0x Wild Grass EXP & blocks balls/run!
      const trnSt = core.createInitialSave(4);
      trnSt.dungeon.floorCredits = 2;
      const dFloor = core.descendDungeonFloor(trnSt);
      assert.strictEqual(dFloor.ok, true);
      assert(trnSt.wildQueue.some((w) => w.isTrainer), 'Descending to a new floor MUST spawn at least 1 Dungeon NPC Trainer');

      // Exact 2x EXP verification (identical opponent species & level: wild vs trainer)
      const expWildSt = core.createInitialSave(4);
      const heroW = core.createPokemonInstance(6, { level: 45, nature: 'modest', minIv: 31 });
      heroW.moves = ['flamethrower'];
      expWildSt.party = [heroW];
      expWildSt.wildQueue = [{
        id: 'w_cmp_grass', speciesId: 25, level: 12, gender: 'M', nature: 'hardy',
        ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
        moves: ['tackle'], shiny: false, zoneId: 'viridian_forest',
      }];
      const grassKo = core.battleWild(expWildSt, 'w_cmp_grass', 'ko', 'flamethrower');
      assert.strictEqual(grassKo.outcome, 'ko');

      const expTrnSt = core.createInitialSave(4);
      const heroT = core.createPokemonInstance(6, { level: 45, nature: 'modest', minIv: 31 });
      heroT.moves = ['flamethrower'];
      expTrnSt.party = [heroT];
      expTrnSt.wildQueue = [{
        id: 'w_cmp_trn', isTrainer: true,
        trainer: { classZh: '短裤小子', classEn: 'Youngster', nameZh: '阿弘', nameEn: 'Joey', titleZh: '短裤小子 阿弘', titleEn: 'Youngster Joey', variant: 'youngster' },
        speciesId: 25, level: 12, gender: 'M', nature: 'hardy',
        ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
        moves: ['tackle'], shiny: false, zoneId: 'viridian_forest',
      }];
      // Throwing ball or running in-battle against Trainer MUST be blocked!
      const ballBlocked = core.throwBall(expTrnSt, 'w_cmp_trn', 'poke_ball', true);
      assert.strictEqual(ballBlocked.ok, false, 'Cannot throw Poké Ball at Trainer Pokémon');
      assert.strictEqual(ballBlocked.blockedTrainer, true);
      const runBlocked = core.fleeWild(expTrnSt, 'w_cmp_trn', true);
      assert.strictEqual(runBlocked.ok, false, 'Cannot flee from active Trainer Battle');
      assert.strictEqual(runBlocked.blockedTrainer, true);

      const trnKo = core.battleWild(expTrnSt, 'w_cmp_trn', 'ko', 'flamethrower');
      assert.strictEqual(trnKo.outcome, 'ko');
      assert.strictEqual(trnKo.expGain, grassKo.expGain * 2, `Trainer battle EXP (${trnKo.expGain}) MUST be exact 2x wild grass EXP (${grassKo.expGain})`);

      // Dynamic difficulty-scaled multi-Pokémon Trainer Gauntlet (high zone + full party -> 3-6 Pokémon; KO triggers trainer_next -> ko!)
      const hardSt = core.createInitialSave(6);
      hardSt.zoneId = 'paldea_crater';
      hardSt.dungeon.floor = 25;
      hardSt.party = [6, 134, 448, 658, 282, 25].map((id) => {
        const m = core.createPokemonInstance(id, { level: 85, nature: 'modest', minIv: 31 });
        m.moves = ['flamethrower', 'air_slash', 'thunderbolt', 'surf'];
        return m;
      });
      const hardTrn = core.spawnFloorTrainer(hardSt);
      assert(Array.isArray(hardTrn.trainerParty) && hardTrn.trainerParty.length >= 3 && hardTrn.trainerParty.length <= 6,
        `High-difficulty Area Zero trainer with full party must carry 3–6 Pokémon, got ${hardTrn.trainerParty?.length}`);
      const enrHard = core.enrichStateForClient(hardSt).wildQueue.find((w) => w.id === hardTrn.id);
      assert.strictEqual(enrHard.trainerTeamTotal, hardTrn.trainerParty.length);
      assert.strictEqual(enrHard.trainerTeamAlive, hardTrn.trainerParty.length);
      hardTrn.hp = 1;
      const firstKo = core.battleWild(hardSt, hardTrn.id, 'ko', 'flamethrower');
      assert.strictEqual(firstKo.outcome, 'trainer_next', `KOing 1st of ${hardTrn.trainerParty.length} trainer Pokémon must trigger trainer_next`);
      assert(firstKo.expGain > 0 && firstKo.nextTrainerMon && firstKo.nextTrainerMon.alive === hardTrn.trainerParty.length - 1);
      assert(hardSt.wildQueue.some((w) => w.id === hardTrn.id), 'Trainer must remain in wildQueue until final Pokémon faints');

      // Enriched client state exposes 6 battleStats, natureUp/natureDown, and move descriptions
      const clientEnriched = core.enrichStateForClient(expTrnSt);
      const p0 = clientEnriched.party[0];
      assert(p0.battleStats && p0.battleStats.maxHp > 50 && p0.battleStats.spa > 50, 'Enriched Pokémon must expose real 6 battleStats');
      assert.strictEqual(p0.natureUp, 'spa');
      assert.strictEqual(p0.natureDown, 'atk');
      assert(p0.moveDetails[0].desc && p0.moveDetails[0].descEn, 'Enriched moveDetails must carry desc & descEn');

      // Evolution-stage legality enforcement: Lv.8 Pidgeotto -> Pidgey, Lv.5 Butterfree -> Caterpie, Lv.8 Butterfree -> Metapod, Lv.18 Pidgeotto -> Pidgeotto
      assert.strictEqual(core.enforceEvolutionStageForLevel(17, 8), 16, 'Lv.8 Pidgeotto must devolve to Pidgey (#16)');
      assert.strictEqual(core.enforceEvolutionStageForLevel(17, 18), 17, 'Lv.18 Pidgeotto stays Pidgeotto (#17)');
      assert.strictEqual(core.enforceEvolutionStageForLevel(12, 5), 10, 'Lv.5 Butterfree must devolve to Caterpie (#10)');
      assert.strictEqual(core.enforceEvolutionStageForLevel(12, 8), 11, 'Lv.8 Butterfree must devolve to Metapod (#11)');
      assert.strictEqual(core.enforceEvolutionStageForLevel(12, 10), 12, 'Lv.10 Butterfree stays Butterfree (#12)');
      assert.strictEqual(core.enforceEvolutionStageForLevel(80, 20), 79, 'Lv.20 Slowbro must devolve to Slowpoke (#79)');
      // 160 wild spawns across all 4 zones must NEVER violate evolution-stage level rules
      for (const zId of ['viridian_forest', 'cerulean_cave', 'victory_road', 'paldea_crater']) {
        const evoSt = core.createInitialSave(1);
        evoSt.zoneId = zId;
        for (let k = 0; k < 40; k++) {
          const w = core.spawnWildEncounter(evoSt);
          assert.strictEqual(
            core.enforceEvolutionStageForLevel(w.speciesId, w.level),
            w.speciesId,
            `Wild #${w.speciesId} Lv.${w.level} in ${zId} violated evolution level rule`
          );
        }
      }

      // Authentic Multi-Ability & Hidden Ability (梦特性) verification
      const haCharmander = core.createPokemonInstance(4, { level: 16, abilitySlot: 'H' });
      assert.strictEqual(haCharmander.abilityId, 'solar_power', 'Charmander HA must be Solar Power');
      assert.strictEqual(haCharmander.isHiddenAbility, true);
      const evoAbSt = core.createInitialSave(4);
      evoAbSt.party = [haCharmander];
      const evoAbRes = core.evolvePokemon(evoAbSt, haCharmander.uid, 5);
      assert.strictEqual(evoAbRes.ok, true);
      assert.strictEqual(haCharmander.abilityId, 'solar_power', 'Evolving HA Charmander must preserve HA Solar Power on Charmeleon');
      assert.strictEqual(haCharmander.isHiddenAbility, true);

      const azuMon = core.createPokemonInstance(184, { level: 20, abilitySlot: '1' });
      assert.strictEqual(core.getPokemonAbility(azuMon).id, 'huge_power', 'Azumarill slot 1 must be Huge Power');
      const azuHa = core.createPokemonInstance(184, { level: 20, abilitySlot: 'H' });
      assert.strictEqual(core.getPokemonAbility(azuHa).id, 'sap_sipper', 'Azumarill HA must be Sap Sipper');
    }

    console.log('ALL POKE-RANCH PLUGIN & MCP APP TESTS PASSED!');
  } finally {
    child.kill('SIGTERM');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  child.kill('SIGTERM');
  process.exit(1);
});
