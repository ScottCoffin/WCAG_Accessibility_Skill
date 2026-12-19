import fs from 'node:fs';
import path from 'node:path';
import { validateAllowlist } from './allowlist.mjs';

const STEP_KINDS = new Set([
  'goto', 'click', 'fill', 'press', 'select', 'check', 'waitFor', 'wait',
  'scan', 'keyboard', 'reflow', 'textSpacing',
]);

export function loadConfig(file = process.env.A11Y_CONFIG || path.resolve('a11y.config.json')) {
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (process.env.A11Y_BASE_URL) cfg.baseURL = process.env.A11Y_BASE_URL;
  if (typeof cfg.baseURL !== 'string' || !/^https?:\/\//.test(cfg.baseURL) || cfg.baseURL.includes('REPLACE_')) {
    throw new Error('baseURL must be a configured http(s) URL');
  }
  cfg.framework ??= 'generic';
  cfg.tags ??= ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
  for (const tag of ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']) {
    if (!Array.isArray(cfg.tags) || !cfg.tags.includes(tag)) throw new Error(`required WCAG tag missing: ${tag}`);
  }
  cfg.includeBestPractices ??= false;
  cfg.failOnImpact ??= ['minor', 'moderate', 'serious', 'critical'];
  for (const impact of ['minor', 'moderate', 'serious', 'critical']) {
    if (!Array.isArray(cfg.failOnImpact) || !cfg.failOnImpact.includes(impact)) throw new Error(`required failure impact missing: ${impact}`);
  }
  cfg.exclude ??= [];
  cfg.settleMs ??= 500;
  cfg.keyboard ??= {};
  cfg.keyboard.maxTabs ??= 150;
  cfg.outputDir ??= 'a11y-output/results';
  cfg.allowlist = validateAllowlist(cfg.allowlist ?? []);
  cfg.scenarios ??= [];
  if (!Array.isArray(cfg.scenarios) || cfg.scenarios.length === 0) throw new Error('at least one scenario is required');
  for (const s of cfg.scenarios) {
    if (!s.name || !Array.isArray(s.steps)) throw new Error('each scenario needs "name" and "steps"');
    for (const st of s.steps) {
      if (!STEP_KINDS.has(st.do)) throw new Error(`scenario "${s.name}": unknown step "${st.do}"`);
      if (st.projects && (!Array.isArray(st.projects) || !st.projects.length || st.projects.some((p) => !['desktop-chromium', 'mobile-chromium'].includes(p)))) {
        throw new Error(`scenario "${s.name}": projects must list desktop-chromium and/or mobile-chromium`);
      }
      for (const [k, v] of Object.entries(st)) {
        if (typeof v === 'string' && v.startsWith('REPLACE_')) {
          throw new Error(`scenario "${s.name}": step "${st.do}" still has placeholder ${k}="${v}"`);
        }
      }
    }
  }
  return cfg;
}
