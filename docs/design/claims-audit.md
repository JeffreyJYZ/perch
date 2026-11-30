# Pixel claims audit — frames at `b21a94d` (source fix `7073f48`); reconciled at `461967f`

Frames: 42 newest `-real.png` files in `docs/design/preview/` (21 surfaces × dark/light); re-shot 26 Nov 17:09–17:15 after `7073f48` (snippets outer shell padding removed, notes close glyph token restored), committed at `b21a94d`. No app launch, no capture, no focus change, no source edit. Method: read frames, then read HEAD source and run headless checks — `bun scripts/ui-metrics.ts` (its HEAD-line rewrite was restored) and `bun test` on 5 claim-bearing test files, **40 pass / 0 fail**.

Reconciliation pass since `7a673d8`: adds the hover/interaction class, updates geometry to the `461967f` baseline, records the bundle hang as a finding, and grounds the welcome step copy in a real mount plus the re-shot light frame. No new frame is shot here. The dark frame awaiting the rig copy fix is not used as evidence.

Verdicts:

- **framed** — visible in a current frame; a frame may still leave a quantity to measurement.
- **measured-only** — number, count or alias resolution computed headlessly; a frame cannot express the quantity.
- **unprovable** — needs the built bundle or OS; no webview frame or headless module reaches the surface.
- **finding** — evidence disproves a claim with a measured magnitude: a frame, a thread sample, or source analysis of the built bundle; not a scope limit.

`geometry-report.md` at `461967f` is metric evidence, not a frame: 44 surfaces, 0 violations, harness 0. Its `preview` row is `native-panel`; no frame is fabricated. The baseline follows two real regressions, both fixed: a runtime-written settings clearance of 211px off the 4px grid (`54cdc68`), and a branch chip hit target of 24.81px under the app's 28×28 floor because `—` is one glyph and `min-width: 0` overrode it (`15340a4`). Neither was fixed by widening a rule or adding a header exemption.

## 1. Claims

| # | Claim | What substantiates it | Verdict |
| --- | --- | --- | --- |
| 1 | Chip wrap | `transcript-dark/light-real.png`: `All Recent Unread` then `Pinned Archived`, no clipping. `ui-metrics`: 2 rows; rights 52.4, 123.1, 193.9, 74.8, 160.4; content edge 252.0; min gap 8.0px. | framed |
| 2 | Role-label contrast | Frames show `YOU` / `ASSISTANT`, not a ratio. `ui-metrics`: dark 5.33 / 4.78, light 6.70 / 6.54; all ≥ 4.5:1. | measured-only |
| 3 | Faint token lift | Frames show faint copy, not the resolved alias. `tokens-extra.css`: `--p-base-text-faint → --p-fg-3`; `tokens-ramp.test.js`: dark `#8592a3` 5.63 panel / 5.13 raised, light `#495463` 7.10 / 6.54. | measured-only |
| 4 | Project labels | `snippets-dark-real.png` rail `perch-crust · just now`; `transcript-dark-real.png` rail `perch-crust · 2d ago`; header `perch-crust`. Raw worktree-path leak gone. `ui-metrics` prints the same shape. | framed |
| 5 | Settings nav marking | `settings-dark-real.png` marks Provider; `appearance-dark-real.png` marks Appearance; `extensions-dark-real.png` marks Extensions; `about-dark-real.png` marks About. Old Timeline-on-Provider marking gone. | framed |
| 6 | Zoom value | `appearance-dark-real.png`: `PAGE ZOOM` label, `100%` beside `Reset`, no glued string. `ui-metrics`: value `100%`, root `100%`. | framed |
| 7 | Picker panel height | `model-picker-dark-real.png` shows the panel, not its height. `ui-metrics`: 171.0px = head 56 + rule 1 + copy 16 + gap 4 + hint 20 + inset 0 + action gap 12 + action 36 + body inset 24 + borders 2. | measured-only |
| 8 | Session row height | Frames show two-line rows with no clipping. `ui-metrics`: dark/light 48.0 row / 26.60 content / +19.40 headroom, 1px border, 13×1.2 + 11×1. | measured-only |
| 9 | Dialog head consistency | Head-only pixel measure on all 14 dialog frames (§2a): title inset 17, baseline 33.5 and close ink 6×7 in all seven; title ink top spans 23.5–25 (1.5px), driven by which letter carries the tallest mark, baselines identical. The snippets inset/baseline and notes close outliers are gone after `7073f48`. | framed |
| 10 | Browser dock flushness | `browser-dark-real.png`: dock meets composer, no black strip. `browser-pane.css`: margin 0, flex `1 1 auto`, `main:has(> .browser-pane) #banner { display: none }`. | framed |
| 11 | Terminal single surface | `terminal-dark-real.png` settles it visually: one outer outline (x 526–2305, y 1132–1335 device px), uniform `0b0f16` fill, exactly two full-width internal rules (y 1196–1197, y 1270–1271) splitting head / log / input. No nested box outline anywhere in the shell. The one-frame/one-log DOM invariant is not pixel-visible, but the claim as written is a single visible surface, and the frame proves that. | framed |
| 12 | Palette head gap | `palette-dark/light-real.png`: first `ACTIONS` head sits below the input rule. `overlay-palette.css`: `.pick-section { margin: var(--p-space-3) 0 0 }` = 12px, list top padding 0, no first-child override. | framed |
| 13 | Palette tail fade | `palette-dark/light-real.png` end at a clipped last row; dedicated `palette-frame.png` shows the bottom `Diff` row fading on an overflowing list. `overlay-palette.css`: `.pick-scrolls` mask fades the last 24px to 40%. | framed |
| 14 | Provider scroll clearance | `settings-dark-real.png`: Provider fully below the sticky head with accent bar. `settings-pane.css`: `.settings-root { scroll-padding-top: var(--p-head-height) }` = 40px; no `scroll-margin-top`, which would stack. | framed |
| 15 | Zoom row composition | `appearance-dark-real.png`: label left, value right before Reset. `settings-appearance.css`: row gap 12px, min-height 36px, value `margin-inline-start: auto`, action min-width 32px. | framed |
| 16 | Step copy | `a7af9f7`/`0f7d995` made the checklist read real state and gave each fact one home: header states configuration, checklist states each step's condition, notice carries the backend reason, button is the only Settings control. Real mount verified three states (no key / key without model / key and model); `155094f` light frame shows step 01 struck, step 02 condition, step 03 unstruck. Dark frame pending the rig copy fix, not used here. Measured in the mount, framed in light. | framed |
| 17 | Emitter — faint token | No frame resolves an alias or composites disabled opacity. `tokens-ramp.test.js` ratios as row 3; disabled controls keep `opacity: 0.4`. | measured-only |
| 18 | Emitter — success classifier | No frame shows a classification. `failure.test.ts`: row carrying `capture failed: stale line` evidence → 0 FAIL lines; row with `path: "—"` → 1 FAIL line. | measured-only |
| 19 | Picker error framing | `model-picker-dark-real.png`: head, filter, reasoning row, then `No API key` error inside the list body with `Open settings` and `Retry`; the picker still reads as a picker. | framed |
| 20 | Extensions card sizing | `extensions-dark-real.png` and light pair: card ends after Skills copy, no empty list box. `settings-wave107.css`: `.skills-list` zero padding/margin, `.skills-rows:empty { display: none }`. | framed |
| 21 | Transparent settings rows | `settings-dark-real.png`, `about-dark-real.png` and light pairs: hairline rows on the card surface, no filled pills. `settings-wave107.css`: row `background: var(--p-none)`, `border: 0`, bottom hairline only. | framed |
| 22 | Hover and interaction states | `hover-report.md` at `e2cd3d3`: `558 checked · 414 ok · 94 focus-only · 46 platform-painted · 4 not-interactive · 0 forbidden · 0 fill-in-card · 0 double-state · 0 genuine defects`, over 279 elements × 2 themes on 5 surfaces (default, files, models, settings, palette). Two real defects found and fixed en route: `Save settings` had no hover because an ID-selector rule in `settings-wave103.css` outranked the global one (`e2cd3d3` adds a border step), and the Appearance reorder arrows had no hover at all. Method limit: native selects and checkboxes are platform-painted; their hover never reaches computed style, so they are classed `platform-painted`, not measured. | measured-only |

## 2a. Dialog head re-verdict from pixels

All figures CSS px; device px = 2 × CSS. Every frame is 2880×1616 (`sips -g pixelWidth -g pixelHeight`). The seven dialogs' 14 frames are the dark/light `-real.png` pairs on disk, re-shot 26 Nov 17:09–17:15 after `7073f48`, committed at `b21a94d`. Every value below is a native pixel read on those PNGs — no app launch, capture, browser or CSS-derived number. Four head-only quantities: **title ink top** = topmost title pixel at 50% ink coverage to the panel's outer top border row; **title left ink** = leftmost title pixel to the panel's inner left border (contract 16 ±1); **title baseline** = modal bottom row of the title glyph columns to the same top border (descender columns cannot move the mode); **close ink** = 50%-coverage bounding box of the painted `×` glyph. The panel frame is the top border rod, read past the rounded corner; the light pair repeats every figure exactly, so one value is listed per dialog.

The previous table measured panel top → first content rule. That rule lands on a filter input, body copy or an action depending on the dialog, so its 61–153 spread measured body starts, not the head; it is withdrawn.

Old → new (CSS px; `7073f48` removed snippets' outer shell padding and restored notes' close glyph token):

| dialog | title ink top | title left ink | title baseline | close ink |
| --- | --- | --- | --- | --- |
| model-picker | 24.5 → 24.5 | 17 → 17 | 33.5 → 33.5 | 6×7 → 6×7 |
| palette | 24.5 → 24.5 | 17 → 17 | 33.5 → 33.5 | 6×7 → 6×7 |
| notes | 25 → 25 | 17 → 17 | 33.5 → 33.5 | 4.5×4.5 → 6×7 |
| snippets | 27.5 → 23.5 | 33 → 17 | 37.5 → 33.5 | 6×7 → 6×7 |
| quick-open | 23.5 → 23.5 | 17 → 17 | 33.5 → 33.5 | 6×7 → 6×7 |
| digest | 23.5 → 23.5 | 17 → 17 | 33.5 → 33.5 | 6×7 → 6×7 |
| pick | 23.5 → 23.5 | 17 → 17 | 33.5 → 33.5 | 6×7 → 6×7 |

Disagreement, measured after the re-shot:

- Title ink top: five dialogs at 23.5, model-picker and palette 24.5, notes 25 — a 1.5px spread. All baselines are 33.5, so this is which letter carries the tallest mark (`d`/`l` ascender vs `N`/`t`), text not placement. Inside the 2px allowance, so not a finding.
- Title left ink: 17 in all seven, inside 16 ±1. Snippets' 33 and its 43px close right inset are gone; removing the shell padding removed the extra 16px on both sides.
- Title baseline: 33.5 in all seven. Snippets' 37.5 is gone.
- Close ink: 6×7 (12×14 device) in all seven. Notes' 4.5×4.5 (9×9 device) is gone; the restored glyph token paints the shared `×` at the shared size.
- Verdict: inset, baseline and close box agree across all seven. Claim 9 becomes **framed**; no pixel finding remains.

## 2. What a frame would add to each measured-only claim

- 2: painted `YOU`/`ASSISTANT` colours sampled from the frame, so the ratio is computed from composited pixels instead of declared tokens.
- 3: faint copy on both panel and raised surfaces at known scale, giving painted colours and a visible lift; token substitution cannot show the composite.
- 7: painted panel top and bottom at known scale, giving rendered height; the 171.0px sum only adds declared box values.
- 8: painted row edges and title/sub baselines at known scale, revealing real font-metric clipping; 48.0/26.60/+19.40 come from arithmetic.
- 17: a disabled control composited over its real background, giving painted opacity and contrast; the emitter only knows the token and the 0.4 rule.
- 18: the classified failure line rendered in its real row, showing where the FAIL count appears; the test only asserts function output on synthetic rows.

## 3. Unprovable without launching the bundle

Only `dist/perch-crust-stable.app` can settle these. None is a defect; all are scope limits of the frame and headless lanes.

| Claim | Why only the bundle can settle it |
| --- | --- |
| Native preview panel | `geometry-report.md` reports `preview` as `native-panel`; `preview/README.md` says crust's `preview` plugin draws a native sibling view absent from the webview render. `preview-skin.js` is not mounted by the running app, so no webview frame exists to use. |
| Real WebKit browser surface bounds | Frames show the harness URL row and `Allowed origins:` string, not a loaded native WebKit surface. `parity-after-rebuild.md` marks browser surface bounds native-only: only control/wiring is proven; the real WKWebView exists only in the built app. |
| OS deep-link delivery | `public/ui/deeplink.js` has the page route, but OS delivery of the `perch` scheme is bundle-only; `src/bundle.ts` identifies `.app/Contents/MacOS/` as the built-bundle marker. Requires an OS-level open against the built app. |

## 4. Finding from the built bundle

`bundle-hang.md` (built from HEAD `8c1a5a5`, crust `0.2.23`) establishes a defect, not a scope limit. The three claims above stay unprovable: the failed launch is not evidence for any of them.

| Claim | Evidence | Verdict |
| --- | --- | --- |
| Bundle launch responsiveness | `dist/perch-crust-stable.app` shows "Application Not Responding". Main thread parked in `kevent64` in 799/815 samples while the bridge answered `ui.state ms:3`. Cause: `shim_any_window_painting` gates on the composited bit, so `50_app.c:151` returns `-1` before `nextEventMatchingMask:` and AppKit services zero events. Pump is not starved; the bridge answers prove the JS loop turns. Concrete defect with measured magnitude: unshippable until crust fixes that branch. | finding |

Counts: before this pass **15 framed / 6 measured-only / 3 unprovable / 0 finding** (24 claims). After **15 framed / 7 measured-only / 3 unprovable / 1 finding** (26 claims): +1 measured-only (22, hover and interaction states), +1 finding (§4 bundle hang); claim 16 evidence upgraded to real-mount three states plus the `155094f` light frame, verdict stays framed, dark frame pending rig copy fix; geometry note updated to 44 surfaces / 0 violations at `461967f` after the two fixed regressions; the three bundle-only claims stay unprovable with no fabricated evidence.
