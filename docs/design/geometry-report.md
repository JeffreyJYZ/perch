# Geometry baseline

Commit `6efcdea` · `PERCH_GEOMETRY=1` seam · `scripts/geometry-audit.ts` · 20 surfaces · **5578 violations**. Lower is better.

Method: offscreen boot via `crust.probe.config.ts` (`activation: "none"`, `window.capture`, unchanged focus, process baseline gate scoped to this run's paths); page walks its own DOM and logs one JSON line per element, then `geometry dump <n>`.
Proxies: grid-edge against a 4px viewport column; prose is an element owning 40+ characters; contrast composites text colour over nearest opaque ancestor. Counts are complete; tables show up to two examples per surface.

## transcript (dark)

Elements 264 / reported 264 · violations **306** · grid-edge 199, hit-target 21, grid 66, overflow 2, clipping 5, spacing 5, contrast 7, type-count 1. capture ok, parsed 264/264

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| transcript (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## transcript-bottom (dark)

Elements 264 / reported 264 · violations **305** · grid-edge 199, hit-target 21, grid 66, overflow 2, clipping 4, spacing 5, contrast 7, type-count 1. capture ok, parsed 264/264

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript-bottom (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| transcript-bottom (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## home (dark)

Elements 114 / reported 114 · violations **146** · grid-edge 71, hit-target 15, grid 52, overflow 2, spacing 3, type-ladder 1, contrast 1, type-count 1. capture ok, parsed 114/114

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| home (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| home (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## settings (dark)

Elements 507 / reported 507 · violations **908** · grid-edge 362, hit-target 28, grid 323, overflow 12, clipping 1, spacing 19, type-ladder 60, contrast 102, type-count 1. capture ok, parsed 507/507

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| settings (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| settings (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## palette (dark)

Elements 201 / reported 201 · violations **318** · grid-edge 153, hit-target 15, grid 133, overflow 2, clipping 9, spacing 3, type-ladder 1, contrast 1, type-count 1. capture ok, parsed 201/201

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| palette (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| palette (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## model picker (dark)

Elements 126 / reported 126 · violations **182** · grid-edge 82, hit-target 19, grid 67, overflow 2, spacing 4, type-ladder 5, contrast 2, type-count 1. capture ok, parsed 126/126

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| model picker (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| model picker (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## review (dark)

Elements 123 / reported 123 · violations **163** · grid-edge 77, hit-target 16, grid 58, overflow 2, clipping 1, spacing 3, type-ladder 2, contrast 3, type-count 1. capture ok, parsed 123/123

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| review (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## terminal (dark)

Elements 120 / reported 120 · violations **161** · grid-edge 73, hit-target 16, grid 60, overflow 2, clipping 1, spacing 4, type-ladder 2, contrast 2, type-count 1. capture ok, parsed 120/120

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| terminal (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| terminal (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## preview (dark)

Elements 0 / no count line · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (dark)

Elements 234 / reported 234 · violations **346** · grid-edge 174, hit-target 15, grid 138, overflow 2, clipping 4, spacing 10, type-ladder 1, contrast 1, type-count 1. capture ok, parsed 234/234

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| shortcuts (dark) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| shortcuts (dark) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## transcript (light)

Elements 264 / reported 264 · violations **299** · grid-edge 199, hit-target 21, grid 66, overflow 2, clipping 5, spacing 5, type-count 1. capture ok, parsed 264/264

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| transcript (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## transcript-bottom (light)

Elements 264 / reported 264 · violations **298** · grid-edge 199, hit-target 21, grid 66, overflow 2, clipping 4, spacing 5, type-count 1. capture ok, parsed 264/264

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript-bottom (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| transcript-bottom (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## home (light)

Elements 114 / reported 114 · violations **145** · grid-edge 71, hit-target 15, grid 52, overflow 2, spacing 3, type-ladder 1, type-count 1. capture ok, parsed 114/114

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| home (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| home (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## settings (light)

Elements 507 / reported 507 · violations **806** · grid-edge 362, hit-target 28, grid 323, overflow 12, clipping 1, spacing 19, type-ladder 60, type-count 1. capture ok, parsed 507/507

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| settings (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| settings (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## palette (light)

Elements 201 / reported 201 · violations **317** · grid-edge 153, hit-target 15, grid 133, overflow 2, clipping 9, spacing 3, type-ladder 1, type-count 1. capture ok, parsed 201/201

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| palette (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| palette (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## model picker (light)

Elements 126 / reported 126 · violations **180** · grid-edge 82, hit-target 19, grid 67, overflow 2, spacing 4, type-ladder 5, type-count 1. capture ok, parsed 126/126

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| model picker (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| model picker (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## review (light)

Elements 123 / reported 123 · violations **160** · grid-edge 77, hit-target 16, grid 58, overflow 2, clipping 1, spacing 3, type-ladder 2, type-count 1. capture ok, parsed 123/123

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| review (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## terminal (light)

Elements 120 / reported 120 · violations **159** · grid-edge 73, hit-target 16, grid 60, overflow 2, clipping 1, spacing 4, type-ladder 2, type-count 1. capture ok, parsed 120/120

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| terminal (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| terminal (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

## preview (light)

Elements 0 / no count line · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (light)

Elements 234 / reported 234 · violations **379** · grid-edge 174, hit-target 15, grid 138, overflow 2, clipping 4, spacing 10, type-ladder 1, contrast 34, type-count 1. capture ok, parsed 234/234

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| shortcuts (light) | #rail-sessions | grid-edge | right 75.20px | content column 4px grid |
| shortcuts (light) | #rail-sessions | hit-target | 63.20x20 | >= 28x28 |

