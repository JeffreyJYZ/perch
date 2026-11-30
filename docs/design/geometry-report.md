# Geometry baseline

Commit `54cdc68` · `PERCH_GEOMETRY=1` seam · `scripts/geometry-audit.ts` · 45 surfaces · **0 violations** · harness **1** · ignored:a11y-hidden **304** · unknown-background **0** · scroll-overflow **4056** · computed-offset **8** · spacing-mixed **2464** (none scored). Lower is better.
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

Elements 104 / reported 111 · harness 0 · ignored:a11y-hidden 7 · grid-edge 49→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 31 · violations **0**. capture ok, parsed 111/111

No violations.

## settings (dark)

Elements 518 / reported 526 · harness 0 · ignored:a11y-hidden 8 · grid-edge 436→0 · unknown-background 0 · scroll-overflow 352 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 526/526

No violations.

## appearance (dark)

Elements 518 / reported 526 · harness 0 · ignored:a11y-hidden 8 · grid-edge 436→0 · unknown-background 0 · scroll-overflow 327 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 526/526

No violations.

## extensions (dark)

Elements 518 / reported 526 · harness 0 · ignored:a11y-hidden 8 · grid-edge 436→0 · unknown-background 0 · scroll-overflow 349 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 526/526

No violations.

## about (dark)

Elements 518 / reported 526 · harness 0 · ignored:a11y-hidden 8 · grid-edge 436→0 · unknown-background 0 · scroll-overflow 343 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 526/526

No violations.

## timeline (dark)

Elements 518 / reported 526 · harness 0 · ignored:a11y-hidden 8 · grid-edge 436→0 · unknown-background 0 · scroll-overflow 340 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 526/526

No violations.

## palette (dark)

Elements 194 / reported 201 · harness 0 · ignored:a11y-hidden 7 · grid-edge 135→0 · unknown-background 0 · scroll-overflow 37 · computed-offset 0 · spacing-mixed 59 · violations **0**. capture ok, parsed 201/201

No violations.

## search-all (dark)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 187→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 49 · violations **0**. capture ok, parsed 240/240

No violations.

## model picker (dark)

Elements 123 / reported 130 · harness 0 · ignored:a11y-hidden 7 · grid-edge 69→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 37 · violations **0**. capture ok, parsed 130/130

No violations.

## review (dark)

Elements 114 / reported 121 · harness 0 · ignored:a11y-hidden 7 · grid-edge 53→0 · unknown-background 0 · scroll-overflow 8 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 121/121

No violations.

## terminal (dark)

Elements 114 / reported 121 · harness 0 · ignored:a11y-hidden 7 · grid-edge 55→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 121/121

No violations.

## preview (dark)

Elements 0 / no count line · harness 0 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (dark)

Elements 224 / reported 231 · harness 0 · ignored:a11y-hidden 7 · grid-edge 153→0 · unknown-background 0 · scroll-overflow 70 · computed-offset 0 · spacing-mixed 74 · violations **0**. capture ok, parsed 231/231

No violations.

## digest (dark)

Elements 253 / reported 260 · harness 0 · ignored:a11y-hidden 7 · grid-edge 209→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 57 · violations **0**. capture ok, parsed 260/260

No violations.

## snippets (dark)

Elements 141 / reported 148 · harness 0 · ignored:a11y-hidden 7 · grid-edge 84→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 40 · violations **0**. capture ok, parsed 148/148

No violations.

## notes (dark)

Elements 142 / reported 149 · harness 0 · ignored:a11y-hidden 7 · grid-edge 84→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 41 · violations **0**. capture ok, parsed 149/149

No violations.

## quick-open (dark)

Elements 140 / reported 147 · harness 0 · ignored:a11y-hidden 7 · grid-edge 82→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 40 · violations **0**. capture ok, parsed 147/147

No violations.

## pick (dark)

Elements 116 / reported 123 · harness 0 · ignored:a11y-hidden 7 · grid-edge 59→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 123/123

No violations.

## browser (dark)

Elements 114 / reported 121 · harness 0 · ignored:a11y-hidden 7 · grid-edge 54→0 · unknown-background 0 · scroll-overflow 13 · computed-offset 0 · spacing-mixed 33 · violations **0**. capture ok, parsed 121/121

No violations.

## tabs (dark)

Elements 141 / reported 148 · harness 0 · ignored:a11y-hidden 7 · grid-edge 86→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 39 · violations **0**. capture ok, parsed 148/148

No violations.

## transcript (light)

Elements 227 / reported 234 · harness 0 · ignored:a11y-hidden 7 · grid-edge 183→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 46 · violations **0**. capture ok, parsed 234/234

No violations.

## transcript-bottom (light)

Elements 227 / reported 234 · harness 0 · ignored:a11y-hidden 7 · grid-edge 183→0 · unknown-background 0 · scroll-overflow 21 · computed-offset 1 · spacing-mixed 46 · violations **0**. capture ok, parsed 234/234

No violations.

## home (light)

Elements 104 / reported 111 · harness 0 · ignored:a11y-hidden 7 · grid-edge 49→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 31 · violations **0**. capture ok, parsed 111/111

No violations.

## settings (light)

Elements 518 / reported 526 · harness 0 · ignored:a11y-hidden 8 · grid-edge 436→0 · unknown-background 0 · scroll-overflow 352 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 526/526

No violations.

## appearance (light)

Elements 518 / reported 526 · harness 0 · ignored:a11y-hidden 8 · grid-edge 436→0 · unknown-background 0 · scroll-overflow 327 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 526/526

No violations.

## extensions (light)

Elements 518 / reported 526 · harness 0 · ignored:a11y-hidden 8 · grid-edge 436→0 · unknown-background 0 · scroll-overflow 349 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 526/526

No violations.

## about (light)

Elements 518 / reported 526 · harness 0 · ignored:a11y-hidden 8 · grid-edge 436→0 · unknown-background 0 · scroll-overflow 343 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 526/526

No violations.

## timeline (light)

Elements 518 / reported 526 · harness 0 · ignored:a11y-hidden 8 · grid-edge 436→0 · unknown-background 0 · scroll-overflow 340 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 526/526

No violations.

## palette (light)

Elements 194 / reported 201 · harness 0 · ignored:a11y-hidden 7 · grid-edge 135→0 · unknown-background 0 · scroll-overflow 37 · computed-offset 0 · spacing-mixed 59 · violations **0**. capture ok, parsed 201/201

No violations.

## search-all (light)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 187→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 49 · violations **0**. capture ok, parsed 240/240

No violations.

## model picker (light)

Elements 123 / reported 130 · harness 0 · ignored:a11y-hidden 7 · grid-edge 69→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 37 · violations **0**. capture ok, parsed 130/130

No violations.

## review (light)

Elements 114 / reported 121 · harness 0 · ignored:a11y-hidden 7 · grid-edge 53→0 · unknown-background 0 · scroll-overflow 8 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 121/121

No violations.

## terminal (light)

Elements 114 / reported 121 · harness 0 · ignored:a11y-hidden 7 · grid-edge 55→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 121/121

No violations.

## preview (light)

Elements 0 / no count line · harness 0 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (light)

Elements 224 / reported 231 · harness 0 · ignored:a11y-hidden 7 · grid-edge 153→0 · unknown-background 0 · scroll-overflow 70 · computed-offset 0 · spacing-mixed 74 · violations **0**. capture ok, parsed 231/231

No violations.

## digest (light)

Elements 253 / reported 260 · harness 0 · ignored:a11y-hidden 7 · grid-edge 209→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 1 · spacing-mixed 57 · violations **0**. capture ok, parsed 260/260

No violations.

## snippets (light)

Elements 141 / reported 148 · harness 0 · ignored:a11y-hidden 7 · grid-edge 84→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 40 · violations **0**. capture ok, parsed 148/148

No violations.

## notes (light)

Elements 142 / reported 149 · harness 0 · ignored:a11y-hidden 7 · grid-edge 84→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 41 · violations **0**. capture ok, parsed 149/149

No violations.

## quick-open (light)

Elements 140 / reported 147 · harness 0 · ignored:a11y-hidden 7 · grid-edge 82→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 40 · violations **0**. capture ok, parsed 147/147

No violations.

## pick (light)

Elements 116 / reported 123 · harness 0 · ignored:a11y-hidden 7 · grid-edge 59→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 123/123

No violations.

## browser (light)

Elements 114 / reported 121 · harness 0 · ignored:a11y-hidden 7 · grid-edge 54→0 · unknown-background 0 · scroll-overflow 13 · computed-offset 0 · spacing-mixed 33 · violations **0**. capture ok, parsed 121/121

No violations.

## tabs (light)

Elements 141 / reported 148 · harness 0 · ignored:a11y-hidden 7 · grid-edge 86→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 39 · violations **0**. capture ok, parsed 148/148

No violations.

## <probe> (-)

Elements 0 / no count line · harness 1 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. focus changed: ASN:0x0-0x91091: -> ASN:0x0-0x9b2ab21:

No violations.

