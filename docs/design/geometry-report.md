# Geometry baseline

Commit `dddebd4` · `PERCH_GEOMETRY=1` seam · `scripts/geometry-audit.ts` · 20 surfaces · **5142 violations** · ignored:a11y-hidden **110**. Lower is better.

Method: offscreen boot via `crust.probe.config.ts` (`activation: "none"`, `window.capture`, unchanged focus, process baseline gate scoped to this run's paths); page walks its own DOM and logs one JSON line per element, then `geometry dump <n>`.
Exclusion `ignored:a11y-hidden`: a <=1px box in both axes, a `clip`/`clip-path` mask, or `sr-only`/`visually-hidden` is the standard a11y hiding idiom. It renders no visual geometry, so its offscreen box and -1px margin cannot break grid, spacing, hit-target, overflow, clipping, contrast or type rules. Counted separately, never as a violation or a measured element.
Proxies: grid-edge against a 4px viewport column; prose is an element owning 40+ characters; contrast composites text colour over nearest opaque ancestor. Counts are complete; tables show up to two examples per surface.

## transcript (dark)

Elements 258 / reported 264 · ignored:a11y-hidden 6 · violations **299** · grid-edge 199, hit-target 18, grid 42, clipping 18, spacing 3, contrast 18, type-count 1. capture ok, parsed 264/264

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| transcript (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## transcript-bottom (dark)

Elements 258 / reported 264 · ignored:a11y-hidden 6 · violations **299** · grid-edge 199, hit-target 18, grid 42, clipping 18, spacing 3, contrast 18, type-count 1. capture ok, parsed 264/264

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript-bottom (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| transcript-bottom (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## home (dark)

Elements 108 / reported 114 · ignored:a11y-hidden 6 · violations **141** · grid-edge 71, hit-target 12, grid 28, clipping 6, spacing 2, contrast 20, type-ladder 1, type-count 1. capture ok, parsed 114/114

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| home (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| home (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## settings (dark)

Elements 402 / no count line · ignored:a11y-hidden 7 · violations **663** · harness 1, grid-edge 257, hit-target 25, grid 235, clipping 6, overflow 8, spacing 14, contrast 69, type-ladder 47, type-count 1. capture ok, parsed 409/—

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| settings (dark) | <probe> | harness | no geometry dump line | geometry dump <n> elements |
| settings (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |

## palette (dark)

Elements 195 / reported 201 · ignored:a11y-hidden 6 · violations **371** · grid-edge 153, hit-target 12, grid 109, clipping 73, spacing 2, contrast 20, type-ladder 1, type-count 1. capture ok, parsed 201/201

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| palette (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| palette (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## model picker (dark)

Elements 120 / reported 126 · ignored:a11y-hidden 6 · violations **176** · grid-edge 82, hit-target 16, grid 43, clipping 6, spacing 3, contrast 20, type-ladder 5, type-count 1. capture ok, parsed 126/126

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| model picker (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| model picker (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## review (dark)

Elements 117 / reported 123 · ignored:a11y-hidden 6 · violations **160** · grid-edge 77, hit-target 13, grid 34, clipping 7, spacing 2, contrast 24, type-ladder 2, type-count 1. capture ok, parsed 123/123

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| review (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## terminal (dark)

Elements 114 / reported 120 · ignored:a11y-hidden 6 · violations **155** · grid-edge 73, hit-target 13, grid 36, clipping 6, spacing 3, contrast 21, type-ladder 2, type-count 1. capture ok, parsed 120/120

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| terminal (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| terminal (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## preview (dark)

Elements 0 / no count line · ignored:a11y-hidden 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (dark)

Elements 228 / reported 234 · ignored:a11y-hidden 6 · violations **337** · grid-edge 174, hit-target 12, grid 114, clipping 6, spacing 9, contrast 20, type-ladder 1, type-count 1. capture ok, parsed 234/234

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| shortcuts (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| shortcuts (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## transcript (light)

Elements 258 / reported 264 · ignored:a11y-hidden 6 · violations **297** · grid-edge 199, hit-target 18, grid 42, clipping 18, spacing 3, contrast 16, type-count 1. capture ok, parsed 264/264

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| transcript (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## transcript-bottom (light)

Elements 258 / reported 264 · ignored:a11y-hidden 6 · violations **297** · grid-edge 199, hit-target 18, grid 42, clipping 18, spacing 3, contrast 16, type-count 1. capture ok, parsed 264/264

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript-bottom (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| transcript-bottom (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## home (light)

Elements 108 / reported 114 · ignored:a11y-hidden 6 · violations **141** · grid-edge 71, hit-target 12, grid 28, clipping 6, spacing 2, contrast 20, type-ladder 1, type-count 1. capture ok, parsed 114/114

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| home (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| home (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## settings (light)

Elements 399 / no count line · ignored:a11y-hidden 7 · violations **609** · harness 1, grid-edge 255, hit-target 25, grid 231, clipping 6, overflow 8, spacing 14, contrast 22, type-ladder 46, type-count 1. capture ok, parsed 406/—

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| settings (light) | <probe> | harness | no geometry dump line | geometry dump <n> elements |
| settings (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |

## palette (light)

Elements 195 / reported 201 · ignored:a11y-hidden 6 · violations **371** · grid-edge 153, hit-target 12, grid 109, clipping 73, spacing 2, contrast 20, type-ladder 1, type-count 1. capture ok, parsed 201/201

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| palette (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| palette (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## model picker (light)

Elements 120 / reported 126 · ignored:a11y-hidden 6 · violations **176** · grid-edge 82, hit-target 16, grid 43, clipping 6, spacing 3, contrast 20, type-ladder 5, type-count 1. capture ok, parsed 126/126

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| model picker (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| model picker (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## review (light)

Elements 117 / reported 123 · ignored:a11y-hidden 6 · violations **159** · grid-edge 77, hit-target 13, grid 34, clipping 7, spacing 2, contrast 23, type-ladder 2, type-count 1. capture ok, parsed 123/123

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| review (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## terminal (light)

Elements 114 / reported 120 · ignored:a11y-hidden 6 · violations **154** · grid-edge 73, hit-target 13, grid 36, clipping 6, spacing 3, contrast 20, type-ladder 2, type-count 1. capture ok, parsed 120/120

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| terminal (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| terminal (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## preview (light)

Elements 0 / no count line · ignored:a11y-hidden 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (light)

Elements 228 / reported 234 · ignored:a11y-hidden 6 · violations **337** · grid-edge 174, hit-target 12, grid 114, clipping 6, spacing 9, contrast 20, type-ladder 1, type-count 1. capture ok, parsed 234/234

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| shortcuts (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| shortcuts (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

