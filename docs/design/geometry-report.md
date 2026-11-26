# Geometry baseline

Commit `63a0a63` · `PERCH_GEOMETRY=1` seam · `scripts/geometry-audit.ts` · 42 surfaces · **1 violations** · harness **0** · ignored:a11y-hidden **288** · unknown-background **0** · scroll-overflow **3328** · computed-offset **8** · spacing-mixed **2278** (none scored). Lower is better.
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

Elements 105 / reported 112 · harness 0 · ignored:a11y-hidden 7 · grid-edge 48→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 32 · violations **0**. capture ok, parsed 112/112

No violations.

## settings (dark)

Elements 517 / reported 525 · harness 0 · ignored:a11y-hidden 8 · grid-edge 435→0 · unknown-background 0 · scroll-overflow 346 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 525/525

No violations.

## appearance (dark)

Elements 517 / reported 525 · harness 0 · ignored:a11y-hidden 8 · grid-edge 435→0 · unknown-background 0 · scroll-overflow 319 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 525/525

No violations.

## extensions (dark)

Elements 517 / reported 525 · harness 0 · ignored:a11y-hidden 8 · grid-edge 435→0 · unknown-background 0 · scroll-overflow 343 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 525/525

No violations.

## about (dark)

Elements 517 / reported 525 · harness 0 · ignored:a11y-hidden 8 · grid-edge 435→0 · unknown-background 0 · scroll-overflow 337 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 525/525

No violations.

## palette (dark)

Elements 192 / reported 199 · harness 0 · ignored:a11y-hidden 7 · grid-edge 130→0 · unknown-background 0 · scroll-overflow 37 · computed-offset 0 · spacing-mixed 59 · violations **0**. capture ok, parsed 199/199

No violations.

## search-all (dark)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 187→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 49 · violations **0**. capture ok, parsed 240/240

No violations.

## model picker (dark)

Elements 124 / reported 131 · harness 0 · ignored:a11y-hidden 7 · grid-edge 68→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 38 · violations **0**. capture ok, parsed 131/131

No violations.

## review (dark)

Elements 115 / reported 122 · harness 0 · ignored:a11y-hidden 7 · grid-edge 52→0 · unknown-background 0 · scroll-overflow 10 · computed-offset 0 · spacing-mixed 36 · violations **1** · contrast 1. capture ok, parsed 122/122

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (dark) | button.rp-empty-action "Open a session" | contrast | 4.07:1 | >= 4.5:1 |

## terminal (dark)

Elements 115 / reported 122 · harness 0 · ignored:a11y-hidden 7 · grid-edge 54→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 36 · violations **0**. capture ok, parsed 122/122

No violations.

## preview (dark)

Elements 0 / no count line · harness 0 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (dark)

Elements 225 / reported 232 · harness 0 · ignored:a11y-hidden 7 · grid-edge 152→0 · unknown-background 0 · scroll-overflow 67 · computed-offset 0 · spacing-mixed 75 · violations **0**. capture ok, parsed 232/232

No violations.

## digest (dark)

Elements 275 / reported 282 · harness 0 · ignored:a11y-hidden 7 · grid-edge 225→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 64 · violations **0**. capture ok, parsed 282/282

No violations.

## snippets (dark)

Elements 141 / reported 148 · harness 0 · ignored:a11y-hidden 7 · grid-edge 82→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 40 · violations **0**. capture ok, parsed 148/148

No violations.

## notes (dark)

Elements 142 / reported 149 · harness 0 · ignored:a11y-hidden 7 · grid-edge 82→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 41 · violations **0**. capture ok, parsed 149/149

No violations.

## quick-open (dark)

Elements 139 / reported 146 · harness 0 · ignored:a11y-hidden 7 · grid-edge 78→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 40 · violations **0**. capture ok, parsed 146/146

No violations.

## pick (dark)

Elements 117 / reported 124 · harness 0 · ignored:a11y-hidden 7 · grid-edge 58→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 36 · violations **0**. capture ok, parsed 124/124

No violations.

## browser (dark)

Elements 115 / reported 122 · harness 0 · ignored:a11y-hidden 7 · grid-edge 53→0 · unknown-background 0 · scroll-overflow 16 · computed-offset 0 · spacing-mixed 34 · violations **0**. capture ok, parsed 122/122

No violations.

## tabs (dark)

Elements 141 / reported 148 · harness 0 · ignored:a11y-hidden 7 · grid-edge 84→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 39 · violations **0**. capture ok, parsed 148/148

No violations.

## transcript (light)

Elements 227 / reported 234 · harness 0 · ignored:a11y-hidden 7 · grid-edge 183→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 46 · violations **0**. capture ok, parsed 234/234

No violations.

## transcript-bottom (light)

Elements 227 / reported 234 · harness 0 · ignored:a11y-hidden 7 · grid-edge 183→0 · unknown-background 0 · scroll-overflow 21 · computed-offset 1 · spacing-mixed 46 · violations **0**. capture ok, parsed 234/234

No violations.

## home (light)

Elements 105 / reported 112 · harness 0 · ignored:a11y-hidden 7 · grid-edge 48→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 32 · violations **0**. capture ok, parsed 112/112

No violations.

## settings (light)

Elements 517 / reported 525 · harness 0 · ignored:a11y-hidden 8 · grid-edge 435→0 · unknown-background 0 · scroll-overflow 346 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 525/525

No violations.

## appearance (light)

Elements 517 / reported 525 · harness 0 · ignored:a11y-hidden 8 · grid-edge 435→0 · unknown-background 0 · scroll-overflow 319 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 525/525

No violations.

## extensions (light)

Elements 517 / reported 525 · harness 0 · ignored:a11y-hidden 8 · grid-edge 435→0 · unknown-background 0 · scroll-overflow 343 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 525/525

No violations.

## about (light)

Elements 517 / reported 525 · harness 0 · ignored:a11y-hidden 8 · grid-edge 435→0 · unknown-background 0 · scroll-overflow 337 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 525/525

No violations.

## palette (light)

Elements 192 / reported 199 · harness 0 · ignored:a11y-hidden 7 · grid-edge 130→0 · unknown-background 0 · scroll-overflow 37 · computed-offset 0 · spacing-mixed 59 · violations **0**. capture ok, parsed 199/199

No violations.

## search-all (light)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 187→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 49 · violations **0**. capture ok, parsed 240/240

No violations.

## model picker (light)

Elements 124 / reported 131 · harness 0 · ignored:a11y-hidden 7 · grid-edge 68→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 38 · violations **0**. capture ok, parsed 131/131

No violations.

## review (light)

Elements 115 / reported 122 · harness 0 · ignored:a11y-hidden 7 · grid-edge 52→0 · unknown-background 0 · scroll-overflow 10 · computed-offset 0 · spacing-mixed 36 · violations **0**. capture ok, parsed 122/122

No violations.

## terminal (light)

Elements 115 / reported 122 · harness 0 · ignored:a11y-hidden 7 · grid-edge 54→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 36 · violations **0**. capture ok, parsed 122/122

No violations.

## preview (light)

Elements 0 / no count line · harness 0 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (light)

Elements 225 / reported 232 · harness 0 · ignored:a11y-hidden 7 · grid-edge 152→0 · unknown-background 0 · scroll-overflow 67 · computed-offset 0 · spacing-mixed 75 · violations **0**. capture ok, parsed 232/232

No violations.

## digest (light)

Elements 275 / reported 282 · harness 0 · ignored:a11y-hidden 7 · grid-edge 225→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 64 · violations **0**. capture ok, parsed 282/282

No violations.

## snippets (light)

Elements 141 / reported 148 · harness 0 · ignored:a11y-hidden 7 · grid-edge 82→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 40 · violations **0**. capture ok, parsed 148/148

No violations.

## notes (light)

Elements 142 / reported 149 · harness 0 · ignored:a11y-hidden 7 · grid-edge 82→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 41 · violations **0**. capture ok, parsed 149/149

No violations.

## quick-open (light)

Elements 139 / reported 146 · harness 0 · ignored:a11y-hidden 7 · grid-edge 78→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 40 · violations **0**. capture ok, parsed 146/146

No violations.

## pick (light)

Elements 117 / reported 124 · harness 0 · ignored:a11y-hidden 7 · grid-edge 58→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 36 · violations **0**. capture ok, parsed 124/124

No violations.

## browser (light)

Elements 115 / reported 122 · harness 0 · ignored:a11y-hidden 7 · grid-edge 53→0 · unknown-background 0 · scroll-overflow 16 · computed-offset 0 · spacing-mixed 34 · violations **0**. capture ok, parsed 122/122

No violations.

## tabs (light)

Elements 141 / reported 148 · harness 0 · ignored:a11y-hidden 7 · grid-edge 84→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 39 · violations **0**. capture ok, parsed 148/148

No violations.

