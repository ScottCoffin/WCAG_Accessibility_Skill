import { scsFromTags } from './wcag.mjs';
import { partitionViolations } from './allowlist.mjs';

export const MANUAL_COLUMNS = ['Manual_test_status', 'Manual_tester', 'Manual_test_date', 'AT_and_browser', 'Notes_and_evidence_link'];

const tgt = (n) => (typeof n.target === 'string' ? n.target : JSON.stringify(n.target));

// records: parsed JSON files written by the Playwright run; scList: data/wcag22-aa.json "criteria".
export function aggregate(records, scList, { manualRows = [], allowlist = [], failOn, today = new Date() } = {}) {
  const scIds = new Set(scList.map((c) => c.sc));
  const perSc = new Map(scList.map((c) => [c.sc, { evaluated: new Set(), violationRules: new Set(), incompleteRules: new Set(), heuristicRules: new Set() }]));
  const unmapped = new Set();
  const merged = new Map();
  const engines = new Set();
  const urls = new Set();
  const allFindings = [];

  for (const rec of records) {
    if (rec.engine) engines.add(`${rec.engine.name} ${rec.engine.version}`);
    if (rec.url) urls.add(rec.url.replace(/[?#].*$/, ''));
    for (const e of rec.evaluated ?? []) {
      if (e.status === 'inapplicable') continue;
      for (const sc of scsFromTags(e.tags)) {
        if (perSc.has(sc)) perSc.get(sc).evaluated.add(e.ruleId);
        else unmapped.add(`${sc} (rule ${e.ruleId})`);
      }
    }
    for (const f of rec.findings ?? []) {
      allFindings.push(f);
      const scs = f.sc ? [f.sc] : scsFromTags(f.tags);
      for (const sc of scs) {
        if (!scIds.has(sc)) { unmapped.add(`${sc} (rule ${f.ruleId})`); continue; }
        const bucket = perSc.get(sc);
        if (f.source === 'heuristic') bucket.heuristicRules.add(f.ruleId);
        if (f.status === 'violation') bucket.violationRules.add(f.ruleId);
        else bucket.incompleteRules.add(f.ruleId);
      }
      // de-duplicate findings across scenarios/viewports for the findings list
      for (const n of f.nodes?.length ? f.nodes : [{ target: [], html: '', summary: '' }]) {
        const key = [f.source, f.ruleId, f.status, tgt(n)].join('|');
        if (!merged.has(key)) {
          merged.set(key, {
            source: f.source, ruleId: f.ruleId, status: f.status, impact: f.impact, sc: f.sc ?? scsFromTags(f.tags).join(','),
            help: f.help, helpUrl: f.helpUrl, target: tgt(n), html: n.html, where: [],
          });
        }
        merged.get(key).where.push(`${rec.scenario}/${rec.project}/${rec.label}`);
      }
    }
  }

  const { blocking, allowlisted } = partitionViolations(allFindings, allowlist, failOn, today);
  const manualBySc = new Map(manualRows.map((r) => [r.SC, r]));

  const rows = scList.map((c) => {
    const b = perSc.get(c.sc);
    let status = 'NO-AUTOMATED-COVERAGE';
    if (b.violationRules.size) status = 'AUTOMATED-FAIL';
    else if (b.incompleteRules.size) status = 'NEEDS-REVIEW';
    else if (b.evaluated.size) status = 'NO-AUTOMATED-FAILURES';
    const m = manualBySc.get(c.sc) ?? {};
    return {
      SC: c.sc, Name: c.name, Level: c.level,
      Automated_rules_evaluated: [...b.evaluated].sort().join('; '),
      Automated_violation_rules: [...b.violationRules].sort().join('; '),
      Automated_needs_review_rules: [...b.incompleteRules].sort().join('; '),
      Automated_status: status,
      Manual_test_status: m.Manual_test_status || 'NOT TESTED',
      Manual_tester: m.Manual_tester ?? '',
      Manual_test_date: m.Manual_test_date ?? '',
      AT_and_browser: m.AT_and_browser ?? '',
      Notes_and_evidence_link: m.Notes_and_evidence_link ?? '',
    };
  });

  return {
    rows, blocking, allowlisted,
    findings: [...merged.values()],
    unmapped: [...unmapped].sort(),
    engines: [...engines], urls: [...urls],
    recordCount: records.length,
  };
}

export function statusCounts(rows) {
  const c = {};
  for (const r of rows) c[r.Automated_status] = (c[r.Automated_status] ?? 0) + 1;
  return c;
}
