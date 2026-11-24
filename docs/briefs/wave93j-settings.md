# Wave 93j — settings and onboarding

**Load `crust` first.** HEAD `a0bb2da` plus sibling waves in tree. Target: `docs/design/mock/shell.png`.

## Owns

The settings surface end to end (nav rail, section panes, row/control density, save/refusal states) and the
onboarding flow (first-run steps, provider connect, model choice, finish).

## Not yours

Rail/header/composer, transcript, right pane, overlays/dialogs, review/terminal/preview, home/welcome.
Do not edit `public/index.html`; register new sheets from your own module with one stable link id.

## How

- New styling in `settings-wave93.css` and `onboarding-wave93.css` (split at 200), imported from the existing
  sheets (`settings-index.css`, `settings-pane.css`, `onboarding.css`) with **one** `@import` line each —
  never rewrite the existing rules in place, a sibling just fixed the nav width there.
- Tokens only. No literal hex, no shadows, no new radii beyond the 4px token.
- Settings rows: label left, control right, hairline between, 36px rows, uppercase section heads in mono.
- Danger actions carry the danger colour; destructive confirmations must read as destructive without shouting.
- Onboarding: one idea per step, a real progress affordance, and a designed failure state for a refused key.

## Tests

Settings: nav items all fit (extend the existing width test), each section renders its empty state, a
danger row uses the danger token. Onboarding: step advance/back, refused key shows reason plus retry, finish
state. One single-link-per-sheet test.

## Rules

`rg`, never `grep`. No new dependencies. Every file ≤ 200 lines including tests. Four gates in the foreground
with exit codes. Do not launch the app, do not touch `docs/design/`.
