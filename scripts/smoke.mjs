#!/usr/bin/env node
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { chromium } from '@playwright/test';
import { runAxe, assertWcag22RuleRan } from '../lib/axe.mjs';

const html = `<!doctype html><html lang="en"><head><title>Accessibility smoke</title>
<style>body{background:#fff;color:#aaa} button{width:12px;height:12px}</style></head>
<body><main><h1>Smoke page</h1><img src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" />
<p>This visible text deliberately has insufficient contrast.</p><button>A</button><button>B</button></main></body></html>`;
const server = http.createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
let browser;
try {
  browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const cfg = { tags: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], includeBestPractices: false, exclude: [] };
  const result = await runAxe(page, cfg);
  const ids = new Set(result.findings.filter((f) => f.status === 'violation').map((f) => f.ruleId));
  assert.ok(ids.has('image-alt'), `image-alt absent: ${[...ids].join(', ')}`);
  assert.ok(ids.has('color-contrast'), `color-contrast absent: ${[...ids].join(', ')}`);
  assert.equal(assertWcag22RuleRan(cfg, result.evaluated), null);
  console.log(`Smoke passed: image-alt and color-contrast found; target-size evaluated by ${result.engine.name} ${result.engine.version}`);
} finally {
  await browser?.close();
  server.close();
}
