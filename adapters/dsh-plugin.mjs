// DeepSeek Harness (dsh) Cordis Plugin for PokéRanch (宝可梦牧场)
// Zero-dependency ESM plugin: listens to human prompt submission events in dsh
// and ticks the shared ~/.poke-ranch/save.json via hooks/on-prompt.js.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const name = 'poke-ranch';

function triggerPromptHook(hookScript, text, sessionId = 'dsh') {
  try {
    const child = spawn(process.execPath, [hookScript, '--source=dsh', '--format=dsh'], {
      stdio: ['pipe', 'ignore', 'ignore'],
      detached: true,
    });
    child.stdin.end(JSON.stringify({ prompt: String(text || ''), sessionId: String(sessionId || 'dsh') }));
    child.unref();
  } catch {
    // Non-blocking: never interfere with dsh execution
  }
}

export function apply(ctx, config = {}) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const hookScript = config.hookScript || path.resolve(here, '..', 'hooks', 'on-prompt.js');

  const handlePrompt = (payload) => {
    if (!payload) return;
    const role = String(payload.role || payload.message?.role || 'user').toLowerCase();
    if (role && role !== 'user' && role !== 'human') return;
    if (payload.isSubagent || payload.automated || payload.cron) return;
    const text = payload.prompt || payload.text || payload.content || payload.message?.content || '';
    const sid = payload.sessionId || payload.session_id || payload.threadId || 'dsh';
    if (typeof text === 'string' && text.trim()) {
      triggerPromptHook(hookScript, text, sid);
    }
  };

  // Subscribe to common Cordis / DSH user prompt lifecycle events
  for (const evt of ['dsh/prompt', 'agent/prompt', 'chat/prompt', 'session/user-message', 'message/user']) {
    try {
      if (typeof ctx?.on === 'function') ctx.on(evt, handlePrompt);
    } catch {}
  }
}

export default { name, apply };
