# Wave 98 — split the capture script back under the cap

`scripts/capture-surfaces.ts` is 257 lines and climbing. Every lane that needed a frame added to it, which is how
it got here. The house cap is 200 lines per file, so this splits — no deletions.

## Job

Move responsibility out of the entry file, not code:

```
scripts/capture-surfaces.ts            argument parsing, per-surface loop, exit code
scripts/capture-surfaces/surfaces.ts   the surface table (already exists)
scripts/capture-surfaces/boot.ts       worktree, HOME, launch, ready wait, kill
scripts/capture-surfaces/capture.ts    capture call, delay, metrics read
scripts/capture-surfaces/theme.ts      PERCH_THEME + theme-specific HOME handling
scripts/capture-surfaces/verify.ts     luminance assertion, distinctness rule, native-panel row
scripts/capture-surfaces/table.ts      the printed table and the failure summary
```

Rules for the split:

- The entry file keeps only orchestration; every module is under 200 lines.
- No behaviour change: same output columns, same exit codes, same offscreen path (`activation: "none"`, crust
  `window.capture`, no OS screenshot, no focus change).
- The luminance gate and the distinctness rule stay exactly as strict as they are now — a `light` frame that
  measures dark must still fail.
- A test asserts the entry file's line count is under the cap and that each module exports what the entry uses.

## Verify

Run the matrix once: same 16 rows, the two known light failures (model picker, shortcuts at luminance 114) must
still fail rather than pass by accident, `focus changed: no`, and the table identical in shape.

## Rules

`rg`, never `grep`. No dependency. Four gates in the foreground with exit codes.
