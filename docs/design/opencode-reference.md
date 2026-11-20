# The look: opencode desktop, extracted

Read from `~/dev/monorepos/opencode` (read-only mirror) on 2026-11-20:
`packages/ui/src/styles/tokens/{colors,theme}.css` and `packages/app/src/**/*.css`.

## What the current perch page gets wrong

From a real frame at 21:59:

- Warm near-black (`#0d0d0e`), warm text (`#e8e6e3`) and an amber accent — a sepia app, not opencode's
  neutral grey with a blue accent.
- Every control is a bordered box: Settings, New session, Attach image, Send, and a giant boxed Prompt
  field. Opencode's controls are borderless until hover.
- Title `No session` at 28px+, section labels in wide uppercase mono, everything mono — the page reads
  as a terminal printed on paper.
- The composer hint wraps after `/`, leaving `commands` alone on the next line.
- One failure is drawn twice: a transcript note and the orange line at the bottom.
- Content is left-aligned across the full width, so a 900px window is mostly empty.

## Tokens (dark; opencode's own values)

| role | token | value |
| --- | --- | --- |
| canvas | `--bg-base` | `#242424` |
| deep rail | `--bg-deep` | `#161616` |
| raised layer | `--bg-layer` | `#2e2e2e` |
| hover fill | `--bg-hover` | `rgba(255,255,255,0.06)` |
| active fill | `--bg-active` | `rgba(255,255,255,0.10)` |
| text | `--text-base` | `#f2f2f2` |
| secondary text | `--text-muted` | `#aeaeae` |
| tertiary text | `--text-faint` | `#808080` |
| hairline | `--line` | `rgba(255,255,255,0.10)` |
| stronger hairline | `--line-strong` | `rgba(255,255,255,0.20)` |
| accent fill | `--accent` | `#3b5cf6` |
| accent text | `--accent-text` | `#a2bcff` |
| danger | `--danger` | `#f17471` |

Light theme keeps the same names with opencode's light values: base `#ffffff`, deep `#fafafa`,
layer `#f2f2f2`, text `#161616`, muted `#5c5c5c`, faint `#808080`, line `rgba(0,0,0,0.10)`,
accent `#3b5cf6`, accent text `#0b34f4`.

Keep `--scale`. Alias the old names (`--canvas`, `--surface`, `--muted`, `--faint`, `--line`,
`--line-strong`, `--link`, `--mono`, `--ui`) onto the new tokens so no component breaks mid-flight.

## Type and density

- UI face: `ui-sans-serif, system-ui` for everything except code, paths and the prompt textarea.
- Mono: `ui-monospace, SFMono-Regular, Menlo`.
- Sizes: 13px base, 12px secondary, 11px meta, 10px uppercase eyebrow with `letter-spacing: .08em`.
  Line height 1.5 for UI, 1.6 for prose and transcript.
- Density: rail row 30px tall with 6px vertical padding; rail 248px; section padding 12px 12px 8px.
- Radii: 8px on containers (composer, cards), 6px on controls.
- No shadows. No pills. Borders only as hairlines or around the composer and its focus state.

## Shapes

- **Buttons**: transparent background, no border, 12–13px text, 6px radius, padding 4px 8px, hover
  `--bg-hover`, active `--bg-active`. Primary (Send, New session) uses `--accent` fill with `#0d0d0d`
  text at 28px height. Icon buttons are 24px square, borderless.
- **Rail**: `--bg-deep`, one hairline right edge. Header is a 10px eyebrow plus a ghost Settings button.
  Rows are 30px, 6px radius, no separators; the active row is `--bg-active` with `--text-base`.
- **Transcript**: a centred column, `max-width: 760px`, 24px gutters, 13.5px/1.6. Notes have no label
  box: a 2px left rule in `--line-strong`, 12.5px `--text-muted`, tight spacing.
- **Composer**: one container, `--bg-layer` at 40%, 1px `--line`, radius 10px, focus-within border
  `--line-strong`. No "PROMPT" eyebrow. Textarea transparent, 13.5px/1.55, min 2 rows. Bottom row:
  a ghost `Attach` control, the hint at 11px `--text-faint` on **one line** (`white-space: nowrap;
  overflow: hidden; text-overflow: ellipsis`), then Send.
- **Header**: 14px medium title, 11px faint meta underneath, no 28px heading; session controls as ghost
  11px text buttons on the right; `IDLE`/`RUNNING` as an 10px uppercase faint label, not a badge.

## One failure, one place

- A handler failure is a transcript note, drawn once.
- The bottom status line is for turn/stream state only (`IDLE`, `RUNNING`, transport loss).
- Boot calls (`settings.get`, `model.list`, `session.list`) never raise the banner.
