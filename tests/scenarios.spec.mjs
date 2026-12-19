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
    const base = { scenario: scenario.name, project: testInfo.project.name, browserVersion: page.context().browser()?.version() ?? null, url: '' };

    for (const step of scenario.steps) {
      if (step.projects && !step.projects.includes(testInfo.project.name)) continue;
      switch (step.do) {
        case 'goto':
          {
            const response = await page.goto(step.url ?? cfg.baseURL);
            if (response && response.status() >= 400) {
              throw new Error(`navigation to ${page.url()} returned HTTP ${response.status()}`);
            }
          }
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
