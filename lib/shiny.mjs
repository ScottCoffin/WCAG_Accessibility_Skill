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
