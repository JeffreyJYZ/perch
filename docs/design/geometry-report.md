# Geometry baseline

Commit `471d0e3` · `PERCH_GEOMETRY=1` seam · `scripts/geometry-audit.ts` · 21 surfaces · **0 violations** · harness **2** · ignored:a11y-hidden **128** · unknown-background **1550** · scroll-overflow **1022** · computed-offset **4** · spacing-mixed **919** (none scored). Lower is better.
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

Elements 221 / reported 228 · harness 0 · ignored:a11y-hidden 7 · grid-edge 182→0 · unknown-background 107 [#rail-sessions, #rail-files] · scroll-overflow 56 · computed-offset 1 · spacing-mixed 45 · violations **0**. capture ok, parsed 228/228

No violations.

## transcript-bottom (dark)

Elements 221 / reported 228 · harness 0 · ignored:a11y-hidden 7 · grid-edge 182→0 · unknown-background 107 [#rail-sessions, #rail-files] · scroll-overflow 21 · computed-offset 1 · spacing-mixed 45 · violations **0**. capture ok, parsed 228/228

No violations.

## home (dark)

Elements 98 / reported 105 · harness 0 · ignored:a11y-hidden 7 · grid-edge 46→0 · unknown-background 44 [#rail-sessions, #rail-files] · scroll-overflow 0 · computed-offset 0 · spacing-mixed 31 · violations **0**. capture ok, parsed 105/105

No violations.

## settings (dark)

Elements 455 / no count line · harness 1 · ignored:a11y-hidden 8 · grid-edge 394→0 · unknown-background 166 [#rail-sessions, #rail-files] · scroll-overflow 297 · computed-offset 0 · spacing-mixed 94 · violations **0**. capture ok, parsed 463/—

No violations.

## palette (dark)

Elements 185 / reported 192 · harness 0 · ignored:a11y-hidden 7 · grid-edge 128→0 · unknown-background 70 [#rail-sessions, #rail-files] · scroll-overflow 37 · computed-offset 0 · spacing-mixed 58 · violations **0**. capture ok, parsed 192/192

No violations.

## model picker (dark)

Elements 114 / reported 121 · harness 0 · ignored:a11y-hidden 7 · grid-edge 62→0 · unknown-background 52 [#rail-sessions, #rail-files] · scroll-overflow 0 · computed-offset 0 · spacing-mixed 36 · violations **0**. capture ok, parsed 121/121

No violations.

## review (dark)

Elements 108 / reported 115 · harness 0 · ignored:a11y-hidden 7 · grid-edge 50→0 · unknown-background 49 [#rail-sessions, #rail-files] · scroll-overflow 10 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 115/115

No violations.

## terminal (dark)

Elements 108 / reported 115 · harness 0 · ignored:a11y-hidden 7 · grid-edge 52→0 · unknown-background 47 [#rail-sessions, #rail-files] · scroll-overflow 0 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 115/115

No violations.

## preview (dark)

Elements 0 / no count line · harness 0 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (dark)

Elements 218 / reported 225 · harness 0 · ignored:a11y-hidden 7 · grid-edge 150→0 · unknown-background 120 [#rail-sessions, #rail-files] · scroll-overflow 67 · computed-offset 0 · spacing-mixed 74 · violations **0**. capture ok, parsed 225/225

No violations.

## transcript (light)

Elements 221 / reported 228 · harness 0 · ignored:a11y-hidden 7 · grid-edge 182→0 · unknown-background 107 [#rail-sessions, #rail-files] · scroll-overflow 56 · computed-offset 1 · spacing-mixed 45 · violations **0**. capture ok, parsed 228/228

No violations.

## transcript-bottom (light)

Elements 221 / reported 228 · harness 0 · ignored:a11y-hidden 7 · grid-edge 182→0 · unknown-background 107 [#rail-sessions, #rail-files] · scroll-overflow 21 · computed-offset 1 · spacing-mixed 45 · violations **0**. capture ok, parsed 228/228

No violations.

## home (light)

Elements 98 / reported 105 · harness 0 · ignored:a11y-hidden 7 · grid-edge 46→0 · unknown-background 44 [#rail-sessions, #rail-files] · scroll-overflow 0 · computed-offset 0 · spacing-mixed 31 · violations **0**. capture ok, parsed 105/105

No violations.

## settings (light)

Elements 501 / reported 509 · harness 0 · ignored:a11y-hidden 8 · grid-edge 450→0 · unknown-background 192 [#rail-sessions, #rail-files] · scroll-overflow 343 · computed-offset 0 · spacing-mixed 107 · violations **0**. capture ok, parsed 509/509

No violations.

## palette (light)

Elements 185 / reported 192 · harness 0 · ignored:a11y-hidden 7 · grid-edge 128→0 · unknown-background 70 [#rail-sessions, #rail-files] · scroll-overflow 37 · computed-offset 0 · spacing-mixed 58 · violations **0**. capture ok, parsed 192/192

No violations.

## model picker (light)

Elements 114 / reported 121 · harness 0 · ignored:a11y-hidden 7 · grid-edge 62→0 · unknown-background 52 [#rail-sessions, #rail-files] · scroll-overflow 0 · computed-offset 0 · spacing-mixed 36 · violations **0**. capture ok, parsed 121/121

No violations.

## review (light)

Elements 108 / reported 115 · harness 0 · ignored:a11y-hidden 7 · grid-edge 50→0 · unknown-background 49 [#rail-sessions, #rail-files] · scroll-overflow 10 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 115/115

No violations.

## terminal (light)

Elements 108 / reported 115 · harness 0 · ignored:a11y-hidden 7 · grid-edge 52→0 · unknown-background 47 [#rail-sessions, #rail-files] · scroll-overflow 0 · computed-offset 0 · spacing-mixed 35 · violations **0**. capture ok, parsed 115/115

No violations.

## preview (light)

Elements 0 / no count line · harness 0 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (light)

Elements 218 / reported 225 · harness 0 · ignored:a11y-hidden 7 · grid-edge 150→0 · unknown-background 120 [#rail-sessions, #rail-files] · scroll-overflow 67 · computed-offset 0 · spacing-mixed 74 · violations **0**. capture ok, parsed 225/225

No violations.

## <probe> (-)

Elements 0 / no count line · harness 1 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. focus changed: ASN:0x0-0x91091: -> ASN:0x0-0x1b8ab89:

No violations.

