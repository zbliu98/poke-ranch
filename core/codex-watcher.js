// Reusable Zero-Dependency Codex Session Watcher (works for any user via os.homedir())
// STRICT MANUAL-ONLY MODE:
//   - Only tracks interactive human sessions (session_meta.payload.source in vscode/cli/desktop/tui/app)
//   - Automatically ignores subagent sessions (source: {subagent: ...}), exec/automation/cron sessions,
//     and Codex internal boilerplate prompts (<environment_context>, etc.).
const fs = require('fs');
const path = require('path');
const os = require('os');

const ALLOWED_HUMAN_SOURCES = new Set(['vscode', 'cli', 'desktop', 'tui', 'app']);
const BLOCKED_ORIGINATOR_RE = /(automation|cron|schedule|exec|subagent|worker|bot)/i;

const BOILERPLATE_PREFIXES = [
  '<environment_context>',
  '<user_instructions>',
  '<INSTRUCTIONS>',
  '<turn_aborted>',
  '# AGENTS.md',
  '<permissions',
  '<collaboration_mode>',
  '<SYSTEM_MESSAGE>',
  '[Scheduled',
  '[Automation',
];

function isManualCodexSession(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(4096);
    const bytes = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    if (bytes <= 0) return false;
    const firstLine = buf.toString('utf8', 0, bytes).split('\n')[0].trim();
    if (!firstLine) return false;
    const obj = JSON.parse(firstLine);
    if (obj.type !== 'session_meta' || !obj.payload) return false;
    const src = obj.payload.source;
    // Reject object sources such as {"subagent": {...}} or {"automation": {...}}
    if (typeof src !== 'string') return false;
    if (!ALLOWED_HUMAN_SOURCES.has(src.toLowerCase())) return false;
    const originator = String(obj.payload.originator || '');
    if (BLOCKED_ORIGINATOR_RE.test(originator)) return false;
    return true;
  } catch {
    return false;
  }
}

function createCodexWatcher(onPrompt, opts = {}) {
  const sessionsDir = opts.sessionsDir || path.join(os.homedir(), '.codex', 'sessions');
  const intervalMs = opts.intervalMs || 1500;
  const fileOffsets = new Map();
  const manualDecisionCache = new Map(); // filePath -> boolean
  let timer = null;

  function getRecentDirs() {
    const dirs = [];
    const now = new Date();
    for (let delta = 0; delta <= 1; delta++) {
      const d = new Date(now.getTime() - delta * 86400000);
      const y = String(d.getFullYear());
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dir = path.join(sessionsDir, y, m, day);
      if (fs.existsSync(dir)) dirs.push(dir);
    }
    return dirs;
  }

  function extractUserText(obj) {
    if (!obj || obj.type !== 'response_item') return null;
    const p = obj.payload;
    if (!p || p.type !== 'message' || p.role !== 'user') return null;
    const content = Array.isArray(p.content) ? p.content : [];
    const texts = [];
    for (const block of content) {
      if (block && (block.type === 'input_text' || block.type === 'text') && typeof block.text === 'string') {
        const t = block.text.trim();
        if (!t) continue;
        if (BOILERPLATE_PREFIXES.some((pre) => t.startsWith(pre))) continue;
        texts.push(t);
      }
    }
    return texts.length ? texts.join('\n') : null;
  }

  function checkManual(full) {
    if (manualDecisionCache.has(full)) return manualDecisionCache.get(full);
    const ok = isManualCodexSession(full);
    // Only cache once file has at least one newline
    try {
      if (fs.statSync(full).size > 64) manualDecisionCache.set(full, ok);
    } catch {}
    return ok;
  }

  function initOffsets() {
    for (const dir of getRecentDirs()) {
      try {
        for (const name of fs.readdirSync(dir)) {
          if (!name.endsWith('.jsonl')) continue;
          const full = path.join(dir, name);
          fileOffsets.set(full, fs.statSync(full).size);
          checkManual(full);
        }
      } catch {}
    }
  }

  function poll() {
    for (const dir of getRecentDirs()) {
      let entries;
      try { entries = fs.readdirSync(dir); } catch { continue; }
      for (const name of entries) {
        if (!name.endsWith('.jsonl')) continue;
        const full = path.join(dir, name);
        let stat;
        try { stat = fs.statSync(full); } catch { continue; }
        if (!fileOffsets.has(full)) fileOffsets.set(full, 0);
        const prev = fileOffsets.get(full);
        if (stat.size <= prev) continue;

        // Always advance offset, but only emit prompt ticks for manual interactive sessions
        const isManual = checkManual(full);
        if (!isManual) {
          fileOffsets.set(full, stat.size);
          continue;
        }

        try {
          const fd = fs.openSync(full, 'r');
          const buf = Buffer.alloc(stat.size - prev);
          fs.readSync(fd, buf, 0, buf.length, prev);
          fs.closeSync(fd);
          fileOffsets.set(full, stat.size);
          for (const line of buf.toString('utf8').split('\n')) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              const obj = JSON.parse(trimmed);
              const txt = extractUserText(obj);
              if (txt) {
                const hasCode = /```|function |def |class |SELECT |npm |git |python/.test(txt);
                onPrompt({ source: 'codex', chars: txt.length, hasCode });
              }
            } catch {}
          }
        } catch {}
      }
    }
  }

  return {
    start() {
      initOffsets();
      timer = setInterval(poll, intervalMs);
      if (timer.unref) timer.unref();
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
    status() {
      return {
        sessionsDir,
        exists: fs.existsSync(sessionsDir),
        filesTracked: fileOffsets.size,
      };
    },
  };
}

module.exports = { createCodexWatcher, isManualCodexSession };
