# Wave 93o — capture support: window size and transcript scroll

Two dev-only seams so a frame can show the whole transcript without a human touching the window.

1. `PERCH_WINDOW=WxH` — overrides the default window size at boot (`src/window-size.ts` consumer), absolute
   integers only, clamped to the existing minimum. Bundle-refused like `PERCH_PICK_DIR`.
2. Screen `transcript-bottom` — adds a mapping that scrolls the transcript to its last row after mount, so a
   capture taken a moment later shows the diff, thinking, error and streaming rows.

## Tests

- Window override parses `1440x1200`, refuses `1440`, `x900`, `0x0`, negative and bundle marker, and clamps a
  size below the minimum to the minimum. One log line when applied, none when refused.
- Screen mapping: `transcript-bottom` returns the scroll action only when the transcript exists; a missing node
  logs one warning and does nothing; bundle marker returns no actions.
- Scrolling twice is idempotent (no error, still at the end).

## Rules

`rg`, never `grep`. No new dependencies. Every file ≤ 200 lines including tests. Do not edit `transcript*.css`,
`chrome*.css`, `panes*.css`, `overlay*.css`, `index.html`. Four gates in the foreground with exit codes.

## Report

The env contract, the screen mapping, quoted assertions, four exit codes.
