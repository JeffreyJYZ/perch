# Pixel claims audit — HEAD `774f5a0`

Frames: 57 `-real.png` files at `977cafe` (40 are the dark/light pairs); zero commits touched `docs/design/preview/` since. Method: read those frames, then one throwaway read-only runner in the session temp dir importing `scripts/ui-metrics/*`, `public/ui/*` modules and `scripts/capture-surfaces/failure.ts`. No app launch, no capture, no focus change, no source edit. Targeted gate: `bun test` over 8 relevant files, **56 pass / 0 fail**.

HEAD drift: the brief pins `774f5a0` and the runner printed that HEAD. During this pass HEAD advanced to `7e3975f`; `a9fc4f1` and `7e3975f` changed the model picker, branch sentinel, palette, browser and digest CSS, and fixed all five frame nits in §3. Every number below is the pinned-`774f5a0` measurement; the new HEAD needs its own pass.

Verdicts:

- **framed** — visible in a `977cafe` frame and unchanged by later commits.
- **measured-only** — number or module output computed headlessly at `774f5a0`; frame missing, older than the claim, or unable to express the quantity.
- **unsupported** — neither frame nor computation.

`geometry-report.md` (`79643a3`) is metric evidence, not a frame: 42 scored rows (21 surfaces × both themes), 0 violations; its `preview` row is `native-panel`, with no frame and none fabricated.

## 1. Claims

| # | Claim | What substantiates it | Verdict |
| --- | --- | --- | --- |
| 1 | Chip wrap | `docs/design/preview/transcript-dark-real.png`, `transcript-light-real.png`: `All Recent Unread` then `Pinned Archived`, no clipping. Runner: 2 rows; rights 52.4, 123.1, 193.9, 74.8, 160.4; content edge 252.0; min gap 8.0px. | framed |
| 2 | Role-label contrast | No ratio readable from a frame. Runner from transcript module + token ramp: `You` / `Assistant` dark 5.33:1 / 4.78:1, light 6.70:1 / 6.54:1; all clear 4.5:1. | measured-only |
| 3 | Faint token lift | Fix landed after the frames. Runner: `--p-base-text-faint` resolves dark `#8592a3` (panel 5.63:1, raised 5.13:1), light `#495463` (7.10:1, 6.54:1); parent alias `--text-faint` feeds 103 declarations across 50 files at `774f5a0`. | measured-only |
| 4 | Project labels | Frames show the old leak: raw `/Users/jyz/dev/apps/perch-crust` in `transcript-dark-real.png`, `capture-…` path in `quick-open-dark-real.png`. Runner: rail `perch-crust · just now`, header `perch-crust`. | measured-only |
| 5 | Settings nav marking | `settings-dark-real.png` marks Timeline while Provider is shown; `appearance-dark-real.png` also marks Timeline. Runner: appearance → Appearance, extensions → Extensions, about → About, read from `aria-current`. | measured-only |
| 6 | Zoom value | `appearance-dark-real.png` shows glued `Page zoom 100%`. Runner: `[data-page-zoom-value]` is `100%`, root zoom `100%`; prefix removed after the frames. | measured-only |
| 7 | Picker panel height / arithmetic | `model-picker-dark-real.png` shows a panel in its API-key state, not its height. Runner: 171.0px = head 56 + rule 1 + copy 16 + gap 4 + hint 20 + empty inset 0 + action gap 12 + action 36 + body inset 24 + borders 2. | measured-only |
| 8 | Session row height | Frames show the two-line row with no clipping. Runner: dark and light both 48.0px row / 26.60px content / +19.40px headroom; 1px border; 13×1.2 + 11×1. | measured-only |
| 9 | Dialog head consistency | Frames show shared-looking heads but no measurable uniformity. Runner: `.p-dialog-head` min-height 32px, `.p-dialog-close` 28px, `.p-dialog-body` 16/16px; seven builders import `dialogHead` (digest, quick-open, notes, project picker, snippets, session search, model picker). | measured-only |
| 10 | Browser dock flushness | `browser-dark-real.png` shows no black strip, but not a 0px measurement. Runner: `.browser-pane` margin `0`, flex `1 1 auto`, `main:has(> .browser-pane) #banner { display: none }`. | measured-only |
| 11 | Terminal single surface | `terminal-dark-real.png` shows one outlined frame. Runner: one `.terminal-frame` and one `.terminal-log` in `terminal-dock-dom.js`; dock and log both resolve to `--p-bg-canvas` (`#0b0f16` dark, `#ffffff` light); 1px hairlines; head and input rows 32px each. | measured-only |
| 12 | Palette head gap | `palette-dark-real.png` is pre-fix: `977cafe` had first-child `margin-top: 0` plus 4px list padding. Runner: first head keeps `margin: var(--p-space-3) 0 0` = 12px, list top padding 0, input underline 1px, no first-child override. | measured-only |
| 13 | Palette tail fade | Same frame shows no overflowing list, so no fade is visible. Runner: scroll padding `calc(24px * 2)` = 48px; mask ends at `100% - 24px` with 40% alpha. | measured-only |
| 14 | Provider scroll clearance (post-`977cafe`) | `settings-dark-real.png` shows Provider cut by the sticky head. Runner: `.settings > section { scroll-margin-top: var(--p-head-height) }` = 40px, added at `259e06c`. | measured-only |
| 15 | Zoom row composition (post-`977cafe`) | Frame shows the old glued layout. Runner: row gap 12px (`--p-space-3`), min-height 36px, value `margin-inline-start: auto`, action `width: auto` with `min-width: 32px`. | measured-only |
| 16 | Step copy (post-`977cafe`) | `pick-dark-real.png`, `home-dark-real.png` show old step 01 `pick the project a session works in`. Runner reads current `STEPS`: `01 Choose a project: Choose a directory for the new session`; `02 Pick a model: Choose a model in Settings`; `03 Send a prompt: Type a prompt and press Enter`. | measured-only |
| 17 | Emitter — faint token | No frame can show which alias resolved. Runner + `tokens-ramp.test.js`: dark fg-3 on panel 5.63:1 / raised 5.13:1; light 7.10:1 / 6.54:1; `cd2edd2` keeps disabled controls at `opacity: 0.4`. | measured-only |
| 18 | Emitter — success classifier | No frame can show a classification. Runner: framed row carrying `capture failed: stale line` evidence → 0 FAIL lines; row with `path: "—"` → 1 FAIL line; `failure.test.ts` green in the 56-pass run. | measured-only |

Counts: **1 framed, 17 measured-only, 0 unsupported**. Row 1 is the only claim fully carried by the frames.

## 2. Numbers closed at `774f5a0`

Printed by the throwaway runner (all values from the app's own modules, CSS and SF Mono advance table):

- Chips: 2 rows; rights 52.4, 123.1, 193.9, 74.8, 160.4; contentRight 252.0; minGap 8.0px.
- Contrast: roles dark 5.33 / 4.78, light 6.70 / 6.54; faint `#8592a3` dark 5.63 panel / 5.13 raised, `#495463` light 7.10 / 6.54. All ≥ 4.5:1.
- Module output: rail `perch-crust · just now`, header `perch-crust`; nav `appearance=Appearance, extensions=Extensions, about=About`; zoom `100%` (root `100%`).
- Geometry: picker 171.0px with the arithmetic in row 7; session row 48.0 / 26.60 / +19.40 in both themes, 1px border.
- Shared chrome: dialog 32 / 28 / 16px; browser margin 0, banner none; terminal one frame + one log, equal canvas fills, 1 / 32 / 32px.
- Post-frame CSS: scroll margin 40px; zoom row gap 12px / min-height 36px / action 32px; palette head gap 12px (top pad 0, rule 1px); tail 48px scroll padding, 24px fade zone, 40% end alpha.
- Copy: `STEPS` at HEAD as quoted in row 16.
- Emitters: classifier 0 FAIL for a framed row, 1 FAIL for a no-frame row; 56 tests pass / 0 fail.

Only a fresh frame can settle the rendered appearance of: Provider clearing the sticky head (14); the recomposed zoom row (15) and new step words (16); humanised project label, active caret and bare zoom value as painted pixels (4–6); picker in its API-key state (7) and absolute browser dock height (10); the first palette head gap and the tail fade on a list that actually overflows (12–13); faint text as painted on panel and raised surfaces (3, 17).

## 3. Frame nits with no rule or metric

These are `977cafe` frame facts at the pinned base, not open defects at `7e3975f`: `a9fc4f1` and `7e3975f` fixed all five (todo row inset, digest real button, single browser status line, picker head + notice in list, one `NO_BRANCH` sentinel).

- `docs/design/preview/transcript-dark-real.png`: struck-through first todo label collides with the next divider; done reads as clipped, not completed.
- `docs/design/preview/digest-dark-real.png`: `Show 4 earlier days` reads as an inert caption; no affordance marks it as the action the copy promises.
- `docs/design/preview/browser-dark-real.png`: `Loading github.com…` appears twice — status line and placeholder — so loading reads as duplicated copy.
- `docs/design/preview/model-picker-dark-real.png`: picker shows the API-key error in place of model rows; a reader cannot tell whether the picker loaded.
- `docs/design/preview/quick-open-dark-real.png`: header chip reads `(no branch)` beside a full worktree path; placeholder still reads unfinished even after the path is humanised.
