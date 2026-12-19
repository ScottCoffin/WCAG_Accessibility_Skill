# AGENTS.md: accessibility testing of web apps (WCAG 2.2 AA)

## Purpose
Audit a web app (any framework; Shiny profile included) for WCAG 2.2 Level AA issues, triage them,
propose fixes, and maintain an evidence log. You automate what can be automated, and you hand
everything else to a human with a precise checklist. You never certify conformance.

## Regulatory context (for framing reports; do not give legal advice)
- [Gov. Code 11546.7](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=GOV&sectionNum=11546.7.) requires a signed certification addressing Sections 7405 and 11135 and
  WCAG 2.0 "or a subsequent version" at minimum Level AA.
- [CDT guidance](https://www.cdt.ca.gov/policy/announcements/ps-029-simm-25-it-web-accessibility-resource-guide-sam-4833-it-accessibility-policy-and-exceptions/) aligns SIMM 25 with WCAG 2.2: WCAG 2.1 was required for the 2025 certification and
  WCAG 2.2 requirements became effective after July 1, 2025.
- The certification is signed by the Director and CIO, posted on the homepage, and renewed every two
  years. Your outputs are supporting evidence for that process, not the certification.
- [SAM 4833](https://www.dgs.ca.gov/Resources/SAM/TOC/4800/4833) covers digital services, public and internal websites and IT systems.
- Federal ADA Title II rule: WCAG 2.1 AA for state and local government web content and mobile
  apps. See [ADA.gov](https://www.ada.gov/resources/small-entity-compliance-guide/). Applicability to a given state entity and the compliance date are for the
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
  cases "incomplete" for manual review. See the [axe-core README](https://github.com/dequelabs/axe-core).
- For WCAG 2.2, axe-core's only dedicated rule is target-size (2.5.8); other new criteria (2.4.11,
  2.5.7, 3.2.6, 3.3.7, 3.3.8) need manual testing. See [Deque's WCAG 2.2 discussion](https://www.deque.com/blog/axe-core-4-5-first-wcag-2-2-support-and-more/).

## Adapting to a non-Shiny app
Set `"framework": "generic"` in a11y.config.json. The Shiny wait and Shiny checks are skipped; use
`waitFor` steps for async content.

## PDF files
When a task includes a PDF, load and follow the `pdf-to-markdown` skill before extracting or converting it. If unavailable, install it from https://github.com/suho-han/pdf-to-markdown into the user skill directory. The verified local PyMuPDF4LLM interpreter is `C:/Users/scott/.codex/skill-envs/pdf-to-markdown/Scripts/python.exe` on the author's machine; use an available equivalent elsewhere.
