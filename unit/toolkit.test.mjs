import test from 'node:test';
import assert from 'node:assert/strict';
import { tagToSc, scsFromTags, loadScList } from '../lib/wcag.mjs';
import { validateAllowlist, partitionViolations } from '../lib/allowlist.mjs';
import { aggregate } from '../lib/aggregate.mjs';
import { parseCsv, toCsv } from '../lib/csv.mjs';

test('axe tag -> SC mapping', () => {
  assert.equal(tagToSc('wcag143'), '1.4.3');
  assert.equal(tagToSc('wcag1410'), '1.4.10');
  assert.equal(tagToSc('wcag2411'), '2.4.11');
  assert.equal(tagToSc('wcag258'), '2.5.8');
  assert.equal(tagToSc('wcag2aa'), null);
  assert.equal(tagToSc('wcag21aa'), null);
  assert.equal(tagToSc('wcag22aa'), null);
  assert.deepEqual(scsFromTags(['cat.color', 'wcag2aa', 'wcag143']), ['1.4.3']);
});

test('allowlist validation requires reason, owner, expiry', () => {
  assert.throws(() => validateAllowlist([{ ruleId: 'x', reason: 'r', owner: 'o' }]));
  assert.throws(() => validateAllowlist([{ ruleId: 'x', reason: 'r', owner: 'o', expires: '31/12/2027' }]));
  assert.throws(() => validateAllowlist([{ ruleId: 'x', reason: 'r', owner: 'o', expires: '2027-02-30' }]));
  assert.doesNotThrow(() => validateAllowlist([{ ruleId: 'x', reason: 'r', owner: 'o', expires: '2027-12-31' }]));
});

const viol = (ruleId, target, impact = 'serious') => ({
  status: 'violation', ruleId, impact, help: 'h', helpUrl: 'u', nodes: [{ target: [target], html: '<x>' }],
});

test('allowlist suppresses live entries only, per node', () => {
  const list = [{ ruleId: 'color-contrast', target: '#legacy', reason: 'r', owner: 'o', expires: '2027-06-30' }];
  const today = new Date('2027-01-01T00:00:00Z');
  const f = [viol('color-contrast', '#legacy'), viol('color-contrast', '#other')];
  const r = partitionViolations(f, list, ['serious'], today);
  assert.equal(r.allowlisted.length, 1);
  assert.equal(r.blocking.length, 1);
  assert.equal(r.blocking[0].target, '["#other"]');
  const later = partitionViolations(f, list, ['serious'], new Date('2027-07-02T00:00:00Z'));
  assert.equal(later.blocking.length, 2);
  assert.match(later.blocking.find((b) => b.target.includes('#legacy')).note, /expired/);
});

test('impact filter and incomplete findings never block', () => {
  const f = [viol('a', '#a', 'minor'), { ...viol('b', '#b'), status: 'incomplete' }];
  assert.equal(partitionViolations(f, [], ['serious', 'critical']).blocking.length, 0);
});

test('aggregate: SC status logic and no false "pass"', () => {
  const sc = loadScList().criteria;
  const rec = {
    scenario: 's', project: 'p', label: 'l', url: 'http://x/', engine: { name: 'axe-core', version: '4.x' },
    evaluated: [
      { ruleId: 'color-contrast', tags: ['wcag2aa', 'wcag143'], status: 'violation' },
      { ruleId: 'image-alt', tags: ['wcag2a', 'wcag111'], status: 'pass' },
      { ruleId: 'html-has-lang', tags: ['wcag2a', 'wcag311'], status: 'incomplete' },
      { ruleId: 'target-size', tags: ['wcag22aa', 'wcag258'], status: 'inapplicable' },
    ],
    findings: [
      viol('color-contrast', '#c', 'serious'),
      { source: 'heuristic', ruleId: 'keyboard-focus-obscured', sc: '2.4.11', status: 'incomplete', help: 'h', nodes: [{ target: ['#f'], html: '' }] },
    ].map((f, i) => (i === 0 ? { ...f, source: 'axe-core', tags: ['wcag2aa', 'wcag143'] } : f)),
  };
  const out = aggregate([rec], sc, { failOn: ['serious'] });
  const by = Object.fromEntries(out.rows.map((r) => [r.SC, r.Automated_status]));
  assert.equal(by['1.4.3'], 'AUTOMATED-FAIL');
  assert.equal(by['1.1.1'], 'NO-AUTOMATED-FAILURES');
  assert.equal(by['2.4.11'], 'NEEDS-REVIEW');
  assert.equal(by['2.5.8'], 'NO-AUTOMATED-COVERAGE'); // inapplicable is not evidence
  assert.equal(by['2.4.1'], 'NO-AUTOMATED-COVERAGE');
  assert.ok(out.rows.every((r) => r.Manual_test_status === 'NOT TESTED'));
  assert.equal(out.blocking.length, 1);
});

test('manual results merge by SC and CSV round-trips quoted fields', () => {
  const sc = loadScList().criteria;
  const manual = parseCsv('SC,Manual_test_status,Manual_tester,Notes_and_evidence_link\n1.4.3,PASS,"Doe, J.","said ""ok"""\n');
  assert.equal(manual[0].Notes_and_evidence_link, 'said "ok"');
  const out = aggregate([], sc, { manualRows: manual });
  assert.equal(out.rows.find((r) => r.SC === '1.4.3').Manual_test_status, 'PASS');
  assert.equal(out.rows.find((r) => r.SC === '1.4.3').Manual_tester, 'Doe, J.');
  const csv = toCsv(out.rows.slice(0, 2), Object.keys(out.rows[0]));
  assert.equal(parseCsv(csv).length, 2);
});

test('node-free heuristic remains visible in findings', () => {
  const rec = { scenario: 'initial', project: 'desktop', label: 'scan', findings: [{ source: 'heuristic', ruleId: 'shiny-live-region', sc: '4.1.3', status: 'incomplete', nodes: [] }] };
  const out = aggregate([rec], loadScList().criteria);
  assert.equal(out.rows.find((r) => r.SC === '4.1.3').Automated_status, 'NEEDS-REVIEW');
  assert.equal(out.findings.find((f) => f.ruleId === 'shiny-live-region').where[0], 'initial/desktop/scan');
});
