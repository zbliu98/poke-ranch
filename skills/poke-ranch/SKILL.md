---
name: poke-ranch
description: Open or inspect the user's Pokémon Ranch companion (catching, leveling, evolution, daycare breeding, egg hatching triggered by Codex & Gemini prompts).
---

# 宝可梦牧场 (PokéRanch)

When the user asks to open their Pokémon Ranch, check their party, catch wild Pokémon, hatch eggs, or inspect Codex/Gemini prompt triggers:

1. Call the `open_ranch` tool from the `poke-ranch_ranch` MCP server to open or focus the interactive Pokémon Ranch side pane (`aux_pane`).
2. Briefly summarize the returned text status (coins, party lead level, wild Pokémon waiting in the grass, and any eggs ready to hatch) in 1–2 concise sentences.
3. Never modify `~/.poke-ranch/save.json` manually; all actions (catching, feeding berries, evolving, breeding, shopping) happen interactively inside the Ranch UI.
