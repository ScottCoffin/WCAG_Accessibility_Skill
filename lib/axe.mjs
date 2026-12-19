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
