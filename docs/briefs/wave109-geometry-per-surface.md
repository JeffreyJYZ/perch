# Wave 109 — geometry zero, per surface

The instrument is calibrated and honest (see the header of `docs/design/geometry-report.md`): baseline 998,
`unknown-background` 1462, `ignored:a11y-hidden` 109. `grid-edge` is now block-only with ±0.5px tolerance, so the
88 rows it still reports are real alignment misses.

## Per-lane job

1. Run `bun scripts/geometry-audit.ts` and read YOUR surfaces out of the report. Print those numbers first.
2. Fix in yield order: hit-target → overflow → clipping → type-ladder → spacing → contrast → grid → grid-edge.
3. Re-run after each group and print the running total, so the fall is on the record.
4. Finish at zero for your surfaces, or list each survivor with a reason.

## `unknown-background` (this one matters beyond the count)

The rail's sessions and files lists sit on gradient ancestors. Gradients are not part of this design language, and
they make contrast unmeasurable. Replace them with flat token surfaces; the count should drop and the contrast rule
should start measuring those lists instead of skipping them.

## Rules

Only your own surface sheets and their modules. Tokens only, no new literals. No captures — the coordinator owns
frames. Every file ≤ 200 lines. Four gates in the foreground with exit codes. Evidence is the re-run report plus
your before/after numbers, never a claim.
