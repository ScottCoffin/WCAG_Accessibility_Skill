# Manual accessibility checklist

Run this checklist on every scenario state in a11y.config.json, and for each release.
Automated testing finds only a subset of accessibility issues. These checks need human judgment and assistive technology testing. See the [axe-core project](https://github.com/dequelabs/axe-core) and [Playwright guidance](https://playwright.dev/docs/accessibility-testing).
Browser and assistive technology pairings: test with JAWS and Chrome and with NVDA and Chrome. Consider a mobile screen reader for phone use. Record versions in `AT_and_browser`.
## A. Keyboard only (unplug the mouse)


| Test | SC |
|---|---|
| Every control and result is reachable and operable with Tab, Shift+Tab, Enter, Space and arrows. Includes sliders, date pickers, selectize dropdowns, DT paging/sorting, tabs, modals. | 2.1.1 |
| No keyboard trap, and a modal can be closed with Esc and returns focus to its trigger. | 2.1.2 |
| Tab order follows the visual and logical order, including after "Run model" injects results. | 2.4.3, 1.3.2 |
| Focus indicator is visible on every control. | 2.4.7 |
| Focus is never entirely hidden by sticky headers, footers, cookie banners or overlays. | 2.4.11 |
| Single-character shortcuts (if any) can be turned off or remapped. | 2.1.4 |
| Hover/focus pop-ups (tooltips, popovers) are dismissible, hoverable and persistent. | 1.4.13 |
| Skip link or landmark navigation exists and works. | 2.4.1 |

## B. Screen reader (NVDA+Chrome, JAWS+Chrome)


| Test | SC |
|---|---|
| Page title and language are announced correctly. | 2.4.2, 3.1.1 |
| Landmarks and one logical heading hierarchy. | 1.3.1, 2.4.6 |
| Every input announces a meaningful name, role, state and units. | 4.1.2, 3.3.2, 2.5.3 |
| Link and button names make sense out of context. | 2.4.4 |
| Plots and maps have text alternatives that convey the conclusion, not just "Plot object" (see the finding above). | 1.1.1 |
| After clicking Run, the user is told that results are ready or that there was an error, without having to hunt for them. | 4.1.3 |
| Tables expose headers and a caption, and sorting and paging state is announced. | 1.3.1 |
| Validation messages are announced and tied to the field. | 3.3.1, 3.3.3 |
| Foreign-language terms (if any) are marked. | 3.1.2 |

## C. Zoom, reflow, spacing, orientation


| Test | SC |
|---|---|
| Browser zoom 200%: no loss of content or function. | 1.4.4 |
| 320 CSS px wide (about 400% zoom at 1280 px): no two-dimensional scrolling except for content that needs it (data tables, maps, complex charts). | 1.4.10 |
| Apply the 1.4.12 text-spacing overrides: nothing clipped or overlapping. | 1.4.12 |
| Portrait and landscape both work. | 1.3.4 |
| Text is real text, not images of text. | 1.4.5 |

## D. Visual


| Test | SC |
|---|---|
| Text contrast is at least 4.5:1 (3:1 for large text), including text over images or gradients and in plot labels. | 1.4.3 |
| Plot lines, bars, markers, focus rings and input borders have at least 3:1 contrast against adjacent colors. | 1.4.11 |
| Series are distinguishable without color (line type, markers, direct labels). Matters for multi-compartment or multi-scenario PBPK curves. | 1.4.1 |
| Instructions don't rely only on shape, color or position ("click the green button"). | 1.3.3 |
| Touch targets are at least 24x24 CSS px or have enough spacing (axe's target-size helps, but review its "incomplete" results). | 2.5.8 |
| No content flashes more than 3 times per second. | 2.3.1 |

## E. Forms, errors, and the WCAG 2.2 additions


| Test | SC |
|---|---|
| Errors are identified in text, say what is wrong and suggest a fix (for example an out-of-range body weight). | 3.3.1, 3.3.3 |
| Any submission with legal or data consequences can be reviewed or reversed. | 3.3.4 |
| Information already entered is not demanded again in the same session. | 3.3.7 |
| Any login step avoids cognitive-function tests, or offers an alternative. | 3.3.8 |
| A help mechanism (contact, FAQ) appears in the same relative place on every page. | 3.2.6 |
| Anything operated by dragging (sliders, map pan, drag-reorder) has a single-pointer alternative. | 2.5.7 |
| Multi-point or path gestures (pinch, swipe) have single-pointer alternatives. | 2.5.1 |
| Pointer actions can be cancelled (activate on up-event). | 2.5.2 |
| Device-motion features (if any) have a UI alternative. | 2.5.4 |
| Components behave consistently, and navigation, identification and "multiple ways" hold across pages. | 3.2.1, 3.2.2, 3.2.3, 3.2.4, 2.4.5 |

## F. Time and dynamic behavior (Shiny-specific, my inference)


| Test | SC |
|---|---|
| What happens when the session is idle and Shiny disconnects (the screen greys out)? Is the user warned or given a way to extend or recover? Check hosting limits. | 2.2.1 |
| Any auto-updating, animated or long-running spinner content can be paused or stopped if it lasts over 5 seconds. | 2.2.2 |
| Moving focus after "Run": is focus managed, or is it lost when outputs re-render? | 2.4.3, 3.2.2 |

## G. Media and N/A criteria
For criteria that don't apply to this app (e.g. 1.2.x if there is no audio or video), record N/A with a one-line justification in Notes_and_evidence_link. Don't leave them as NOT TESTED.
Recording. For each success criterion, set Manual_test_status to PASS, FAIL, N/A or NOT TESTED in a11y-evidence/manual-results.csv. Add a note with a ticket or screenshot link for every FAIL. Re-run npm run report to merge.
