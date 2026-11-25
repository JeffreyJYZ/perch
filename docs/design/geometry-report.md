# Geometry baseline

Commit `527f458` · `PERCH_GEOMETRY=1` seam · `scripts/geometry-audit.ts` · 21 surfaces · **288 violations** · ignored:a11y-hidden **127** · unknown-background **1542**. Lower is better.
Flags: none (full baseline). A partial flag set is a scratch run, never the committed baseline.

Method: offscreen boot via `crust.probe.config.ts` (`activation: "none"`, `window.capture`, unchanged focus, process baseline gate scoped to this run's paths); page walks its own DOM and logs one JSON line per element, then `geometry dump <n>`.
Exclusion `ignored:a11y-hidden`: a <=1px box in both axes, a `clip`/`clip-path` mask, or `sr-only`/`visually-hidden` is the standard a11y hiding idiom. It renders no visual geometry, so its offscreen box and -1px margin cannot break grid, spacing, hit-target, overflow, clipping, contrast or type rules. Counted separately, never as a violation or a measured element.
Grid exceptions (named, never implicit): 1px --p-hairline (hairline border); 2px --p-accent-rule (accent rule stroke); 3px --p-optical-pad-3 (13px text baseline optical pad); 5px --p-optical-pad-5 (13px text baseline optical pad); 6px --p-optical-pad-6 (13px text baseline optical pad); 10px --p-optical-pad-10 (13px text baseline optical pad). 1px is the hairline token, 2px the accent rule; 3/5/6/10px are the text-row optical pads in home.css, settings-pane.css, file-tree.css and transcript.css that keep 13px text on a 4px baseline. No other value passes the grid rule.
Calibration `grid-edge`: only block-container children of a content column, compared to that column's own content box at +/-0.5px. Inline text runs inside centred containers are not block containers; before/after counts are per surface.
Calibration `hit-target`: visible interactive elements only; hidden/aria-hidden subtrees, tabindex=-1 and platform-disabled controls are not targets, while real sub-28px targets still fail. `contrast`: hidden subtrees skipped; a gradient/backdrop-filter ancestor yields `unknown-background` (listed) instead of a pass or fail.
Prose is an element owning 40+ characters; contrast composites text colour over the nearest opaque ancestor. Counts are complete; tables show up to two examples per surface.

## transcript (dark)

Elements 255 / reported 262 · ignored:a11y-hidden 7 · grid-edge 192→7 · unknown-background 120 [#rail-sessions, #rail-files] · violations **29** · grid-edge 7, hit-target 7, grid 6, clipping 5, spacing 3, type-count 1. capture ok, parsed 262/262

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript (dark) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| transcript (dark) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## transcript-bottom (dark)

Elements 255 / reported 262 · ignored:a11y-hidden 7 · grid-edge 192→7 · unknown-background 120 [#rail-sessions, #rail-files] · violations **28** · grid-edge 7, hit-target 7, grid 6, clipping 4, spacing 3, type-count 1. capture ok, parsed 262/262

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript-bottom (dark) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| transcript-bottom (dark) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## home (dark)

Elements 100 / reported 107 · ignored:a11y-hidden 7 · grid-edge 50→4 · unknown-background 46 [#rail-sessions, #rail-files] · violations **10** · grid-edge 4, hit-target 3, grid 2, spacing 1. capture ok, parsed 107/107

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| home (dark) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| home (dark) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## settings (dark)

Elements 159 / no count line · ignored:a11y-hidden 7 · grid-edge 82→4 · unknown-background 78 [#rail-sessions, #rail-files] · violations **12** · harness 1, grid-edge 4, hit-target 3, grid 2, clipping 1, spacing 1. capture ok, parsed 166/—

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| settings (dark) | <probe> | harness | no geometry dump line | geometry dump <n> elements |
| settings (dark) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |

## palette (dark)

Elements 187 / reported 194 · ignored:a11y-hidden 7 · grid-edge 132→4 · unknown-background 72 [#rail-sessions, #rail-files] · violations **19** · grid-edge 4, hit-target 3, grid 2, clipping 9, spacing 1. capture ok, parsed 194/194

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| palette (dark) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| palette (dark) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## model picker (dark)

Elements 116 / reported 123 · ignored:a11y-hidden 7 · grid-edge 66→4 · unknown-background 54 [#rail-sessions, #rail-files] · violations **10** · grid-edge 4, hit-target 3, grid 2, spacing 1. capture ok, parsed 123/123

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| model picker (dark) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| model picker (dark) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## review (dark)

Elements 110 / reported 117 · ignored:a11y-hidden 7 · grid-edge 54→4 · unknown-background 51 [#rail-sessions, #rail-files] · violations **12** · grid-edge 4, hit-target 3, clipping 1, grid 2, spacing 1, type-count 1. capture ok, parsed 117/117

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (dark) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| review (dark) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## terminal (dark)

Elements 111 / reported 118 · ignored:a11y-hidden 7 · grid-edge 58→4 · unknown-background 50 [#rail-sessions, #rail-files] · violations **10** · grid-edge 4, hit-target 3, grid 2, spacing 1. capture ok, parsed 118/118

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| terminal (dark) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| terminal (dark) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## preview (dark)

Elements 0 / no count line · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (dark)

Elements 220 / reported 227 · ignored:a11y-hidden 7 · grid-edge 154→4 · unknown-background 122 [#rail-sessions, #rail-files] · violations **14** · grid-edge 4, hit-target 3, grid 2, clipping 4, spacing 1. capture ok, parsed 227/227

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| shortcuts (dark) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| shortcuts (dark) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## transcript (light)

Elements 255 / reported 262 · ignored:a11y-hidden 7 · grid-edge 192→7 · unknown-background 120 [#rail-sessions, #rail-files] · violations **29** · grid-edge 7, hit-target 7, grid 6, clipping 5, spacing 3, type-count 1. capture ok, parsed 262/262

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript (light) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| transcript (light) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## transcript-bottom (light)

Elements 255 / reported 262 · ignored:a11y-hidden 7 · grid-edge 192→7 · unknown-background 120 [#rail-sessions, #rail-files] · violations **28** · grid-edge 7, hit-target 7, grid 6, clipping 4, spacing 3, type-count 1. capture ok, parsed 262/262

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript-bottom (light) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| transcript-bottom (light) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## home (light)

Elements 100 / reported 107 · ignored:a11y-hidden 7 · grid-edge 50→4 · unknown-background 46 [#rail-sessions, #rail-files] · violations **10** · grid-edge 4, hit-target 3, grid 2, spacing 1. capture ok, parsed 107/107

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| home (light) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| home (light) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## settings (light)

Elements 503 / reported 511 · ignored:a11y-hidden 8 · grid-edge 454→4 · unknown-background 194 [#rail-sessions, #rail-files] · violations **11** · grid-edge 4, hit-target 3, grid 2, clipping 1, spacing 1. capture ok, parsed 511/511

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| settings (light) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| settings (light) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## palette (light)

Elements 187 / reported 194 · ignored:a11y-hidden 7 · grid-edge 132→4 · unknown-background 72 [#rail-sessions, #rail-files] · violations **19** · grid-edge 4, hit-target 3, grid 2, clipping 9, spacing 1. capture ok, parsed 194/194

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| palette (light) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| palette (light) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## model picker (light)

Elements 116 / reported 123 · ignored:a11y-hidden 7 · grid-edge 66→4 · unknown-background 54 [#rail-sessions, #rail-files] · violations **10** · grid-edge 4, hit-target 3, grid 2, spacing 1. capture ok, parsed 123/123

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| model picker (light) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| model picker (light) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## review (light)

Elements 110 / reported 117 · ignored:a11y-hidden 7 · grid-edge 54→4 · unknown-background 51 [#rail-sessions, #rail-files] · violations **12** · grid-edge 4, hit-target 3, clipping 1, grid 2, spacing 1, type-count 1. capture ok, parsed 117/117

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (light) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| review (light) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## terminal (light)

Elements 111 / reported 118 · ignored:a11y-hidden 7 · grid-edge 58→4 · unknown-background 50 [#rail-sessions, #rail-files] · violations **10** · grid-edge 4, hit-target 3, grid 2, spacing 1. capture ok, parsed 118/118

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| terminal (light) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| terminal (light) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## preview (light)

Elements 0 / no count line · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (light)

Elements 220 / reported 227 · ignored:a11y-hidden 7 · grid-edge 154→4 · unknown-background 122 [#rail-sessions, #rail-files] · violations **14** · grid-edge 4, hit-target 3, grid 2, clipping 4, spacing 1. capture ok, parsed 227/227

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| shortcuts (light) | input.session-filter | grid-edge | left 12px vs 0px | column edge +/-0.5px |
| shortcuts (light) | input.session-filter | grid-edge | right 251px vs 263px | column edge +/-0.5px |

## <probe> (-)

Elements 0 / no count line · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · violations **1** · harness 1. process baseline and focus gates

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| <probe> (-) | <probe> | harness | focus changed: ASN:0x0-0x3b7eb7b: -> ASN:0x0-0x91091: | clean processes and unchanged focus |

