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

    const langEn = await rpc('tools/call', { name: 'ranch_action', arguments: { type: 'set_lang', lang: 'en' } });
    assert.strictEqual(langEn.result?.structuredContent?.state?.lang, 'en', 'set_lang en must persist');
    const openEn = await rpc('tools/call', { name: 'open_ranch', arguments: {} });
    assert(openEn.result?.content?.[0]?.text?.includes('PokéRanch opened'), 'open_ranch must summarize in English when lang=en');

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
