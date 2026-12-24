<div align="center">
  <img src="./assets/logo.svg" width="96" height="96" alt="PokéRanch Logo" />
  <h1>🐾 PokéRanch (宝可梦牧场)</h1>
  <p><b>Turn waiting on AI coding agents into a cozy Pokémon raising game.</b><br/>
  Every <b>manual prompt</b> you send in <b>Antigravity (Gemini)</b>, <b>Codex</b>, <b>Claude Code</b>, <b>DeepSeek Harness (<code>dsh</code>)</b>, <b>Cursor</b>, <b>Windsurf</b>, <b>OpenCode</b>, or <b>Gemini CLI</b> walks your Pokémon, spawns wild encounters, levels up your party, triggers evolutions, and hatches 5V / Shiny eggs.</p>

  <p>
    <a href="./README_CN.md"><b>🇨🇳 中文文档</b></a> ·
    <a href="#-quick-install"><b>Quick Install</b></a> ·
    <a href="#-features"><b>Features</b></a> ·
    <a href="#-how-it-works-100-local--privacy-first"><b>Privacy</b></a> ·
    <a href="#-support--sponsors"><b>Sponsor</b></a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Antigravity-Native%20MCP%20App-4285F4?style=flat-square" alt="Antigravity" />
    <img src="https://img.shields.io/badge/Codex-Plugin%20%2B%20Watcher-10A37F?style=flat-square" alt="Codex" />
    <img src="https://img.shields.io/badge/Claude%20Code-Plugin%20Ready-D97757?style=flat-square" alt="Claude Code" />
    <img src="https://img.shields.io/badge/Runtime%20Deps-Zero-22c55e?style=flat-square" alt="Zero Deps" />
    <img src="https://img.shields.io/badge/Privacy-100%25%20Local-182f39?style=flat-square" alt="100% Local" />
    <img src="https://img.shields.io/badge/i18n-EN%20%2F%20%E4%B8%AD%E6%96%87-0ea5e9?style=flat-square" alt="Bilingual EN/ZH" />
    <img src="https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square" alt="MIT License" />
    <a href="#-support--sponsors"><img src="https://img.shields.io/badge/Sponsor-%E2%98%95%20Buy%20me%20a%20coffee-ea4aaa?style=flat-square" alt="Sponsor" /></a>
  </p>
</div>

---

<div align="center">
  <table>
    <tr>
      <td align="center">
        <img src="./docs/demo-ranch-en.png" width="420" alt="PokéRanch 16-Bit Mystery Dungeon & Living Pasture (English 2x Retina)" /><br/>
        <sub><b>🗺️ 46×40 BSP Mystery Dungeon & A* Pasture</b> (Mini-Map · Trainers · Poké Radar Grass)</sub>
      </td>
      <td align="center">
        <img src="./docs/demo-bag-en.png" width="420" alt="NDS 5-Pocket Trainer Bag & Single-Use TMs (English 2x Retina)" /><br/>
        <sub><b>🎒 NDS 5-Pocket Trainer Bag</b> (Balls · Meds · Single-Use TMs · Held & Evo Gear)</sub>
      </td>
    </tr>
    <tr>
      <td align="center">
        <img src="./docs/demo-battle-root.png" width="420" alt="NDS Dual-Screen Battle Console with Trainer Ball Strip & Weather HUD" /><br/>
        <sub><b>⚔️ NDS Dual-Screen Battle Console</b> (Multi-Pokémon Trainers <code>2× EXP</code> · Weather · Shinies)</sub>
      </td>
      <td align="center">
        <img src="./docs/demo-battle-fight.png" width="420" alt="Official @pkmn/sim 4-Move Selector with PP & Move Lore" /><br/>
        <sub><b>🔥 Official <code>@pkmn/sim</code> Gen 9 Combat</b> (4 Moves · Persistent PP · Move LCD Radar)</sub>
      </td>
    </tr>
    <tr>
      <td align="center">
        <img src="./docs/demo-party-en.png" width="420" alt="NDS Party Summary with Hidden Abilities & Real 6 Battle Stats" /><br/>
        <sub><b>🐾 NDS Party & Real 6 Battle Stats</b> (Hidden Abilities · Nature <code>▲/▼</code> · Held Items)</sub>
      </td>
      <td align="center">
        <img src="./docs/demo-pokedex-en.png" width="420" alt="255-Species Interactive Shiny Pokédex Entry Modal" /><br/>
        <sub><b>📖 255-Species Interactive Pokédex</b> (Shiny Toggle · Regular & Hidden Abilities · Evo Chains)</sub>
      </td>
    </tr>
  </table>
  <sub><i>Explore procedural 16-bit BSP Mystery Dungeons, duel floor NPC Trainers for 2× EXP, hunt Poké Radar ✨ Shinies, Hidden Abilities & 👑 Legendaries across 255 Gen 1–9 species, and hatch 5V/Shiny eggs while your AI coding agent runs builds and tests.</i></sub>
</div>

---

## ✨ Why PokéRanch?

We spend hours every week watching **Codex**, **Gemini (Antigravity)**, and **Claude Code** think, run test suites, and edit files.

**PokéRanch** turns those 30-second waiting gaps into a delightfully low-friction Pokémon companion:
- **Zero distraction, 0 LLM tokens**: In Antigravity, each manual prompt shows a clean 1-line inline status ticker (`metadata.user_markdown`) with **0 tokens** sent to the model.
- **Strictly manual prompts only**: Main chats and `/btw` side prompts count; background subagents, swarm workers, scheduled cron automations, and Codex `exec`/subagent sessions are automatically filtered out.
- **One shared local save across all your AI tools (real-time bidirectional sync)**: Whether you prompt **Antigravity (Gemini)**, **Codex**, **Claude Code**, or **Gemini CLI**, everything updates the **same** `~/.poke-ranch/save.json` atomically—with cross-process Codex dedupe locks (no double-counting when both Antigravity and the local web server are open) and live `fs.watch` SSE sync!
- **Auto-adaptive bilingual UI & chat banner (`EN` / `中文`)**: Automatically follows your prompt language and IDE/browser locale, plus a 1-click `EN / 中文` switcher in the top bar.
- **Built-in Side Pane UI (MCP App) + Standalone Local Web UI**: Play directly inside Antigravity's side pane (`aux_pane`) without leaving your IDE, or open `http://127.0.0.1:8766` alongside Codex / Claude Code.

---

## 🎮 Features

| Mechanic | Details |
| :--- | :--- |
| **🏛️ 46×40 BSP Mystery Dungeon, Mini-Map & Floor Trainers (`2× EXP`)** | Every manual prompt unlocks **+1 new procedural dungeon floor** (`46×40` multi-loop rooms with pillared halls, courtyard groves, `rot.js` shadowcasting FOV, PixiJS WebGL lighting, and a clickable **Mini-Map Radar** toggling `24×21` handheld camera follow vs. full-floor tactical view). Hunt **16-bit Poké Radar shaking & sparkling shiny grass**, loot Item / Golden Balls, and duel **floor NPC Trainers** for **authentic `2×` Battle EXP**! |
| **⚔️ Official `@pkmn/sim` Gen 9 Turn-Based Battle Engine** | Powered by Pokémon Showdown's **`@pkmn/sim`** engine: authentic **6 Battle Stats** (Nature `▲/▼` + IVs), **Speed & Priority turn order**, **Gen 9 Abilities** (*Intimidate, Drought, Sand Stream, Disguise, Flame Body* with strict contact vs. non-contact checks), **Competitive Held Items** (*Leftovers, Life Orb, Focus Sash, Choice Band/Specs, Sitrus Berry*), **persistent cross-battle PP & Elixirs**, **tactical opponent AI**, and **in-battle Party Switch 4-move previews**! |
| **📖 255-Species Pokédex & Full Move Descriptions** | **255 iconic Gen 1–9 Pokémon** across **4 scaling Exploration Zones** (*Viridian Forest `1.0×`, Cerulean Cave `1.5×`, Victory Road `2.0×`, Area Zero Crater `2.8×`*). Click any Pokédex card for **lore descriptions, height/weight, habitat clues, 6 base-stat bars & evolution chains**; inspect full **move descriptions** across Party summary, Level-Up learn prompts, Battle inspector, and **21 single-use TMs**! |
| **🏡 Autonomous A* Living Pasture & Daycare Genetics** | Watch your 6 party Pokémon roam, hop, nap, and emote around ponds and fences via 2D A* pathfinding! Pair compatible Egg Groups or **Ditto** in the Nursery (1 egg per 4 prompts) with **Destiny Knot (5-IV)**, **Everstone (Nature)**, **Shiny Charm (3× Shiny odds)**, and **Flame Body (2× hatch speed)**. |

---

## 🚀 Quick Install

> **Requirements:** Node.js ≥ 18 (`Zero runtime npm dependencies!`)

### Option 1 — One-Command Universal Installer (Recommended)
Automatically detects and integrates **all installed AI coding agents** on your machine (**Antigravity**, **Codex**, **Claude Code**, **Gemini CLI**, **DeepSeek Harness (`dsh`)**, **Cursor**, **Windsurf**, and **OpenCode**) into the same shared `~/.poke-ranch/save.json`:

```bash
git clone https://github.com/zbliu98/poke-ranch.git
cd poke-ranch
node ./bin/poke-ranch.js install
```

| Supported AI Agent | Auto-Configured Integration |
| :--- | :--- |
| **Antigravity (Gemini)** | Native Side Pane / Sidebar MCP App + `PreInvocation` 0-token inline banner |
| **Codex (OpenAI)** | Zero-config read-only session watcher (`~/.codex/sessions`) with cross-process dedupe lock |
| **Claude Code** | `UserPromptSubmit` hook (`~/.claude/settings.json`) + `.claude-plugin` marketplace |
| **Gemini CLI** | `BeforeAgent` hook (`~/.gemini/settings.json`) |
| **DeepSeek Harness (`dsh`)** | Native `@deepseek-ai/dsh-mcp-client` patch (`$DSH_HOME/profiles/*/cordis.patch.yml`) + Cordis prompt plugin (`adapters/dsh-plugin.mjs`) |
| **Cursor** | `beforeSubmitPrompt` hook (`~/.cursor/hooks.json`) |
| **Windsurf (Cascade)** | `pre_user_prompt` hook (`~/.codeium/windsurf/hooks.json`) |
| **OpenCode** | Native `chat.message` plugin (`~/.config/opencode/plugins/poke-ranch.js`) |
| **Cline / Roo Code / Zed / Aider / Any CLI** | Standard Stdio MCP (`node server/mcp-server.js`) or `node ./bin/poke-ranch.js tick --source=<agent>` |

### Option 2 — Antigravity (Gemini) Native Plugin
Run `node ./bin/poke-ranch.js install` (copies into `~/.gemini/config/plugins/poke-ranch/`).
- Open **"宝可梦牧场"** from Antigravity's **left sidebar** or **side pane `+` menu** — play right inside your workspace!
- Built-in MCP server also watches `~/.codex/sessions/` automatically while Antigravity is open.

### Option 3 — Codex Native Plugin Marketplace
This repo ships `.codex-plugin/plugin.json`, `.agents/plugins/marketplace.json`, and `.mcp.json`:

```bash
codex plugin marketplace add zbliu98/poke-ranch
```
To open the standalone browser ranch alongside Codex with live SSE updates:
```bash
node ./bin/poke-ranch.js serve
# Open http://127.0.0.1:8766
```

### Option 4 — Claude Code Plugin Marketplace
This repo ships `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, and `hooks/claude-hooks.json`:

```text
/plugin marketplace add zbliu98/poke-ranch
/plugin install poke-ranch@poke-ranch-marketplace
```

### CLI Commands
```bash
node ./bin/poke-ranch.js install    # Install plugin & hooks
node ./bin/poke-ranch.js status     # Show detected AI tools & Pokédex progress
node ./bin/poke-ranch.js serve      # Launch standalone local web ranch (127.0.0.1:8766)
node ./bin/poke-ranch.js uninstall  # Cleanly remove plugin & hooks (preserves your save!)
```

---

## 🔒 How It Works (100% Local & Privacy-First)

- **No prompt text ever leaves your machine.** Hooks only read prompt length & whether a code snippet is present to compute EXP/coin bonuses, then write directly to `~/.poke-ranch/save.json`.
- **No external backend required.** Local web mode binds strictly to `127.0.0.1:8766`.
- **Non-intrusive Codex watching.** Reads `~/.codex/sessions/` in read-only tail mode without touching your `~/.codex/config.toml` or `notify` hooks.

---

## 💖 Support & Sponsors

PokéRanch is **100% free, local, and open-source**. If it made waiting for builds, tests, and long AI agent runs more fun, feel free to star the repo or buy the author a coffee ☕:

<div align="center">
  <table>
    <tr>
      <td align="center">
        <img src="./assets/sponsor-wechat.jpg" width="220" alt="WeChat Pay QR" /><br/>
        <b>💚 WeChat Pay (微信支付)</b>
      </td>
      <td align="center">
        <img src="./assets/sponsor-alipay.jpg" width="220" alt="Alipay QR" /><br/>
        <b>💙 Alipay (支付宝)</b>
      </td>
    </tr>
  </table>
</div>

<p align="center">
  <a href="https://github.com/sponsors/zbliu98">
    <img src="https://img.shields.io/badge/💖_GitHub_Sponsors-zbliu98-ea4aaa?style=for-the-badge" alt="GitHub Sponsors" />
  </a>
  &nbsp;
  <a href="https://github.com/zbliu98/poke-ranch">
    <img src="https://img.shields.io/badge/⭐_Star_this_Repo-Share_your_Shinies-f59e0b?style=for-the-badge" alt="Star this repo" />
  </a>
</p>

- ☕ You can also click the **`☕ Sponsor`** button right inside the PokéRanch header anytime!
- ✨ Share your rarest **Shiny** or **6V** hatch screenshot in Issues / Discussions!

---

## 🤝 Contributing

Want to add more Gen 1–9 evolution lines, new zones, achievements, or Cursor/Windsurf hook adapters? Check out [CONTRIBUTING.md](./CONTRIBUTING.md) — PRs are very welcome!

## 📄 License & Disclaimer

- Code is licensed under the [MIT License](./LICENSE).
- Pokémon names, official artwork, and animated sprites are property of Nintendo / Creatures Inc. / GAME FREAK inc., loaded dynamically via the open-source [PokéAPI](https://pokeapi.co/). This project is a free, non-commercial fan-made developer companion.
