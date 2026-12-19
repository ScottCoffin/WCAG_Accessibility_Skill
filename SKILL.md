---
name: audit-web-accessibility
description: Set up and run a repeatable WCAG 2.2 A/AA web app accessibility audit with Playwright, axe-core, manual evidence, and optional Shiny checks. Use for auditing rendered web apps, not PDFs or document-only reviews.
---

# Web accessibility audit

Use the toolkit in this folder to test a web app's observable states. The output supports issue triage and manual review; it does not establish conformance.

## Set up a project

Run `node scripts/install.mjs <destination> --framework generic` (or `shiny`). The destination must be a new directory. In that directory, run `npm ci` and `npx playwright install chromium`. Edit `a11y.config.json` with the app URL and scenarios; replace every `REPLACE_*` value. If installed from an npm archive without a lockfile, run `npm install` once and retain the generated lockfile. The toolkit can also be installed as a local npm package and exposes `a11y-toolkit-install`.

To install the skill in Codex from a checkout of this repository, run `node scripts/install.mjs --codex`. It creates `$CODEX_HOME/skills/audit-web-accessibility` (or `~/.codex/skills/audit-web-accessibility`), including the toolkit files. Run `npm ci` and `npx playwright install chromium` there, then restart skill discovery. The installer refuses to overwrite an existing skill directory.

## Run an audit

1. Read [AGENTS.md](AGENTS.md) for the audit boundaries and workflow. Document pages, states, authentication, and any embedded view.
2. Configure scenario steps so each changed state has an explicit `waitFor` for an element proving it appeared. Scan the initial, result, error, dialog, and narrow viewport states that apply.
3. Run `npm run selfcheck`, `npm run test:unit`, `npm test`, then `npm run report`. A test failure can still leave records for the report.
4. Review `a11y-output/findings.json`, `report.md`, and `evidence-log.csv`. Treat axe violations as findings and incomplete or heuristic results as prompts for review. Use [manual checklist](docs/manual-checklist.md) for human testing. For Shiny apps, consult [remediation guidance](docs/shiny-remediation.md) when a matching issue appears.
5. Record human results in `a11y-evidence/manual-results.csv` and rerun the report. Report the tested scope, automated findings, human review status, exclusions, and limits.

## Shiny apps and live scans

When a Shiny app is hosted under a URL path, use `"url": "./"` for a scenario's first `goto`, or omit `url` to navigate to the configured `baseURL`. `"/"` navigates to the host root and may return a 404. Confirm that the expected page and Shiny session loaded before trusting a scan.

Inspect the actual desktop and mobile navigation before writing steps. A tab with an `active` class can still be a zero-size container in Playwright; wait for a visible heading or control that proves the state rendered. When mobile navigation is collapsed, open its toggle with a step limited to `"projects": ["mobile-chromium"]` before clicking a sidebar link. See [Shiny field notes](docs/live-shiny-field-notes.md) for the observed cases and triage guidance.

Let a run finish even when axe finds violations; those test failures are expected evidence. Run the report afterward, then check its scan-coverage table for every configured state and viewport. A partial run or a `--grep` subset does not cover unrecorded states. Each Playwright run clears its configured results directory, so use a separate `outputDir` if you need to retain earlier records from another scope.

Do not suppress findings by weakening tags, impacts, or scan scope. Propose a documented, expiring allowlist entry only when a human accepts the reason. Avoid destructive actions on production and never send private data or credentials to external services.
