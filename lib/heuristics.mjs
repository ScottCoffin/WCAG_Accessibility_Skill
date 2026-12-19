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
