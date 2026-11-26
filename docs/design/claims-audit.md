# Pixel claims audit — HEAD `78b9a6c`

Frames: 42 newest `-real.png` files in `docs/design/preview/` (21 surfaces × dark/light; mtimes 26 Nov 15:57–16:00, committed at `4602c27`). No app launch, no capture, no focus change, no source edit. Method: read frames, then read HEAD source and run headless checks — `bun scripts/ui-metrics.ts` (its HEAD-line rewrite was restored) and `bun test` on 5 claim-bearing test files, **40 pass / 0 fail**.

Verdicts:

- **framed** — visible in a current frame; a frame may still leave a quantity to measurement.
- **measured-only** — number, count or alias resolution computed headlessly; a frame cannot express the quantity.
- **unprovable** — needs the built bundle or OS; no webview frame or headless module reaches the surface.

`geometry-report.md` at `78b9a6c` is metric evidence, not a frame: 42 scored rows (21 surfaces × both themes), 0 violations. Its `preview` row is `native-panel`; no frame is fabricated.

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
| 9 | Dialog head consistency | Frames show shared-looking heads, not uniformity. `dialog-chrome.css`: head min-height 32px, close 28px, body 16/16px; `dialog-chrome.test.js` asserts 7 builders import `dialogHead`. | measured-only |
| 10 | Browser dock flushness | `browser-dark-real.png`: dock meets composer, no black strip. `browser-pane.css`: margin 0, flex `1 1 auto`, `main:has(> .browser-pane) #banner { display: none }`. | framed |
| 11 | Terminal single surface | `terminal-dark-real.png` shows one outlined frame with head/log/input. Headless: one `.terminal-frame` and one `.terminal-log` in `terminal-dock-dom.js`, both `--p-bg-canvas`, 1px hairlines, 32px head/input. DOM count and token names are not readable from pixels. | measured-only |
| 12 | Palette head gap | `palette-dark/light-real.png`: first `ACTIONS` head sits below the input rule. `overlay-palette.css`: `.pick-section { margin: var(--p-space-3) 0 0 }` = 12px, list top padding 0, no first-child override. | framed |
| 13 | Palette tail fade | `palette-dark/light-real.png` end at a clipped last row; dedicated `palette-frame.png` shows the bottom `Diff` row fading on an overflowing list. `overlay-palette.css`: `.pick-scrolls` mask fades the last 24px to 40%. | framed |
| 14 | Provider scroll clearance | `settings-dark-real.png`: Provider fully below the sticky head with accent bar. `settings-pane.css`: `.settings-root { scroll-padding-top: var(--p-head-height) }` = 40px; no `scroll-margin-top`, which would stack. | framed |
| 15 | Zoom row composition | `appearance-dark-real.png`: label left, value right before Reset. `settings-appearance.css`: row gap 12px, min-height 36px, value `margin-inline-start: auto`, action min-width 32px. | framed |
| 16 | Step copy | `pick-dark-real.png`, `home-dark-real.png`, `snippets-dark-real.png`: `01 Choose a project / Set where this session runs`, `02 Pick a model / Open Settings to choose one`, `03 Send a prompt / Type below and press Enter`; matches `STEPS` in `home-empty.js`. | framed |
| 17 | Emitter — faint token | No frame resolves an alias or composites disabled opacity. `tokens-ramp.test.js` ratios as row 3; disabled controls keep `opacity: 0.4`. | measured-only |
| 18 | Emitter — success classifier | No frame shows a classification. `failure.test.ts`: row carrying `capture failed: stale line` evidence → 0 FAIL lines; row with `path: "—"` → 1 FAIL line. | measured-only |
| 19 | Picker error framing | `model-picker-dark-real.png`: head, filter, reasoning row, then `No API key` error inside the list body with `Open settings` and `Retry`; the picker still reads as a picker. | framed |
| 20 | Extensions card sizing | `extensions-dark-real.png` and light pair: card ends after Skills copy, no empty list box. `settings-wave107.css`: `.skills-list` zero padding/margin, `.skills-rows:empty { display: none }`. | framed |
| 21 | Transparent settings rows | `settings-dark-real.png`, `about-dark-real.png` and light pairs: hairline rows on the card surface, no filled pills. `settings-wave107.css`: row `background: var(--p-none)`, `border: 0`, bottom hairline only. | framed |

## 2. What a frame would add to each measured-only claim

- 2: painted `YOU`/`ASSISTANT` colours sampled from the frame, so the ratio is computed from composited pixels instead of declared tokens.
- 3: faint copy on both panel and raised surfaces at known scale, giving painted colours and a visible lift; token substitution cannot show the composite.
- 7: painted panel top and bottom at known scale, giving rendered height; the 171.0px sum only adds declared box values.
- 8: painted row edges and title/sub baselines at known scale, revealing real font-metric clipping; 48.0/26.60/+19.40 come from arithmetic.
- 9: seven dialogs shot at one scale, so painted head heights and body insets can be compared; source shows only a shared rule and seven imports.
- 11: pixel-measured terminal head/input bands and canvas fill at known scale; the frame proves one outline, not the one-frame/one-log DOM invariant.
- 17: a disabled control composited over its real background, giving painted opacity and contrast; the emitter only knows the token and the 0.4 rule.
- 18: the classified failure line rendered in its real row, showing where the FAIL count appears; the test only asserts function output on synthetic rows.

## 3. Unprovable without launching the bundle

Only `dist/perch-crust-stable.app` can settle these. None is a defect; all are scope limits of the frame and headless lanes.

| Claim | Why only the bundle can settle it |
| --- | --- |
| Native preview panel | `geometry-report.md` reports `preview` as `native-panel`; `preview/README.md` says crust's `preview` plugin draws a native sibling view absent from the webview render. `preview-skin.js` is not mounted by the running app, so no webview frame exists to use. |
| Real WebKit browser surface bounds | Frames show the harness URL row and `Allowed origins:` string, not a loaded native WebKit surface. `parity-after-rebuild.md` marks browser surface bounds native-only: only control/wiring is proven; the real WKWebView exists only in the built app. |
| OS deep-link delivery | `public/ui/deeplink.js` has the page route, but OS delivery of the `perch` scheme is bundle-only; `src/bundle.ts` identifies `.app/Contents/MacOS/` as the built-bundle marker. Requires an OS-level open against the built app. |

Counts: before **1 framed / 17 measured-only / 0 unprovable** (18 claims). After **13 framed / 8 measured-only / 3 unprovable** (24 claims): 9 former measured-only claims re-verdicts as framed (4–6, 10, 12–16), 3 new framed claims (19–21), 3 bundle-only claims recorded without fabricating evidence.
