// Reusable Zero-Dependency Codex Session Watcher (works for any user via os.homedir())
// STRICT MANUAL-ONLY MODE:
//   - Only tracks interactive human sessions (session_meta.payload.source in vscode/cli/desktop/tui/app)
//   - Automatically ignores subagent sessions (source: {subagent: ...}), exec/automation/cron sessions,
//     and Codex internal boilerplate prompts (<environment_context>, etc.).
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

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

// Dynamically read the complete first line (Codex Desktop session_meta regularly embeds
// 20KB–40KB+ of base_instructions, so a fixed 4KB buffer truncates JSON and fails!).
function readFirstLine(filePath, maxBytes = 512 * 1024) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const chunkSize = 16384;
    const chunks = [];
    let total = 0;
    let foundNl = false;
    while (total < maxBytes) {
      const buf = Buffer.allocUnsafe(chunkSize);
      const bytes = fs.readSync(fd, buf, 0, chunkSize, total);
      if (bytes <= 0) break;
      const slice = bytes < chunkSize ? buf.subarray(0, bytes) : buf;
      const nlIdx = slice.indexOf(0x0a);
      if (nlIdx >= 0) {
        chunks.push(slice.subarray(0, nlIdx));
        foundNl = true;
        break;
      }
      chunks.push(slice);
      total += bytes;
    }
    return {
      line: Buffer.concat(chunks).toString('utf8').trim(),
      complete: foundNl,
    };
  } catch {
    return { line: '', complete: false };
  } finally {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

function isManualCodexSession(filePath) {
  try {
    const { line: firstLine } = readFirstLine(filePath);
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
  const saveDir = opts.saveDir || (process.env.POKE_RANCH_SAVE ? path.dirname(process.env.POKE_RANCH_SAVE) : path.join(os.homedir(), '.poke-ranch'));
  const claimsDir = opts.claimsDir || path.join(saveDir, 'codex-claims');
  const fileOffsets = new Map();
  const manualDecisionCache = new Map(); // filePath -> boolean
  let timer = null;
  let claimsCreated = 0;

  // Cross-process kernel-atomic claim (O_CREAT | O_EXCL):
  // Guarantees that even when both Antigravity MCP server and local web-server.js
  // watch ~/.codex/sessions simultaneously, each Codex prompt fires EXACTLY ONCE.
  function tryClaimPromptEvent(filePath, lineOffset, lineText) {
    try {
      fs.mkdirSync(claimsDir, { recursive: true });
      const hash = crypto
        .createHash('sha1')
        .update(`${path.basename(filePath)}:${lineOffset}:${lineText.slice(0, 160)}`)
        .digest('hex')
        .slice(0, 20);
      const lockPath = path.join(claimsDir, `${hash}.lock`);
      const fd = fs.openSync(lockPath, 'wx');
      fs.writeSync(fd, `${process.pid}\n`);
      fs.closeSync(fd);
      claimsCreated += 1;
      if (claimsCreated % 30 === 0) pruneOldClaims();
      return true;
    } catch (err) {
      if (err && err.code === 'EEXIST') return false;
      return true; // Do not silently drop on unexpected FS errors
    }
  }

  function pruneOldClaims() {
    try {
      const files = fs.readdirSync(claimsDir).filter((f) => f.endsWith('.lock'));
      if (files.length <= 120) return;
      const withTime = files.map((f) => {
        const p = path.join(claimsDir, f);
        try { return { p, m: fs.statSync(p).mtimeMs }; } catch { return { p, m: 0 }; }
      }).sort((a, b) => a.m - b.m);
      for (const item of withTime.slice(0, withTime.length - 80)) {
        try { fs.unlinkSync(item.p); } catch {}
      }
    } catch {}
  }

  // Scan ALL session files across YYYY/MM/DD folders (~3-5ms total) so resumed threads
  // created days or weeks ago still trigger reliably when the user sends follow-ups!
  function listSessionFiles() {
    const out = [];
    if (!fs.existsSync(sessionsDir)) return out;
    function walk(dir, depth) {
      if (depth > 4) return;
      let entries;
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full, depth + 1);
        } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
          out.push(full);
        }
      }
    }
    walk(sessionsDir, 0);
    return out;
  }

  function extractUserText(obj) {
    if (!obj || obj.type !== 'response_item') return null;
    const p = obj.payload;
    if (!p || p.type !== 'message' || p.role !== 'user') return null;
    const content = Array.isArray(p.content) ? p.content : [];
    const texts = [];
    let hasImage = false;
    let hasBoilerplate = false;
    for (const block of content) {
      if (!block) continue;
      if ((block.type === 'input_text' || block.type === 'text') && typeof block.text === 'string') {
        const t = block.text.trim();
        if (!t) continue;
        if (BOILERPLATE_PREFIXES.some((pre) => t.startsWith(pre))) {
          hasBoilerplate = true;
          continue;
        }
        texts.push(t);
      } else if (block.type === 'input_image' || block.type === 'image') {
        hasImage = true;
      }
    }
    if (texts.length) return texts.join('\n');
    if (hasImage && !hasBoilerplate) return '[image]';
    return null;
  }

  function checkManual(full) {
    if (manualDecisionCache.has(full)) return manualDecisionCache.get(full);
    const { line, complete } = readFirstLine(full);
    if (!line) return false;
    let ok = false;
    try {
      const obj = JSON.parse(line);
      if (obj.type === 'session_meta' && obj.payload && typeof obj.payload.source === 'string') {
        const src = obj.payload.source.toLowerCase();
        const originator = String(obj.payload.originator || '');
        ok = ALLOWED_HUMAN_SOURCES.has(src) && !BLOCKED_ORIGINATOR_RE.test(originator);
      }
    } catch {
      ok = false;
    }
    // Only cache decision once the complete first line (terminated by \n) has been written!
    if (complete) manualDecisionCache.set(full, ok);
    return ok;
  }

  function initOffsets() {
    for (const full of listSessionFiles()) {
      try {
        fileOffsets.set(full, fs.statSync(full).size);
        checkManual(full);
      } catch {}
    }
  }

  function poll() {
    for (const full of listSessionFiles()) {
      let stat;
      try { stat = fs.statSync(full); } catch { continue; }
      if (!fileOffsets.has(full)) fileOffsets.set(full, 0);
      const prev = fileOffsets.get(full);
      if (stat.size <= prev) continue;

      // Always check if first line is complete before caching/skipping non-manual sessions
      const isManual = checkManual(full);
      if (!isManual) {
        if (manualDecisionCache.get(full) === false) {
          fileOffsets.set(full, stat.size);
        }
        continue;
      }

      try {
        const readLen = stat.size - prev;
        const fd = fs.openSync(full, 'r');
        const buf = Buffer.alloc(readLen);
        const bytesRead = fs.readSync(fd, buf, 0, readLen, prev);
        fs.closeSync(fd);
        if (bytesRead <= 0) continue;
        const chunk = bytesRead < readLen ? buf.subarray(0, bytesRead) : buf;
        const lastNl = chunk.lastIndexOf(0x0a);
        if (lastNl < 0) {
          // Incomplete line still being flushed by Codex — wait for newline on next poll!
          continue;
        }
        fileOffsets.set(full, prev + lastNl + 1);
        const completeText = chunk.subarray(0, lastNl).toString('utf8');
        let cursor = prev;
        for (const rawLine of completeText.split('\n')) {
          const lineStart = cursor;
          cursor += Buffer.byteLength(rawLine, 'utf8') + 1;
          const trimmed = rawLine.trim();
          if (!trimmed) continue;
          try {
            const obj = JSON.parse(trimmed);
            const txt = extractUserText(obj);
            if (txt && tryClaimPromptEvent(full, lineStart, trimmed)) {
              const hasCode = /```|function |def |class |SELECT |npm |git |python/.test(txt);
              onPrompt({ source: 'codex', chars: txt.length, hasCode, text: txt.slice(0, 120) });
            }
          } catch {}
        }
      } catch {}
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
    pollNow: poll,
    tryClaimPromptEvent,
    status() {
      return {
        sessionsDir,
        exists: fs.existsSync(sessionsDir),
        filesTracked: fileOffsets.size,
      };
    },
  };
}

module.exports = { createCodexWatcher, isManualCodexSession, readFirstLine };
