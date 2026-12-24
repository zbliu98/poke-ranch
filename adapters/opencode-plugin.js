// OpenCode Plugin for PokéRanch (宝可梦牧场)
// Auto-installed to ~/.config/opencode/plugins/poke-ranch.js by `poke-ranch install`.
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const HOOK_SCRIPT = process.env.POKE_RANCH_HOOK
  || path.join(os.homedir(), '.gemini', 'config', 'plugins', 'poke-ranch', 'hooks', 'on-prompt.js');

function fireHook(promptText, sessionId = 'opencode') {
  try {
    const child = spawn(process.execPath, [HOOK_SCRIPT, '--source=opencode', '--format=opencode'], {
      stdio: ['pipe', 'ignore', 'ignore'],
      detached: true,
    });
    child.stdin.end(JSON.stringify({ prompt: String(promptText || ''), sessionId: String(sessionId || 'opencode') }));
    child.unref();
  } catch {}
}

export const PokeRanchPlugin = async () => ({
  'chat.message': async (input, output) => {
    const parts = Array.isArray(output?.parts) ? output.parts : [];
    const text = parts
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join('\n')
      .trim() || String(input?.prompt || input?.text || '').trim();
    if (!text) return;
    fireHook(text, input?.sessionID || input?.sessionId || 'opencode');
  },
});

export default PokeRanchPlugin;
