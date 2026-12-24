# Wave 93u — the palette should be scannable

Frame: `docs/design/preview/palette-real.png` and `docs/design/preview/model-picker-real.png`.

## Defects

1. **Rows carry a name and nothing else.** Every command shows only its label, so nothing tells you what a row
   does or how to reach it without the palette. Each row needs a muted description line and, when the command
   has one, its keybinding right-aligned in the mono ramp.
2. **Groups are invisible.** `ACTIONS` sits above a flat list. Sessions, files and actions each get a group head
   with spacing above it, and the selected row keeps an accent bar on the left like the rail's selection.
3. **Keyboard focus is not drawn.** The input's accent underline is the only signal. Give the list a visible
   focus state and make the selected row readable against both the panel and the hover state.
4. **The panel separates weakly.** Against the dimmed app it reads as a hole. One surface step plus the hairline
   token is the fix — no shadow, no blur.
5. **No empty state.** Typing something unmatched must show `No commands match "…"` with one hint, not a blank
   panel. Same for the model picker's filter.

## Owns

`public/ui/palette*.{js,css}`, the model picker's module and its rows, plus a new `overlay-palette.css` if the
existing sheets are at cap. Do not edit `overlay.css`/`overlay.js` (a sibling owns them), the transcript, or
settings.

## Tests

Row renders label + description + keybinding when present; group heads render once per group; selected row
carries the accent-bar class; unmatched query renders the empty copy with the query echoed; single stylesheet
link per file.

## Rules

Tokens only. Every file ≤ 200 lines. Four gates in the foreground with exit codes, then re-capture both overlays
via `scripts/capture-surfaces.ts` and confirm (1), (2), (5).
