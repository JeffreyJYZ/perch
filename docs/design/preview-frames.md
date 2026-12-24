# Preview frames inventory

Expected frame names (from `scripts/capture-surfaces/surfaces.ts`, `out` × dark/light): **68**.
Frames the matrix actually writes: **64**. Four names are declared native and never captured:
`preview-dark-real.png`, `preview-light-real.png`, `preview-panel-dark-real.png`,
`preview-panel-light-real.png` (`nativePanel: preview`, `nativeCapture: preview`; `nativeRow` skips them).

PNGs in `docs/design/preview/` after cleanup: **94** = 65 expected-named + 29 referenced orphans.
Expected names absent from disk: **3** (`preview-dark-real.png`, `preview-light-real.png`,
`preview-panel-dark-real.png`).
Present but not written by the matrix: `preview-panel-light-real.png`, a whole-window frame from
before the surface moved to `nativeCapture: preview`. Its name is in the expected set, so it is kept
and flagged rather than deleted.

## Referenced orphans kept

| orphan | bytes | referenced by |
|---|---:|---|
| appearance-zoom-frame.png | 175371 | docs/briefs/wave122-harness-frames.md |
| desktop.png | 94095 | docs/briefs/wave15b-frame-fixes.md, docs/briefs/wave23-polish.md, docs/design/preview/README.md, docs/design/ui-audit.md |
| digest-real.png | 136330 | docs/briefs/wave88-overlay-polish.md |
| home-real.png | 250709 | docs/briefs/wave73-home-empty.md |
| model-picker-real.png | 247143 | docs/briefs/wave77-picker-pending.md, docs/briefs/wave93u-palette.md |
| narrow.png | 64624 | docs/briefs/wave23-polish.md, docs/design/preview/README.md, docs/design/ui-audit.md |
| notes-real.png | 109420 | docs/briefs/wave88-overlay-polish.md |
| palette-frame.png | 131103 | docs/briefs/wave122-harness-frames.md, docs/design/claims-audit.md |
| palette-real.png | 324823 | docs/briefs/wave93u-palette.md |
| pick-result-real.png | 151381 | docs/briefs/wave91-nonrepo.md |
| real-browser.png | 136980 | docs/briefs/wave51-surface-fixes.md |
| real-conversation.png | 160396 | docs/briefs/wave71-conversation-surface.md, docs/briefs/wave74-replay-and-cwd.md, docs/briefs/wave78-live-activity.md, public/ui/wave71-density.test.js |
| real-dark.png | 120309 | docs/briefs/wave49-frame-fixes.md |
| real-light.png | 122194 | docs/briefs/wave49-frame-fixes.md |
| real-settings.png | 183109 | docs/briefs/wave39-settings-connect.md, docs/briefs/wave49-frame-fixes.md |
| real-terminal.png | 137462 | docs/briefs/wave51-surface-fixes.md |
| review-real.png | 255742 | docs/briefs/wave81-tabs-review.md |
| session-details-harness.png | 56448 | docs/briefs/wave68-keychain-details.md |
| settings-about.png | 196064 | docs/briefs/wave65-section-fixes.md |
| settings-appearance.png | 184536 | docs/briefs/wave65-section-fixes.md |
| settings-extensions.png | 235061 | docs/briefs/wave65-section-fixes.md |
| settings-page-harness.png | 28382 | docs/briefs/wave68-keychain-details.md, docs/briefs/wave69-parity-and-capture.md |
| settings-provider-frame.png | 139090 | docs/briefs/wave122-harness-frames.md |
| settings-real.png | 216115 | docs/briefs/wave75-settings-index.md, docs/briefs/wave93t-settings.md, docs/design/ui-audit.md |
| shortcuts-real.png | 288735 | docs/briefs/wave88-overlay-polish.md |
| snippets-real.png | 151392 | docs/briefs/wave88-overlay-polish.md |
| tabs-real.png | 169573 | docs/briefs/wave81-tabs-review.md |
| transcript-harness.png | 61243 | docs/briefs/wave66-collapsed-dock.md, docs/briefs/wave69-parity-and-capture.md |
| transcript-real.png | 399737 | docs/briefs/wave93l-layout.md, docs/briefs/wave93m-rows.md, docs/briefs/wave93p-scroll-send.md, docs/briefs/wave93q-fixture.md, docs/briefs/wave93x-composer.md, docs/briefs/wave93y-todo.md, docs/design/parity-after-rebuild.md |

## Verdicts

| orphan | bytes | verdict |
|---|---:|---|
| quick-open-real.png | 146233 | deleted: single-theme pre-pair frame, no writer, no reference |
| real-dev-window.png | 2161273 | deleted: dev-window dump, no writer, no reference |
| session-search-real.png | 136249 | deleted: pre-rename surface, no writer, no reference |
| settings-early.png | 143459 | deleted: superseded pre-pair frame, no writer, no reference |
| terminal-real.png | 287403 | deleted: single-theme frame, no writer, no reference |
| transcript-harness-bottom.png | 56777 | deleted: superseded by `transcript-transcript-bottom`, no writer, no reference |
| transcript-transcript-bottom-real.png | 405102 | deleted: old out name for a surface now called `transcript-transcript-bottom`, no writer, no reference |

Deleted 7. Kept 29 referenced orphans. Nothing was deleted for age alone.

## The dock chrome frame is captured mid-load, by design

`browser-dock-chrome-*-real.png` always reads `Loading <host>…` over an empty panel, and that is the harness, not the pane: an offscreen, non-activating webview is throttled, so the page never finishes and the frame records the loading state honestly. The page itself is covered by `browser-dock-*-real.png`, captured through the browser rather than the pane. The failure path, where the pane gives up after 30 s and paints its error with `Retry`, is proven by unit tests and has no frame: two attempts to capture it produced the loading state instead, because the pane's status element carries the reason text while the painted status still says Loading, so a surface named for that state showed the wrong one and was removed rather than trusted.

## The review close glyph and the 78-pixel box

A reported pair of `review-dark-real.png` captures differed by exactly 78 pixels in raw `(2246,257)-(2256,268)`, CSS `(1123,128.5)-(1128,134)`. That box is the `×` text inside `button.rp-close` in `#review-pane .rp-head`, whose rect is CSS `(1112,116.5)-(1140,144.5)`. It is not a timestamp, a random id, a scroll state or a hover state. The glyph is painted with the review pane, after the async `diff` answer draws its file row. A probe capture taken before that draw has the pane background where the glyph belongs: an early probe at 400 to 1150 ms reproduced the same 78-pixel difference with exactly that bounding box, while probes at 1200, 1500, 2000 and 2500 ms all drew the glyph. The variation was a paint race in the capture seam, not a product animation, and no frame is accepted as an animated exception.

The review surface now declares `ready: "#review-pane .rp-file"` (`scripts/capture-surfaces/surfaces.ts`). The probe waits for that selector and one paint turn before `window.capture`, so the frame cannot be taken before the pane's first draw. Two consecutive runner captures after the gate match byte for byte (sha256 `2085f67cfc5ba415c48ca5b159d78063e3b48a604eb62987ae4d8491e39e506e` for dark, `109d074b775a398c3addcee38945bc9acb24374a2ccd003087815aa17c2ee7e7` for light).
