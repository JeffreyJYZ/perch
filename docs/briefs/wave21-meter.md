# Wave 21 — the meter tells the whole turn, not a percentage

**Load `crust` and `modern-web-guidance` first.** One lane: `public/ui/meter.js`, new
`public/ui/meter.css`, `public/ui/meter.test.js`. No other file may be edited; `app.js` is owned by the
file-tree lane this wave, so the popover must build and append itself.

Rows: **Context pane** (partial) and **Session details** (partial) in `docs/design/opencode-features.md`.

- The existing meter stays the summary: `137.2K (69%) · $0.0042`, unchanged in place and wording.
- It becomes a `<button>` with `aria-haspopup="dialog"` and `aria-expanded`; clicking toggles a popover
  anchored under it, 280px wide, `--bg-layer`, hairline, radius 8, no shadow.
- Popover contents, in order, each a 12px row with the label 11px `--text-faint`:
  last turn — prompt tokens, cache-read tokens, output tokens, cost when the provider states it, context
  percent; then session — `session.stats { id }` answered values: turns, tool calls by name, failed
  calls, tokens in/out, started and last activity times.
- Data rules: the last-turn values come from the last `usage` event already in `state`; the session
  totals come from `session.stats` **once per open**, never on every render. A refusal is the popover's
  own line, verbatim, and a second open retries.
- Missing values are omitted, never `NaN` or `undefined`; a model with no stated price shows no cost row
  and says nothing about free.
- Keyboard and pointer: Enter/Space toggles (it is a button), Escape closes and returns focus, a click
  outside closes, opening moves focus to the popover's first focusable element only if it has one.
- Tests: the summary string is unchanged for a known usage; opening calls `session.stats` exactly once;
  closing and reopening calls it again (fresh); a refusal renders verbatim; a usage without cost renders
  no cost row; Escape returns focus to the meter.

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app, never move the cursor · report the summary string, the exact calls made, and the four codes.
