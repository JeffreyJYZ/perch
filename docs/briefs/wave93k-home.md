# Wave 93k — home, welcome, goal and notes

**Load `crust` first.** HEAD `a0bb2da` plus sibling waves. Target: `docs/design/mock/shell.png`.

## Owns

The first screen: welcome block, recent sessions, quick actions, goal line, workspace notes, snippets picker —
their frame, type and density.

## Not yours

Rail/header/composer, transcript, right pane, overlays/dialogs, review/terminal/preview, settings/onboarding.
Do not edit `public/index.html`; register new sheets from your own module.

## How

- New sheets `home-wave93.css` and `notes-wave93.css`, imported with **one** `@import` line into the existing
  `home.css` / `notes.css`. Do not rewrite those files' existing rules — a sibling just fixed focus and scrim
  there, and its work must survive.
- Tokens only. No literal hex, no shadows.
- The first screen must not be a void: a real headline, one primary action with the accent, and a recent list
  that shows real metadata (title, project, relative time) in the mono ramp.
- Empty states get one line of copy plus one action. Notes: text at a readable measure, edit affordance on
  focus, no textarea chrome when idle.

## Tests

DOM tests: welcome renders headline + primary action + recent rows with time labels; empty recent state has
copy and action; notes idle vs edit classes, and focus ring present; one single-link assertion per sheet.

## Rules

`rg`, never `grep`. No new dependencies. Every file ≤ 200 lines including tests. Four gates in the foreground
with exit codes. Do not launch the app, do not touch `docs/design/`.
