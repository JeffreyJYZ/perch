# Wave 12 — the two poll edges

**Load `crust` and `modern-web-guidance` first (`skill crust`, `skill modern-web-guidance`).**

Small lane, two files, both edges named by the polling lane rather than assumed.

| # | edge | file | proof |
| --- | --- | --- | --- |
| 1 | `.jobs-error` / panel error line has no CSS rule | `public/ui/panels.css` | the line is quiet, wrapping, muted-red, monospace-sized, and never shifts the panel's rows |
| 2 | the transcript poll still uses the loud path | `public/ui/poll.js` | a failing poll draws one transcript note, does not set the banner, and does not repeat on the next tick |

## Notes

- The panel error node is `role="status"` with `aria-atomic`, already built by `panel-error.js`. Style it
  in one rule group so both panels share it; do not add a per-panel copy.
- `poll.js` may use `invoke(name, args, { quiet: true, onFailure })`. A failed poll on a live session is
  worth one note — the person loses streaming and needs to know — but not one per tick. Reuse the
  existing note dedupe rather than inventing a second one.
- Keep the retry behaviour honest: after a failure the poll may retry, but the note is drawn once until
  a poll succeeds, and a success clears the latch so a later failure can speak again.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app, never move the cursor · `rg` not `grep` · report the CSS rule, the latch behaviour, and the
assertion that proves one note across ticks.
