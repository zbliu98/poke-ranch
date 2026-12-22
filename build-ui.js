#!/usr/bin/env node
// Bundles ui-src/mcp-app.js (@modelcontextprotocol/ext-apps) + ranch/styles.css into
// a single self-contained server/mcp-app.html for Antigravity MCP Apps.
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const ROOT = __dirname;
const CSS_PATH = path.join(ROOT, 'web/styles.css');
const OUT_HTML = path.join(ROOT, 'server/mcp-app.html');

async function build() {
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
