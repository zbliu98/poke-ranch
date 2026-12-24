#!/usr/bin/env node
// Zero-Dependency MCP App Server (JSON-RPC 2.0 over stdio) for Antigravity Plugin
// Exposes open_ranch (aux_pane + global entrypoints), ranch_state (app-only), ranch_action (app-only),
// serves ui://poke-ranch/app.html, and watches ~/.codex/sessions/ automatically.
const fs = require('fs');
const path = require('path');
const core = require('../core/game-core.js');
const { createCodexWatcher } = require('../core/codex-watcher.js');
const { SPECIES_LIST, ZONES, BAG_ITEMS, NATURES, EGG_GROUP_ZH, EGG_GROUP_EN, STARTER_IDS } = require('../core/species-data.js');
const { MOVES, TM_LIST } = require('../core/moves-data.js');
const { detectLocaleFromEnv, resolveLang } = require('../core/i18n.js');

const APP_URI = 'ui://poke-ranch/app.html';
const APP_HTML_PATH = process.env.POKE_RANCH_APP_HTML || path.join(__dirname, 'mcp-app.html');

// Start built-in Codex session watcher so Codex prompts update the shared save automatically
const codexWatcher = createCodexWatcher((meta) => {
  try {
    const st = core.loadSave();
    core.processPromptTick(st, meta);
    core.saveState(st);
  } catch {}
});
codexWatcher.start();

function buildPayload(state) {
  const enriched = core.enrichStateForClient(state);
  return {
    state: enriched,
    catalog: {
      species: SPECIES_LIST,
      zones: ZONES,
      items: BAG_ITEMS,
      natures: NATURES,
      eggGroups: EGG_GROUP_ZH,
      eggGroupsEn: EGG_GROUP_EN,
      starters: STARTER_IDS,
      moves: MOVES,
      tms: TM_LIST,
    },
    watchers: {
      codex: codexWatcher.status(),
    },
  };
}

function summarizeForModel(enriched) {
  const lang = resolveLang(enriched.lang, detectLocaleFromEnv());
  const lead = enriched.party[0];
  const readyEggs = enriched.eggs.filter((e) => e.ready).length;
  const readyEvos = enriched.party.filter((p) => (p.evos || []).some((e) => e.ready)).length;
  if (lang === 'zh') {
    return [
      `宝可梦牧场已打开（总提问 ${enriched.stats.totalPrompts} 次：Codex ${enriched.stats.codexPrompts} / Gemini ${enriched.stats.geminiPrompts}）。`,
      `金币 ${enriched.coins}，图鉴 ${enriched.pokedexCount}/${enriched.totalSpecies}，首位搭档 ${lead ? `${lead.species.zh} Lv.${lead.level}` : '无'}。`,
      `草丛待抓 ${enriched.wildQueue.length} 只，可进化 ${readyEvos} 只，可破壳蛋 ${readyEggs} 颗。`,
    ].join(' ');
  }
  return [
    `PokéRanch opened (${enriched.stats.totalPrompts} total prompts: Codex ${enriched.stats.codexPrompts} / Gemini ${enriched.stats.geminiPrompts}).`,
    `Coins: ${enriched.coins}, Pokédex: ${enriched.pokedexCount}/${enriched.totalSpecies}, Lead: ${lead ? `${lead.species.en} Lv.${lead.level}` : 'None'}.`,
    `Wild waiting: ${enriched.wildQueue.length}, Ready to evolve: ${readyEvos}, Ready eggs: ${readyEggs}.`,
  ].join(' ');
}

function runAction(args = {}) {
  const state = core.loadSave();
  let result = { ok: false, error: '未知操作', errorEn: 'Unknown action' };

  switch (args.type) {
    case 'simulate_prompt': {
      const summary = core.processPromptTick(state, {
        source: args.source || 'manual',
        chars: Number(args.chars) || 48,
        hasCode: true,
      });
      result = { ok: true, summary, message: summary.summaryText, messageEn: summary.summaryTextEn };
      break;
    }
    case 'throw_ball':
      result = core.throwBall(state, args.wildId, args.ballId, Boolean(args.inBattle));
      break;
    case 'feed_berry':
      result = core.feedBerry(state, args.wildId, Boolean(args.inBattle));
      break;
    case 'flee_wild':
      result = core.fleeWild(state, args.wildId, Boolean(args.inBattle));
      break;
    case 'mark_seen':
      result = core.markSpeciesSeen(state, args.speciesId);
      break;
    case 'collect_pickup':
      result = core.collectMapPickup(state, args.pickupId);
      break;
    case 'descend_dungeon':
      result = core.descendDungeonFloor(state);
      break;
    case 'battle_wild':
      result = core.battleWild(state, args.wildId, args.mode || 'weaken', args.moveId || null);
      break;
    case 'hatch_egg':
      result = core.hatchEgg(state, args.eggId);
      break;
    case 'evolve':
      result = core.evolvePokemon(state, args.uid, args.targetSpeciesId);
      break;
    case 'rare_candy':
      result = core.useRareCandy(state, args.uid);
      break;
    case 'move_container':
      result = core.movePokemonContainer(state, args.uid, args.to);
      break;
    case 'switch_battle':
      result = core.switchBattlePokemon(state, args.wildId, args.uid);
      break;
    case 'set_lead':
      result = args.wildId ? core.switchBattlePokemon(state, args.wildId, args.uid) : core.setLeadPokemon(state, args.uid);
      break;
    case 'heal_party':
      result = core.healParty(state);
      break;
    case 'use_medicine':
      result = core.useMedicine(state, args.uid, args.itemId, args.wildId || null);
      break;
    case 'set_daycare':
      result = core.setDaycareSlot(state, Number(args.slot), args.uid || null);
      break;
    case 'toggle_daycare_item':
      if (args.item === 'destiny_knot') state.daycare.useDestinyKnot = !state.daycare.useDestinyKnot;
      if (args.item === 'everstone') state.daycare.useEverstone = !state.daycare.useEverstone;
      result = { ok: true };
      break;
    case 'set_zone':
      if (ZONES.some((z) => z.id === args.zoneId)) {
        state.zoneId = args.zoneId;
        state.wildQueue = (state.wildQueue || []).filter((w) => !w.isTrainer || w.battleStarted);
        if (!state.wildQueue.some((w) => w.isTrainer)) core.spawnFloorTrainer(state);
        result = { ok: true };
      }
      break;
    case 'buy_item':
      result = core.buyItem(state, args.itemId);
      break;
    case 'buy_tm':
      result = core.buyTm(state, args.tmId);
      break;
    case 'exchange_tm':
      result = core.exchangeTm(state, args.tmId);
      break;
    case 'teach_tm':
      result = core.teachTm(state, args.uid, args.tmId, Number(args.slotIndex) || 0);
      break;
    case 'resolve_learn':
      result = core.resolvePendingLearn(state, args.learnId, args.slotIndex);
      break;
    case 'equip_item':
      result = core.equipHeldItem(state, args.uid, args.itemId || null);
      break;
    case 'choose_starter':
      result = core.chooseStarter(state, args.speciesId);
      break;
    case 'release':
      result = core.releasePokemon(state, args.uid);
      break;
    case 'set_lang':
      if (['auto', 'zh', 'en'].includes(args.lang)) {
        state.lang = args.lang;
        result = { ok: true };
      }
      break;
    default:
      result = { ok: false, error: `未知操作: ${args.type}`, errorEn: `Unknown action: ${args.type}` };
  }

  if (result.ok) {
    core.saveState(state);
  }
  const payload = buildPayload(state);
  return { ...result, ...payload };
}

const TOOLS = [
  {
    name: 'open_ranch',
    title: '宝可梦牧场',
    description: '打开交互式宝可梦牧场面板（查看草丛遇怪抓捕、同行队伍升级进化、培育屋生蛋孵蛋与图鉴进度）。',
    inputSchema: {
      type: 'object',
      properties: {
        tab: {
          type: 'string',
          enum: ['wild', 'party', 'daycare', 'shop', 'dex'],
          description: '可选：默认打开的页签',
        },
      },
    },
    _meta: {
      ui: {
        resourceUri: APP_URI,
      },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: '宝可梦牧场', hideFloatingComposer: true },
          { type: 'global', title: '宝可梦牧场' },
        ],
      },
    },
  },
  {
    name: 'ranch_state',
    title: '同步牧场存档',
    description: 'App-only tool to refresh Pokémon Ranch state from disk.',
    inputSchema: { type: 'object', properties: {} },
    _meta: {
      ui: { visibility: ['app'] },
    },
  },
  {
    name: 'ranch_action',
    title: '执行牧场操作',
    description: 'App-only tool to execute catching, feeding, evolving, breeding, hatching, and shopping actions.',
    inputSchema: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          description: 'Action type (e.g. battle_wild, switch_battle, throw_ball, feed_berry, use_medicine, flee_wild, set_lead, hatch_egg, evolve, buy_item, etc.)',
        },
        wildId: { type: 'string' },
        pickupId: { type: 'string' },
        ballId: { type: 'string' },
        eggId: { type: 'string' },
        uid: { type: 'string' },
        targetSpeciesId: { type: 'number' },
        to: { type: 'string' },
        slot: { type: 'number' },
        item: { type: 'string' },
        itemId: { type: 'string' },
        zoneId: { type: 'string' },
        speciesId: { type: 'number' },
        source: { type: 'string' },
        chars: { type: 'number' },
        lang: { type: 'string' },
        mode: { type: 'string' },
        moveId: { type: 'string' },
        tmId: { type: 'string' },
        learnId: { type: 'string' },
        slotIndex: { type: 'number' },
        inBattle: { type: 'boolean' },
      },
      required: ['type'],
    },
    _meta: {
      ui: { visibility: ['app'] },
    },
  },
];

const RESOURCES = [
  {
    uri: APP_URI,
    name: '宝可梦牧场交互界面',
    description: 'Self-contained Pokémon Ranch MCP App UI',
    mimeType: 'text/html;profile=mcp-app',
    _meta: {
      ui: {
        prefersBorder: false,
        csp: {
          resourceDomains: ['https://raw.githubusercontent.com', 'https://play.pokemonshowdown.com', 'https://cdn.jsdelivr.net'],
        },
      },
    },
  },
];

function writeMsg(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function handleRequest(req) {
  const { id, method, params } = req;
  if (method === 'notifications/initialized' || id === undefined) {
    return;
  }

  try {
    if (method === 'initialize') {
      return writeMsg({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion || '2025-03-26',
          capabilities: {
            tools: {},
            resources: {},
          },
          serverInfo: {
            name: 'poke-ranch',
            version: '1.0.0',
          },
        },
      });
    }

    if (method === 'ping') {
      return writeMsg({ jsonrpc: '2.0', id, result: {} });
    }

    if (method === 'tools/list') {
      return writeMsg({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    }

    if (method === 'resources/list') {
      return writeMsg({ jsonrpc: '2.0', id, result: { resources: RESOURCES } });
    }

    if (method === 'resources/read') {
      if (params?.uri !== APP_URI) {
        return writeMsg({
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: `Unknown resource URI: ${params?.uri}` },
        });
      }
      const html = fs.readFileSync(APP_HTML_PATH, 'utf8');
      return writeMsg({
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri: APP_URI,
              mimeType: 'text/html;profile=mcp-app',
              text: html,
              _meta: {
                ui: {
                  prefersBorder: false,
                  csp: {
                    resourceDomains: ['https://raw.githubusercontent.com', 'https://play.pokemonshowdown.com', 'https://cdn.jsdelivr.net'],
                  },
                },
              },
            },
          ],
        },
      });
    }

    if (method === 'tools/call') {
      const name = params?.name;
      const args = params?.arguments || {};

      if (name === 'open_ranch') {
        const state = core.loadSave();
        const payload = buildPayload(state);
        if (args.tab) payload.initialTab = args.tab;
        return writeMsg({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: summarizeForModel(payload.state) }],
            structuredContent: payload,
          },
        });
      }

      if (name === 'ranch_state') {
        const state = core.loadSave();
        const payload = buildPayload(state);
        return writeMsg({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: 'ok' }],
            structuredContent: payload,
          },
        });
      }

      if (name === 'ranch_action') {
        const out = runAction(args);
        return writeMsg({
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: out.message || (out.ok ? 'ok' : out.error || 'error') }],
            structuredContent: out,
          },
        });
      }

      return writeMsg({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${name}` },
      });
    }

    return writeMsg({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    return writeMsg({
      jsonrpc: '2.0',
      id,
      error: { code: -32603, message: err.message || String(err) },
    });
  }
}

let buffer = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buffer += chunk;
  let nl;
  while ((nl = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, nl).trim();
    buffer = buffer.slice(nl + 1);
    if (!line) continue;
    try {
      handleRequest(JSON.parse(line));
    } catch {}
  }
});

process.on('SIGTERM', () => { codexWatcher.stop(); process.exit(0); });
process.on('SIGINT', () => { codexWatcher.stop(); process.exit(0); });
