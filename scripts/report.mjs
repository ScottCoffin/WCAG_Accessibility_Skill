#!/usr/bin/env node
// Usage: node scripts/report.mjs [--results a11y-output/results] [--manual a11y-evidence/manual-results.csv] [--out a11y-output]
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../lib/config.mjs';
import { loadScList } from '../lib/wcag.mjs';
import { aggregate, statusCounts } from '../lib/aggregate.mjs';
import { toCsv, parseCsv } from '../lib/csv.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > -1 ? process.argv[i + 1] : dflt; };
const cfg = loadConfig();
const resultsDir = arg('results', cfg.outputDir);
const outDir = arg('out', 'a11y-output');
const manualPath = arg('manual', 'a11y-evidence/manual-results.csv');

const files = fs.existsSync(resultsDir) ? fs.readdirSync(resultsDir).filter((f) => f.endsWith('.json')) : [];
if (!files.length) { console.error(`No result files in ${resultsDir}. Run "npx playwright test" first.`); process.exit(2); }
const records = files.map((f) => JSON.parse(fs.readFileSync(path.join(resultsDir, f), 'utf8')));
const scanRecords = records.filter((r) => r.kind === 'axe');
const scList = loadScList().criteria;
const manualRows = fs.existsSync(manualPath) ? parseCsv(fs.readFileSync(manualPath, 'utf8')) : [];

const agg = aggregate(records, scList, { manualRows, allowlist: cfg.allowlist, failOn: cfg.failOnImpact });
fs.mkdirSync(outDir, { recursive: true });

const cols = Object.keys(agg.rows[0]);
fs.writeFileSync(path.join(outDir, 'evidence-log.csv'), toCsv(agg.rows, cols));
fs.writeFileSync(path.join(outDir, 'findings.json'), JSON.stringify({ blocking: agg.blocking, allowlisted: agg.allowlisted, findings: agg.findings }, null, 1));

const counts = statusCounts(agg.rows);
const manualDone = agg.rows.filter((r) => r.Manual_test_status !== 'NOT TESTED').length;
const md = [];
md.push('# Automated accessibility run summary', '');
md.push(`- Generated: ${new Date().toISOString()}`);
md.push(`- Engine(s): ${agg.engines.join(', ') || 'n/a'}`);
md.push(`- Pages/URLs scanned: ${agg.urls.join(', ') || 'n/a'}`);
md.push(`- Scenarios/states: ${[...new Set(records.map((r) => `${r.scenario}/${r.label}`))].join(', ') || 'n/a'}`);
md.push(`- Browser projects: ${[...new Set(records.map((r) => r.project))].join(', ') || 'n/a'}`);
md.push(`- Browser version(s): ${[...new Set(records.map((r) => r.browserVersion).filter(Boolean))].join(', ') || 'not recorded in these result files'}`);
md.push(`- Viewports: ${[...new Set(records.filter((r) => r.viewport).map((r) => `${r.viewport.width}x${r.viewport.height}`))].join(', ') || 'n/a'}`);
md.push(`- Records: ${agg.recordCount}; WCAG tags: ${cfg.tags.join(', ')}`);
md.push(`- Scan exclusions: ${cfg.exclude.length ? cfg.exclude.join(', ') : 'none'}`);
md.push('', '> **This is not a conformance statement.** Automated rules evaluate only a subset of WCAG success criteria; every success criterion still needs a documented manual result (see the manual checklist). "NO-AUTOMATED-FAILURES" means only that no automated rule failed.', '');
md.push('- [axe-core](https://github.com/dequelabs/axe-core) reports that automation finds about 57% of WCAG issues on average; this vendor figure is not a coverage measurement for this app. Axe `incomplete` results need review.');
md.push('- `target-size` (2.5.8) is the dedicated WCAG 2.2 rule evaluated here. New criteria 2.4.11, 2.5.7, 3.2.6, 3.3.7, and 3.3.8 require manual testing.');
md.push('');
md.push('## Scan coverage', '', '| State | Browser project | Viewport |', '|---|---|---|');
for (const r of scanRecords) md.push(`| ${r.scenario}/${r.label} | ${r.project} | ${r.viewport?.width ?? '?'}x${r.viewport?.height ?? '?'} |`);
const scanned = new Set(scanRecords.map((r) => `${r.scenario}/${r.project}`));
const expected = cfg.scenarios.flatMap((s) => ['desktop-chromium', 'mobile-chromium'].map((p) => `${s.name}/${p}`));
const missing = expected.filter((key) => !scanned.has(key));
md.push('', `Configured state/project pairs without a scan record: ${missing.length ? missing.join(', ') : 'none'}.`, '');
md.push('## Success-criterion status (WCAG 2.2 A + AA, 55 criteria)', '');
md.push('| Automated status | Count |', '|---|---|');
for (const [k, v] of Object.entries(counts)) md.push(`| ${k} | ${v} |`);
md.push('', `Manual results recorded: ${manualDone} of ${agg.rows.length}.`, '');
const pending = agg.rows.filter((r) => r.Manual_test_status === 'NOT TESTED');
md.push(`## Manual testing pending (${pending.length})`, '');
md.push(pending.length ? pending.map((r) => r.SC).join(', ') : 'None.');
md.push('');
md.push(`## Blocking violations (${agg.blocking.length} node occurrences across states and viewports; ${agg.allowlisted.length} allowlisted occurrences)`, '');
if (agg.blocking.length) {
  const groups = new Map();
  for (const b of agg.blocking) {
    const g = groups.get(b.ruleId) ?? { occurrences: 0, targets: new Set() };
    g.occurrences++;
    g.targets.add(b.target);
    groups.set(b.ruleId, g);
  }
  md.push('| Rule | Occurrences | Distinct targets |', '|---|---:|---:|');
  for (const [rule, g] of [...groups].sort((a, b) => b[1].occurrences - a[1].occurrences)) {
    md.push(`| ${rule} | ${g.occurrences} | ${g.targets.size} |`);
  }
  md.push('', '### Node details', '');
  md.push('| Impact | Rule | Target | Note |', '|---|---|---|---|');
  for (const b of agg.blocking.slice(0, 200)) md.push(`| ${b.impact ?? ''} | ${b.ruleId} | \`${b.target.replace(/\|/g, '\\|').slice(0, 120)}\` | ${b.note ?? ''} |`);
} else md.push('None.');
md.push('', '## Needs human review (axe "incomplete" + heuristic flags)', '');
const review = agg.findings.filter((f) => f.status === 'incomplete');
const byRule = new Map();
for (const f of review) byRule.set(`${f.source}:${f.ruleId}`, (byRule.get(`${f.source}:${f.ruleId}`) ?? 0) + 1);
if (byRule.size) { md.push('| Source:Rule | Nodes |', '|---|---|'); for (const [k, v] of byRule) md.push(`| ${k} | ${v} |`); } else md.push('None.');
if (agg.allowlisted.length) {
  md.push('', '## Allowlisted (accepted) items', '', '| Rule | Target | Reason | Owner | Expires |', '|---|---|---|---|---|');
  for (const a of agg.allowlisted) md.push(`| ${a.ruleId} | \`${a.target.slice(0, 80)}\` | ${a.reason} | ${a.owner} | ${a.expires} |`);
}
if (agg.unmapped.length) md.push('', '## Tags not mapped to the A/AA list (informational)', '', agg.unmapped.join('; '));
fs.writeFileSync(path.join(outDir, 'report.md'), md.join('\n') + '\n');
console.log(`Wrote ${outDir}/report.md, evidence-log.csv, findings.json  |  ${JSON.stringify(counts)}  |  blocking nodes: ${agg.blocking.length}`);
