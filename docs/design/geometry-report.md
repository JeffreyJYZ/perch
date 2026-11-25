# Geometry baseline

Commit `0b006ee` · `PERCH_GEOMETRY=1` seam · `scripts/geometry-audit.ts` · 21 surfaces · **998 violations** · ignored:a11y-hidden **109** · unknown-background **1462**. Lower is better.

Method: offscreen boot via `crust.probe.config.ts` (`activation: "none"`, `window.capture`, unchanged focus, process baseline gate scoped to this run's paths); page walks its own DOM and logs one JSON line per element, then `geometry dump <n>`.
Exclusion `ignored:a11y-hidden`: a <=1px box in both axes, a `clip`/`clip-path` mask, or `sr-only`/`visually-hidden` is the standard a11y hiding idiom. It renders no visual geometry, so its offscreen box and -1px margin cannot break grid, spacing, hit-target, overflow, clipping, contrast or type rules. Counted separately, never as a violation or a measured element.
Grid exceptions (named, never implicit): 1px --p-hairline (hairline border); 2px --p-accent-rule (accent rule stroke); 3px --p-optical-pad-3 (13px text baseline optical pad); 5px --p-optical-pad-5 (13px text baseline optical pad); 6px --p-optical-pad-6 (13px text baseline optical pad); 10px --p-optical-pad-10 (13px text baseline optical pad). 1px is the hairline token, 2px the accent rule; 3/5/6/10px are the text-row optical pads in home.css, settings-pane.css, file-tree.css and transcript.css that keep 13px text on a 4px baseline. No other value passes the grid rule.
Calibration `grid-edge`: only block-container children of a content column, compared to that column's own content box at +/-0.5px. Inline text runs inside centred containers are not block containers; before/after counts are per surface.
Calibration `hit-target`: visible interactive elements only; hidden/aria-hidden subtrees, tabindex=-1 and platform-disabled controls are not targets, while real sub-28px targets still fail. `contrast`: hidden subtrees skipped; a gradient/backdrop-filter ancestor yields `unknown-background` (listed) instead of a pass or fail.
Prose is an element owning 40+ characters; contrast composites text colour over the nearest opaque ancestor. Counts are complete; tables show up to two examples per surface.

## transcript (dark)

Elements 258 / reported 264 · ignored:a11y-hidden 6 · grid-edge 199→8 · unknown-background 122 [#rail-sessions, #rail-files] · violations **53** · hit-target 17, grid-edge 8, clipping 18, grid 6, spacing 3, type-count 1. capture ok, parsed 264/264

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| transcript (dark) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## transcript-bottom (dark)

Elements 258 / reported 264 · ignored:a11y-hidden 6 · grid-edge 199→8 · unknown-background 122 [#rail-sessions, #rail-files] · violations **53** · hit-target 17, grid-edge 8, clipping 18, grid 6, spacing 3, type-count 1. capture ok, parsed 264/264

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript-bottom (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| transcript-bottom (dark) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## home (dark)

Elements 108 / reported 114 · ignored:a11y-hidden 6 · grid-edge 71→4 · unknown-background 44 [#rail-sessions, #rail-files] · violations **29** · hit-target 10, grid-edge 4, grid 5, clipping 6, spacing 2, type-ladder 1, type-count 1. capture ok, parsed 114/114

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| home (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| home (dark) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## settings (dark)

Elements 500 / reported 507 · ignored:a11y-hidden 7 · grid-edge 362→4 · unknown-background 177 [#rail-sessions, #rail-files] · violations **124** · hit-target 22, grid-edge 4, grid 5, clipping 6, overflow 8, spacing 18, type-ladder 60, type-count 1. capture ok, parsed 507/507

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| settings (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| settings (dark) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## palette (dark)

Elements 195 / reported 201 · ignored:a11y-hidden 6 · grid-edge 153→4 · unknown-background 45 [#rail-sessions, #rail-files] · violations **101** · hit-target 10, grid-edge 4, grid 10, clipping 73, spacing 2, type-ladder 1, type-count 1. capture ok, parsed 201/201

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| palette (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| palette (dark) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## model picker (dark)

Elements 120 / reported 126 · ignored:a11y-hidden 6 · grid-edge 82→4 · unknown-background 51 [#rail-sessions, #rail-files] · violations **39** · hit-target 12, grid-edge 4, grid 8, clipping 6, spacing 3, type-ladder 5, type-count 1. capture ok, parsed 126/126

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| model picker (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| model picker (dark) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## review (dark)

Elements 117 / reported 123 · ignored:a11y-hidden 6 · grid-edge 77→4 · unknown-background 48 [#rail-sessions, #rail-files] · violations **32** · hit-target 11, grid-edge 4, grid 5, clipping 7, spacing 2, type-ladder 2, type-count 1. capture ok, parsed 123/123

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| review (dark) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## terminal (dark)

Elements 114 / reported 120 · ignored:a11y-hidden 6 · grid-edge 73→4 · unknown-background 47 [#rail-sessions, #rail-files] · violations **32** · hit-target 11, grid-edge 4, grid 5, clipping 6, spacing 3, type-ladder 2, type-count 1. capture ok, parsed 120/120

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| terminal (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| terminal (dark) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## preview (dark)

Elements 0 / no count line · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (dark)

Elements 228 / reported 234 · ignored:a11y-hidden 6 · grid-edge 174→4 · unknown-background 112 [#rail-sessions, #rail-files] · violations **44** · hit-target 10, grid-edge 4, grid 13, clipping 6, spacing 9, type-ladder 1, type-count 1. capture ok, parsed 234/234

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| shortcuts (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| shortcuts (dark) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## transcript (light)

Elements 258 / reported 264 · ignored:a11y-hidden 6 · grid-edge 199→8 · unknown-background 122 [#rail-sessions, #rail-files] · violations **54** · harness 1, hit-target 17, grid-edge 8, clipping 18, grid 6, spacing 3, type-count 1. capture missing, parsed 264/264

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript (light) | <probe> | harness | no capture frame | window.capture png |
| transcript (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## transcript-bottom (light)

Elements 91 / no count line · ignored:a11y-hidden 5 · grid-edge 71→8 · unknown-background 48 [#rail-sessions, #rail-files] · violations **35** · harness 1, hit-target 12, grid-edge 8, clipping 9, grid 3, spacing 1, type-count 1. capture ok, parsed 96/—

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript-bottom (light) | <probe> | harness | no geometry dump line | geometry dump <n> elements |
| transcript-bottom (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## home (light)

Elements 108 / reported 114 · ignored:a11y-hidden 6 · grid-edge 71→4 · unknown-background 44 [#rail-sessions, #rail-files] · violations **29** · hit-target 10, grid-edge 4, grid 5, clipping 6, spacing 2, type-ladder 1, type-count 1. capture ok, parsed 114/114

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| home (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| home (light) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## settings (light)

Elements 500 / reported 507 · ignored:a11y-hidden 7 · grid-edge 362→4 · unknown-background 177 [#rail-sessions, #rail-files] · violations **124** · hit-target 22, grid-edge 4, grid 5, clipping 6, overflow 8, spacing 18, type-ladder 60, type-count 1. capture ok, parsed 507/507

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| settings (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| settings (light) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## palette (light)

Elements 195 / reported 201 · ignored:a11y-hidden 6 · grid-edge 153→4 · unknown-background 45 [#rail-sessions, #rail-files] · violations **101** · hit-target 10, grid-edge 4, grid 10, clipping 73, spacing 2, type-ladder 1, type-count 1. capture ok, parsed 201/201

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| palette (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| palette (light) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## model picker (light)

Elements 120 / reported 126 · ignored:a11y-hidden 6 · grid-edge 82→4 · unknown-background 51 [#rail-sessions, #rail-files] · violations **39** · hit-target 12, grid-edge 4, grid 8, clipping 6, spacing 3, type-ladder 5, type-count 1. capture ok, parsed 126/126

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| model picker (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| model picker (light) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## review (light)

Elements 117 / reported 123 · ignored:a11y-hidden 6 · grid-edge 77→4 · unknown-background 48 [#rail-sessions, #rail-files] · violations **32** · hit-target 11, grid-edge 4, grid 5, clipping 7, spacing 2, type-ladder 2, type-count 1. capture ok, parsed 123/123

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| review (light) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## terminal (light)

Elements 114 / reported 120 · ignored:a11y-hidden 6 · grid-edge 73→4 · unknown-background 47 [#rail-sessions, #rail-files] · violations **32** · hit-target 11, grid-edge 4, grid 5, clipping 6, spacing 3, type-ladder 2, type-count 1. capture ok, parsed 120/120

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| terminal (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| terminal (light) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## preview (light)

Elements 0 / no count line · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (light)

Elements 228 / reported 234 · ignored:a11y-hidden 6 · grid-edge 174→4 · unknown-background 112 [#rail-sessions, #rail-files] · violations **44** · hit-target 10, grid-edge 4, grid 13, clipping 6, spacing 9, type-ladder 1, type-count 1. capture ok, parsed 234/234

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| shortcuts (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |
| shortcuts (light) | #rail-files | hit-target | 39.50x20 | >= 28x28 |

## <probe> (-)

Elements 0 / no count line · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · violations **1** · harness 1. process baseline and focus gates

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| <probe> (-) | <probe> | harness | focus changed: ASN:0x0-0x1001: -> ASN:0x0-0x91091: | clean processes and unchanged focus |

