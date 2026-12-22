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
const RUNTIME_ITEMS = [
  'plugin.json',
  'hooks.json',
  'mcp_config.json',
  'README.md',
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
  console.log(`💾 Your Pokémon save file was preserved at: ${core.SAVE_PATH}`);
}

function cmdStatus() {
  const st = core.enrichStateForClient(core.loadSave());
  console.log('🐾 PokéRanch Status');
  console.log(`   Plugin installed : ${fs.existsSync(path.join(AGY_PLUGIN_DIR, 'plugin.json')) ? 'YES (' + AGY_PLUGIN_DIR + ')' : 'NO'}`);
  console.log(`   Codex sessions   : ${fs.existsSync(path.join(CODEX_DIR, 'sessions')) ? 'DETECTED' : 'not found'}`);
  console.log(`   Gemini CLI       : ${hasGeminiCli() ? 'DETECTED' : 'not found'}`);
  console.log(`   Claude Code      : ${fs.existsSync(path.dirname(CLAUDE_SETTINGS)) ? 'DETECTED' : 'not found'}`);
  console.log(`   Save file        : ${core.SAVE_PATH}`);
  console.log(`   Progress         : ${st.stats.totalPrompts} prompts (Codex ${st.stats.codexPrompts} / Gemini ${st.stats.geminiPrompts}) | Coins ${st.coins} | Pokédex ${st.pokedexCount}/${st.totalSpecies}`);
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
else if (cmd === 'serve') cmdServe();
else {
  console.log(`PokéRanch CLI (宝可梦牧场)
Usage:
  poke-ranch install      Install Antigravity plugin (MCP App + Hooks) & detect Codex/Claude
  poke-ranch uninstall    Remove installed plugin & hooks (keeps save file)
  poke-ranch status       Show installation & Pokémon Ranch progress
  poke-ranch serve        Run standalone local web ranch (http://127.0.0.1:8766)
`);
}
