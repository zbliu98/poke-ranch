# Contributing to PokéRanch 🐾

Thanks for your interest in making waiting on AI agents more fun!

## Easy Ways to Contribute
1. **Add more Pokémon evolution lines**: Edit `core/species-data.js` (official PokéAPI ID, Chinese/English names, types, egg groups, catch rate, evolution rule, and zone pool).
2. **Add new exploration zones or achievements**: Extend `ZONES` in `core/species-data.js` and `core/game-core.js`.
3. **Add new AI IDE / CLI adapters**: Extend `hooks/on-prompt.js` and `bin/poke-ranch.js` (e.g., Cursor, Windsurf, Gemini CLI, OpenCode).

## Local Development
```bash
npm install        # Only needed when editing ui-src/mcp-app.js
npm run build:ui   # Rebuilds self-contained server/mcp-app.html
npm test           # Runs manifest, strict manual-only filter & MCP App JSON-RPC tests
```

## Guardrails
- Keep **runtime dependencies at zero** — end users must be able to run `server/mcp-server.js`, `server/web-server.js`, and `hooks/on-prompt.js` with plain Node.js ≥ 18.
- Never upload or log user prompt text; keep all data strictly local in `~/.poke-ranch/`.
- Preserve strict **manual-only prompt filtering** (never trigger on subagents or scheduled automations).
