# Geometry baseline

Commit `910da48` · `PERCH_GEOMETRY=1` seam · `scripts/geometry-audit.ts` · 20 surfaces · **74 violations** · ignored:a11y-hidden **128** · unknown-background **1614** · scroll-overflow **1066** (not scored). Lower is better.
Flags: none (full baseline). A partial flag set is a scratch run, never the committed baseline.

Method: offscreen boot via `crust.probe.config.ts` (`activation: "none"`, `window.capture`, unchanged focus, process baseline gate scoped to this run's paths); page walks its own DOM and logs one JSON line per element, then `geometry dump <n>`.
Exclusion `ignored:a11y-hidden`: a <=1px box in both axes, a `clip`/`clip-path` mask, or `sr-only`/`visually-hidden` is the standard a11y hiding idiom. It renders no visual geometry, so its offscreen box and -1px margin cannot break grid, spacing, hit-target, overflow, clipping, contrast or type rules. Counted separately, never as a violation or a measured element.
Grid exceptions (named, never implicit): 1px --p-hairline (hairline border); 2px --p-accent-rule (accent rule stroke); 3px --p-optical-pad-3 (13px text baseline optical pad); 5px --p-optical-pad-5 (13px text baseline optical pad); 6px --p-optical-pad-6 (13px text baseline optical pad); 10px --p-optical-pad-10 (13px text baseline optical pad). 1px is the hairline token, 2px the accent rule; 3/5/6/10px are the text-row optical pads in home.css, settings-pane.css, file-tree.css and transcript.css that keep 13px text on a 4px baseline. No other value passes the grid rule.
Calibration `grid-edge`: only block-container children of a content column, compared to that column's own content box at +/-0.5px. Inline text runs inside centred containers are not block containers; before/after counts are per surface.
Calibration `clipping`: children past a scroll container (`overflow: auto|scroll`) are expected and counted as `scroll-overflow`, outside the score; clipping is only an `overflow: hidden|clip` ancestor cutting content, or an element whose own scrollHeight exceeds clientHeight while hidden.
Calibration `hit-target`: visible interactive elements only; hidden/aria-hidden subtrees, tabindex=-1 and platform-disabled controls are not targets, while real sub-28px targets still fail. `contrast`: hidden subtrees skipped; a gradient/backdrop-filter ancestor yields `unknown-background` (listed) instead of a pass or fail.
Prose is an element owning 40+ characters; contrast composites text colour over the nearest opaque ancestor. Counts are complete; tables show up to two examples per surface.

## transcript (dark)

Elements 215 / reported 222 · ignored:a11y-hidden 7 · grid-edge 184→0 · unknown-background 109 [#rail-sessions, #rail-files] · scroll-overflow 55 · violations **15** · hit-target 4, grid 3, spacing 8. capture ok, parsed 222/222

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript (dark) | button.session-title "Transcript row tou" | hit-target | 207.17x20 | >= 28x28 |
| transcript (dark) | span.meter-host | grid | margin 7.19px | multiple of 4px or named exception |

## transcript-bottom (dark)

Elements 215 / reported 222 · ignored:a11y-hidden 7 · grid-edge 184→0 · unknown-background 109 [#rail-sessions, #rail-files] · scroll-overflow 21 · violations **15** · hit-target 4, grid 3, spacing 8. capture ok, parsed 222/222

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript-bottom (dark) | button.session-title "Transcript row tou" | hit-target | 207.17x20 | >= 28x28 |
| transcript-bottom (dark) | span.meter-host | grid | margin 7.19px | multiple of 4px or named exception |

## home (dark)

Elements 100 / reported 107 · ignored:a11y-hidden 7 · grid-edge 49→0 · unknown-background 46 [#rail-sessions, #rail-files] · scroll-overflow 0 · violations **1** · spacing 1. capture ok, parsed 107/107

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| home (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## settings (dark)

Elements 503 / reported 511 · ignored:a11y-hidden 8 · grid-edge 453→0 · unknown-background 194 [#rail-sessions, #rail-files] · scroll-overflow 343 · violations **1** · spacing 1. capture ok, parsed 511/511

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| settings (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## palette (dark)

Elements 187 / reported 194 · ignored:a11y-hidden 7 · grid-edge 131→0 · unknown-background 72 [#rail-sessions, #rail-files] · scroll-overflow 37 · violations **1** · spacing 1. capture ok, parsed 194/194

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| palette (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## model picker (dark)

Elements 116 / reported 123 · ignored:a11y-hidden 7 · grid-edge 65→0 · unknown-background 54 [#rail-sessions, #rail-files] · scroll-overflow 0 · violations **1** · spacing 1. capture ok, parsed 123/123

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| model picker (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## review (dark)

Elements 110 / reported 117 · ignored:a11y-hidden 7 · grid-edge 53→0 · unknown-background 51 [#rail-sessions, #rail-files] · scroll-overflow 10 · violations **1** · spacing 1. capture ok, parsed 117/117

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## terminal (dark)

Elements 111 / reported 118 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 50 [#rail-sessions, #rail-files] · scroll-overflow 0 · violations **1** · spacing 1. capture ok, parsed 118/118

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| terminal (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## preview (dark)

Elements 0 / no count line · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (dark)

Elements 220 / reported 227 · ignored:a11y-hidden 7 · grid-edge 153→0 · unknown-background 122 [#rail-sessions, #rail-files] · scroll-overflow 67 · violations **1** · spacing 1. capture ok, parsed 227/227

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| shortcuts (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## transcript (light)

Elements 215 / reported 222 · ignored:a11y-hidden 7 · grid-edge 184→0 · unknown-background 109 [#rail-sessions, #rail-files] · scroll-overflow 55 · violations **15** · hit-target 4, grid 3, spacing 8. capture ok, parsed 222/222

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript (light) | button.session-title "Transcript row tou" | hit-target | 207.17x20 | >= 28x28 |
| transcript (light) | span.meter-host | grid | margin 7.19px | multiple of 4px or named exception |

## transcript-bottom (light)

Elements 215 / reported 222 · ignored:a11y-hidden 7 · grid-edge 184→0 · unknown-background 109 [#rail-sessions, #rail-files] · scroll-overflow 21 · violations **15** · hit-target 4, grid 3, spacing 8. capture ok, parsed 222/222

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript-bottom (light) | button.session-title "Transcript row tou" | hit-target | 207.17x20 | >= 28x28 |
| transcript-bottom (light) | span.meter-host | grid | margin 7.19px | multiple of 4px or named exception |

## home (light)

Elements 100 / reported 107 · ignored:a11y-hidden 7 · grid-edge 49→0 · unknown-background 46 [#rail-sessions, #rail-files] · scroll-overflow 0 · violations **1** · spacing 1. capture ok, parsed 107/107

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| home (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## settings (light)

Elements 503 / reported 511 · ignored:a11y-hidden 8 · grid-edge 453→0 · unknown-background 194 [#rail-sessions, #rail-files] · scroll-overflow 343 · violations **1** · spacing 1. capture ok, parsed 511/511

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| settings (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## palette (light)

Elements 187 / reported 194 · ignored:a11y-hidden 7 · grid-edge 131→0 · unknown-background 72 [#rail-sessions, #rail-files] · scroll-overflow 37 · violations **1** · spacing 1. capture ok, parsed 194/194

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| palette (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## model picker (light)

Elements 116 / reported 123 · ignored:a11y-hidden 7 · grid-edge 65→0 · unknown-background 54 [#rail-sessions, #rail-files] · scroll-overflow 0 · violations **1** · spacing 1. capture ok, parsed 123/123

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| model picker (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## review (light)

Elements 110 / reported 117 · ignored:a11y-hidden 7 · grid-edge 53→0 · unknown-background 51 [#rail-sessions, #rail-files] · scroll-overflow 10 · violations **1** · spacing 1. capture ok, parsed 117/117

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## terminal (light)

Elements 111 / reported 118 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 50 [#rail-sessions, #rail-files] · scroll-overflow 0 · violations **1** · spacing 1. capture ok, parsed 118/118

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| terminal (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## preview (light)

Elements 0 / no count line · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (light)

Elements 220 / reported 227 · ignored:a11y-hidden 7 · grid-edge 153→0 · unknown-background 122 [#rail-sessions, #rail-files] · scroll-overflow 67 · violations **1** · spacing 1. capture ok, parsed 227/227

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| shortcuts (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

