# Wave 93d — chrome: rail, header, composer

**Load `crust` first.** HEAD `0cf0955`. Target: `docs/design/mock/shell.png`. Tokens already exist in
`public/ui/tokens.css` (prefix `--p-`), linked first in `public/index.html`.

## Owns

The window frame only: app header strip, left rail (projects, sessions, search, archived, footer identity),
composer block (input, model chip, send, queue hint, attach), and the status chips in the header.

## Not yours

Transcript rows, tool/diff/thinking/error blocks, overlays, dialogs, settings, review, terminal, right pane.
A sibling lane takes those. Do not edit their modules or selectors.

## How

- All new styling goes in **new** files, `public/ui/chrome.css` (+ `chrome-*.css` if it overflows), linked
  after `tokens.css`. Existing stylesheets stay untouched — your rules override by order. A later clean-up
  pass removes the dead declarations once every surface has moved.
- Every colour, size, radius and hairline comes from a `--p-` token. No literal hex, no literal px for colour.
- Mono for chrome, labels, titles, metadata. Sans only for long prose (none here).
- States drawn, not implied: hover, focus-visible, selected, disabled, archived, empty rail, searching.
- Show the colour: accent on selection and focus, semantic colours on the status chips, faint hue in surfaces.
- Match the still's metrics: rows 28/32, gaps 24/28, radius 4, hairline 1px.

## Tests

Extend the page's existing DOM tests: rail renders selected/archived/empty, composer disabled state, chips
carry semantic classes, focus-visible class applied on keyboard nav. Every new behaviour gets an assertion.

## Rules

`rg`, never `grep`. No new dependencies. Every file ≤ 200 lines including tests — split by responsibility.
Four gates in the foreground with exit codes. Do not launch the app, do not touch `docs/design/`.

## Report

Files with line counts, quoted assertions, the four exit codes, and every token you had to add because the
layer lacked it (with the value).
