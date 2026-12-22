<div align="center">
  <img src="./assets/logo.svg" width="96" height="96" alt="PokéRanch Logo" />
  <h1>🐾 PokéRanch (宝可梦牧场)</h1>
  <p><b>Turn waiting on AI coding agents into a cozy Pokémon raising game.</b><br/>
  Every <b>manual prompt</b> you send in <b>Antigravity (Gemini)</b>, <b>Codex</b>, or <b>Claude Code</b> walks your Pokémon, spawns wild encounters, levels up your party, triggers evolutions, and hatches 5V / Shiny eggs.</p>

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
    <img src="https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square" alt="MIT License" />
  </p>
</div>

---

<div align="center">
  <img src="./docs/demo-ranch.png" width="520" alt="PokéRanch Gameplay Screenshot" />
  <br/>
  <sub><i>Catch wild Pokémon, level up your 6-Pokémon party, evolve starters & pseudo-legendaries, and hatch 5V/Shiny eggs while your agent runs builds and tests.</i></sub>
</div>

---

## ✨ Why PokéRanch?

We spend hours every week watching **Codex**, **Gemini (Antigravity)**, and **Claude Code** think, run test suites, and edit files.

**PokéRanch** turns those 30-second waiting gaps into a delightfully low-friction Pokémon companion:
- **Zero distraction, 0 LLM tokens**: In Antigravity, each manual prompt shows a clean 1-line inline status ticker (`metadata.user_markdown`) with **0 tokens** sent to the model.
- **Strictly manual prompts only**: Main chats and `/btw` side prompts count; background subagents, swarm workers, scheduled cron automations, and Codex `exec`/subagent sessions are automatically filtered out.
- **One shared local save across all your AI tools**: Whether you ask Codex, Antigravity, or Claude Code, everything progresses the **same** `~/.poke-ranch/save.json`!
- **Built-in Side Pane UI (MCP App) + Standalone Local Web UI**: Play directly inside Antigravity's side pane (`aux_pane`) without leaving your IDE, or open `http://127.0.0.1:8766` alongside Codex / Claude Code.

---

## 🎮 Features

| Mechanic | Details |
| :--- | :--- |
| **🌿 Wild Encounters & Catching** | 65% encounter chance per manual prompt (guaranteed within 2 prompts if grass is empty). Queue holds up to 3 wild Pokémon with auto-protection for **✨ Shinies** & **👑 Legendaries** (Mewtwo, Rayquaza, Zapdos). Feed **Razz Berries (+28%)** and throw **Poké / Great / Ultra / Master Balls**. |
| **🗺️ 4 Exploration Zones** | Switch anytime between **Viridian Forest**, **Cerulean Cave**, **Victory Road**, and **Area Zero Crater** — each with distinct encounter tables & level curves. |
| **🐾 Leveling & Multi-Path Evolution** | Lead Pokémon earns 100% EXP; remaining party (up to 6) gets 60% Exp. Share. Full **67-Pokémon Pokédex** with starters, **5 Eevee evolutions**, pseudo-legendary lines (Dragonite, Garchomp, Tyranitar, Metagross, Dragapult), and Evolution Stones. |
| **🥚 Daycare Breeding & Genetics** | Pair compatible Egg Groups or use **Ditto** as a universal breeder! Every 4 prompts lays an egg. Supports **Destiny Knot (5-IV inheritance)**, **Everstone (Nature inheritance)**, **Shiny Charm (3× Shiny rate)**, and **Flame Body (Larvesta / Volcarona = 2× egg hatch speed!)**. |
| **🎨 Real PokéAPI Artwork & Shiny Sprites** | Official artwork + animated Showdown GIFs, including authentic **Shiny sprites**! |

---

## 🚀 Quick Install

> **Requirements:** Node.js ≥ 18 (`Zero runtime npm dependencies!`)

### Option 1 — One-Command Universal Installer (Recommended)
Installs the Antigravity native plugin, hooks Claude Code (if detected), and connects Codex automatically:

```bash
git clone https://github.com/zbliu98/poke-ranch.git
cd poke-ranch
node ./bin/poke-ranch.js install
```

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

If PokéRanch made waiting for builds, tests, and long agent runs more fun:
- ⭐ **Star this repo** and share your rarest **✨ Shiny** or **6V** hatch screenshot!
- ☕ **Support development**: GitHub Sponsors / [Afdian (爱发电)](https://afdian.com) / Ko-fi (configure your links in `.github/FUNDING.yml`).

---

## 🤝 Contributing

Want to add more Gen 1–9 evolution lines, new zones, achievements, or Cursor/Windsurf hook adapters? Check out [CONTRIBUTING.md](./CONTRIBUTING.md) — PRs are very welcome!

## 📄 License & Disclaimer

- Code is licensed under the [MIT License](./LICENSE).
- Pokémon names, official artwork, and animated sprites are property of Nintendo / Creatures Inc. / GAME FREAK inc., loaded dynamically via the open-source [PokéAPI](https://pokeapi.co/). This project is a free, non-commercial fan-made developer companion.
