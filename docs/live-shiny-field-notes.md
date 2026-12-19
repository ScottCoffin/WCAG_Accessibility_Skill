# Field notes from live Shiny scans

These notes come from read-only Chromium scans of three public Shiny apps on 18 December 2026. They are troubleshooting guidance for future audits, not a verdict about other apps. The scans covered navigation and visible states; they did not run simulations, upload files, download files, submit forms, or test assistive technology.

## Reach the intended app and state

- For a hosted path such as `https://example.shinyapps.io/app/`, `goto` with `"url": "/"` goes to `https://example.shinyapps.io/`. Use `"./"` or omit the step URL. The runner now reports HTTP 4xx/5xx navigation responses immediately.
- Check that the expected page heading or control appeared and that the Shiny session connected. A successful HTTP response or a selected tab alone does not prove that its content finished rendering.
- A tab panel can have `class="active"` and still fail Playwright's `visible` check if its box is hidden or zero-size. Wait for a visible heading, table, or result inside the panel. Inspect the failure's `error-context.md` before changing a selector.
- At a narrow viewport, a sidebar link may have a nonzero element box yet sit at a negative x-coordinate. Open the navigation toggle first, then click the link. Use a mobile-only step when the desktop sidebar is already open: `{"do":"click","selector":".sidebar-toggle","projects":["mobile-chromium"]}`. Confirm the actual toggle selector on each app.

## Preserve credible evidence

- Axe violations intentionally fail Playwright tests. Do not use `--max-failures=1` for a final evidence run. Generate the report after the test command, even when the test exits nonzero from findings.
- The runner clears `outputDir` at the start of each run. A focused `--grep` rerun replaces prior records in that directory. Use a distinct output directory for a focused scope or rerun the full configured scope before issuing a consolidated report.
- Read the report's scan-coverage table and its list of configured states without records. Treat a timed-out or interrupted state as unscanned, even if another state on that app completed.
- Counts in the report are node occurrences across states and viewports. Group by rule and distinct target, then inspect representative HTML and the `where` locations in `findings.json` before proposing a shared fix.
- Keep the scan read-only on a public deployment unless the requested workflow and app behavior justify an action. Record result tabs before simulation separately from result states reached after a simulation.

## Repeated findings to check at their source

The three apps showed repeated `html-has-lang`, `aria-prohibited-attr`, and `color-contrast` findings. In each case, check the shared page template, icon helper, or CSS token before editing individual instances. Icons with `role="presentation"` and an `aria-label` generated the invalid ARIA findings. Decide whether each icon conveys information: a decorative icon needs adjacent accessible text and no competing label; an informative icon needs semantics and a meaningful name. Do not hide meaningful content merely to silence a rule.

Two apps had `image-alt` findings on logos. One also had image-only links without accessible names and a Shiny plot whose alternative was the default `Plot object`. Give informative images and linked logos a meaningful text alternative, and describe a plot's conclusion in its alternative and adjacent data presentation. Review table labels and keyboard operation where DataTables or Handsontable appear; automated flags do not settle those interactions.

Contrast findings appeared in navigation text, buttons, and colored table badges. Recheck the color pair in each actual state and viewport, including hover and selected states, before changing a shared style. Keyboard focus, reflow, text spacing, and axe `incomplete` results remain human review leads.
