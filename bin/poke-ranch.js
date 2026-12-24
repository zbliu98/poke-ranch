#!/usr/bin/env node
// Universal Cross-User CLI for PokéRanch (macOS / Linux / Windows)
// Commands:
//   poke-ranch install    -> Installs Antigravity Plugin (MCP App + Hook), Claude Code hook, and Codex helper
//   poke-ranch uninstall  -> Cleanly removes installed plugin & hooks (preserves ~/.poke-ranch/save.json)
//   poke-ranch serve      -> Starts local web ranch (127.0.0.1:8766) + Codex watcher
//   poke-ranch status     -> Displays detected AI tools and current save summary
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execFileSync } = require('child_process');
const core = require('../core/game-core.js');

const PKG_ROOT = path.resolve(__dirname, '..');
const HOME = os.homedir();
const AGY_PLUGIN_DIR = path.join(HOME, '.gemini', 'config', 'plugins', 'poke-ranch');
const GEMINI_CLI_SETTINGS = path.join(HOME, '.gemini', 'settings.json');
const CLAUDE_SETTINGS = path.join(HOME, '.claude', 'settings.json');
const CODEX_DIR = path.join(HOME, '.codex');
const DSH_HOME = process.env.DSH_HOME || path.join(HOME, '.dsh');
const CURSOR_HOOKS = path.join(HOME, '.cursor', 'hooks.json');
const WINDSURF_HOOKS = path.join(HOME, '.codeium', 'windsurf', 'hooks.json');
const OPENCODE_PLUGINS_DIR = path.join(HOME, '.config', 'opencode', 'plugins');
const OPENCODE_PLUGIN_FILE = path.join(OPENCODE_PLUGINS_DIR, 'poke-ranch.js');
const RUNTIME_ITEMS = [
  'plugin.json',
  'hooks.json',
  'mcp_config.json',
  'README.md',
  'adapters',
  'assets',
  'core',
  'hooks',
  'server',
  'skills',
  'web',
];

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function installAntigravityPlugin() {
  fs.rmSync(AGY_PLUGIN_DIR, { recursive: true, force: true });
  fs.mkdirSync(AGY_PLUGIN_DIR, { recursive: true });
  for (const item of RUNTIME_ITEMS) {
    const src = path.join(PKG_ROOT, item);
    if (fs.existsSync(src)) {
      copyRecursive(src, path.join(AGY_PLUGIN_DIR, item));
    }
  }
  // Ensure executable bits on Unix
  if (process.platform !== 'win32') {
    for (const rel of ['hooks/on-prompt.js', 'server/mcp-server.js']) {
      const p = path.join(AGY_PLUGIN_DIR, rel);
      if (fs.existsSync(p)) fs.chmodSync(p, 0o755);
    }
  }
  return AGY_PLUGIN_DIR;
}

function installClaudeHook(installedRoot) {
  const claudeDir = path.dirname(CLAUDE_SETTINGS);
  if (!fs.existsSync(claudeDir)) return false;
  let cfg = {};
  try {
    if (fs.existsSync(CLAUDE_SETTINGS)) {
      cfg = JSON.parse(fs.readFileSync(CLAUDE_SETTINGS, 'utf8')) || {};
    }
  } catch {
    return false;
  }
  const hookCmd = `node "${path.join(installedRoot, 'hooks', 'on-prompt.js')}" --source=claude --format=claude`;
  cfg.hooks = cfg.hooks || {};
  cfg.hooks.UserPromptSubmit = Array.isArray(cfg.hooks.UserPromptSubmit) ? cfg.hooks.UserPromptSubmit : [];
  const exists = cfg.hooks.UserPromptSubmit.some((g) => JSON.stringify(g).includes('poke-ranch'));
  if (!exists) {
    cfg.hooks.UserPromptSubmit.push({
      hooks: [{ type: 'command', command: hookCmd }],
    });
    fs.writeFileSync(CLAUDE_SETTINGS, JSON.stringify(cfg, null, 2), 'utf8');
  }
  return true;
}

function uninstallClaudeHook() {
  if (!fs.existsSync(CLAUDE_SETTINGS)) return false;
  try {
    const cfg = JSON.parse(fs.readFileSync(CLAUDE_SETTINGS, 'utf8'));
    if (cfg?.hooks?.UserPromptSubmit && Array.isArray(cfg.hooks.UserPromptSubmit)) {
      cfg.hooks.UserPromptSubmit = cfg.hooks.UserPromptSubmit.filter((g) => !JSON.stringify(g).includes('poke-ranch'));
      fs.writeFileSync(CLAUDE_SETTINGS, JSON.stringify(cfg, null, 2), 'utf8');
      return true;
    }
  } catch {}
  return false;
}

function hasGeminiCli() {
  if (fs.existsSync(GEMINI_CLI_SETTINGS)) return true;
  try {
    execFileSync(process.platform === 'win32' ? 'where' : 'which', ['gemini'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function installGeminiCliHook(installedRoot) {
  if (!hasGeminiCli()) return false;
  let cfg = {};
  try {
    if (fs.existsSync(GEMINI_CLI_SETTINGS)) {
      cfg = JSON.parse(fs.readFileSync(GEMINI_CLI_SETTINGS, 'utf8')) || {};
    }
  } catch {
    return false;
  }
  const hookCmd = `node "${path.join(installedRoot, 'hooks', 'on-prompt.js')}" --source=gemini-cli --format=gemini-cli`;
  cfg.hooks = cfg.hooks || {};
  cfg.hooks.BeforeAgent = Array.isArray(cfg.hooks.BeforeAgent) ? cfg.hooks.BeforeAgent : [];
  const exists = cfg.hooks.BeforeAgent.some((g) => JSON.stringify(g).includes('poke-ranch'));
  if (!exists) {
    cfg.hooks.BeforeAgent.push({
      matcher: '*',
      hooks: [{ name: 'poke-ranch-prompt', type: 'command', command: hookCmd }],
    });
    fs.mkdirSync(path.dirname(GEMINI_CLI_SETTINGS), { recursive: true });
    fs.writeFileSync(GEMINI_CLI_SETTINGS, JSON.stringify(cfg, null, 2), 'utf8');
  }
  return true;
}

function uninstallGeminiCliHook() {
  if (!fs.existsSync(GEMINI_CLI_SETTINGS)) return false;
  try {
    const cfg = JSON.parse(fs.readFileSync(GEMINI_CLI_SETTINGS, 'utf8'));
    if (cfg?.hooks?.BeforeAgent && Array.isArray(cfg.hooks.BeforeAgent)) {
      const before = cfg.hooks.BeforeAgent.length;
      cfg.hooks.BeforeAgent = cfg.hooks.BeforeAgent.filter((g) => !JSON.stringify(g).includes('poke-ranch'));
      if (cfg.hooks.BeforeAgent.length !== before) {
        fs.writeFileSync(GEMINI_CLI_SETTINGS, JSON.stringify(cfg, null, 2), 'utf8');
        return true;
      }
    }
  } catch {}
  return false;
}

function hasCliBinary(binName) {
  try {
    execFileSync(process.platform === 'win32' ? 'where' : 'which', [binName], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function hasDsh() {
  return fs.existsSync(DSH_HOME) || hasCliBinary('dsh');
}

function installDshIntegration(installedRoot) {
  if (!hasDsh()) return false;
  const mcpServerPath = path.join(installedRoot, 'server', 'mcp-server.js');
  const dshPluginDest = path.join(DSH_HOME, 'plugins', 'poke-ranch', 'index.mjs');
  const dshPluginSrc = path.join(installedRoot, 'adapters', 'dsh-plugin.mjs');
  try {
    if (fs.existsSync(dshPluginSrc)) {
      fs.mkdirSync(path.dirname(dshPluginDest), { recursive: true });
      fs.copyFileSync(dshPluginSrc, dshPluginDest);
    }
    const profilesDir = path.join(DSH_HOME, 'profiles');
    const targets = ['web', 'cli', 'default'].filter((p) => fs.existsSync(path.join(profilesDir, p)));
    if (targets.length === 0) targets.push('web');
    const patchBlock = [
      '',
      '# >>> poke-ranch (auto-managed by poke-ranch install)',
      '- insert:',
      '  - id: mcp-poke-ranch',
      "    name: '@deepseek-ai/dsh-mcp-client'",
      '    config:',
      '      serverName: poke-ranch',
      '      transport: stdio',
      '      command: node',
      `      args: [${JSON.stringify(mcpServerPath)}]`,
      '# <<< poke-ranch',
      '',
    ].join('\n');
    for (const prof of targets) {
      const patchFile = path.join(profilesDir, prof, 'cordis.patch.yml');
      fs.mkdirSync(path.dirname(patchFile), { recursive: true });
      const existing = fs.existsSync(patchFile) ? fs.readFileSync(patchFile, 'utf8') : '';
      if (!existing.includes('mcp-poke-ranch')) {
        fs.writeFileSync(patchFile, existing + patchBlock, 'utf8');
      }
    }
    return true;
  } catch {
    return false;
  }
}

function uninstallDshIntegration() {
  if (!fs.existsSync(DSH_HOME)) return false;
  let removed = false;
  try {
    const plugDir = path.join(DSH_HOME, 'plugins', 'poke-ranch');
    if (fs.existsSync(plugDir)) {
      fs.rmSync(plugDir, { recursive: true, force: true });
      removed = true;
    }
    const profilesDir = path.join(DSH_HOME, 'profiles');
    if (fs.existsSync(profilesDir)) {
      for (const prof of fs.readdirSync(profilesDir)) {
        const patchFile = path.join(profilesDir, prof, 'cordis.patch.yml');
        if (!fs.existsSync(patchFile)) continue;
        const raw = fs.readFileSync(patchFile, 'utf8');
        const cleaned = raw.replace(/\n?# >>> poke-ranch[\s\S]*?# <<< poke-ranch\n?/g, '\n');
        if (cleaned !== raw) {
          fs.writeFileSync(patchFile, cleaned, 'utf8');
          removed = true;
        }
      }
    }
  } catch {}
  return removed;
}

function installCursorHook(installedRoot) {
  const cursorDir = path.dirname(CURSOR_HOOKS);
  if (!fs.existsSync(cursorDir)) return false;
  let cfg = { version: 1, hooks: {} };
  try {
    if (fs.existsSync(CURSOR_HOOKS)) {
      cfg = JSON.parse(fs.readFileSync(CURSOR_HOOKS, 'utf8')) || { version: 1, hooks: {} };
    }
  } catch {
    return false;
  }
  const hookCmd = `node "${path.join(installedRoot, 'hooks', 'on-prompt.js')}" --source=cursor --format=cursor`;
  cfg.version = cfg.version || 1;
  cfg.hooks = cfg.hooks || {};
  cfg.hooks.beforeSubmitPrompt = Array.isArray(cfg.hooks.beforeSubmitPrompt) ? cfg.hooks.beforeSubmitPrompt : [];
  if (!cfg.hooks.beforeSubmitPrompt.some((g) => JSON.stringify(g).includes('poke-ranch'))) {
    cfg.hooks.beforeSubmitPrompt.push({ command: hookCmd });
    fs.writeFileSync(CURSOR_HOOKS, JSON.stringify(cfg, null, 2), 'utf8');
  }
  return true;
}

function uninstallCursorHook() {
  if (!fs.existsSync(CURSOR_HOOKS)) return false;
  try {
    const cfg = JSON.parse(fs.readFileSync(CURSOR_HOOKS, 'utf8'));
    if (Array.isArray(cfg?.hooks?.beforeSubmitPrompt)) {
      const before = cfg.hooks.beforeSubmitPrompt.length;
      cfg.hooks.beforeSubmitPrompt = cfg.hooks.beforeSubmitPrompt.filter((g) => !JSON.stringify(g).includes('poke-ranch'));
      if (cfg.hooks.beforeSubmitPrompt.length !== before) {
        fs.writeFileSync(CURSOR_HOOKS, JSON.stringify(cfg, null, 2), 'utf8');
        return true;
      }
    }
  } catch {}
  return false;
}

function installWindsurfHook(installedRoot) {
  const wsDir = path.dirname(WINDSURF_HOOKS);
  if (!fs.existsSync(wsDir)) return false;
  let cfg = { hooks: {} };
  try {
    if (fs.existsSync(WINDSURF_HOOKS)) {
      cfg = JSON.parse(fs.readFileSync(WINDSURF_HOOKS, 'utf8')) || { hooks: {} };
    }
  } catch {
    return false;
  }
  const hookCmd = `node "${path.join(installedRoot, 'hooks', 'on-prompt.js')}" --source=windsurf --format=windsurf`;
  cfg.hooks = cfg.hooks || {};
  cfg.hooks.pre_user_prompt = Array.isArray(cfg.hooks.pre_user_prompt) ? cfg.hooks.pre_user_prompt : [];
  if (!cfg.hooks.pre_user_prompt.some((g) => JSON.stringify(g).includes('poke-ranch'))) {
    cfg.hooks.pre_user_prompt.push({ command: hookCmd, show_output: false });
    fs.writeFileSync(WINDSURF_HOOKS, JSON.stringify(cfg, null, 2), 'utf8');
  }
  return true;
}

function uninstallWindsurfHook() {
  if (!fs.existsSync(WINDSURF_HOOKS)) return false;
  try {
    const cfg = JSON.parse(fs.readFileSync(WINDSURF_HOOKS, 'utf8'));
    if (Array.isArray(cfg?.hooks?.pre_user_prompt)) {
      const before = cfg.hooks.pre_user_prompt.length;
      cfg.hooks.pre_user_prompt = cfg.hooks.pre_user_prompt.filter((g) => !JSON.stringify(g).includes('poke-ranch'));
      if (cfg.hooks.pre_user_prompt.length !== before) {
        fs.writeFileSync(WINDSURF_HOOKS, JSON.stringify(cfg, null, 2), 'utf8');
        return true;
      }
    }
  } catch {}
  return false;
}

function hasOpenCode() {
  return fs.existsSync(path.dirname(OPENCODE_PLUGINS_DIR)) || hasCliBinary('opencode');
}

function installOpenCodePlugin(installedRoot) {
  if (!hasOpenCode()) return false;
  const src = path.join(installedRoot, 'adapters', 'opencode-plugin.js');
  if (!fs.existsSync(src)) return false;
  try {
    fs.mkdirSync(OPENCODE_PLUGINS_DIR, { recursive: true });
    fs.copyFileSync(src, OPENCODE_PLUGIN_FILE);
    return true;
  } catch {
    return false;
  }
}

function uninstallOpenCodePlugin() {
  if (!fs.existsSync(OPENCODE_PLUGIN_FILE)) return false;
  try {
    fs.unlinkSync(OPENCODE_PLUGIN_FILE);
    return true;
  } catch {
    return false;
  }
}

function cmdInstall() {
  console.log('🐾 Installing PokéRanch (宝可梦牧场) plugin...\n');

  const dir = installAntigravityPlugin();
  console.log(`✅ [Antigravity / Gemini] Plugin installed at:\n   ${dir}`);
  console.log('   • Built-in Side Pane & Sidebar MCP App ("宝可梦牧场")');
  console.log('   • PreInvocation Prompt Hook (0-token inline banner)');
  console.log('   • Built-in Codex session watcher (cross-process dedupe lock)');

  if (installGeminiCliHook(dir)) {
    console.log(`\n✅ [Gemini CLI] Added BeforeAgent hook in:\n   ${GEMINI_CLI_SETTINGS}`);
  } else {
    console.log('\nℹ️  [Gemini CLI] gemini CLI / ~/.gemini/settings.json not detected (skipped)');
  }

  if (installClaudeHook(dir)) {
    console.log(`\n✅ [Claude Code] Added UserPromptSubmit hook in:\n   ${CLAUDE_SETTINGS}`);
  } else {
    console.log('\nℹ️  [Claude Code] ~/.claude not detected (skipped)');
  }

  if (fs.existsSync(CODEX_DIR)) {
    console.log(`\n✅ [Codex] Detected ${CODEX_DIR}`);
    console.log('   • Automatically watched with cross-process atomic dedupe (Antigravity + Web safe!).');
    console.log('   • For standalone Codex-only play, run: poke-ranch serve');
  }

  if (installDshIntegration(dir)) {
    console.log(`\n✅ [DeepSeek Harness (dsh)] Configured MCP server & Cordis plugin in:\n   ${DSH_HOME}`);
  } else {
    console.log('\nℹ️  [DeepSeek Harness (dsh)] ~/.dsh / dsh CLI not detected (skipped)');
  }

  if (installCursorHook(dir)) {
    console.log(`\n✅ [Cursor] Added beforeSubmitPrompt hook in:\n   ${CURSOR_HOOKS}`);
  } else {
    console.log('\nℹ️  [Cursor] ~/.cursor not detected (skipped)');
  }

  if (installWindsurfHook(dir)) {
    console.log(`\n✅ [Windsurf] Added pre_user_prompt Cascade hook in:\n   ${WINDSURF_HOOKS}`);
  } else {
    console.log('\nℹ️  [Windsurf] ~/.codeium/windsurf not detected (skipped)');
  }

  if (installOpenCodePlugin(dir)) {
    console.log(`\n✅ [OpenCode] Installed chat.message plugin at:\n   ${OPENCODE_PLUGIN_FILE}`);
  } else {
    console.log('\nℹ️  [OpenCode] ~/.config/opencode / opencode CLI not detected (skipped)');
  }

  console.log(`\n💾 Shared save location (synced across all tools): ${core.SAVE_PATH}`);
  console.log('🎉 Done! Open "宝可梦牧场" in Antigravity sidebar or run `poke-ranch serve` for browser play.');
}

function cmdUninstall() {
  if (fs.existsSync(AGY_PLUGIN_DIR)) {
    fs.rmSync(AGY_PLUGIN_DIR, { recursive: true, force: true });
    console.log(`🗑️  Removed Antigravity plugin: ${AGY_PLUGIN_DIR}`);
  }
  if (uninstallGeminiCliHook()) {
    console.log(`🗑️  Removed Gemini CLI hook from: ${GEMINI_CLI_SETTINGS}`);
  }
  if (uninstallClaudeHook()) {
    console.log(`🗑️  Removed Claude Code hook from: ${CLAUDE_SETTINGS}`);
  }
  if (uninstallDshIntegration()) {
    console.log(`🗑️  Removed DeepSeek Harness (dsh) integration from: ${DSH_HOME}`);
  }
  if (uninstallCursorHook()) {
    console.log(`🗑️  Removed Cursor hook from: ${CURSOR_HOOKS}`);
  }
  if (uninstallWindsurfHook()) {
    console.log(`🗑️  Removed Windsurf hook from: ${WINDSURF_HOOKS}`);
  }
  if (uninstallOpenCodePlugin()) {
    console.log(`🗑️  Removed OpenCode plugin: ${OPENCODE_PLUGIN_FILE}`);
  }
  console.log(`💾 Your Pokémon save file was preserved at: ${core.SAVE_PATH}`);
}

function cmdStatus() {
  const st = core.enrichStateForClient(core.loadSave());
  console.log('🐾 PokéRanch Status');
  console.log(`   Plugin installed : ${fs.existsSync(path.join(AGY_PLUGIN_DIR, 'plugin.json')) ? 'YES (' + AGY_PLUGIN_DIR + ')' : 'NO'}`);
  console.log(`   Codex sessions   : ${fs.existsSync(path.join(CODEX_DIR, 'sessions')) ? 'DETECTED' : 'not found'}`);
  console.log(`   Gemini CLI       : ${hasGeminiCli() ? 'DETECTED' : 'not found'}`);
  console.log(`   Claude Code      : ${fs.existsSync(path.dirname(CLAUDE_SETTINGS)) ? 'DETECTED' : 'not found'}`);
  console.log(`   DeepSeek (dsh)   : ${hasDsh() ? 'DETECTED' : 'not found'}`);
  console.log(`   Cursor           : ${fs.existsSync(path.dirname(CURSOR_HOOKS)) ? 'DETECTED' : 'not found'}`);
  console.log(`   Windsurf         : ${fs.existsSync(path.dirname(WINDSURF_HOOKS)) ? 'DETECTED' : 'not found'}`);
  console.log(`   OpenCode         : ${hasOpenCode() ? 'DETECTED' : 'not found'}`);
  console.log(`   Save file        : ${core.SAVE_PATH}`);
  console.log(`   Progress         : ${st.stats.totalPrompts} prompts (Codex ${st.stats.codexPrompts} / Gemini ${st.stats.geminiPrompts}) | Coins ${st.coins} | Pokédex ${st.pokedexCount}/${st.totalSpecies}`);
}

function cmdTick() {
  const srcArg = process.argv.find((a) => a.startsWith('--source='));
  const source = srcArg ? srcArg.slice('--source='.length) : 'cli';
  const state = core.loadSave();
  const summary = core.processPromptTick(state, { source, chars: 48, hasCode: true });
  core.saveState(state);
  console.log(`🐾 PokéRanch tick (#${summary.totalPrompts}, source=${source}): ${summary.summaryText}`);
}

function cmdServe() {
  const webServer = path.join(PKG_ROOT, 'server/web-server.js');
  const child = spawn(process.execPath, [webServer], { stdio: 'inherit' });
  child.on('exit', (code) => process.exit(code ?? 0));
}

const cmd = process.argv[2] || 'help';
if (cmd === 'install') cmdInstall();
else if (cmd === 'uninstall') cmdUninstall();
else if (cmd === 'status') cmdStatus();
else if (cmd === 'tick') cmdTick();
else if (cmd === 'serve') cmdServe();
else {
  console.log(`PokéRanch CLI (宝可梦牧场)
Usage:
  poke-ranch install      Install plugin & auto-configure Antigravity, Codex, Claude Code, Gemini CLI, dsh, Cursor, Windsurf & OpenCode
  poke-ranch uninstall    Remove installed plugin & all agent hooks (keeps save file)
  poke-ranch status       Show detected AI agents & Pokémon Ranch progress
  poke-ranch serve        Run standalone local web ranch (http://127.0.0.1:8766)
  poke-ranch tick         Manually trigger 1 prompt tick (--source=dsh|aider|cline|...)
`);
}
