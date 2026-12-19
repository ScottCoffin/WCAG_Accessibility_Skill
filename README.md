# Web accessibility audit toolkit

This repository packages a reusable agent skill and a Playwright plus axe-core test harness for rendered web apps. It targets WCAG 2.2 A and AA evidence, with optional Shiny checks. Automated results are findings for triage; human testing remains necessary for every success criterion.

`instructions.md` is the original design draft. Use this README, `SKILL.md`, and the current source files for installation and operation where they differ from that draft.
The bundled 55 criterion IDs, names, and levels were checked against the [W3C WCAG 2.2 Recommendation](https://www.w3.org/TR/WCAG22/) on 18 December 2026.

## Install into a project

Use Node 22.12 or newer. From this repository, create a new toolkit directory beside your app:

```sh
node scripts/install.mjs /path/to/project/accessibility-toolkit --framework generic
# use --framework shiny for a Shiny app
cd /path/to/project/accessibility-toolkit
npm ci
npx playwright install chromium
```

The installer refuses to overwrite an existing directory. It copies the code, documentation, sample configuration, manual evidence template, and lockfile. To distribute a local npm archive instead, run `npm pack` in this repository and install the resulting tarball with npm. Its `a11y-toolkit-install` command creates the same directory; this package is not published by this repository.

To install the agent skill from this repository, run `node scripts/install.mjs --codex`, then run `npm ci` and `npx playwright install chromium` in the created `$CODEX_HOME/skills/audit-web-accessibility` directory (or `~/.codex/skills/audit-web-accessibility` if `CODEX_HOME` is unset). Restart skill discovery. The installer refuses to overwrite an existing skill directory. Agents should load [SKILL.md](SKILL.md) and [AGENTS.md](AGENTS.md) when auditing a web app.

## Configure and run

Edit `a11y.config.json` in the installed directory. Set `baseURL` to a staging app, replace the selector placeholders, and add scenarios for each relevant page and state. Each state transition should have a `waitFor` step that proves the new content appeared. Review authentication and any destructive actions before running against a live app. The generic and Shiny starters are in [templates](templates).

For responsive navigation, a step can include `"projects": ["mobile-chromium"]` so it runs only in that viewport. For example, open a collapsed mobile sidebar before clicking one of its links.

```sh
npm run selfcheck
npm run test:unit
npm test
npm run report
```

The report command writes `a11y-output/report.md`, `evidence-log.csv`, and `findings.json`. Fill in `a11y-evidence/manual-results.csv`, then rerun the report to merge manual evidence. The [manual checklist](docs/manual-checklist.md) covers checks the browser scan cannot decide. For Shiny apps, use the [remediation guidance](docs/shiny-remediation.md) and [live-scan field notes](docs/live-shiny-field-notes.md).

To add the optional project workflow, adapt [the workflow template](templates/a11y.workflow.yml) to your staging deployment and copy it into `.github/workflows/`. Do not enable it with placeholder settings.

## Verify this repository

```sh
npm ci
npx playwright install chromium
npm run test:unit
npm run test:smoke
npm run test:integration
# or: npm run verify
```

The smoke test checks that axe finds a missing image alternative and low contrast text and evaluates `target-size`. The integration test runs a local fixture through both Chromium projects and generates a report. The default `a11y.config.json` intentionally contains placeholders; use the local fixture configuration only for repository tests.

Scope is HTML in Chromium. The toolkit does not test PDFs, other documents, or assistive technology directly, and its heuristic flags need human review. See [WCAG 2.2](https://www.w3.org/TR/WCAG22/) and [Playwright accessibility testing](https://playwright.dev/docs/accessibility-testing/) for the underlying standards and tool guidance.
