#!/usr/bin/env node
// Verifies the toolkit's own data and configuration before you trust a run.
import { loadConfig } from '../lib/config.mjs';
import { loadScList } from '../lib/wcag.mjs';

let failed = false;
const ok = (m) => console.log(`ok   ${m}`);
const bad = (m) => { failed = true; console.error(`FAIL ${m}`); };

const { criteria } = loadScList();
const A = criteria.filter((c) => c.level === 'A').length;
const AA = criteria.filter((c) => c.level === 'AA').length;
(criteria.length === 55 && A === 31 && AA === 24) ? ok('WCAG 2.2 list: 31 A + 24 AA = 55') : bad(`SC list is ${A} A + ${AA} AA`);
criteria.some((c) => c.sc === '4.1.1') ? bad('4.1.1 must not be in the WCAG 2.2 list') : ok('4.1.1 (obsolete) excluded');
new Set(criteria.map((c) => c.sc)).size === criteria.length ? ok('no duplicate SC ids') : bad('duplicate SC ids');

try {
  const cfg = loadConfig();
  ok(`config loaded: ${cfg.scenarios.length} scenario(s), framework=${cfg.framework}, tags=${cfg.tags.join(',')}`);
  if (!cfg.scenarios.length) bad('no scenarios defined');
} catch (e) { bad(`config: ${e.message}`); }

process.exit(failed ? 1 : 0);
