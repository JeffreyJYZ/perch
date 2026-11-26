# Pixel claims audit

Head at read time `22a9264`. Frames: the 40 shots committed at `977cafe` (25 Nov, 18:17–18:20). Method: read frames, then one throwaway read-only runner importing `scripts/ui-metrics/*` helpers and `public/ui/*` modules. No app launch, no capture, no focus change, no source edit. Verdicts:

- **framed** — visible in a `977cafe` frame and unchanged by later commits.
- **measured-only** — number or module output computed headlessly; frame missing, older than the claim, or unable to express the quantity.
- **unsupported** — neither frame nor computation.

Scope note: `geometry-report.md` (`79643a3`) claims 0 scored violations on 42 rows — 21 surfaces × both themes — not 21 total. Its `preview` row is `native-panel`: no frame exists and no frame was fabricated. That report is metric evidence, not a frame.

## 1. Claims

| # | Claim | What substantiates it | Verdict |
| --- | --- | --- | --- |
| 1 | Chip wrap | `docs/design/preview/transcript-dark-real.png` and `transcript-light-real.png` show two rows: `All Recent Unread` then `Pinned Archived`, no clipped labels. Headless metric agrees: 2 rows; rights 52.4, 123.1, 193.9, 74.8, 160.4; content edge 252.0; min gap 8.0px. | framed |
| 2 | Role-label contrast | No ratio is readable from a frame. Runner from transcript module + token ramp: `You` / `Assistant`; dark 5.33:1 / 4.78:1, light 6.70:1 / 6.54:1. All clear 4.5:1. | measured-only |
| 3 | Faint token lift | Fix landed after the frames. Runner: `--p-base-text-faint` resolves dark `#8592a3` (panel 5.63:1, raised 5.13:1), light `#495463` (panel 7.10:1, raised 6.54:1). | measured-only |
| 4 | Project labels | Frames show the old leak: `perch-crust · /Users/jyz/dev/apps/perch-crust` in `transcript-dark-real.png` and a `capture-…` path in `quick-open-dark-real.png`. Runner: rail `perch-crust · just now`, header `perch-crust`. | measured-only |
| 5 | Settings nav marking | `settings-dark-real.png` shows the old wrong mark (caret on Timeline while Provider pane is shown); `appearance-dark-real.png` marks Timeline. Runner: appearance → Appearance, extensions → Extensions, about → About, read from `aria-current` after state opens. | measured-only |
| 6 | Zoom value | `appearance-dark-real.png` shows glued `Page zoom 100%` with Reset far right. Runner: `[data-page-zoom-value]` is `100%`, root zoom `100%`; prefix removed after the frames. | measured-only |
| 7 | Picker panel height / arithmetic | `model-picker-dark-real.png` shows a panel, not its height. Runner: 171.0px = head 56 + rule 1 + copy 16 + gap 4 + hint 20 + empty inset 0 + action gap 12 + action 36 + body inset 24 + borders 2. Frame state is an API-key notice, not the empty panel the arithmetic models. | measured-only |
| 8 | Session row height | Frame shows the two-line row with no clipping. Runner: dark and light both 48.0px row / 26.60px content / +19.40px headroom; 1px border; 13×1.2 + 11×1. | measured-only |
| 9 | Dialog head consistency | Frames show shared-looking heads but no measurable uniformity. Runner: shared `.p-dialog-head` min-height 32px, `.p-dialog-close` 28px, `.p-dialog-body` inset 16px; six dialog builders import `dialogHead` (digest, quick-open, notes, project picker, snippets, session search). | measured-only |
| 10 | Browser dock flush | `browser-dark-real.png` shows no black strip, but not a 0px measurement. Runner: `.browser-pane` margin `0`, flex `1 1 auto`, and `main:has(> .browser-pane) #banner { display: none }`. The absolute 390.094px slot from `3e3bedd` is not reproducible headlessly. | measured-only |
| 11 | Terminal single surface | `terminal-dark-real.png` shows one outlined frame. Runner: one `.terminal-frame`, one `.terminal-log`; dock and log both resolve to `--p-bg-canvas` (`#0b0f16` dark, `#ffffff` light); head and input rows `background: none`; two 1px hairlines; rows 32 + 32px. | measured-only |
| 12 | Provider scroll clearance | `settings-dark-real.png` shows Provider cut by the sticky head. Runner: `.settings > section { scroll-margin-top: var(--p-head-height) }` = 40px, added at `259e06c`. Declared offset is measured; absence of overlap is not provable without a fresh frame. | measured-only |
| 13 | Zoom row composition | Frame shows the old glued layout. Runner: row gap 12px (`--p-space-3`), min-height 36px, value `margin-inline-start: auto`, action `width: auto` with `min-width: 32px`. Composition closed numerically; rendered look needs a frame. | measured-only |
| 14 | Step copy | `pick-dark-real.png` and `home-dark-real.png` show old step 01 `pick the project a session works in`. Runner reads current `STEPS`: `01 Choose a project: Choose a directory for the new session`; `02 Pick a model: Choose a model in Settings`; `03 Send a prompt: Type a prompt and press Enter`. | measured-only |

No row is `unsupported`: every claim has either a frame or a printed headless value. Row 1 is the only claim fully carried by the frames.

## 2. What the numbers do and do not close

Closed headlessly at `22a9264`:

- Contrast: role labels and faint token clear 4.5:1 in both themes (exact ratios in rows 2–3).
- Layout arithmetic: chip wrap (2 rows, 8px gap), picker panel (171px), session row (48px / +19.40px headroom).
- Module output: project labels, nav marking, bare zoom value, current step copy.
- Shared chrome: dialog 32 / 28 / 16px; terminal one frame + one log, equal canvas fills, 1 / 32 / 32px structure.
- Browser dock: zero margin and hidden banner row.
- Zoom row: 12px gap, 36px row, auto-width action; Provider scroll margin 40px.

Needs a fresh frame; cannot be closed from modules alone:

- Provider's first nav item actually clearing the sticky head (row 12).
- Rendered spacing of the recomposed zoom row and the new step words (rows 13–14).
- Human-read project label, active nav caret, and bare zoom value as painted pixels (rows 4–6).
- Absolute browser dock height on screen (row 10) and picker panel in its API-key error state (row 7).

## 3. Frame nits with no rule or metric

- `docs/design/preview/transcript-dark-real.png`: the struck-through first todo label collides with the next row divider; the done state looks clipped, not completed.
- `docs/design/preview/digest-dark-real.png`: `Show 4 earlier days` reads as an inert caption; no affordance marks it as the action the copy promises.
- `docs/design/preview/browser-dark-real.png`: `Loading github.com…` appears twice — status line and placeholder — so the loading state reads as duplicated copy.
- `docs/design/preview/model-picker-dark-real.png`: the picker panel shows the API-key error in place of model rows; a reader cannot tell whether the picker loaded.
- `docs/design/preview/quick-open-dark-real.png`: header chip reads `(no branch)` beside a full worktree path; the placeholder reads unfinished even after the path is humanised.
