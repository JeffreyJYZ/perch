# Geometry baseline

Commit `4df36b8` · `PERCH_GEOMETRY=1` seam · `scripts/geometry-audit.ts` · 44 surfaces · **0 violations** · harness **0** · ignored:a11y-hidden **304** · unknown-background **0** · scroll-overflow **4058** · computed-offset **8** · spacing-mixed **2464** (none scored). Lower is better.
Flags: none (full baseline). A partial flag set is a scratch run, never the committed baseline.

Method: offscreen boot via `crust.probe.config.ts` (`activation: "none"`, `window.capture`, unchanged focus, process baseline gate scoped to this run's paths); page walks its own DOM and logs one JSON line per element, then `geometry dump <n>`.
Exclusion `ignored:a11y-hidden`: a <=1px box in both axes, a `clip`/`clip-path` mask, or `sr-only`/`visually-hidden` is the standard a11y hiding idiom. It renders no visual geometry, so its offscreen box and -1px margin cannot break grid, spacing, hit-target, overflow, clipping, contrast or type rules. Counted separately, never as a violation or a measured element.
Grid exceptions (named, never implicit): 1px --p-hairline (hairline border); 2px --p-accent-rule (accent rule stroke); 3px --p-optical-pad-3 (13px text baseline optical pad); 5px --p-optical-pad-5 (13px text baseline optical pad); 6px --p-optical-pad-6 (13px text baseline optical pad); 10px --p-optical-pad-10 (13px text baseline optical pad). 1px is the hairline token, 2px the accent rule; 3/5/6/10px are the text-row optical pads in home.css, settings-pane.css, file-tree.css and transcript.css that keep 13px text on a 4px baseline. No other value passes the grid rule.
Calibration `grid-edge`: only block-container children of a content column, compared to that column's own content box at +/-0.5px. Inline text runs inside centred containers are not block containers; before/after counts are per surface.
Calibration `spacing`: only block/flex/grid/inline-flex/inline-grid boxes form groups; inline text runs and inline-block boxes are not layout rows. A parent whose direct children differ in tag, role or class family goes to `spacing-mixed` — section boundaries and internal row patterns are not a repeated-gap group. `margin` is scored only when a same-origin stylesheet declares a literal value; undeclared margins are skipped, and `auto`/percent/calc offsets go to `computed-offset` instead of the score.
Calibration `clipping`: children past a scroll container (`overflow: auto|scroll`) are expected and counted as `scroll-overflow`, outside the score; clipping is only an `overflow: hidden|clip` ancestor cutting content, or an element whose own scrollHeight exceeds clientHeight while hidden.
Calibration `hit-target`: only button, a[href], input, select, textarea, the listed roles and focusable tabindex are targets; descendant spans, svgs and labels are not. Harness failures (missing dump/capture, leftover processes, focus changes) are counted separately, never scored.
`contrast`: hidden subtrees skipped; a gradient/backdrop-filter ancestor yields `unknown-background` (listed) instead of a pass or fail.
Prose is an element owning 40+ characters; contrast composites text colour over the nearest opaque ancestor. Counts are complete; tables show up to two examples per surface.

## transcript (dark)

Elements 227 / reported 234 · harness 0 · ignored:a11y-hidden 7 · grid-edge 183→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 46 · violations **0**. capture ok, parsed 234/234

No violations.

## transcript-bottom (dark)

Elements 227 / reported 234 · harness 0 · ignored:a11y-hidden 7 · grid-edge 183→0 · unknown-background 0 · scroll-overflow 21 · computed-offset 1 · spacing-mixed 46 · violations **0**. capture ok, parsed 234/234

No violations.

## home (dark)

Elements 107 / reported 114 · harness 0 · ignored:a11y-hidden 7 · grid-edge 52→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 31 · violations **0**. capture ok, parsed 114/114

No violations.

## settings (dark)

Elements 521 / reported 529 · harness 0 · ignored:a11y-hidden 8 · grid-edge 439→0 · unknown-background 0 · scroll-overflow 352 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 529/529

No violations.

## appearance (dark)

Elements 521 / reported 529 · harness 0 · ignored:a11y-hidden 8 · grid-edge 439→0 · unknown-background 0 · scroll-overflow 327 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 529/529

No violations.

## extensions (dark)

Elements 521 / reported 529 · harness 0 · ignored:a11y-hidden 8 · grid-edge 439→0 · unknown-background 0 · scroll-overflow 349 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 529/529

No violations.

## about (dark)

Elements 521 / reported 529 · harness 0 · ignored:a11y-hidden 8 · grid-edge 439→0 · unknown-background 0 · scroll-overflow 343 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 529/529

No violations.

## timeline (dark)

Elements 521 / reported 529 · harness 0 · ignored:a11y-hidden 8 · grid-edge 439→0 · unknown-background 0 · scroll-overflow 340 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 529/529

No violations.

## palette (dark)

Elements 197 / reported 204 · harness 0 · ignored:a11y-hidden 7 · grid-edge 138→0 · unknown-background 0 · scroll-overflow 37 · computed-offset 0 · spacing-mixed 59 · violations **0**. capture ok, parsed 204/204

No violations.

## search-all (dark)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 187→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 49 · violations **0**. capture ok, parsed 240/240

No violations.

## model picker (dark)

Elements 126 / reported 133 · harness 0 · ignored:a11y-hidden 7 · grid-edge 72→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 37 · violations **0**. capture ok, parsed 133/133

No violations.

## review (dark)

Elements 117 / reported 124 · harness 0 · ignored:a11y-hidden 7 · grid-edge 56→0 · unknown-background 0 · scroll-overflow 8 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 124/124

No violations.

## terminal (dark)

Elements 117 / reported 124 · harness 0 · ignored:a11y-hidden 7 · grid-edge 58→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 124/124

No violations.

## preview (dark)

Elements 0 / no count line · harness 0 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (dark)

Elements 227 / reported 234 · harness 0 · ignored:a11y-hidden 7 · grid-edge 156→0 · unknown-background 0 · scroll-overflow 70 · computed-offset 0 · spacing-mixed 74 · violations **0**. capture ok, parsed 234/234

No violations.

## digest (dark)

Elements 253 / reported 260 · harness 0 · ignored:a11y-hidden 7 · grid-edge 209→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 57 · violations **0**. capture ok, parsed 260/260

No violations.

## snippets (dark)

Elements 144 / reported 151 · harness 0 · ignored:a11y-hidden 7 · grid-edge 87→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 40 · violations **0**. capture ok, parsed 151/151

No violations.

## notes (dark)

Elements 145 / reported 152 · harness 0 · ignored:a11y-hidden 7 · grid-edge 87→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 41 · violations **0**. capture ok, parsed 152/152

No violations.

## quick-open (dark)

Elements 143 / reported 150 · harness 0 · ignored:a11y-hidden 7 · grid-edge 85→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 40 · violations **0**. capture ok, parsed 150/150

No violations.

## pick (dark)

Elements 119 / reported 126 · harness 0 · ignored:a11y-hidden 7 · grid-edge 62→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 126/126

No violations.

## browser (dark)

Elements 117 / reported 124 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 14 · computed-offset 0 · spacing-mixed 33 · violations **0**. capture ok, parsed 124/124

No violations.

## tabs (dark)

Elements 144 / reported 151 · harness 0 · ignored:a11y-hidden 7 · grid-edge 89→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 39 · violations **0**. capture ok, parsed 151/151

No violations.

## transcript (light)

Elements 227 / reported 234 · harness 0 · ignored:a11y-hidden 7 · grid-edge 183→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 46 · violations **0**. capture ok, parsed 234/234

No violations.

## transcript-bottom (light)

Elements 227 / reported 234 · harness 0 · ignored:a11y-hidden 7 · grid-edge 183→0 · unknown-background 0 · scroll-overflow 21 · computed-offset 1 · spacing-mixed 46 · violations **0**. capture ok, parsed 234/234

No violations.

## home (light)

Elements 107 / reported 114 · harness 0 · ignored:a11y-hidden 7 · grid-edge 52→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 31 · violations **0**. capture ok, parsed 114/114

No violations.

## settings (light)

Elements 521 / reported 529 · harness 0 · ignored:a11y-hidden 8 · grid-edge 439→0 · unknown-background 0 · scroll-overflow 352 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 529/529

No violations.

## appearance (light)

Elements 521 / reported 529 · harness 0 · ignored:a11y-hidden 8 · grid-edge 439→0 · unknown-background 0 · scroll-overflow 327 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 529/529

No violations.

## extensions (light)

Elements 521 / reported 529 · harness 0 · ignored:a11y-hidden 8 · grid-edge 439→0 · unknown-background 0 · scroll-overflow 349 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 529/529

No violations.

## about (light)

Elements 521 / reported 529 · harness 0 · ignored:a11y-hidden 8 · grid-edge 439→0 · unknown-background 0 · scroll-overflow 343 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 529/529

No violations.

## timeline (light)

Elements 521 / reported 529 · harness 0 · ignored:a11y-hidden 8 · grid-edge 439→0 · unknown-background 0 · scroll-overflow 340 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 529/529

No violations.

## palette (light)

Elements 197 / reported 204 · harness 0 · ignored:a11y-hidden 7 · grid-edge 138→0 · unknown-background 0 · scroll-overflow 37 · computed-offset 0 · spacing-mixed 59 · violations **0**. capture ok, parsed 204/204

No violations.

## search-all (light)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 187→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 49 · violations **0**. capture ok, parsed 240/240

No violations.

## model picker (light)

Elements 126 / reported 133 · harness 0 · ignored:a11y-hidden 7 · grid-edge 72→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 37 · violations **0**. capture ok, parsed 133/133

No violations.

## review (light)

Elements 117 / reported 124 · harness 0 · ignored:a11y-hidden 7 · grid-edge 56→0 · unknown-background 0 · scroll-overflow 8 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 124/124

No violations.

## terminal (light)

Elements 117 / reported 124 · harness 0 · ignored:a11y-hidden 7 · grid-edge 58→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 124/124

No violations.

## preview (light)

Elements 0 / no count line · harness 0 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (light)

Elements 227 / reported 234 · harness 0 · ignored:a11y-hidden 7 · grid-edge 156→0 · unknown-background 0 · scroll-overflow 70 · computed-offset 0 · spacing-mixed 74 · violations **0**. capture ok, parsed 234/234

No violations.

## digest (light)

Elements 253 / reported 260 · harness 0 · ignored:a11y-hidden 7 · grid-edge 209→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 57 · violations **0**. capture ok, parsed 260/260

No violations.

## snippets (light)

Elements 144 / reported 151 · harness 0 · ignored:a11y-hidden 7 · grid-edge 87→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 40 · violations **0**. capture ok, parsed 151/151

No violations.

## notes (light)

Elements 145 / reported 152 · harness 0 · ignored:a11y-hidden 7 · grid-edge 87→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 41 · violations **0**. capture ok, parsed 152/152

No violations.

## quick-open (light)

Elements 143 / reported 150 · harness 0 · ignored:a11y-hidden 7 · grid-edge 85→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 40 · violations **0**. capture ok, parsed 150/150

No violations.

## pick (light)

Elements 119 / reported 126 · harness 0 · ignored:a11y-hidden 7 · grid-edge 62→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 126/126

No violations.

## browser (light)

Elements 117 / reported 124 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 14 · computed-offset 0 · spacing-mixed 33 · violations **0**. capture ok, parsed 124/124

No violations.

## tabs (light)

Elements 144 / reported 151 · harness 0 · ignored:a11y-hidden 7 · grid-edge 89→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 39 · violations **0**. capture ok, parsed 151/151

No violations.

