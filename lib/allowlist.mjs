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
    const parsed = new Date(`${e.expires}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.expires) || Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== e.expires) {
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
