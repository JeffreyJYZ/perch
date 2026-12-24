# Wave 42 — the chords and menu rows that close four partial rows

**Load `crust` and `modern-web-guidance` first.** HEAD `f38968a`. No app launches.

| lane | owns | rows |
| --- | --- | --- |
| chords | `public/ui/keys.js`, `keymap.js`, `keymap-catalog.js`, `public/ui/app.js`, `public/ui/jobs.js`, `public/ui/transcript-diff.js`, tests | Previous unread, Bottom panel, Toggle review |
| fullscreen | `src/menu-tree.ts`, `public/ui/commands.js`, `crust.config.ts`, tests | View menu: fullscreen |

## chords

- `previousUnread`, default `mod+shift+[` (nextUnread already owns `mod+shift+]`), cycles the other way
  through unread sessions, wrapping, and does nothing when none are unread. Bindable like the rest.
- `toggleBottomPanel`, default `mod+j`: hides/shows the jobs and schedule dock as a unit without losing
  their contents; the state is memory-only and the dock keeps its order above the composer.
- `toggleReview`, default `mod+shift+r`: opens the most recent finished turn's review row (the same
  `<details>` the transcript renders), scrolling it into view; with no reviewed turn it answers nothing.
- Tests: previous unread wraps and skips read sessions; `mod+j` hides both docks and shows them again with
  jobs intact; the review toggle opens the newest row and does not call `diff` twice.

## fullscreen

- View menu gains `Toggle Fullscreen`; it parks `{ action: "window", args: { op: "fullscreen" } }` on the
  ui-state channel, and the page calls `window.setFullscreen` with its label and the inverse of the current
  state (`window.isFullscreen`).
- `crust.config.ts` grants exactly `window:setFullscreen` and `window:isFullscreen` in addition to the
  existing actions — no `window:*`.
- Tests: the menu row payload; the page asks `isFullscreen`, then calls `setFullscreen` with the inverse;
  a refusal is one console line.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the chords, the menu payload, and the four exit codes.
