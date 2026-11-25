# Geometry baseline

Commit `38a04f6` · `PERCH_GEOMETRY=1` seam · `scripts/geometry-audit.ts` · 21 surfaces · **35 violations** · ignored:a11y-hidden **128** · unknown-background **1576** · scroll-overflow **1066** · computed-offset **4** (both not scored). Lower is better.
Flags: none (full baseline). A partial flag set is a scratch run, never the committed baseline.

Method: offscreen boot via `crust.probe.config.ts` (`activation: "none"`, `window.capture`, unchanged focus, process baseline gate scoped to this run's paths); page walks its own DOM and logs one JSON line per element, then `geometry dump <n>`.
Exclusion `ignored:a11y-hidden`: a <=1px box in both axes, a `clip`/`clip-path` mask, or `sr-only`/`visually-hidden` is the standard a11y hiding idiom. It renders no visual geometry, so its offscreen box and -1px margin cannot break grid, spacing, hit-target, overflow, clipping, contrast or type rules. Counted separately, never as a violation or a measured element.
Grid exceptions (named, never implicit): 1px --p-hairline (hairline border); 2px --p-accent-rule (accent rule stroke); 3px --p-optical-pad-3 (13px text baseline optical pad); 5px --p-optical-pad-5 (13px text baseline optical pad); 6px --p-optical-pad-6 (13px text baseline optical pad); 10px --p-optical-pad-10 (13px text baseline optical pad). 1px is the hairline token, 2px the accent rule; 3/5/6/10px are the text-row optical pads in home.css, settings-pane.css, file-tree.css and transcript.css that keep 13px text on a 4px baseline. No other value passes the grid rule.
Calibration `grid-edge`: only block-container children of a content column, compared to that column's own content box at +/-0.5px. Inline text runs inside centred containers are not block containers; before/after counts are per surface.
Calibration `spacing`: only block/flex/grid/inline-flex/inline-grid boxes form groups; inline text runs and inline-block boxes are not layout rows. `margin` is scored only when a same-origin stylesheet declares a literal value; undeclared margins are skipped, and `auto`/percent/calc offsets go to `computed-offset` instead of the score.
Calibration `clipping`: children past a scroll container (`overflow: auto|scroll`) are expected and counted as `scroll-overflow`, outside the score; clipping is only an `overflow: hidden|clip` ancestor cutting content, or an element whose own scrollHeight exceeds clientHeight while hidden.
Calibration `hit-target`: visible interactive elements only; hidden/aria-hidden subtrees, tabindex=-1 and platform-disabled controls are not targets, while real sub-28px targets still fail. `contrast`: hidden subtrees skipped; a gradient/backdrop-filter ancestor yields `unknown-background` (listed) instead of a pass or fail.
Prose is an element owning 40+ characters; contrast composites text colour over the nearest opaque ancestor. Counts are complete; tables show up to two examples per surface.

## transcript (dark)

Elements 220 / reported 227 · ignored:a11y-hidden 7 · grid-edge 182→0 · unknown-background 107 [#rail-sessions, #rail-files] · scroll-overflow 55 · computed-offset 1 · violations **3** · hit-target 1, spacing 2. capture ok, parsed 227/227

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript (dark) | span.tab-label "Transcript row tou" | hit-target | 152.69x13 | >= 28x28 |
| transcript (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## transcript-bottom (dark)

Elements 220 / reported 227 · ignored:a11y-hidden 7 · grid-edge 182→0 · unknown-background 107 [#rail-sessions, #rail-files] · scroll-overflow 21 · computed-offset 1 · violations **3** · hit-target 1, spacing 2. capture ok, parsed 227/227

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript-bottom (dark) | span.tab-label "Transcript row tou" | hit-target | 152.69x13 | >= 28x28 |
| transcript-bottom (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## home (dark)

Elements 104 / reported 111 · ignored:a11y-hidden 7 · grid-edge 46→0 · unknown-background 44 [#rail-sessions, #rail-files] · scroll-overflow 0 · computed-offset 0 · violations **1** · spacing 1. capture ok, parsed 111/111

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| home (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## settings (dark)

Elements 507 / reported 515 · ignored:a11y-hidden 8 · grid-edge 450→0 · unknown-background 192 [#rail-sessions, #rail-files] · scroll-overflow 343 · computed-offset 0 · violations **5** · spacing 5. capture ok, parsed 515/515

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| settings (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |
| settings (dark) | div.provider-accounts | spacing | gaps 12, 12, 60, 12, 12, 112 | space tokens [0, 4, 8, 12, 16, 20, 24, 32] |

## palette (dark)

Elements 191 / reported 198 · ignored:a11y-hidden 7 · grid-edge 128→0 · unknown-background 70 [#rail-sessions, #rail-files] · scroll-overflow 37 · computed-offset 0 · violations **1** · spacing 1. capture ok, parsed 198/198

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| palette (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## model picker (dark)

Elements 120 / reported 127 · ignored:a11y-hidden 7 · grid-edge 62→0 · unknown-background 52 [#rail-sessions, #rail-files] · scroll-overflow 0 · computed-offset 0 · violations **1** · spacing 1. capture ok, parsed 127/127

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| model picker (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## review (dark)

Elements 114 / reported 121 · ignored:a11y-hidden 7 · grid-edge 50→0 · unknown-background 49 [#rail-sessions, #rail-files] · scroll-overflow 10 · computed-offset 0 · violations **1** · spacing 1. capture ok, parsed 121/121

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## terminal (dark)

Elements 114 / reported 121 · ignored:a11y-hidden 7 · grid-edge 52→0 · unknown-background 47 [#rail-sessions, #rail-files] · scroll-overflow 0 · computed-offset 0 · violations **1** · spacing 1. capture ok, parsed 121/121

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| terminal (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## preview (dark)

Elements 0 / no count line · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (dark)

Elements 224 / reported 231 · ignored:a11y-hidden 7 · grid-edge 150→0 · unknown-background 120 [#rail-sessions, #rail-files] · scroll-overflow 67 · computed-offset 0 · violations **1** · spacing 1. capture ok, parsed 231/231

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| shortcuts (dark) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## transcript (light)

Elements 220 / reported 227 · ignored:a11y-hidden 7 · grid-edge 182→0 · unknown-background 107 [#rail-sessions, #rail-files] · scroll-overflow 55 · computed-offset 1 · violations **3** · hit-target 1, spacing 2. capture ok, parsed 227/227

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript (light) | span.tab-label "Transcript row tou" | hit-target | 152.69x13 | >= 28x28 |
| transcript (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## transcript-bottom (light)

Elements 220 / reported 227 · ignored:a11y-hidden 7 · grid-edge 182→0 · unknown-background 107 [#rail-sessions, #rail-files] · scroll-overflow 21 · computed-offset 1 · violations **3** · hit-target 1, spacing 2. capture ok, parsed 227/227

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| transcript-bottom (light) | span.tab-label "Transcript row tou" | hit-target | 152.69x13 | >= 28x28 |
| transcript-bottom (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## home (light)

Elements 104 / reported 111 · ignored:a11y-hidden 7 · grid-edge 46→0 · unknown-background 44 [#rail-sessions, #rail-files] · scroll-overflow 0 · computed-offset 0 · violations **1** · spacing 1. capture ok, parsed 111/111

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| home (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## settings (light)

Elements 507 / reported 515 · ignored:a11y-hidden 8 · grid-edge 450→0 · unknown-background 192 [#rail-sessions, #rail-files] · scroll-overflow 343 · computed-offset 0 · violations **5** · spacing 5. capture ok, parsed 515/515

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| settings (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |
| settings (light) | div.provider-accounts | spacing | gaps 12, 12, 60, 12, 12, 112 | space tokens [0, 4, 8, 12, 16, 20, 24, 32] |

## palette (light)

Elements 191 / reported 198 · ignored:a11y-hidden 7 · grid-edge 128→0 · unknown-background 70 [#rail-sessions, #rail-files] · scroll-overflow 37 · computed-offset 0 · violations **1** · spacing 1. capture ok, parsed 198/198

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| palette (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## model picker (light)

Elements 120 / reported 127 · ignored:a11y-hidden 7 · grid-edge 62→0 · unknown-background 52 [#rail-sessions, #rail-files] · scroll-overflow 0 · computed-offset 0 · violations **1** · spacing 1. capture ok, parsed 127/127

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| model picker (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## review (light)

Elements 114 / reported 121 · ignored:a11y-hidden 7 · grid-edge 50→0 · unknown-background 49 [#rail-sessions, #rail-files] · scroll-overflow 10 · computed-offset 0 · violations **1** · spacing 1. capture ok, parsed 121/121

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| review (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## terminal (light)

Elements 114 / reported 121 · ignored:a11y-hidden 7 · grid-edge 52→0 · unknown-background 47 [#rail-sessions, #rail-files] · scroll-overflow 0 · computed-offset 0 · violations **1** · spacing 1. capture ok, parsed 121/121

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| terminal (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## preview (light)

Elements 0 / no count line · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

No violations.

## shortcuts (light)

Elements 224 / reported 231 · ignored:a11y-hidden 7 · grid-edge 150→0 · unknown-background 120 [#rail-sessions, #rail-files] · scroll-overflow 67 · computed-offset 0 · violations **1** · spacing 1. capture ok, parsed 231/231

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| shortcuts (light) | div.sidebar-tools | spacing | gaps 0, 8, 8 | one repeated gap in the group |

## <probe> (-)

Elements 0 / no count line · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · violations **1** · harness 1. process baseline and focus gates

| surface | element | rule | measured | expected |
| --- | --- | --- | --- | --- |
| <probe> (-) | <probe> | harness | focus changed: ASN:0x0-0x1b8ab89: -> ASN:0x0-0x91091: | clean processes and unchanged focus |

