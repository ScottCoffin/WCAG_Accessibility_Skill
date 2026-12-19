# Shiny remediation guidance

Evidence status: items marked [src] are backed by a retrieved source. Items marked [inference] or [verify] are my reasoning or recollection and need testing on your app.
1.	Plot alt text [src]. renderPlot() takes an alt argument, which can be a string or a reactive expression. When it is NA (the default), ggplot2::get_alt_text() is used for ggplot objects, and other plots get "Plot object".18 Shiny added alt to renderPlot() and renderCachedPlot() as essential for screen readers.20 Alt text should state the finding, not the chart type (for example, "Predicted blood lead concentration (µg/dL) over 5 years; peaks at X in month Y"). Generate it from the model output with a reactive.
    output$bll_plot <- renderPlot({
  res <- model_result()
  plot_bll(res)
}, alt = reactive({
  res <- model_result()
  sprintf("Line chart of predicted blood lead (µg/dL) versus age. Peak %.1f µg/dL at %s.", max(res$bll), res$age[which.max(res$bll)])
}))
2.	Data-table equivalent for every plot [inference]. A text alternative cannot replace all the information in a dose-time curve. Offer a visible table or a CSV download next to each plot. Use a native <table> or DT with a caption (DT::datatable(..., caption = "...")) [verify the caption argument].
3.	Labels [src]. Setting label = NULL on selectInput leaves screen readers unable to announce what the control is for.21 Give every input a visible label with units. If the design truly needs a hidden label, use visually-hidden text, not NULL. Bootstrap 5 uses visually-hidden and Bootstrap 3 uses sr-only [verify per theme].
4.	Built-in widget fixes [src]. Recent Shiny releases made fileInput() keyboard-focusable, fixed label and date-format announcements for dateInput() and dateRangeInput(), and added selectize-plugin-a11y so selectInput() is reasonably accessible.20 Run packageVersion("shiny") and update if you're on an older release, then re-scan.
5.	Accessible component wrappers [src, not evaluated]. The a11yShiny package provides drop-in replacements for common Shiny UI functions that enforce ARIA attributes, visible labels and semantic HTML.5 It follows BITV 2.0 (described there as the German implementation of WCAG 2.1) and has no testing functions.5 I haven't tested it against WCAG 2.2 or your app. shinya11y is a development-time viewer that checks several success criteria.22 Both are complements to, not substitutes for, this harness.
6.	plotly and DT [src, dated]. A 2022 blog reported that {DT} and {plotly} do not give WCAG-compliant markup, with plotly being "very problematic".23 That is older, single-author evidence. This harness will tell you how your current versions behave. If plotly's interactivity isn't essential, prefer a static renderPlot() with good alt text plus a data table [inference].
7.	Maps [inference]. Leaflet maps are hard to make keyboard- and screen-reader-equivalent. Provide the same information as a table or text. Treat the map as supplementary, and test 2.1.1, 2.5.7 and 1.4.11 by hand.
8.	Status messages [inference]. Shiny does not announce output updates on its own. Add a polite live region and write a short message when results are ready or an error occurs:
    # UI
textOutput("sr_status", container = function(...) div(..., role = "status", `aria-live` = "polite", class = "visually-hidden"))
# server
output$sr_status <- renderText(status_msg())  # e.g. "Model run complete. Results updated below."
9.	Focus management after Run [inference]. Move focus to the results heading (give it tabindex="-1"), or announce completion as above. Don't leave users on a re-rendered, now-empty control.
10.	Sticky headers and 2.4.11 [src]. W3C lists "C43: Using CSS scroll-padding to un-obscure content" as a sufficient technique for 2.4.11, and "F110" as the failure for a sticky footer or header completely hiding focused elements.24
11.	Sliders [inference, verify]. sliderInput is drag-oriented. For 2.5.7, pair it with a numericInput (labelled, with units and min/max) or confirm that a click on the track moves the handle.
12.	Charts and color [general knowledge]. Use a color-blind-safe palette, plus line type and markers, and 3:1 contrast for non-text elements.
13.	Language and title [verify]. The HTML lang attribute and a descriptive page title are required (3.1.1, 2.4.2). Current Shiny page functions expose title and lang arguments, but I couldn't confirm the exact signature in this session, so check ?fluidPage and ?bslib::page_fluid.
14.	Framework risk [inference]. I didn't verify the accessibility of shinydashboard (Bootstrap 3-based) or shiny.semantic. Treat them as higher-risk until the scans show otherwise. bslib with Bootstrap 5 is the more likely foundation, but that also needs testing.
15.	Design-system alignment [inference]. cagov/ca-ds-beta is archived, and its README points to designsystem.ca.gov for active development. Check which of the State Web Template and the California Design System your agency's web team requires, and reuse their header, footer and skip-link patterns in the embed page.
