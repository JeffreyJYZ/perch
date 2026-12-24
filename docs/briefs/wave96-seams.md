# Wave 96 — the seams the matrix still marks no-seam

`scripts/capture-surfaces.ts` prints `no-seam` twice: `home` because `screenActions("home")` parks nothing, and
`preview` because the panel is native and absent from a webview capture.

## Job

1. `home`: add a real mapping so the welcome surface is reached deterministically instead of by default state,
   with an assertion that the mapping returns exactly one action and that a bound bundle returns none.
2. `preview`: do not fake it. Record the limitation in the script's surface table text: the panel is native, so
   it cannot be captured offscreen; the matrix must say `native-panel` rather than `no-seam`, and the docs must
   repeat it. If a webview-rendered refusal state exists, capture that under `preview-refusal` instead.

## Tests

- `screenActions("home", worktree)` returns one action; with the bundle marker it returns none.
- The matrix table prints `native-panel` for preview, never `no-seam`, and still exits 0 when every other
  surface produced a frame.

## Rules

Do not edit the theme seam or the light-theme tokens — a sibling is in those files. Do not edit surface sheets.
Every file ≤ 200 lines. Four gates in the foreground with exit codes. Captures offscreen only: `activation:
"none"`, no focus change.
