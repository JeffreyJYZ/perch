# Pixel claims audit: 62 frames at `78b707d`; geometry `62647bc`; hover `4063ad4`

Frames: 62 committed `-real.png` in `docs/design/preview/` (31 surfaces × dark/light; the 32nd, `preview`, is native and has no frame), all re-shot at `78b707d` after the settings wave and hash-verified after landing: `scripts/capture-surfaces/luminance.equivalence.test.ts` prints `equivalence: 62/62 identical`. No app launch, no capture, no focus change, no source edit here. Method: read frames, read HEAD source, run headless checks: `bun scripts/ui-metrics.ts` and `bun test` (**2548 pass / 0 fail**).

Reconciled since `7a673d8`: the matrix grew from 22 surfaces to 32 (64 surface-theme rows, 62 frames); a frame now exists for every settings nav section; a separator rule exists and caught a real doubled rule; the hover pass is re-cited; and the settings wave's ten fixes are grounded in the `78b707d` frames. No new frame is shot here.

Verdicts:

- **framed**: visible in a current frame; a frame may still leave a quantity to measurement.
- **measured-only**: number, count or alias resolution computed headlessly; a frame cannot express the quantity.
- **unprovable**: needs the built bundle or OS; no webview frame or headless module reaches the surface.
- **finding**: evidence disproves a claim with a measured magnitude: a frame, a thread sample, or source analysis of the built bundle; not a scope limit.
- **fixed**: a finding this session closed, with the version, the source line and the launch or measurement that proved it; kept in the table so a regression is visible.

`geometry-report.md` at `62647bc` is metric evidence, not a frame: **64 surfaces, 0 violations, harness 0**. Its `preview` row is `native-panel`; no frame is fabricated. The baseline follows two real regressions, both fixed: a runtime-written settings clearance of 211px off the 4px grid (`54cdc68`), and a branch chip hit target of 24.81px under the app's 28×28 floor because `—` is one glyph and `min-width: 0` overrode it (`15340a4`). Neither was fixed by widening a rule or adding a header exemption.

Section coverage: `scripts/capture-surfaces/surfaces-sections.ts` adds one row per settings section the pane's own nav paints; `surfaces-sections.test.ts` re-mounts the real pane, so a section added there fails until it gains a row. Ten sections had no frame before `7e5a8c1`: provider, models, worktrees, language, tool-shell, notifications, font, web-search, keyboard-shortcuts, mcp-servers. With the five that already existed (settings, appearance, extensions, about, timeline) all 15 nav sections now have both themes.

Separator: `scripts/geometry-audit/separators.ts` counts painted horizontal borders a non-control container spans the section content box with, between the head's baseline and the first content row; edges within 0.75px merge, more than one fails. It is the only rule that can see two legal 1px hairlines 12px apart. It named the Worktrees empty-card doubling (2 rules 13px apart) on 28 settings rows; `24f9f62` and `b941a42` take it back to one, and `62647bc` fixed the same doubling under five section heads.

## 1. Claims

| # | Claim | What substantiates it | Verdict |
| --- | --- | --- | --- |
| 1 | Chip wrap | `transcript-dark/light-real.png` at `78b707d`: `All Recent Unread` then `Pinned Archived`, no clipping. `ui-metrics`: 2 rows; rights 52.4, 123.1, 193.9, 74.8, 160.4; content edge 252.0; min gap 8.0px. | framed |
| 2 | Role-label contrast | Frames show `YOU` / `ASSISTANT`, not a ratio. `ui-metrics`: dark 5.33 / 4.78, light 6.70 / 6.54; all ≥ 4.5:1. | measured-only |
| 3 | Faint token lift | Frames show faint copy, not the resolved alias. `tokens-extra.css`: `--p-base-text-faint → --p-fg-3`; `tokens-ramp.test.js`: dark `#8592a3` 5.63 panel / 5.13 raised, light `#495463` 7.10 / 6.54. | measured-only |
| 4 | Project labels | `snippets-dark-real.png` rail `perch-crust · just now`; `transcript-dark-real.png` rail `perch-crust · 16d ago`; the header leads with `perch-crust` then the session's own root path, and the raw capture-worktree path is not on the rail. `ui-metrics` prints the same rail shape. | framed |
| 5 | Settings nav marking | `settings-dark-real.png` marks Provider; `appearance-dark-real.png` marks Appearance; `extensions-dark-real.png` marks Extensions; `about-dark-real.png` marks About, with the accent bar and `aria-current`. The nav now lists all 15 sections. | framed |
| 6 | Zoom value | `appearance-dark-real.png`: `PAGE ZOOM` label, the chord hint, `100%` beside `Reset`, no glued string. `ui-metrics`: root `100%`. | framed |
| 7 | Picker panel height | `model-picker-dark-real.png` shows the panel, not its height. `ui-metrics`: **179.0px** = head 56 + rule 1 + copy 16 + gap 4 + hint 20 + empty inset 0 + action gap 12 + action 36 + body inset 32 + borders 2. | measured-only |
| 8 | Session row height | Frames show two-line rows with no clipping. `ui-metrics`: dark/light 48.0 row / 26.60 content / +19.40 headroom, 1px border, 13×1.2 + 11×1. | measured-only |
| 9 | Dialog head consistency | Head-only pixel measure on the seven dark dialog frames (§2a): title inset 17, baseline 33.5 and close ink 6×7 in all seven; title ink top spans 23.5–25 (1.5px), driven by which letter carries the tallest mark, baselines identical. The snippets inset and notes close outliers are gone after `7073f48`; the `78b707d` re-shot pairs carry the same chrome, as no dialog-head rule changed after `4f1d7be`. | framed |
| 10 | Browser dock flushness | `browser-dark-real.png`: dock meets composer, no black strip. `browser-pane.css`: margin 0, flex `1 1 auto`, `main:has(> .browser-pane) #banner { display: none }`. | framed |
| 11 | Terminal single surface | `terminal-dark-real.png`: one outer outline, uniform `0b0f16` fill, exactly two full-width internal rules splitting head / log / input. No nested box outline anywhere in the shell. The one-frame/one-log DOM invariant is not pixel-visible, but the claim as written is a single visible surface, and the frame proves that. | framed |
| 12 | Palette head gap | `palette-dark/light-real.png`: first `ACTIONS` head sits below the input rule. `overlay-palette.css`: `.pick-section { margin: var(--p-space-3) 0 0 }` = 12px, list top padding 0, no first-child override. | framed |
| 13 | Palette tail fade | `palette-dark/light-real.png` end at a clipped last row; the dedicated `palette-frame.png` shows the bottom row fading on an overflowing list. `overlay-palette.css`: `.pick-scrolls` mask fades the last 24px (`--p-space-6`) to 40%. | framed |
| 14 | Provider scroll clearance | `settings-dark-real.png` and `provider-dark-real.png`: Provider fully below the sticky head with accent bar. `settings-pane.css`: `.settings-root { scroll-padding-top: var(--p-head-height) }` = 40px; no `scroll-margin-top`, which would stack. | framed |
| 15 | Zoom row composition | `appearance-dark-real.png`: label left, value right before Reset. `settings-appearance.css`: row gap 12px, min-height 36px, value `margin-inline-start: auto`; `03c4b02` gives Reset its own `appearance-zoom-reset` rule, same height, no rail-arrow coupling. | framed |
| 16 | Step copy | `a7af9f7`/`0f7d995` made the checklist read real state and gave each fact one home: header states configuration, checklist states each step's condition, notice carries the backend reason, button is the only Settings control. `home-dark/light-real.png` at `78b707d` show step 01 struck, step 02 condition plus notice, step 03 unstruck, in both themes. Measured in the mount, framed in both frames. | framed |
| 17 | Emitter: faint token | No frame resolves an alias or composites disabled opacity. `tokens-ramp.test.js` ratios as row 3; disabled controls keep `opacity: 0.4`. | measured-only |
| 18 | Emitter: success classifier | No frame shows a classification. `failure.test.ts`: row carrying `capture failed: stale line` evidence → 0 FAIL lines; row with `path: "—"` → 1 FAIL line. | measured-only |
| 19 | Picker error framing | `model-picker-dark-real.png`: head, filter, reasoning row, then `No API key` error inside the list body with `Open settings` and `Retry`; the picker still reads as a picker. | framed |
| 20 | Extensions card sizing | `extensions-dark-real.png` and its light pair: card ends after Skills copy, no empty list box. `settings-wave107.css`: `.skills-list` zero padding/margin, `.skills-rows:empty { display: none }`. | framed |
| 21 | Transparent settings rows | `settings-dark-real.png`, `about-dark-real.png` and light pairs: hairline rows on the card surface, no filled pills. `settings-wave107.css`: row `background: var(--p-none)`, `border: 0`, bottom hairline only; the `4da4fce` split moved the families into `settings-rows-*` with every selector and body identical. | framed |
| 22 | Hover and interaction states | `hover-report.md` at `4063ad4`: `558 checked · 416 ok · 94 focus-only · 46 platform-painted · 2 not-interactive · 0 no-hover · 0 forbidden · 0 fill-in-card · 0 double-state · 0 genuine defects`, over 279 elements × 2 themes on 5 surfaces. Two real defects were found and fixed before the pass: `Save settings` had no hover because an ID-selector rule outranked the global one, and the Appearance reorder arrows had no hover. Method limit: native selects and checkboxes are platform-painted; their hover never reaches computed style, so they are classed `platform-painted`, not measured. The settings wave after this pass carries its own measured before/after in its commits; it was not re-swept. | measured-only |
| 23 | Settings section coverage | `surfaces-sections.ts` (10 rows) plus the 5 existing section surfaces = 15 nav sections × 2 themes; `surfaces-sections.test.ts` re-mounts the real pane and fails if a nav entry has no row; `78b707d` has 62 frames, `luminance.equivalence.test.ts` `62/62 identical`; `7e5a8c1` records the matrix at 64 surface-theme rows with 62 frames. | measured-only |
| 24 | One separator under a section head | `scripts/geometry-audit/separators.ts` counts painted non-control container borders between the head baseline and the first content row (merged within 0.75px) and fails above one; `separators.test.ts`, `separators-report.test.ts` and `separators-css.test.ts` pin it. `geometry-report.md` at `62647bc`: 64 surfaces, 0 violations; the rule named the Worktrees empty-card doubling (2 rules 13px apart) on 28 settings rows, fixed by `24f9f62`/`b941a42`, and the same doubling under five section heads, fixed by `62647bc`. Language has no band (label wraps its control) and is named, not skipped. | measured-only |

## 2a. Dialog head re-verdict from pixels

All figures CSS px; device px = 2 × CSS. Every frame is 2880×1616. The seven dialogs' 14 frames are the `-dark-real.png` / `-light-real.png` pairs in `docs/design/preview/`, re-shot at `78b707d`; the numbers below are the native pixel read first taken on the `b21a94d` pair, and no dialog-head rule changed after `4f1d7be`, so the chrome is the current one. Four head-only quantities: **title ink top** = topmost title pixel at 50% ink coverage to the panel's outer top border row; **title left ink** = leftmost title pixel to the panel's inner left border (contract 16 ±1); **title baseline** = modal bottom row of the title glyph columns to the same top border; **close ink** = 50%-coverage bounding box of the painted `×` glyph. The panel frame is the top border rod, read past the rounded corner; the light pair repeats every figure exactly, so one value is listed per dialog.

The table measures panel top → first content rule. That rule lands on a filter input, body copy or an action depending on the dialog, so its 61–153 spread measured body starts, not the head; it is withdrawn.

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

- Title ink top: five dialogs at 23.5, model-picker and palette 24.5, notes 25, a 1.5px spread. All baselines are 33.5, so this is which letter carries the tallest mark (`d`/`l` ascender vs `N`/`t`), text not placement. Inside the 2px allowance, so not a finding.
- Title left ink: 17 in all seven, inside 16 ±1. Snippets' 33 and its 43px close right inset are gone; removing the shell padding removed the extra 16px on both sides.
- Title baseline: 33.5 in all seven. Snippets' 37.5 is gone.
- Close ink: 6×7 (12×14 device) in all seven. Notes' 4.5×4.5 (9×9 device) is gone; the restored glyph token paints the shared `×` at the shared size.
- Verdict: inset, baseline and close box agree across all seven. Claim 9 stays **framed**; no pixel finding remains.

## 2. What a frame would add to each measured-only claim

- 2: painted `YOU`/`ASSISTANT` colours sampled from the frame, so the ratio is computed from composited pixels instead of declared tokens.
- 3: faint copy on both panel and raised surfaces at known scale, giving painted colours and a visible lift; token substitution cannot show the composite.
- 7: painted panel top and bottom at known scale, giving rendered height; the 179.0px sum only adds declared box values.
- 8: painted row edges and title/sub baselines at known scale, revealing real font-metric clipping; 48.0/26.60/+19.40 come from arithmetic.
- 17: a disabled control composited over its real background, giving painted opacity and contrast; the emitter only knows the token and the 0.4 rule.
- 18: the classified failure line rendered in its real row, showing where the FAIL count appears; the test only asserts function output on synthetic rows.
- 22: a re-run of the hover sweep on the current tree, because the last pass predates the settings wave; each platform-painted control would still need a native hover sample.
- 23: a frame cannot express "every section has one"; coverage is the set of committed frames, so it is a count.
- 24: a 1px rule count is not reliably frame-readable at capture scale, which is why the rule exists; only the measured count settles it.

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
| OS `perch://` deep-link delivery | The channel is registered (`urlScheme: "perch"`, `Info.plist` `CFBundleURLSchemes: ["perch"]`), the parser and handler are unit-tested (5 pass), and `main.ts:160-161` logs `deep link adopted` inside `app.on("ready")`. Launched `dist/perch-crust.app` twice with `open -g "perch://session/deeplink-probe"` from a cold start with the app not running: focus stayed on Ghostty both times, the app started, and **neither run wrote a `deep link` line**. A malformed link (`perch://bogus/nothing`) also produced no `perch: ignored malformed deep link` warning, so the URL never reached the app's parser at all. Two candidate causes remain: LaunchServices does not deliver an Apple Event to an ad-hoc-signed bundle launched from `dist/`, or crust's `deep-link` `launch()` never sees the launch argument. Not a pass: registration plus a passing parser is not delivery. | finding |
| Native preview panel | `preview.show` is reachable from the in-page capture seam — it runs inside the page, so it holds the same document token the Files pane uses — and the call succeeds, logging `native preview open` with no refusal. What it does not do is paint into the captured window: capturing `main` twice in one run (panel closed, then shown) and diffing every pixel at 8/255 per channel gives **0 of 4,844,160 changed in both themes**, with no bounding box. A 200×160 panel is about 0.3% of the frame, so this is not a median failing to see it; nothing changed. The call path is proven, there is no offscreen surface to photograph. | unprovable |
| Real WebKit browser bounds | Newly framed. The dock is a subview of the `main` window, not a second window, so `screencapture -l` of `main` is the right target; it came back identical to the app without the dock until the probe granted `testing:hold` and held the composited bit across the capture. With the hold, both themes land a real github.com render at 2880×1672: dark `browser-dock-dark-real.png` 291,596 bytes, dock-region mean 21 → 117 (p90 18 → 255); light 296,506 bytes, 252 → 235 (dark text on white). The two themes differ (`fe2fb6870a` vs `0c3c7f8fb4`) and the PNG carries alpha, so the surrounding window is transparent rather than painted. A live page inside a transparent dock window is the correct reading of that frame. | framed |
| Bundle launch responsiveness | Fixed upstream in crust 0.2.29. The defect was `shim_any_window_painting` gating on the composited bit, so `50_app.c:151` returned `-1` before `nextEventMatchingMask:` and AppKit serviced zero events while the bridge still answered `ui.state ms:3`; 799/815 samples sat in `kevent64`. 0.2.29 dequeues unconditionally and reports `-1` only to slow the JS cadence (`50_app.c:157-169`, read in source, not taken from the changelog). Verified by launching `dist/perch-crust-stable.app` on 0.2.29: the window rendered, no Not Responding badge, and it served a live `model.list` from the stored key. | fixed |

Counts: before this pass **15 framed / 7 measured-only / 3 unprovable / 1 finding** (26 claims). After **16 framed / 9 measured-only / 1 unprovable / 1 finding / 1 fixed** (28 claims): +2 measured-only (23 section coverage, 24 separator); the bundle-hang finding is closed by crust 0.2.29; the real-WebKit-bounds claim is newly framed by the hold-gated dock capture; deep-link delivery remains a finding (registered and parsed, never delivered by LaunchServices from an ad-hoc bundle); and only the preview panel is still unprovable, because it needs a page credential that exists solely inside the page.
