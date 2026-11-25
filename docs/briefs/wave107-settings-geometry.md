# Wave 107 — drive settings' geometry violations to zero

Baseline from the instrument (post-calibration): `settings` is the worst surface at **908 dark / 806 light**
across grid, grid-edge, hit-target, spacing, overflow, clipping, type-ladder and contrast.

## Job

1. Run the audit scoped to settings in both themes and take its per-rule counts as the starting score. Print them.
2. Fix, in this order of yield: hit-target (any control under 28px), overflow (a child wider than its container
   without ellipsis or scroll), clipping (fixed height cutting a taller child), type-ladder (a size outside the
   ladder), spacing (gaps that are not on the chosen rhythm), then grid/grid-edge.
3. Every fix uses a token or the rhythm arithmetic already in `settings-wave103.css`. No new literals.
4. Re-run the scoped audit after each group and print the running total, so the fall is visible step by step.
5. Leave genuinely unfixable items listed with the reason (e.g. a native select's platform chrome).

## Done means

Scoped audit shows zero for settings in both themes, or a written list of what remains with a reason per item.
Gates green. The committed report, re-run, is the evidence — not a claim.

## Rules

Settings sheets only. Do not touch composer, rail, transcript, panes, overlays, home or terminal (sibling lanes).
No captures — the coordinator owns frames. Every file ≤ 200 lines.
