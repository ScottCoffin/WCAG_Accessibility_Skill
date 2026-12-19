Web Accessibility Test Toolkit (axe-core + Playwright), with a Shiny profile
Status: v0.1, a starting point to review and adapt, not a validated compliance system.
What was and wasn't tested when this was written (no network access, so no browser):
•	All files pass node --check (Node 22).
•	The 6 unit tests in unit/toolkit.test.mjs pass. They cover the tag-to-SC mapping, allowlist governance, SC status logic, and CSV merge.
•	scripts/report.mjs was run end-to-end on a synthetic results record.
•	The Playwright and axe code paths (tests/, lib/axe.mjs, lib/heuristics.mjs, lib/shiny.mjs) were not executed against a real browser or a real Shiny app. Smoke-test them first (see "First run").
0. Layout
a11y-toolkit/
├── AGENTS.md                      # platform-agnostic agent instructions (section 1)
├── package.json
├── playwright.config.mjs
├── a11y.config.json               # scenarios, tags, allowlist (edit this)
├── data/wcag22-aa.json            # 55 WCAG 2.2 A+AA success criteria
├── lib/                           # config, axe runner, heuristics, Shiny wait, aggregation, CSV
├── tests/scenarios.spec.mjs       # Playwright entry point
├── scripts/report.mjs             # report.md + evidence-log.csv + findings.json
├── scripts/selfcheck.mjs
├── unit/toolkit.test.mjs
├── docs/manual-checklist.md       # human tests (section 3)
├── docs/shiny-remediation.md      # Shiny fixes (section 4)
├── a11y-evidence/manual-results.csv   # humans fill this in (section 5)
└── .github/workflows/a11y.yml
First run
npm install --save-dev @playwright/test @axe-core/playwright   # then commit package-lock.json
npx playwright install chromium
# edit a11y.config.json: baseURL, scenarios, replace every REPLACE_* value
npm run selfcheck && npm run test:unit
npx playwright test
npm run report            # -> a11y-output/report.md, evidence-log.csv, findings.json
Smoke test before trusting results. Point the harness at a page you know is bad, for example an <img> with no alt text and a low-contrast paragraph. Confirm that it fails and that findings.json lists image-alt and color-contrast. Then confirm that target-size appears in an axe record's evaluated list. The harness also fails if it doesn't.
The @axe-core/playwright package uses the major and minor version of the axe-core it bundles, and it injects axe into all frames.1 Pin versions through the lockfile and re-run the smoke test whenever you upgrade.
1. AGENTS.md
# AGENTS.md: accessibility testing of web apps (WCAG 2.2 AA)

## Purpose
Audit a web app (any framework; Shiny profile included) for WCAG 2.2 Level AA issues, triage them,
propose fixes, and maintain an evidence log. You automate what can be automated, and you hand
everything else to a human with a precise checklist. You never certify conformance.

## Regulatory context (for framing reports; do not give legal advice)
- Gov. Code 11546.7 requires a signed certification of compliance with Sections 7405 and 11135 and
  WCAG 2.0 "or a subsequent version" at minimum Level AA. [cite: statute]
- CDT guidance (SIMM 25) is aligned to WCAG 2.2: WCAG 2.1 was required for the 2025 certification and
  WCAG 2.2 requirements become effective after July 1, 2025. [cite: CDT PS 029]
- The certification is signed by the Director and CIO, posted on the homepage, and renewed every two
  years. [cite: SIMM 25A] Your outputs are supporting evidence for that process, not the certification.
- SAM 4833 covers digital services, public and internal websites and IT systems. [cite: SAM 4833]
- Federal ADA Title II rule: WCAG 2.1 AA for state and local government web content and mobile
  apps. [cite: ADA.gov] Applicability to a given state entity and the compliance date are for the
  entity's counsel/ADA coordinator to confirm.
- Default target: WCAG 2.2 AA (a superset of 2.1 AA for A/AA criteria, except that 4.1.1 is obsolete).

## Hard rules
1. Never write "conforms", "compliant", "passes WCAG" or similar. Report only what each method
   found. Automated tools find a fraction of issues, so every success criterion needs a manual
   result.
2. Never add to `allowlist`, add to `exclude`, lower `failOnImpact`, or remove tags to make a run
   pass. Propose it to a human with the reason. Allowlist entries require ruleId, reason, owner and
   an expiry date.
3. Do not hide problems with ARIA (aria-hidden, role=presentation, empty alt) to silence a rule.
   Fix the semantics or escalate.
4. Do not test production with destructive actions. Prefer a staging deployment. Never send
   non-public data or credentials to third-party services.
5. If a result is surprising (zero violations on a complex app, a rule missing), suspect the
   harness first (state not reached, wait too short, tags wrong) and run the smoke test.
6. Heuristic findings (keyboard, reflow, text spacing, Shiny checks) are leads, not verdicts.
   Label them "needs review".

## Workflow
1. **Scope.** Record the URL(s), the user-visible states/pages, auth needs, and embedding (iframe
   in an agency template page? scan both the embed page and the app URL).
2. **Model the states.** Edit `a11y.config.json` scenarios. A state is reached by steps
   (goto/click/fill/select/check/press/waitFor). Always add a `waitFor` on the element that
   proves the state was reached. Cover: initial load, every tab/page, results shown, error states,
   modals/popovers, narrow viewport (the `mobile-chromium` project does this).
3. **Run.** `npm run selfcheck && npm run test:unit && npx playwright test && npm run report`
4. **Triage** `a11y-output/findings.json` and `report.md`:
   - `violation` (axe): fix, or escalate with a ticket.
   - `incomplete` (axe) and `heuristic` findings: need a human or a deliberate check; see
     docs/manual-checklist.md.
   - Group by root cause (shared component/template) before proposing patches.
5. **Fix** using docs/shiny-remediation.md (or the framework's equivalent). One root cause per
   change; re-run the affected scenarios.
6. **Hand off manual testing.** Generate the human to-do from `evidence-log.csv` rows whose
   Automated_status is not NO-AUTOMATED-FAILURES, plus every row with Manual_test_status = NOT TESTED.
   Assistive-technology testing (NVDA/JAWS with Chrome) cannot be done by an agent. [CA.gov states
   it tests with JAWS and Google Chrome and with NVDA and Google Chrome.]
7. **Record evidence.** Humans fill `a11y-evidence/manual-results.csv`; re-run `npm run report` to merge.
8. **Report** to the user: scope tested (URLs, states, viewports, browsers, engine version), blocking
   findings, needs-review items, untested criteria, allowlisted items with expiries, and limits.

## What automation can and cannot do (state this in every report)
- axe-core finds about 57% of WCAG issues on average (vendor-reported figure). It marks uncertain
  cases "incomplete" for manual review. [cite: axe-core README]
- For WCAG 2.2, axe-core's only dedicated rule is target-size (2.5.8); other new criteria (2.4.11,
  2.5.7, 3.2.6, 3.3.7, 3.3.8) need manual testing. [cite: Deque, WCAG 2.2 support]

## Adapting to a non-Shiny app
Set `"framework": "generic"` in a11y.config.json. The Shiny wait and Shiny checks are skipped; use
`waitFor` steps for async content.
1a. Evidence behind the AGENTS.md framing (for the human reader)
•	Gov. Code §11546.7 requires a signed certification of compliance with Sections 7405 and 11135 and with WCAG 2.0 "or a subsequent version" at a minimum Level AA.2 The statute itself names no version.
•	CDT's SIMM 25A and 25B were updated to align with WCAG 2.2. Compliance with WCAG 2.1 is required for the 2025 certification, and WCAG 2.2 requirements become effective after July 1, 2025.3
•	Your sources disagree on the version. The webstandards.ca.gov accessibility page lists WCAG 2.1 Level AA.4 The CA.gov page says WCAG 2.2 Level AA.5 The toolkit defaults to 2.2 AA, which covers 2.1 AA.
•	The certification must be signed by the Director and CIO, posted on the homepage, and renewed every two years (odd calendar years).6 Inference: the next renewal falls before July 1, 2027.
•	SAM 4833 covers digital services, public and internal websites, and IT systems, and applies to new, updated and existing EIT.7
•	The federal ADA Title II rule sets WCAG 2.1 Level AA as the technical standard for state and local governments' web content and mobile apps.8 An April 2026 interim final rule extended the compliance date for entities with a population of 50,000 or more to April 26, 2027.9 I did not verify how the rule applies to a state agency, so confirm with the ADA coordinator or counsel.
•	The portions of SIMM 25A I could read did not prescribe testing tools or an evidence format. If CDT or OEHHA's ADA coordinator requires a specific evidence format, adapt evidence-log.csv to it.
•	CA.gov states that it tests with JAWS and Google Chrome and with NVDA and Google Chrome.5 The manual checklist uses the same pairings.
•	axe-core's README says it finds on average 57% of WCAG issues automatically, and returns "incomplete" where it could not be certain and manual review is needed.10 Deque's coverage report (57.38% of issues, from first-time audits) is vendor data.11
•	Deque stated that few WCAG 2.2 criteria can be automated without false positives, so target-size is likely the only WCAG 2.2 rule added to axe-core.12 axe-core's rule documentation lists target-size under WCAG 2.2 rules that are disabled by default.13 That is why the harness checks that the rule actually ran.
•	WCAG 2.2 marks 4.1.1 Parsing as obsolete and removed.14 The SC list therefore excludes it.
2. Code
package.json
{
  "name": "a11y-toolkit",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "description": "Framework-agnostic web accessibility test harness (axe-core + Playwright) with a Shiny profile, WCAG 2.2 AA evidence log and report generator.",
  "scripts": {
    "selfcheck": "node scripts/selfcheck.mjs",
    "test:unit": "node --test unit/toolkit.test.mjs",
    "test": "playwright test",
    "report": "node scripts/report.mjs"
  },
  "engines": { "node": ">=20" }
}
playwright.config.mjs
import { defineConfig } from '@playwright/test';
import { loadConfig } from './lib/config.mjs';

const cfg = loadConfig();

export default defineConfig({
  testDir: './tests',
  timeout: 180_000,
  retries: 0,
  workers: 1, // scans share one output directory and (for Shiny) one app instance
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'a11y-output/playwright-report' }]],
  outputDir: 'a11y-output/test-artifacts',
  use: {
    baseURL: cfg.baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-chromium', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
    { name: 'mobile-chromium', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: cfg.webServer
    ? {
        command: cfg.webServer.command,
        url: cfg.webServer.url ?? cfg.baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: cfg.webServer.timeoutMs ?? 120_000,
      }
    : undefined,
});
a11y.config.json
Every REPLACE_* value must be replaced. loadConfig() throws if a placeholder remains, so a half-edited config can't produce a falsely clean run. The selectors are placeholders because I don't know your app's input IDs.
{
  "_comment": "Replace every REPLACE_* value. Selectors use Playwright selector syntax (e.g. role=button[name=\"Run model\"i], #id, text=...).",
  "framework": "shiny",
  "baseURL": "http://127.0.0.1:3838",
  "webServer": null,
  "tags": ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
  "includeBestPractices": false,
  "failOnImpact": ["minor", "moderate", "serious", "critical"],
  "exclude": [],
  "settleMs": 500,
  "keyboard": { "maxTabs": 150 },
  "outputDir": "a11y-output/results",
  "allowlist": [],
  "scenarios": [
    {
      "name": "initial-load",
      "steps": [
        { "do": "goto", "url": "/" },
        { "do": "scan", "label": "initial" },
        { "do": "keyboard", "label": "initial" },
        { "do": "reflow", "label": "initial" },
        { "do": "textSpacing", "label": "initial" }
      ]
    },
    {
      "name": "run-model-and-view-results",
      "steps": [
        { "do": "goto", "url": "/" },
        { "do": "fill", "selector": "REPLACE_numeric_input_selector", "value": "REPLACE_value" },
        { "do": "click", "selector": "REPLACE_run_button_selector" },
        { "do": "waitFor", "selector": "REPLACE_result_output_selector" },
        { "do": "scan", "label": "results-shown" },
        { "do": "keyboard", "label": "results-shown" }
      ]
    },
    {
      "name": "invalid-input-error-state",
      "steps": [
        { "do": "goto", "url": "/" },
        { "do": "fill", "selector": "REPLACE_numeric_input_selector", "value": "-1" },
        { "do": "click", "selector": "REPLACE_run_button_selector" },
        { "do": "scan", "label": "error-state" }
      ]
    }
  ]
}
Allowlist entry format. All fields are required, and an expired entry stops suppressing:
{ "ruleId": "color-contrast", "target": "#vendor-widget", "reason": "Third-party widget; vendor ticket #123", "owner": "Web team", "expires": "2027-03-31" }
lib/config.mjs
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
  cfg.framework ??= 'generic';
  cfg.tags ??= ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
  cfg.includeBestPractices ??= false;
  cfg.failOnImpact ??= ['minor', 'moderate', 'serious', 'critical'];
  cfg.exclude ??= [];
  cfg.settleMs ??= 500;
  cfg.keyboard ??= {};
  cfg.keyboard.maxTabs ??= 150;
  cfg.outputDir ??= 'a11y-output/results';
  cfg.allowlist = validateAllowlist(cfg.allowlist ?? []);
  cfg.scenarios ??= [];
  for (const s of cfg.scenarios) {
    if (!s.name || !Array.isArray(s.steps)) throw new Error('each scenario needs "name" and "steps"');
    for (const st of s.steps) {
      if (!STEP_KINDS.has(st.do)) throw new Error(`scenario "${s.name}": unknown step "${st.do}"`);
      for (const [k, v] of Object.entries(st)) {
        if (typeof v === 'string' && v.startsWith('REPLACE_')) {
          throw new Error(`scenario "${s.name}": step "${st.do}" still has placeholder ${k}="${v}"`);
        }
      }
    }
  }
  return cfg;
}
lib/allowlist.mjs
// Governance for accepted/known issues. Every entry needs a reason, an owner and an expiry date,
// and expired entries stop suppressing findings. Pure functions: unit-testable without a browser.

const REQUIRED = ['ruleId', 'reason', 'owner', 'expires'];

export function validateAllowlist(list) {
  if (!Array.isArray(list)) throw new Error('allowlist must be an array');
  list.forEach((e, i) => {
    for (const k of REQUIRED) {
      if (typeof e[k] !== 'string' || e[k].trim() === '') {
        throw new Error(`allowlist[${i}] is missing required field "${k}"`);
      }
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.expires) || Number.isNaN(Date.parse(e.expires))) {
      throw new Error(`allowlist[${i}].expires must be an ISO date (YYYY-MM-DD)`);
    }
  });
  return list;
}

export function isExpired(entry, today = new Date()) {
  return new Date(`${entry.expires}T23:59:59Z`) < today;
}

function targetString(target) {
  return typeof target === 'string' ? target : JSON.stringify(target);
}

// Returns { blocking: [...], allowlisted: [...] } at node granularity.
// Only findings with status "violation" and an impact listed in failOn can block.
export function partitionViolations(findings, allowlist = [], failOn, today = new Date()) {
  const blocking = [];
  const allowlisted = [];
  for (const f of findings) {
    if (f.status !== 'violation') continue;
    if (failOn && f.impact && !failOn.includes(f.impact)) continue;
    for (const node of f.nodes) {
      const tgt = targetString(node.target);
      const matches = allowlist.filter(
        (e) => e.ruleId === f.ruleId && (!e.target || tgt.includes(e.target)),
      );
      const live = matches.find((e) => !isExpired(e, today));
      const row = { ruleId: f.ruleId, impact: f.impact, help: f.help, helpUrl: f.helpUrl, target: tgt, html: node.html };
      if (live) {
        allowlisted.push({ ...row, reason: live.reason, owner: live.owner, expires: live.expires });
      } else {
        if (matches.length) row.note = `allowlist entry expired on ${matches[0].expires}`;
        blocking.push(row);
      }
    }
  }
  return { blocking, allowlisted };
}
lib/wcag.mjs
import fs from 'node:fs';

// axe tags such as "wcag143" / "wcag1410" / "wcag2411" -> "1.4.3" / "1.4.10" / "2.4.11".
// Level/version tags such as "wcag2aa" or "wcag21aa" contain letters and return null.
export function tagToSc(tag) {
  const m = /^wcag(\d)(\d)(\d+)$/.exec(tag);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : null;
}

export function scsFromTags(tags = []) {
  return [...new Set(tags.map(tagToSc).filter(Boolean))];
}

export function loadScList(file = new URL('../data/wcag22-aa.json', import.meta.url)) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
axe's tag scheme is the basis for this mapping. Each axe-core rule carries one tag for its WCAG version and level (wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa, and so on) and, where applicable, a tag for the success criterion, such as wcag111 for SC 1.1.1.15
lib/shiny.mjs
// Waiting for a Shiny app to be connected and quiescent.
// Relies on Shiny's documented jQuery events "shiny:busy" / "shiny:idle" (these are jQuery events, so
// they are NOT observable with native addEventListener). Always prefer an explicit
// { "do": "waitFor", "selector": ... } step for the element you actually expect to appear.
export async function waitForShinyIdle(page, { timeout = 30_000, quietMs = 500 } = {}) {
  await page.waitForFunction(
    () => {
      const s = window.Shiny && window.Shiny.shinyapp;
      if (!s) return false;
      return typeof s.isConnected !== 'function' || s.isConnected();
    },
    null,
    { timeout },
  );
  await page.evaluate(() => {
    if (window.__a11yShiny || !window.jQuery) return;
    const st = (window.__a11yShiny = { busy: false, last: Date.now() });
    window.jQuery(document).on('shiny:busy', () => { st.busy = true; st.last = Date.now(); });
    window.jQuery(document).on('shiny:idle', () => { st.busy = false; st.last = Date.now(); });
  });
  await page.waitForFunction(
    (q) => {
      const st = window.__a11yShiny;
      if (!st) return true; // jQuery not found: rely on explicit waitFor steps
      return !st.busy && Date.now() - st.last >= q;
    },
    quietMs,
    { timeout, polling: 100 },
  );
}
shiny:idle fires after shiny:connected and shiny:sessioninitialized at startup, and again each time a computation cycle finishes. shiny:busy fires when an output is invalidated.16 I have not verified Shiny.shinyapp.isConnected() in current Shiny versions. The code falls back gracefully if it is absent. If the first goto times out, check this function first.
lib/axe.mjs
import AxeBuilder from '@axe-core/playwright';

// Runs axe-core with the configured WCAG tags and returns a compact, JSON-serialisable record.
export async function runAxe(page, cfg, { include } = {}) {
  const tags = [...cfg.tags, ...(cfg.includeBestPractices ? ['best-practice'] : [])];
  let builder = new AxeBuilder({ page }).withTags(tags);
  if (include) builder = builder.include(include);
  for (const sel of cfg.exclude) builder = builder.exclude(sel);
  const r = await builder.analyze();

  const nodes = (v) =>
    v.nodes.map((n) => ({
      target: n.target,
      html: (n.html ?? '').slice(0, 300),
      summary: n.failureSummary ?? '',
    }));
  const toFinding = (v, status) => ({
    source: 'axe-core',
    ruleId: v.id,
    status, // "violation" | "incomplete"
    impact: v.impact ?? null,
    tags: v.tags,
    help: v.help,
    helpUrl: v.helpUrl,
    nodes: nodes(v),
  });
  const brief = (v, status) => ({ ruleId: v.id, tags: v.tags, status, nodeCount: v.nodes?.length ?? 0 });

  return {
    engine: r.testEngine, // { name, version }
    findings: [
      ...r.violations.map((v) => toFinding(v, 'violation')),
      ...r.incomplete.map((v) => toFinding(v, 'incomplete')),
    ],
    evaluated: [
      ...r.passes.map((v) => brief(v, 'pass')),
      ...r.violations.map((v) => brief(v, 'violation')),
      ...r.incomplete.map((v) => brief(v, 'incomplete')),
      ...r.inapplicable.map((v) => brief(v, 'inapplicable')),
    ],
  };
}

// Guards against a silent misconfiguration: WCAG 2.2 AA coverage in axe-core is limited to the
// "target-size" rule, so if it was requested via the wcag22aa tag it must appear in the output.
export function assertWcag22RuleRan(cfg, evaluated) {
  if (!cfg.tags.includes('wcag22aa')) return null;
  return evaluated.some((e) => e.ruleId === 'target-size')
    ? null
    : 'wcag22aa tag requested but axe rule "target-size" was not evaluated (check axe-core version / tags)';
}
The withTags([...]) pattern follows Playwright's accessibility-testing guide, which uses AxeBuilder.withTags() to restrict a scan to rules tagged for specific WCAG levels.17 The guide's own example stops at wcag21aa, so wcag22aa is added here. Playwright also notes that automated testing cannot detect all types of WCAG violations.17
lib/record.mjs
import fs from 'node:fs';
import path from 'node:path';

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function writeRecord(cfg, rec) {
  fs.mkdirSync(cfg.outputDir, { recursive: true });
  const name = [rec.scenario, rec.project, rec.kind, rec.label].map((x) => slug(String(x ?? ''))).join('__');
  const full = { timestamp: new Date().toISOString(), ...rec };
  fs.writeFileSync(path.join(cfg.outputDir, `${name}.json`), JSON.stringify(full, null, 1));
  return name;
}
lib/heuristics.mjs
// Heuristic (non-axe) checks. They deliberately produce status "incomplete" (= needs human review),
// never a conformance verdict, except for definitive Shiny defects (default "Plot object" alt text).

const finding = (ruleId, sc, help, nodes, status = 'incomplete', impact = null) => ({
  source: 'heuristic', ruleId, sc, status, impact, help, helpUrl: null, nodes,
});

// ---- in-page helpers (must be self-contained: they are serialised into the browser) ----
function installPageHelpers() {
  const keyOf = (el) => {
    const parts = [];
    let n = el;
    for (let d = 0; n && n.nodeType === 1 && d < 7; d++, n = n.parentElement) {
      let s = n.tagName.toLowerCase();
      if (n.id) { parts.unshift(`${s}#${n.id}`); break; }
      const sib = n.parentElement ? [...n.parentElement.children].filter((c) => c.tagName === n.tagName) : [];
      if (sib.length > 1) s += `:nth-of-type(${sib.indexOf(n) + 1})`;
      parts.unshift(s);
    }
    return parts.join(' > ');
  };
  const label = (el) =>
    (el.getAttribute('aria-label') || el.getAttribute('title') || el.value || el.textContent || el.getAttribute('name') || '')
      .toString().replace(/\s+/g, ' ').trim().slice(0, 60);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  };
  const describeFocus = () => {
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) return { isBody: true };
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const indicator =
      (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none';
    // sample a 5x5 grid inside the (viewport-clipped) rect: is any point actually hit by the focused element?
    const x0 = Math.max(r.left, 0), x1 = Math.min(r.right, innerWidth);
    const y0 = Math.max(r.top, 0), y1 = Math.min(r.bottom, innerHeight);
    let hits = 0, samples = 0;
    if (x1 > x0 && y1 > y0) {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
        const x = x0 + ((x1 - x0) * (i + 0.5)) / 5;
        const y = y0 + ((y1 - y0) * (j + 0.5)) / 5;
        const top = document.elementFromPoint(x, y);
        samples++;
        if (top && (top === el || el.contains(top) || top.contains(el))) hits++;
      }
    }
    return {
      isBody: false, key: keyOf(el), tag: el.tagName.toLowerCase(), label: label(el),
      zeroSize: r.width === 0 || r.height === 0, indicator, hits, samples,
      outOfViewport: !(x1 > x0 && y1 > y0),
    };
  };
  const tabbables = () => {
    const sel = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[tabindex],[contenteditable=""],[contenteditable="true"]';
    return [...document.querySelectorAll(sel)]
      .filter((el) => !el.disabled && el.tabIndex >= 0 && visible(el) && !el.closest('[inert],[aria-hidden="true"]'))
      .map((el) => ({
        key: keyOf(el), tag: el.tagName.toLowerCase(), label: label(el),
        radioGroup: el.type === 'radio' ? `${el.name}` : null,
      }));
  };
  window.__a11y = { keyOf, describeFocus, tabbables };
}

export async function keyboardAudit(page, { maxTabs = 150 } = {}) {
  await page.evaluate(installPageHelpers);
  await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });

  const visited = [];
  const seen = new Set();
  const noIndicator = [], obscured = [], zeroSize = [];
  let trap = null, same = 0, prev = null, cycled = false;

  for (let i = 0; i < maxTabs; i++) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => window.__a11y.describeFocus());
    if (f.isBody) { if (visited.length) { cycled = true; break; } continue; }
    if (f.key === prev) { same++; if (same >= 3) { trap = f; break; } continue; }
    same = 0; prev = f.key;
    if (seen.has(f.key)) { cycled = true; break; }
    seen.add(f.key);
    visited.push(f);
    const n = { target: [f.key], html: `${f.tag} "${f.label}"`, summary: '' };
    if (f.zeroSize) zeroSize.push(n);
    else if (!f.indicator) noIndicator.push(n);
    if (!f.zeroSize && (f.outOfViewport || f.hits === 0)) obscured.push(n);
  }

  const reached = new Set(visited.map((v) => v.key));
  const tabbables = await page.evaluate(() => window.__a11y.tabbables());
  const reachedGroups = new Set(
    tabbables.filter((t) => t.radioGroup && reached.has(t.key)).map((t) => t.radioGroup),
  );
  const unreached = tabbables
    .filter((t) => !reached.has(t.key) && !(t.radioGroup && reachedGroups.has(t.radioGroup)))
    .map((t) => ({ target: [t.key], html: `${t.tag} "${t.label}"`, summary: '' }));

  const out = [];
  if (noIndicator.length) out.push(finding('keyboard-focus-indicator', '2.4.7',
    'Focused element shows no outline or box-shadow (it may use another indicator, e.g. border/background: verify visually)', noIndicator));
  if (obscured.length) out.push(finding('keyboard-focus-obscured', '2.4.11',
    'Focused element appears entirely covered or outside the viewport (sticky header/footer, modal, overlay?)', obscured));
  if (zeroSize.length) out.push(finding('keyboard-focus-zero-size', '2.4.7',
    'Focus landed on a zero-size element (focus may be invisible to the user)', zeroSize));
  if (trap) out.push(finding('keyboard-trap', '2.1.2',
    'Focus did not move after 3 consecutive Tab presses (possible keyboard trap)', [{ target: [trap.key], html: `${trap.tag} "${trap.label}"`, summary: '' }]));
  if (unreached.length) out.push(finding('keyboard-unreached', '2.1.1',
    'Visible, natively tabbable elements not reached by Tab traversal (composite widgets using arrow keys are expected; others are suspect)', unreached.slice(0, 30)));
  if (!cycled) out.push(finding('keyboard-traversal-incomplete', '2.4.3',
    `Tab traversal did not complete a cycle within ${maxTabs} presses; focus-order review incomplete`, []));
  return { findings: out, tabStops: visited.map((v) => `${v.tag} "${v.label}"`), cycled };
}

export async function reflowCheck(page) {
  const original = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 256 });
  await page.waitForTimeout(400);
  const res = await page.evaluate(() => {
    const de = document.documentElement;
    const vw = de.clientWidth;
    const overflow = de.scrollWidth - vw;
    const offenders = [];
    if (overflow > 1) {
      for (const el of document.body.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.right <= vw + 1) continue;
        let scrollable = false;
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const ox = getComputedStyle(p).overflowX;
          if (ox === 'auto' || ox === 'scroll') { scrollable = true; break; }
        }
        if (!scrollable) {
          offenders.push({
            target: [`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`],
            html: `right edge at ${Math.round(r.right)}px, viewport ${vw}px`, summary: '',
          });
          if (offenders.length >= 15) break;
        }
      }
    }
    return { vw, overflow, offenders };
  });
  if (original) await page.setViewportSize(original);
  const out = [];
  if (res.overflow > 1) {
    out.push(finding('reflow-horizontal-scroll', '1.4.10',
      `Page scrolls horizontally at 320 CSS px wide (overflow ${res.overflow}px). Exceptions exist for content that needs two-dimensional layout (data tables, maps, complex charts): human decision required.`,
      res.offenders));
  }
  return { findings: out, viewport: { width: 320, height: 256 }, overflow: res.overflow };
}

export async function textSpacingCheck(page) {
  const handle = await page.addStyleTag({
    content: '*{line-height:1.5 !important;letter-spacing:0.12em !important;word-spacing:0.16em !important}p{margin-bottom:2em !important}',
  });
  await page.waitForTimeout(300);
  const clipped = await page.evaluate(() => {
    const out = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (!el.textContent || !el.textContent.trim()) continue;
      const cs = getComputedStyle(el);
      const clips = ['hidden', 'clip'].includes(cs.overflowX) || ['hidden', 'clip'].includes(cs.overflowY);
      if (!clips || cs.display === 'none') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) {
        out.push({ target: [`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}`], html: el.textContent.trim().slice(0, 60), summary: '' });
        if (out.length >= 20) break;
      }
    }
    return out;
  });
  await handle.evaluate((el) => el.remove());
  return {
    findings: clipped.length
      ? [finding('text-spacing-clipped', '1.4.12',
          'Text is clipped or overflows its container after applying the WCAG 1.4.12 text-spacing overrides (may include intentional ellipsis truncation)', clipped)]
      : [],
  };
}

// Shiny-specific checks (framework: "shiny"). Class names are Shiny/htmlwidgets conventions; confirm on your app.
export async function shinyChecks(page) {
  const raw = await page.evaluate(() => {
    const path = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}`;
    const node = (el) => ({ target: [path(el)], html: (el.outerHTML || '').slice(0, 200), summary: '' });
    const r = { defaultAlt: [], emptyAlt: [], plotly: [], leaflet: [], dt: [], errors: [], liveRegion: false };
    document.querySelectorAll('img').forEach((img) => {
      const a = img.getAttribute('alt');
      if (a !== null && a.trim() === 'Plot object') r.defaultAlt.push(node(img));
      else if (a !== null && a.trim() === '' && img.closest('.shiny-plot-output')) r.emptyAlt.push(node(img));
    });
    document.querySelectorAll('.js-plotly-plot').forEach((el) => {
      const named = el.closest('[aria-label],[aria-labelledby],[aria-describedby],figure');
      if (!named) r.plotly.push(node(el));
    });
    document.querySelectorAll('.leaflet-container').forEach((el) => r.leaflet.push(node(el)));
    document.querySelectorAll('table.dataTable').forEach((t) => {
      if (!t.querySelector('caption') && !t.getAttribute('aria-label') && !t.getAttribute('aria-labelledby')) r.dt.push(node(t));
    });
    document.querySelectorAll('.shiny-output-error').forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.display !== 'none' && cs.visibility !== 'hidden') r.errors.push(node(el));
    });
    r.liveRegion = !!document.querySelector('[aria-live]:not([aria-live="off"]),[role="status"],[role="alert"],[role="log"]');
    return r;
  });
  const out = [];
  if (raw.defaultAlt.length) out.push(finding('shiny-plot-alt', '1.1.1',
    'renderPlot() output still has the default alt text "Plot object": supply a meaningful alt (e.g. renderPlot(alt = reactive(...)))',
    raw.defaultAlt, 'violation', 'serious'));
  if (raw.emptyAlt.length) out.push(finding('shiny-plot-alt', '1.1.1',
    'Plot image has empty alt (treated as decorative): confirm the plot conveys no information not available elsewhere', raw.emptyAlt));
  if (raw.plotly.length) out.push(finding('shiny-plotly', '1.1.1',
    'plotly widget has no accessible name/description on it or an ancestor and is not in a <figure>: provide a text alternative and a data-table equivalent', raw.plotly));
  if (raw.leaflet.length) out.push(finding('shiny-leaflet', '1.1.1',
    'Leaflet map detected: requires manual review of text alternative, keyboard operation (2.1.1), non-drag alternatives (2.5.7) and non-text contrast (1.4.11)', raw.leaflet));
  if (raw.dt.length) out.push(finding('shiny-dt-table', '1.3.1',
    'DataTables table has no caption/aria-label/aria-labelledby: add a programmatic name', raw.dt));
  if (raw.errors.length) out.push(finding('shiny-output-error', '3.3.1',
    'A Shiny output error is rendered in this state: verify it is understandable, announced (4.1.3) and not an app defect', raw.errors));
  if (!raw.liveRegion) out.push(finding('shiny-live-region', '4.1.3',
    'No aria-live / role=status / role=alert region found: confirm that result updates and error messages are announced to screen-reader users', []));
  return { findings: out };
}
Notes on the heuristics:
•	Status levels. Everything except the default "Plot object" alt text is reported as incomplete (needs review). The default renderPlot() alt is "Plot object" for non-ggplot plots when alt is NA.18 That is why the default-alt check is the one definitive finding.
•	Unverified selectors. The class names .shiny-plot-output, .shiny-output-error, .js-plotly-plot, .leaflet-container and table.dataTable are conventions I'm relying on, and I did not verify them against current package versions. Confirm each against your app's DOM.
•	Expect false positives. The focus-indicator, obscured-focus and unreached-element checks are approximations. Selectize and other composite widgets will produce noise. They exist to direct a human tester, not to give verdicts.
•	2.4.11 limit. The obscured-focus check can only detect an element that is entirely covered, which is what 2.4.11 requires. It does not test sticky-header interaction while scrolling.
lib/csv.mjs
export function csvEscape(v) {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function toCsv(rows, columns) {
  return [columns.join(','), ...rows.map((r) => columns.map((c) => csvEscape(r[c])).join(','))].join('\n') + '\n';
}
// Minimal RFC 4180 parser (quoted fields, escaped quotes, embedded newlines).
export function parseCsv(text) {
  const rows = []; let row = []; let f = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1 || r[0] !== '').map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
lib/aggregate.mjs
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
      for (const n of f.nodes ?? []) {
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
Design choices:
•	A rule that was inapplicable is not counted as evidence.
•	A success criterion with no automated failures is labelled NO-AUTOMATED-FAILURES, never "pass".
•	Manual status defaults to NOT TESTED, so an untested criterion can't look finished.
tests/scenarios.spec.mjs
import { test, expect } from '@playwright/test';
import { loadConfig } from '../lib/config.mjs';
import { waitForShinyIdle } from '../lib/shiny.mjs';
import { runAxe, assertWcag22RuleRan } from '../lib/axe.mjs';
import { keyboardAudit, reflowCheck, textSpacingCheck, shinyChecks } from '../lib/heuristics.mjs';
import { partitionViolations } from '../lib/allowlist.mjs';
import { writeRecord } from '../lib/record.mjs';

const cfg = loadConfig();
const isShiny = cfg.framework === 'shiny';

async function settle(page) {
  if (isShiny) await waitForShinyIdle(page);
  else await page.waitForLoadState('load');
  await page.waitForTimeout(cfg.settleMs); // let htmlwidgets (plotly, leaflet, DT) finish drawing
}

function format(blocking) {
  return blocking
    .map((b) => `[${b.impact ?? 'n/a'}] ${b.ruleId} @ ${b.target}${b.note ? ` (${b.note})` : ''}\n    ${b.help}`)
    .join('\n');
}

for (const scenario of cfg.scenarios) {
  test(`a11y: ${scenario.name}`, async ({ page }, testInfo) => {
    const problems = [];
    const base = { scenario: scenario.name, project: testInfo.project.name, url: '' };

    for (const step of scenario.steps) {
      switch (step.do) {
        case 'goto':
          await page.goto(step.url ?? '/');
          await settle(page);
          break;
        case 'click':
          await page.locator(step.selector).click();
          await settle(page);
          break;
        case 'fill':
          await page.locator(step.selector).fill(String(step.value));
          await settle(page);
          break;
        case 'press':
          if (step.selector) await page.locator(step.selector).press(step.key);
          else await page.keyboard.press(step.key);
          await settle(page);
          break;
        case 'select':
          await page.locator(step.selector).selectOption(step.value);
          await settle(page);
          break;
        case 'check':
          await page.locator(step.selector).check();
          await settle(page);
          break;
        case 'waitFor':
          await page.locator(step.selector).first().waitFor({ state: step.state ?? 'visible', timeout: step.timeoutMs ?? 30_000 });
          break;
        case 'wait':
          await page.waitForTimeout(step.ms ?? 500);
          break;

        case 'scan': {
          const axe = await runAxe(page, cfg, { include: step.include });
          const custom = isShiny ? (await shinyChecks(page)).findings : [];
          const findings = [...axe.findings, ...custom];
          const ruleProblem = assertWcag22RuleRan(cfg, axe.evaluated);
          writeRecord(cfg, { ...base, url: page.url(), kind: 'axe', label: step.label, engine: axe.engine, viewport: page.viewportSize(), findings, evaluated: axe.evaluated });
          const { blocking } = partitionViolations(findings, cfg.allowlist, cfg.failOnImpact);
          if (ruleProblem) problems.push(`[${step.label}] ${ruleProblem}`);
          if (blocking.length) problems.push(`[${step.label}] ${blocking.length} blocking violation node(s):\n${format(blocking)}`);
          break;
        }
        case 'keyboard': {
          const k = await keyboardAudit(page, cfg.keyboard);
          writeRecord(cfg, { ...base, url: page.url(), kind: 'keyboard', label: step.label, viewport: page.viewportSize(), findings: k.findings, tabStops: k.tabStops, cycled: k.cycled });
          break;
        }
        case 'reflow': {
          const r = await reflowCheck(page);
          writeRecord(cfg, { ...base, url: page.url(), kind: 'reflow', label: step.label, viewport: r.viewport, findings: r.findings });
          break;
        }
        case 'textSpacing': {
          const t = await textSpacingCheck(page);
          writeRecord(cfg, { ...base, url: page.url(), kind: 'textSpacing', label: step.label, viewport: page.viewportSize(), findings: t.findings });
          break;
        }
      }
    }
    expect(problems, problems.join('\n\n')).toEqual([]);
  });
}
What gates a PR. Only non-allowlisted axe violation nodes (and the Shiny default "Plot object" alt) fail the test. Heuristics and incomplete items never fail the build, so they can't give false confidence or false alarms. They appear in the report.
Iframes. If the app is embedded in an agency page, add a scenario for the embed page and one for the app URL. axe is injected into all frames, but Shiny waits and shinyChecks run only in the top-level page.
scripts/report.mjs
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
md.push(`- Records: ${agg.recordCount}; WCAG tags: ${cfg.tags.join(', ')}`);
md.push('', '> **This is not a conformance statement.** Automated rules evaluate only a subset of WCAG success criteria; every success criterion still needs a documented manual result (see the manual checklist). "NO-AUTOMATED-FAILURES" means only that no automated rule failed.', '');
md.push('## Success-criterion status (WCAG 2.2 A + AA, 55 criteria)', '');
md.push('| Automated status | Count |', '|---|---|');
for (const [k, v] of Object.entries(counts)) md.push(`| ${k} | ${v} |`);
md.push('', `Manual results recorded: ${manualDone} of ${agg.rows.length}.`, '');
md.push(`## Blocking violations (${agg.blocking.length} node(s); ${agg.allowlisted.length} allowlisted)`, '');
if (agg.blocking.length) {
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
scripts/selfcheck.mjs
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
data/wcag22-aa.json
The list of 55 criteria is compiled from general knowledge of WCAG 2.2, not extracted from a W3C document in this session. The self-check asserts 31 A + 24 AA = 55 and that 4.1.1 is absent. The criteria new in WCAG 2.2 include 2.4.11 (AA), 2.5.7 (AA), 2.5.8 (AA), 3.2.6 (A), 3.3.7 (A) and 3.3.8 (AA)19, and all of these are in the list. Check the full list against https://www.w3.org/TR/WCAG22/ before treating evidence-log.csv as an official record.
{
 "_source": "Compiled from general knowledge of WCAG 2.2 (W3C Recommendation, 2023). 4.1.1 Parsing is omitted because WCAG 2.2 marks it obsolete and removed. VERIFY against https://www.w3.org/TR/WCAG22/ before using as an official record.",
 "criteria": [
  {"sc":"1.1.1","name":"Non-text Content","level":"A","heuristicRuleIds":["shiny-plot-alt","shiny-plotly","shiny-leaflet"]},
  {"sc":"1.2.1","name":"Audio-only and Video-only (Prerecorded)","level":"A","heuristicRuleIds":[]},
  {"sc":"1.2.2","name":"Captions (Prerecorded)","level":"A","heuristicRuleIds":[]},
  {"sc":"1.2.3","name":"Audio Description or Media Alternative (Prerecorded)","level":"A","heuristicRuleIds":[]},
  {"sc":"1.2.4","name":"Captions (Live)","level":"AA","heuristicRuleIds":[]},
  {"sc":"1.2.5","name":"Audio Description (Prerecorded)","level":"AA","heuristicRuleIds":[]},
  {"sc":"1.3.1","name":"Info and Relationships","level":"A","heuristicRuleIds":["shiny-dt-table"]},
  {"sc":"1.3.2","name":"Meaningful Sequence","level":"A","heuristicRuleIds":[]},
  {"sc":"1.3.3","name":"Sensory Characteristics","level":"A","heuristicRuleIds":[]},
  {"sc":"1.3.4","name":"Orientation","level":"AA","heuristicRuleIds":[]},
  {"sc":"1.3.5","name":"Identify Input Purpose","level":"AA","heuristicRuleIds":[]},
  {"sc":"1.4.1","name":"Use of Color","level":"A","heuristicRuleIds":[]},
  {"sc":"1.4.2","name":"Audio Control","level":"A","heuristicRuleIds":[]},
  {"sc":"1.4.3","name":"Contrast (Minimum)","level":"AA","heuristicRuleIds":[]},
  {"sc":"1.4.4","name":"Resize Text","level":"AA","heuristicRuleIds":[]},
  {"sc":"1.4.5","name":"Images of Text","level":"AA","heuristicRuleIds":[]},
  {"sc":"1.4.10","name":"Reflow","level":"AA","heuristicRuleIds":["reflow-horizontal-scroll"]},
  {"sc":"1.4.11","name":"Non-text Contrast","level":"AA","heuristicRuleIds":["shiny-leaflet"]},
  {"sc":"1.4.12","name":"Text Spacing","level":"AA","heuristicRuleIds":["text-spacing-clipped"]},
  {"sc":"1.4.13","name":"Content on Hover or Focus","level":"AA","heuristicRuleIds":[]},
  {"sc":"2.1.1","name":"Keyboard","level":"A","heuristicRuleIds":["keyboard-unreached","shiny-leaflet"]},
  {"sc":"2.1.2","name":"No Keyboard Trap","level":"A","heuristicRuleIds":["keyboard-trap"]},
  {"sc":"2.1.4","name":"Character Key Shortcuts","level":"A","heuristicRuleIds":[]},
  {"sc":"2.2.1","name":"Timing Adjustable","level":"A","heuristicRuleIds":[]},
  {"sc":"2.2.2","name":"Pause, Stop, Hide","level":"A","heuristicRuleIds":[]},
  {"sc":"2.3.1","name":"Three Flashes or Below Threshold","level":"A","heuristicRuleIds":[]},
  {"sc":"2.4.1","name":"Bypass Blocks","level":"A","heuristicRuleIds":[]},
  {"sc":"2.4.2","name":"Page Titled","level":"A","heuristicRuleIds":[]},
  {"sc":"2.4.3","name":"Focus Order","level":"A","heuristicRuleIds":["keyboard-traversal-incomplete"]},
  {"sc":"2.4.4","name":"Link Purpose (In Context)","level":"A","heuristicRuleIds":[]},
  {"sc":"2.4.5","name":"Multiple Ways","level":"AA","heuristicRuleIds":[]},
  {"sc":"2.4.6","name":"Headings and Labels","level":"AA","heuristicRuleIds":[]},
  {"sc":"2.4.7","name":"Focus Visible","level":"AA","heuristicRuleIds":["keyboard-focus-indicator","keyboard-focus-zero-size"]},
  {"sc":"2.4.11","name":"Focus Not Obscured (Minimum)","level":"AA","heuristicRuleIds":["keyboard-focus-obscured"]},
  {"sc":"2.5.1","name":"Pointer Gestures","level":"A","heuristicRuleIds":[]},
  {"sc":"2.5.2","name":"Pointer Cancellation","level":"A","heuristicRuleIds":[]},
  {"sc":"2.5.3","name":"Label in Name","level":"A","heuristicRuleIds":[]},
  {"sc":"2.5.4","name":"Motion Actuation","level":"A","heuristicRuleIds":[]},
  {"sc":"2.5.7","name":"Dragging Movements","level":"AA","heuristicRuleIds":["shiny-leaflet"]},
  {"sc":"2.5.8","name":"Target Size (Minimum)","level":"AA","heuristicRuleIds":[]},
  {"sc":"3.1.1","name":"Language of Page","level":"A","heuristicRuleIds":[]},
  {"sc":"3.1.2","name":"Language of Parts","level":"AA","heuristicRuleIds":[]},
  {"sc":"3.2.1","name":"On Focus","level":"A","heuristicRuleIds":[]},
  {"sc":"3.2.2","name":"On Input","level":"A","heuristicRuleIds":[]},
  {"sc":"3.2.3","name":"Consistent Navigation","level":"AA","heuristicRuleIds":[]},
  {"sc":"3.2.4","name":"Consistent Identification","level":"AA","heuristicRuleIds":[]},
  {"sc":"3.2.6","name":"Consistent Help","level":"A","heuristicRuleIds":[]},
  {"sc":"3.3.1","name":"Error Identification","level":"A","heuristicRuleIds":["shiny-output-error"]},
  {"sc":"3.3.2","name":"Labels or Instructions","level":"A","heuristicRuleIds":[]},
  {"sc":"3.3.3","name":"Error Suggestion","level":"AA","heuristicRuleIds":[]},
  {"sc":"3.3.4","name":"Error Prevention (Legal, Financial, Data)","level":"AA","heuristicRuleIds":[]},
  {"sc":"3.3.7","name":"Redundant Entry","level":"A","heuristicRuleIds":[]},
  {"sc":"3.3.8","name":"Accessible Authentication (Minimum)","level":"AA","heuristicRuleIds":[]},
  {"sc":"4.1.2","name":"Name, Role, Value","level":"A","heuristicRuleIds":[]},
  {"sc":"4.1.3","name":"Status Messages","level":"AA","heuristicRuleIds":["shiny-live-region","shiny-output-error"]}
 ]
}
unit/toolkit.test.mjs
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
.github/workflows/a11y.yml
The YAML parses. Action major versions (@v4, @v2) are from my own knowledge and were not verified, so pin or update them per your organization's policy.
name: accessibility

on:
  pull_request:
  workflow_dispatch:
    inputs:
      base_url:
        description: 'URL of the deployed (staging) app to test; overrides repo variable A11Y_BASE_URL'
        required: false
  schedule:
    - cron: '0 13 * * 1' # weekly, catches regressions from dependency updates

permissions:
  contents: read

jobs:
  a11y:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    env:
      # Point at a STAGING deployment (e.g. a non-production shinyapps.io app), not production.
      A11Y_BASE_URL: ${{ inputs.base_url || vars.A11Y_BASE_URL || 'http://127.0.0.1:3838' }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run selfcheck
      - run: npm run test:unit
      - run: npx playwright install --with-deps chromium

      # OPTIONAL: run the Shiny app inside the job instead of testing a deployed URL.
      # Also set "webServer" in a11y.config.json so Playwright starts and waits for the app.
      # - uses: r-lib/actions/setup-r@v2
      # - uses: r-lib/actions/setup-renv@v2

      - name: Run accessibility scenarios (fails on non-allowlisted violations)
        run: npx playwright test

      - name: Build report and WCAG 2.2 evidence log
        if: always()
        run: node scripts/report.mjs

      - name: Publish report to the job summary
        if: always()
        run: cat a11y-output/report.md >> "$GITHUB_STEP_SUMMARY"

      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: a11y-output
          path: a11y-output/
          retention-days: 90
CI notes:
•	npm run selfcheck fails while any REPLACE_* placeholder remains. Finish the config before enabling the workflow.
•	This is a pattern that mirrors the repository you pointed me to. cagov/ca-ds-beta runs Playwright + axe accessibility tests on open PRs through validate.yml, and also runs an axe check before a component is published to npm.5 That repo is archived, so use it as a reference only.
•	If you test a deployed app, the CI runner needs outbound access to it. If it must run on an internal network, host the runner there.
.gitignore
node_modules/
a11y-output/
test-results/
playwright-report/
3. docs/manual-checklist.md: what automation cannot decide
Run this checklist on every scenario state in a11y.config.json, and for each release.
Reality check. axe-core reports finding on average about 57% of WCAG issues automatically10, so roughly 43% of issues need people. These items cannot be delegated to an agent or a scanner.
Browser and AT pairings. CA.gov states it tests with JAWS and Google Chrome, and with NVDA and Google Chrome.5 Use the same pairings (and add a mobile screen reader if the public will use the tool on phones; that is my suggestion, not a CA requirement). Record versions in AT_and_browser.
A. Keyboard only (unplug the mouse)

Test	SC
Every control and result is reachable and operable with Tab, Shift+Tab, Enter, Space and arrows. Includes sliders, date pickers, selectize dropdowns, DT paging/sorting, tabs, modals.	2.1.1
No keyboard trap, and a modal can be closed with Esc and returns focus to its trigger.	2.1.2
Tab order follows the visual and logical order, including after "Run model" injects results.	2.4.3, 1.3.2
Focus indicator is visible on every control.	2.4.7
Focus is never entirely hidden by sticky headers, footers, cookie banners or overlays.	2.4.11
Single-character shortcuts (if any) can be turned off or remapped.	2.1.4
Hover/focus pop-ups (tooltips, popovers) are dismissible, hoverable and persistent.	1.4.13
Skip link or landmark navigation exists and works.	2.4.1

B. Screen reader (NVDA+Chrome, JAWS+Chrome)

Test	SC
Page title and language are announced correctly.	2.4.2, 3.1.1
Landmarks and one logical heading hierarchy.	1.3.1, 2.4.6
Every input announces a meaningful name, role, state and units.	4.1.2, 3.3.2, 2.5.3
Link and button names make sense out of context.	2.4.4
Plots and maps have text alternatives that convey the conclusion, not just "Plot object" (see the finding above).	1.1.1
After clicking Run, the user is told that results are ready or that there was an error, without having to hunt for them.	4.1.3
Tables expose headers and a caption, and sorting and paging state is announced.	1.3.1
Validation messages are announced and tied to the field.	3.3.1, 3.3.3
Foreign-language terms (if any) are marked.	3.1.2

C. Zoom, reflow, spacing, orientation

Test	SC
Browser zoom 200%: no loss of content or function.	1.4.4
320 CSS px wide (about 400% zoom at 1280 px): no two-dimensional scrolling except for content that needs it (data tables, maps, complex charts).	1.4.10
Apply the 1.4.12 text-spacing overrides: nothing clipped or overlapping.	1.4.12
Portrait and landscape both work.	1.3.4
Text is real text, not images of text.	1.4.5

D. Visual

Test	SC
Text contrast is at least 4.5:1 (3:1 for large text), including text over images or gradients and in plot labels.	1.4.3
Plot lines, bars, markers, focus rings and input borders have at least 3:1 contrast against adjacent colors.	1.4.11
Series are distinguishable without color (line type, markers, direct labels). Matters for multi-compartment or multi-scenario PBPK curves.	1.4.1
Instructions don't rely only on shape, color or position ("click the green button").	1.3.3
Touch targets are at least 24x24 CSS px or have enough spacing (axe's target-size helps, but review its "incomplete" results).	2.5.8
No content flashes more than 3 times per second.	2.3.1

E. Forms, errors, and the WCAG 2.2 additions

Test	SC
Errors are identified in text, say what is wrong and suggest a fix (for example an out-of-range body weight).	3.3.1, 3.3.3
Any submission with legal or data consequences can be reviewed or reversed.	3.3.4
Information already entered is not demanded again in the same session.	3.3.7
Any login step avoids cognitive-function tests, or offers an alternative.	3.3.8
A help mechanism (contact, FAQ) appears in the same relative place on every page.	3.2.6
Anything operated by dragging (sliders, map pan, drag-reorder) has a single-pointer alternative.	2.5.7
Multi-point or path gestures (pinch, swipe) have single-pointer alternatives.	2.5.1
Pointer actions can be cancelled (activate on up-event).	2.5.2
Device-motion features (if any) have a UI alternative.	2.5.4
Components behave consistently, and navigation, identification and "multiple ways" hold across pages.	3.2.1, 3.2.2, 3.2.3, 3.2.4, 2.4.5

F. Time and dynamic behavior (Shiny-specific, my inference)

Test	SC
What happens when the session is idle and Shiny disconnects (the screen greys out)? Is the user warned or given a way to extend or recover? Check hosting limits.	2.2.1
Any auto-updating, animated or long-running spinner content can be paused or stopped if it lasts over 5 seconds.	2.2.2
Moving focus after "Run": is focus managed, or is it lost when outputs re-render?	2.4.3, 3.2.2

G. Media and N/A criteria
For criteria that don't apply to this app (e.g. 1.2.x if there is no audio or video), record N/A with a one-line justification in Notes_and_evidence_link. Don't leave them as NOT TESTED.
Recording. For each success criterion, set Manual_test_status to PASS, FAIL, N/A or NOT TESTED in a11y-evidence/manual-results.csv. Add a note with a ticket or screenshot link for every FAIL. Re-run npm run report to merge.
4. docs/shiny-remediation.md: Shiny-specific fixes
Evidence status: items marked [src] are backed by a retrieved source. Items marked [inference] or [verify] are my reasoning or recollection and need testing on your app.
1.	Plot alt text [src]. renderPlot() takes an alt argument, which can be a string or a reactive expression. When it is NA (the default), ggplot2::get_alt_text() is used for ggplot objects, and other plots get "Plot object".18 Shiny added alt to renderPlot() and renderCachedPlot() as essential for screen readers.20 Alt text should state the finding, not the chart type (for example, "Predicted blood lead concentration (µg/dL) over 5 years; peaks at X in month Y"). Generate it from the model output with a reactive.
    output$bll_plot <- renderPlot({
  res <- model_result()
  plot_bll(res)
}, alt = reactive({
  res <- model_result()
  sprintf("Line chart of predicted blood lead (µg/dL) versus age. Peak %.1f µg/dL at %s.", max(res$bll), res$age[which.max(res$bll)])
}))
2.	Data-table equivalent for every plot [inference]. A text alternative cannot replace all the information in a dose-time curve. Offer a visible table or a CSV download next to each plot. Use a native <table> or DT with a caption (DT::datatable(..., caption = "...")) [verify the caption argument].
3.	Labels [src]. Setting label = NULL on selectInput leaves screen readers unable to announce what the control is for.21 Give every input a visible label with units. If the design truly needs a hidden label, use visually-hidden text, not NULL. Bootstrap 5 uses visually-hidden and Bootstrap 3 uses sr-only [verify per theme].
4.	Built-in widget fixes [src]. Recent Shiny releases made fileInput() keyboard-focusable, fixed label and date-format announcements for dateInput() and dateRangeInput(), and added selectize-plugin-a11y so selectInput() is reasonably accessible.20 Run packageVersion("shiny") and update if you're on an older release, then re-scan.
5.	Accessible component wrappers [src, not evaluated]. The a11yShiny package provides drop-in replacements for common Shiny UI functions that enforce ARIA attributes, visible labels and semantic HTML.5 It follows BITV 2.0 (described there as the German implementation of WCAG 2.1) and has no testing functions.5 I haven't tested it against WCAG 2.2 or your app. shinya11y is a development-time viewer that checks several success criteria.22 Both are complements to, not substitutes for, this harness.
6.	plotly and DT [src, dated]. A 2022 blog reported that {DT} and {plotly} do not give WCAG-compliant markup, with plotly being "very problematic".23 That is older, single-author evidence. This harness will tell you how your current versions behave. If plotly's interactivity isn't essential, prefer a static renderPlot() with good alt text plus a data table [inference].
7.	Maps [inference]. Leaflet maps are hard to make keyboard- and screen-reader-equivalent. Provide the same information as a table or text. Treat the map as supplementary, and test 2.1.1, 2.5.7 and 1.4.11 by hand.
8.	Status messages [inference]. Shiny does not announce output updates on its own. Add a polite live region and write a short message when results are ready or an error occurs:
    # UI
textOutput("sr_status", container = function(...) div(..., role = "status", `aria-live` = "polite", class = "visually-hidden"))
# server
output$sr_status <- renderText(status_msg())  # e.g. "Model run complete. Results updated below."
9.	Focus management after Run [inference]. Move focus to the results heading (give it tabindex="-1"), or announce completion as above. Don't leave users on a re-rendered, now-empty control.
10.	Sticky headers and 2.4.11 [src]. W3C lists "C43: Using CSS scroll-padding to un-obscure content" as a sufficient technique for 2.4.11, and "F110" as the failure for a sticky footer or header completely hiding focused elements.24
11.	Sliders [inference, verify]. sliderInput is drag-oriented. For 2.5.7, pair it with a numericInput (labelled, with units and min/max) or confirm that a click on the track moves the handle.
12.	Charts and color [general knowledge]. Use a color-blind-safe palette, plus line type and markers, and 3:1 contrast for non-text elements.
13.	Language and title [verify]. The HTML lang attribute and a descriptive page title are required (3.1.1, 2.4.2). Current Shiny page functions expose title and lang arguments, but I couldn't confirm the exact signature in this session, so check ?fluidPage and ?bslib::page_fluid.
14.	Framework risk [inference]. I didn't verify the accessibility of shinydashboard (Bootstrap 3-based) or shiny.semantic. Treat them as higher-risk until the scans show otherwise. bslib with Bootstrap 5 is the more likely foundation, but that also needs testing.
15.	Design-system alignment [inference]. cagov/ca-ds-beta is archived, and its README points to designsystem.ca.gov for active development. Check which of the State Web Template and the California Design System your agency's web team requires, and reuse their header, footer and skip-link patterns in the embed page.
5. a11y-evidence/manual-results.csv (template)
SC,Manual_test_status,Manual_tester,Manual_test_date,AT_and_browser,Notes_and_evidence_link
1.1.1,NOT TESTED,,,,
1.3.1,NOT TESTED,,,,
2.1.1,NOT TESTED,,,,
Add one row per success criterion. report.mjs merges rows by SC and keeps NOT TESTED for any criterion not listed.
6. Known limitations and open items
1.	Untested end-to-end. See the status box at the top. The first real run will probably need selector and wait adjustments.
2.	Shiny wait logic is the most fragile piece. If scans run before outputs have rendered, results are meaningless. Always include a waitFor on an element that proves the state.
3.	Authentication, file uploads and downloads aren't modelled. Add steps if your app needs them.
4.	Heuristics produce false positives and false negatives. They are triage aids.
5.	Scope is limited to HTML in a Chromium browser. There is no Firefox/WebKit project, no PDF/document testing, and no real assistive technology.
6.	The WCAG 2.2 SC list is from memory. The self-check asserts counts only. Verify against the W3C source.
7.	Regulatory reading. The toolkit supports, but does not replace, the Director/CIO certification. How SIMM 25B evidence should be formatted, and how the federal rule applies to your entity, are questions for CDT or your ADA coordinator.
8.	Dependency drift. axe-core adds and changes rules. Lock versions, review the changelog on upgrade, and expect the violation count to shift.
References
1.	axe-core-npm/packages/playwright/README.md at develop · dequelabs/axe-core-npm · GitHub. Retrieved 2026-12-19, from https://github.com/dequelabs/axe-core-npm/blob/develop/packages/playwright/README.md
2.	California Code, GOV 11546.7. Retrieved 2026-12-19, from https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=GOV&portal-california&sectionNum=11546.7
3.	PS 029 SIMM 25 – IT Web Accessibility Resource Guide & SAM 4833 – IT Accessibility Policy and Exceptions - CDT. Retrieved 2026-12-19, from https://www.cdt.ca.gov/policy/announcements/ps-029-simm-25-it-web-accessibility-resource-guide-sam-4833-it-accessibility-policy-and-exceptions
4.	Accessibility - Webstandards - CA.gov. Retrieved 2026-12-19, from https://webstandards.ca.gov/web-policies/accessibility/
5.	Analyst response (synthesis, not source text). Uploaded document.
6.	SIMM-25A-Accessibility-Resource-Guide-. Retrieved 2026-12-19, from https://cdt.ca.gov/wp-content/uploads/2025/02/SIMM-25A-Accessibility-Resource-Guide-Final.pdf
7.	information technology accessibility policy - 4833. Retrieved 2026-12-19, from https://www.dgs.ca.gov/Resources/SAM/TOC/4800/4833
8.	Accessibility of Web Content and Mobile Apps Provided by State and Local Government Entities: A Small Entity Compliance Guide | ADA.gov. Retrieved 2026-12-19, from https://www.ada.gov/resources/small-entity-compliance-guide
9.	Federal Register :: Extension of Compliance Dates for Nondiscrimination on the Basis of Disability; Accessibility of Web Information and Services of State and Local Government Entities. Retrieved 2026-12-19, from https://www.federalregister.gov/documents/2026/04/20/2026-07663/extension-of-compliance-dates-for-nondiscrimination-on-the-basis-of-disability-accessibility-of-web?_sp=cc486854-b886-4f30-bbff-7ef2a86bb929
10.	GitHub - dequelabs/axe-core: Accessibility engine for automated Web UI testing · GitHub. Retrieved 2026-12-19, from https://github.com/dequelabs/axe-core
11.	The Automated Accessibility Coverage Report | Deque. Retrieved 2026-12-19, from https://www.deque.com/automated-accessibility-testing-coverage
12.	Axe-core 4.5: First WCAG 2.2 Support and More - Deque. Retrieved 2026-12-19, from https://www.deque.com/blog/axe-core-4-5-first-wcag-2-2-support-and-more
13.	axe-core/doc/rule-descriptions.md at develop. Retrieved 2026-12-19, from https://github.com/dequelabs/axe-core/blob/develop/doc/rule-descriptions.md
14.	WCAG 2 FAQ | Web Accessibility Initiative (WAI) | W3C. Retrieved 2026-12-19, from http://www.w3.org/WAI/standards-guidelines/wcag/faq
15.	Axe API documentation - Deque. Retrieved 2026-12-19, from https://www.deque.com/axe/core-documentation/api-documentation
16.	Chapter 14 Mastering Shiny’s events | Outstanding User Interfaces with Shiny. Retrieved 2026-12-19, from https://unleash-shiny.rinterface.com/shiny-input-gems
17.	Accessibility testing | Playwright. Retrieved 2026-12-19, from https://playwright.dev/docs/accessibility-testing
18.	Plot Output — renderPlot • shiny. Retrieved 2026-12-19, from https://rstudio.github.io/shiny/reference/renderPlot.html
19.	Web Content Accessibility Guidelines (WCAG) 2.2. Retrieved 2026-12-19, from https://www.w3.org/TR/WCAG22?ce=20261019closer
20.	NEWS - CRAN. Retrieved 2026-12-19, from https://cran.r-project.org/web/packages/shiny/news/news.html
21.	Getting Started with a11yShiny. Retrieved 2026-12-19, from https://cran.r-project.org/web/packages/a11yShiny/vignettes/a11yShiny.html
22.	Chapter 7 Appendix: Accessibility in R Shiny | Guidelines for Communicating Epidemiology and Public Health. Retrieved 2026-12-19, from https://bookdown.org/content/6c2cd60d-5938-4509-8721-88186c2820f7/appendix-accessibility-in-r-shiny.html
23.	Accessibility in R applications: {shiny} - Jumping Rivers. Retrieved 2026-12-19, from https://www.jumpingrivers.com/blog/accessible-shiny-standards-wcag
24.	How to Meet WCAG (Quick Reference) W3C https://www.w3.org › WAI › WCAG22 › quickref. Retrieved 2026-12-19, from https://www.w3.org/WAI/WCAG22/quickref
