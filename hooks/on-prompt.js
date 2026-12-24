#!/usr/bin/env node
// Universal Prompt Hook for Antigravity (PreInvocation), Claude Code (UserPromptSubmit),
// Gemini CLI (BeforeAgent), Cursor (beforeSubmitPrompt), Windsurf (pre_user_prompt),
// DeepSeek Harness (dsh), and OpenCode (chat.message).
// STRICT MANUAL-ONLY MODE:
//   - Allows real human prompts (Main chat + /btw side chat)
//   - Blocks background subagents, swarm workers, in-session schedule timers,
//     background task wakeups, and /automation cron runs.
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const core = require('../core/game-core.js');
const { SPECIES_BY_ID } = require('../core/species-data.js');
const { resolveLang } = require('../core/i18n.js');

const SEEN_PATH = path.join(core.SAVE_DIR, 'hook-seen.json');
const LOCAL_WEB_URL = process.env.POKE_RANCH_URL || 'http://127.0.0.1:8766';
const AGY_DB_PATH = path.join(os.homedir(), '.gemini', 'antigravity', 'conversation_summaries.db');
const SIDECARS_DIR = path.join(os.homedir(), '.gemini', 'config', 'sidecars');

function getArg(prefix, fallback) {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

function readStdin() {
  return new Promise((resolve) => {
    if (process.stdin.isTTY) return resolve('');
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => { data += c; });
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', () => resolve(''));
  });
}

function isDuplicateTurn(dedupeKey) {
  if (!dedupeKey) return false;
  try {
    let seen = {};
    if (fs.existsSync(SEEN_PATH)) {
      seen = JSON.parse(fs.readFileSync(SEEN_PATH, 'utf8')) || {};
    }
    if (seen[dedupeKey]) return true;
    const keys = Object.keys(seen);
    if (keys.length > 60) {
      for (const k of keys.slice(0, keys.length - 40)) delete seen[k];
    }
    seen[dedupeKey] = Date.now();
    fs.mkdirSync(path.dirname(SEEN_PATH), { recursive: true });
    fs.writeFileSync(SEEN_PATH, JSON.stringify(seen), 'utf8');
    return false;
  } catch {
    return false;
  }
}

// Check Antigravity conversation_summaries.db to reject subagents & scheduled automations
function isNonHumanConversationInDb(conversationId) {
  if (!conversationId || !fs.existsSync(AGY_DB_PATH)) return false;
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(AGY_DB_PATH, { readOnly: true });
    const row = db
      .prepare('SELECT source, nesting_depth, parent_conversation_id, agent_name FROM conversation_summaries WHERE conversation_id = ?')
      .get(conversationId);
    db.close();
    if (!row) return false; // Ephemeral /btw side chats are not in conversation_summaries -> allow!
    if (Number(row.nesting_depth) > 0) return true;
    if (row.parent_conversation_id && String(row.parent_conversation_id).trim() !== '') return true;
    if (row.agent_name && String(row.agent_name).trim() !== '') return true;
    const src = String(row.source || '').toLowerCase();
    if (/(automation|schedule|cron|sidecar|subagent|swarm|workflow|agentapi)/.test(src)) return true;
    return false;
  } catch {
    return false;
  }
}

// Check if prompt matches a configured Antigravity /automation schedule sidecar prompt
function matchesScheduledAutomationPrompt(inputText) {
  if (!inputText || !fs.existsSync(SIDECARS_DIR)) return false;
  try {
    const normalized = inputText.trim();
    for (const dir of fs.readdirSync(SIDECARS_DIR)) {
      const cfgPath = path.join(SIDECARS_DIR, dir, 'sidecar.json');
      if (!fs.existsSync(cfgPath)) continue;
      const raw = fs.readFileSync(cfgPath, 'utf8');
      if (!raw.includes('"schedule"')) continue;
      const cfg = JSON.parse(raw);
      const args = Array.isArray(cfg.args) ? cfg.args : [];
      if (args.some((a) => typeof a === 'string' && a.trim() === normalized)) {
        return true;
      }
    }
  } catch {}
  return false;
}

// Inspect tail of transcript.jsonl to verify this invocation was triggered by a REAL USER_INPUT
// (not a subagent start, schedule timer, or background task completion SYSTEM_MESSAGE).
function inspectTranscriptManualTrigger(transcriptPath) {
  if (!transcriptPath || !fs.existsSync(transcriptPath)) {
    return { checked: false, isManualUserInput: true, userStepIdx: null };
  }
  try {
    const stat = fs.statSync(transcriptPath);
    if (stat.size === 0) return { checked: false, isManualUserInput: true, userStepIdx: null };
    const readLen = Math.min(stat.size, 65536);
    const fd = fs.openSync(transcriptPath, 'r');
    const buf = Buffer.alloc(readLen);
    fs.readSync(fd, buf, 0, readLen, stat.size - readLen);
    fs.closeSync(fd);

    const lines = buf.toString('utf8').split('\n').filter((l) => l.trim());
    // Skip potentially truncated first line if we sliced mid-file
    const startIdx = stat.size > readLen && lines.length > 1 ? 1 : 0;
    const steps = [];
    for (let i = startIdx; i < lines.length; i++) {
      try {
        steps.push(JSON.parse(lines[i]));
      } catch {}
    }
    if (steps.length === 0) return { checked: false, isManualUserInput: true, userStepIdx: null };

    // Walk backwards to inspect the triggering step before this PreInvocation
    for (let i = steps.length - 1; i >= 0; i--) {
      const st = steps[i];
      const t = st.type;
      const content = String(st.content || '').trim();
      // Ignore empty hook-injected system messages
      if (t === 'SYSTEM_MESSAGE' && content === '') continue;
      if (t === 'USER_INPUT') {
        return { checked: true, isManualUserInput: true, userStepIdx: st.step_index ?? i };
      }
      // If the latest substantive step is SYSTEM_MESSAGE (timer / subagent reply / background task),
      // PLANNER_RESPONSE, or GENERIC tool result -> NOT a manual user prompt!
      return { checked: true, isManualUserInput: false, reason: `last_step=${t}` };
    }
    return { checked: true, isManualUserInput: false, reason: 'no_user_input' };
  } catch {
    return { checked: false, isManualUserInput: true, userStepIdx: null };
  }
}

function isAutomatedInputText(text) {
  if (!text) return true;
  const t = text.trim();
  if (!t) return true;
  if (t.startsWith('<SYSTEM_MESSAGE>') || t.startsWith('The following is a <SYSTEM_MESSAGE>')) return true;
  if (/^\[(Scheduled|Automation|Timer|Cron|Message)\b/i.test(t)) return true;
  return false;
}

function tryNotifyLocalWeb(meta) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(meta);
    const req = http.request(
      `${LOCAL_WEB_URL}/api/prompt`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
        timeout: 700,
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => { raw += c; });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.ok) resolve(parsed);
            else reject(new Error('non-ok'));
          } catch (e) { reject(e); }
        });
      }
    );
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function formatUserMarkdown(summary, state, localWebActive, lang) {
  const isZh = lang === 'zh';
  const segs = [];
  if (state?.dungeon) {
    const dg = state.dungeon;
    segs.push(
      isZh
        ? `🪜 **解锁新层 B${(dg.floor || 1) + 1}F** (余 ${dg.floorCredits || 0} 层)`
        : `🪜 **Unlocked B${(dg.floor || 1) + 1}F** (${dg.floorCredits || 0} left)`
    );
  }
  if (summary.wild) {
    const wsp = SPECIES_BY_ID.get(summary.wild.speciesId);
    const isLeg = wsp?.rarity === 'legendary';
    segs.push(
      isZh
        ? (summary.wild.shiny ? '✨ **草丛闪耀异色光芒！**' : isLeg ? '🔮 **草丛传来神秘波动！**' : '🌿 **草丛沙沙作响！**')
        : (summary.wild.shiny ? '✨ **Sparkling tall grass!**' : isLeg ? '🔮 **Mystical rustling grass!**' : '🌿 **The tall grass rustled!**')
    );
  }
  if (summary.coinGain) {
    segs.push(`+🪙${summary.coinGain}`);
  }
  if (summary.leadSummary && summary.leadSummary.gain > 0) {
    const leadName = isZh ? summary.leadSummary.zh : (summary.leadSummary.en || summary.leadSummary.zh);
    segs.push(`${leadName} +${summary.leadSummary.gain} EXP (Lv.${summary.leadSummary.level})`);
  }
  if (summary.evoAlerts && summary.evoAlerts.length > 0) {
    const ev = summary.evoAlerts[0];
    segs.push(
      isZh
        ? `✨ **${ev.zh} 可进化为 ${ev.toZh}！**`
        : `✨ **${ev.en || ev.zh} can evolve into ${ev.toEn || ev.toZh}!**`
    );
  }
  if (summary.readyEggs && summary.readyEggs.length > 0) {
    const eg = summary.readyEggs[0];
    const bName = isZh ? eg.babyZh : (eg.babyEn || SPECIES_BY_ID.get(eg.babyId)?.en || eg.babyZh);
    segs.push(isZh ? `🐣 **${bName} 蛋可破壳！**` : `🐣 **${bName} Egg ready to hatch!**`);
  } else if (summary.laidEgg) {
    const bName = isZh ? summary.laidEgg.babyZh : (summary.laidEgg.babyEn || summary.laidEgg.babyZh);
    segs.push(isZh ? `🥚 培育屋产下 **${bName}蛋**` : `🥚 Daycare laid a **${bName} Egg**`);
  } else if (state && state.eggs && state.eggs.length > 0) {
    const e0 = state.eggs[0];
    segs.push(isZh ? `🥚 孵蛋 ${e0.steps}/${e0.needSteps}` : `🥚 Egg ${e0.steps}/${e0.needSteps}`);
  }
  if (summary.drop) {
    const itemName = isZh ? summary.drop.item.zh : (summary.drop.item.en || summary.drop.item.zh);
    segs.push(`🎁 ${summary.drop.item.icon}${itemName}×${summary.drop.qty}`);
  }
  const wildCount = state && state.wildQueue ? state.wildQueue.length : 0;
  const wildBadge = wildCount > 0
    ? (isZh ? ` · 草丛待抓 ${wildCount} 只` : ` · ${wildCount} wild waiting`)
    : '';
  const linkPart = localWebActive
    ? (isZh ? ` → [打开本机牧场](${LOCAL_WEB_URL})` : ` → [Open PokéRanch](${LOCAL_WEB_URL})`)
    : (isZh ? ` → [打开牧场插件](customization://poke-ranch)` : ` → [Open Plugin](customization://poke-ranch)`);
  const title = isZh ? '宝可梦牧场' : 'PokéRanch';
  return `🐾 **${title}** (#${summary.totalPrompts}) · ${segs.join(' ｜ ')}${wildBadge}${linkPart}`;
}

async function main() {
  const source = getArg('--source=', 'gemini');
  const format = getArg('--format=', 'antigravity');

  try {
    const raw = await readStdin();
    const payload = raw.trim() ? JSON.parse(raw) : {};
    const inputText = String(
      payload.lastUserInput
      || payload.prompt
      || payload.user_prompt
      || payload.tool_info?.user_prompt
      || payload.content
      || payload.text
      || ''
    ).trim();

    if (isAutomatedInputText(inputText)) {
      process.stdout.write(format === 'cursor' ? JSON.stringify({ continue: true }) : '{}');
      return;
    }

    if (format === 'antigravity') {
      // 1. Only fire at turn start (invocationNum === 0)
      if (payload.invocationNum !== undefined && Number(payload.invocationNum) !== 0) {
        process.stdout.write('{}');
        return;
      }
      // 2. Block subagents, swarm workers, and scheduled automation conversations
      if (isNonHumanConversationInDb(payload.conversationId)) {
        process.stdout.write('{}');
        return;
      }
      if (matchesScheduledAutomationPrompt(inputText)) {
        process.stdout.write('{}');
        return;
      }
      // 3. Verify transcript tail is an actual USER_INPUT step (blocks timers, subagent wakeups, task notifications)
      const tx = inspectTranscriptManualTrigger(payload.transcriptPath);
      if (tx.checked && !tx.isManualUserInput) {
        process.stdout.write('{}');
        return;
      }
      // 4. Dedupe strictly per USER_INPUT step (or initialNumSteps fallback)
      const stepMarker = tx.userStepIdx !== null ? `u${tx.userStepIdx}` : `s${payload.initialNumSteps ?? ''}`;
      const dedupeKey = payload.conversationId ? `agy:${payload.conversationId}:${stepMarker}` : '';
      if (isDuplicateTurn(dedupeKey)) {
        process.stdout.write('{}');
        return;
      }
    } else if (['claude', 'gemini-cli', 'cursor', 'windsurf', 'opencode', 'dsh'].includes(format)) {
      // Dedupe per session+prompt within a 3-second window in case host retries the hook
      const sid = String(payload.session_id || payload.sessionId || payload.conversation_id || payload.trajectory_id || format);
      const bucket = Math.floor(Date.now() / 3000);
      const dedupeKey = `${format}:${sid}:${bucket}:${inputText.slice(0, 64)}`;
      if (isDuplicateTurn(dedupeKey)) {
        process.stdout.write(format === 'cursor' ? JSON.stringify({ continue: true }) : '{}');
        return;
      }
    }

    const meta = {
      source,
      chars: inputText.length || 24,
      hasCode: /```|function |def |class |SELECT |npm |git |python/.test(inputText),
    };

    let result;
    let localWebActive = false;
    if (process.env.POKE_RANCH_NO_WEB !== '1') {
      try {
        result = await tryNotifyLocalWeb(meta);
        localWebActive = true;
      } catch {}
    }
    if (!result) {
      const state = core.loadSave();
      const summary = core.processPromptTick(state, meta);
      core.saveState(state);
      result = { summary, state };
    }

    if (format === 'antigravity') {
      const lang = resolveLang(result.state?.lang, null, inputText);
      const md = formatUserMarkdown(result.summary, result.state, localWebActive, lang);
      process.stdout.write(JSON.stringify({
        injectSteps: [
          {
            systemMessage: {
              systemMessage: '',
              metadata: { user_markdown: md },
            },
          },
        ],
      }));
    } else if (format === 'cursor') {
      process.stdout.write(JSON.stringify({ continue: true }));
    } else {
      process.stdout.write('{}');
    }
  } catch {
    process.stdout.write(format === 'cursor' ? JSON.stringify({ continue: true }) : '{}');
  }
}

main();
