#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const usage = 'Usage: a11y-toolkit-install <new-directory> [--framework generic|shiny]\n       a11y-toolkit-install --codex [--framework generic|shiny]';
if (args.includes('--help')) {
  console.log(usage);
  process.exit(0);
}
let framework = 'generic';
let codex = false;
const positional = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--codex') codex = true;
  else if (args[i] === '--framework') framework = args[++i];
  else if (args[i].startsWith('-')) throw new Error(`unknown option: ${args[i]}\n${usage}`);
  else positional.push(args[i]);
}
if (!['generic', 'shiny'].includes(framework)) throw new Error('framework must be generic or shiny');
if ((codex && positional.length) || (!codex && positional.length !== 1)) throw new Error(usage);
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 12)) throw new Error('Node.js 22.12 or newer is required');

const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destination = codex
  ? path.join(path.resolve(process.env.CODEX_HOME || path.join(os.homedir(), '.codex')), 'skills', 'audit-web-accessibility')
  : path.resolve(positional[0]);
if (fs.existsSync(destination)) throw new Error(`destination already exists: ${destination}`);
if (destination === source || destination.startsWith(source + path.sep)) {
  throw new Error('destination must be outside the toolkit source directory');
}

const files = ['README.md', 'SKILL.md', 'AGENTS.md', 'LICENSE', 'package.json', 'playwright.config.mjs', 'lib', 'data', 'tests', 'unit', 'scripts', 'docs', 'a11y-evidence', 'templates', 'fixtures'];
fs.mkdirSync(destination, { recursive: true });
for (const entry of files) {
  const out = path.join(destination, entry);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.cpSync(path.join(source, entry), out, { recursive: true });
}
for (const optional of ['package-lock.json']) {
  if (fs.existsSync(path.join(source, optional))) fs.copyFileSync(path.join(source, optional), path.join(destination, optional));
}
fs.copyFileSync(path.join(source, 'templates', `${framework}.config.json`), path.join(destination, 'a11y.config.json'));
fs.writeFileSync(path.join(destination, '.gitignore'), 'node_modules/\na11y-output/\ntest-results/\nplaywright-report/\n');
console.log(`Installed ${framework} accessibility toolkit in ${destination}`);
console.log(`Next: ${fs.existsSync(path.join(destination, 'package-lock.json')) ? 'npm ci' : 'npm install'}; npx playwright install chromium; edit a11y.config.json; npm run selfcheck`);
