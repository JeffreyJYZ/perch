# Wave 93g — accessibility and consistency pass

**Load `crust` first.** HEAD `a0bb2da`. Source of truth for defects: `docs/design/ui-audit.md`.

Two of these are bugs, not taste. Fix them properly, with tests.

## 1. Focus is invisible — the bug

`outline: none` with no replacement on every text field and several controls:
`composer.css:31`, `palette.css:34`, `settings-pane.css:100`, `sidebar.css:84`, `home.css:39`,
`goal-line.css:46`, `notes.css:46`. Audit it yourself across `public/ui/` — that list is not exhaustive.

Give every focusable control a visible `:focus-visible` ring from tokens (2px accent, offset 2, radius
follows the element), while `:focus:not(:focus-visible)` stays quiet for mouse users. Remove the blanket
`outline: none` declarations rather than stacking more on top.

## 2. Reduced motion is ignored — the bug

`style.css:138`, `activity-chips.css:22` and three more one-off durations. Add one motion scale to the token
layer and wrap every transition/animation in `@media (prefers-reduced-motion: reduce)` turning it off. Four
durations collapse to two.

## 3. Settings navigation truncates

`settings-index.css:56,61-63` cuts "KEYBOARD SHORTC…". Fix the label layout so every nav item fits at the
default window width, and add a test that the label's declared width is not smaller than its longest string.

## 4. One scrim, one dialog palette

11 scrims across 3 opacities (`palette.css:11`, `digest-dialog.css:3`, peers). Collapse to one token
(`--p-scrim`), one backdrop rule, and one dialog panel recipe. Dialogs keep their own content styles; the
frame comes from the shared recipe.

## Tests

- A test asserts no stylesheet in `public/ui/` leaves a focusable control without a `:focus-visible` rule —
  check the selectors that declare `outline: none`.
- A test asserts every `transition`/`animation` declaration sits inside a reduced-motion guard.
- A test asserts exactly one scrim value is declared.

## Rules

`rg`, never `grep`. No new dependencies. Every file ≤ 200 lines including tests. Four gates in the foreground
with exit codes. Do not edit `public/index.html`; do not edit `transcript.css`, `chrome*.css`, `panes.css` or
`overlay.css` — siblings own those. Do not launch the app.

## Report

Each defect with the fix and the quoted assertion, files with line counts, four exit codes.
