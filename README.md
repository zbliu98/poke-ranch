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
        <img src="./docs/demo-ranch-en.png" width="420" alt="PokéRanch English UI (2x Retina)" /><br/>
        <sub><b>🇺🇸 English UI</b> (Auto-detected from prompt / locale)</sub>
      </td>
      <td align="center">
        <img src="./docs/demo-ranch-zh.png" width="420" alt="PokéRanch Chinese UI (2x Retina)" /><br/>
        <sub><b>🇨🇳 简体中文界面</b> (1-click <code>EN / 中文</code> toggle)</sub>
      </td>
    </tr>
    <tr>
      <td align="center">
        <img src="./docs/demo-battle-root.png" width="420" alt="Authentic Pokémon Battle Screen (FIGHT/BAG/POKÉMON/RUN)" /><br/>
        <sub><b>⚔️ Classic Battle Console</b> (Back Sprites · FIGHT / BAG / POKÉMON / RUN)</sub>
      </td>
      <td align="center">
        <img src="./docs/demo-battle-fight.png" width="420" alt="4-Move Battle Selector with PP & Effectiveness" /><br/>
        <sub><b>🔥 4-Move Turn-Based Combat</b> (Speed Order · Priority · PP · Type Matchup)</sub>
      </td>
    </tr>
  </table>
  <sub><i>Catch wild ✨ Shinies & 👑 Legendaries, level up your 6-Pokémon party, evolve starters & pseudo-legendaries, and hatch 5V/Shiny eggs while your AI coding agent runs builds and tests.</i></sub>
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
| **🌿 Wild Encounters, Turn-Based Battle & Catching** | Authentic **turn-based Pokémon combat** with official 6-stat formulas (Nature + IVs), **Speed turn order**, **Priority moves** (`Quick Attack +1`, `Bullet Punch +1`, `Extreme Speed +2`), and live opponent counterattacks every turn! Pick any of your Lead's **4 moves** to chip wild HP down for higher catch rates (up to **+45%** at 1 HP!), or KO for **`2.2×` massive EXP**. Trade **🍬 Rare Candies** for **16 classic TMs** (including **TM54 False Swipe**) with **strict main-series species compatibility**! |
| **🗺️ 4 Exploration Zones (Scaling EXP)** | Switch anytime between **Viridian Forest (`1.0×` EXP)**, **Cerulean Cave (`1.5×`)**, **Victory Road (`2.0×`)**, and **Area Zero Crater (`2.8×`)** — higher zones skyrocket training EXP & coin gains so early-zone catches catch up fast! |
| **🐾 Leveling & Multi-Path Evolution** | Lead Pokémon earns 100% EXP; remaining party (up to 6) gets 60% Exp. Share. Full **67-Pokémon Pokédex** with starters, **5 Eevee evolutions**, pseudo-legendary lines (Dragonite, Garchomp, Tyranitar, Metagross, Dragapult), and Evolution Stones. |
| **🥚 Daycare Breeding & Genetics** | Pair compatible Egg Groups or use **Ditto** as a universal breeder! Every 4 prompts lays an egg. Supports **Destiny Knot (5-IV inheritance)**, **Everstone (Nature inheritance)**, **Shiny Charm (3× Shiny rate)**, and **Flame Body (Larvesta / Volcarona = 2× egg hatch speed!)**. |
| **🎨 Real PokéAPI Artwork & Live Battle/Catch Animations** | Official artwork + animated Showdown GIFs (including **✨ Shiny sprites**), plus built-in **18-type signature skill VFX** (Flamethrower, Thunderbolt, Hydro Pump, Psychic, Earthquake…), **Poké Ball throw / absorb / wobble / starburst** catching sequences, **white-glow evolution morphs**, and **egg hatching animations**! |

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
