#!/usr/bin/env node
// Bundles:
//   1) core/vendor/rot-lite.js   (rot-js PreciseShadowcasting FOV + AStar — 0 runtime deps!)
//   2) core/vendor/pkmn-sim.cjs  (@pkmn/sim Showdown battle engine — 0 runtime deps!)
//   3) web/vendor/pixi-lite.js   (PixiJS v8 WebGL renderer — 0 runtime deps!)
//   4) server/mcp-app.html       (Self-contained Antigravity MCP App HTML)
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const ROOT = __dirname;
const CSS_PATH = path.join(ROOT, 'web/styles.css');
const OUT_HTML = path.join(ROOT, 'server/mcp-app.html');

async function buildVendors() {
  fs.mkdirSync(path.join(ROOT, 'core/vendor'), { recursive: true });
  fs.mkdirSync(path.join(ROOT, 'web/vendor'), { recursive: true });

  // 1. rot-js lite (works in both Browser <script> + ESBuild bundle + Node require!)
  const rotBuilt = await esbuild.build({
    stdin: {
      contents: `import { FOV, Path } from 'rot-js'; export { FOV, Path };`,
      resolveDir: ROOT,
      loader: 'js',
    },
    bundle: true,
    minify: true,
    format: 'iife',
    globalName: 'RanchRot',
    target: ['es2020'],
    write: false,
  });
  const rotFooter = `\nif (typeof module !== 'undefined' && module.exports) module.exports = RanchRot;\nif (typeof globalThis !== 'undefined') globalThis.RanchRot = RanchRot;\n`;
  fs.writeFileSync(path.join(ROOT, 'core/vendor/rot-lite.js'), rotBuilt.outputFiles[0].text + rotFooter, 'utf8');

  // 2. @pkmn/sim Node bundle (rebuild if missing or older than package.json / build-ui.js)
  // IMPORTANT: keepNames: true is REQUIRED so @pkmn/sim Battle.toJSON() / Battle.fromJSON()
  // preserves constructor names (Battle, Field, Side, Pokemon, Species, Ability, Item, Move, Condition)!
  const simOut = path.join(ROOT, 'core/vendor/pkmn-sim.cjs');
  const pkgMtime = Math.max(
    fs.statSync(path.join(ROOT, 'package.json')).mtimeMs,
    fs.statSync(path.join(ROOT, 'build-ui.js')).mtimeMs
  );
  if (!fs.existsSync(simOut) || fs.statSync(simOut).mtimeMs < pkgMtime) {
    await esbuild.build({
      stdin: {
        contents: `export { Battle, Dex, toID } from '@pkmn/sim';`,
        resolveDir: ROOT,
        loader: 'js',
      },
      bundle: true,
      minify: true,
      keepNames: true,
      platform: 'node',
      format: 'cjs',
      target: ['node18'],
      outfile: simOut,
    });
  }

  // 3. PixiJS v8 WebGL browser bundle (only rebuild if missing or older than package.json)
  const pixiOut = path.join(ROOT, 'web/vendor/pixi-lite.js');
  if (!fs.existsSync(pixiOut) || fs.statSync(pixiOut).mtimeMs < pkgMtime) {
    await esbuild.build({
      stdin: {
        contents: `import { Application, Container, Graphics, Sprite, Texture, CanvasSource, Text, BlurFilter } from 'pixi.js';
window.RanchPixi = { Application, Container, Graphics, Sprite, Texture, CanvasSource, Text, BlurFilter };`,
        resolveDir: ROOT,
        loader: 'js',
      },
      bundle: true,
      minify: true,
      format: 'iife',
      target: ['es2020'],
      outfile: pixiOut,
    });
  }
}

async function build() {
  await buildVendors();

  const result = await esbuild.build({
    entryPoints: [path.join(ROOT, 'ui-src/mcp-app.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    write: false,
  });

  const jsCode = result.outputFiles[0].text;
  const baseCss = fs.readFileSync(CSS_PATH, 'utf8');
  const extraCss = `
body { padding: 8px 6px 20px; background: var(--color-background-primary, #e5eadb); }
.refresh-pill {
  min-height: 24px; padding: 2px 8px; border-radius: 999px;
  font-size: 11px; background: rgba(255,253,244,.9); border: 1.5px solid #182f39; color: #182f39;
}
`;

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>宝可梦牧场 · MCP App</title>
<style>${baseCss}\n${extraCss}</style>
</head>
<body>
<div id="ranch-app"></div>
<script>${jsCode}</script>
</body>
</html>`;

  fs.writeFileSync(OUT_HTML, html, 'utf8');
  console.log(`Built self-contained MCP App HTML: ${OUT_HTML} (${html.length} bytes)`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
