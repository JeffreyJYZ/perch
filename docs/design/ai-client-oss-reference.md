# ai-client-oss — the visual reference

Source of truth: `~/dev/monorepos/ai-client-oss` (GPL-3.0), its README screenshots
`docs/screenshots/chat.png` and `settings.png`, and the classes in `web/src/ui/Message.tsx`,
`web/src/ui/Composer.tsx`, `web/src/ui/Settings.tsx`.

This is the house reference for perch-crust's look. Read the values and the shape rules here; do not copy
its source files — it is GPL-3.0 and this app carries no licence. Tokens, spacing, casing and composition
are design facts, and those are what this document records.

## What the screenshots show

- One near-black canvas, `#0a0a0a`. Everything else is a neutral tone on top of it.
- **Every character is monospace**, prose included: `ui-monospace, SFMono-Regular, "SF Mono", Menlo,
  Consolas, monospace`. The app reads as a terminal that learned typography, not as a web page.
- A compact top bar: an uppercase app wordmark on the left, then pill controls — mode select, provider
  select, model select, one bordered action, Settings — all the same height, all mono, all 12–13px.
- A fixed left rail titled `CHATS` in 10px uppercase with `0.1em` tracking, a `+ New` button on the same
  line, and session rows as rounded boxes with the current one on a lighter neutral fill.
- Messages sit in the transcript's own column: the user right-aligned in `bg-blue-600/20` with a 10px
  uppercase `YOU` label, the assistant left in `neutral-800` with an `ASSISTANT` label, both `rounded-lg`,
  `max-w-[80%]`, `px-3 py-2`.
- Reasoning is a `<details>` **inside** the assistant block: `rounded border border-neutral-700/60
  bg-neutral-900/60`, summary `text-[10px] uppercase tracking-widest text-neutral-500`, body `text-xs
  italic text-neutral-500`.
- The composer is a bar with a top hairline (`border-t border-neutral-800 bg-neutral-950`), centred to
  `max-w-3xl`: textarea `rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm`, a plain
  attach control, and a filled `Send` button (`bg-neutral-200 text-neutral-900`).
- Settings is a centred column under an uppercase `SETTINGS` label: each section is an uppercase 10px
  heading with `0.1em` tracking over a hairline, then boxed rows (`rounded border`), each row carrying its
  own right-aligned actions (`Add provider`, `Edit`, `Remove`, `Export`, `Copy`, `Import`).
- Status is a word, not a dot: `ACTIVE` sits beside the provider name in the same 10px uppercase.

## Tokens

Tailwind's neutral ramp, used literally by the reference. Map onto this app's existing variables so every
stylesheet keeps its names.

| this app | value | reference equivalent | use |
| --- | --- | --- | --- |
| `--bg-base` | `#0a0a0a` | `neutral-950` | canvas, transcript |
| `--bg-deep` | `#171717` | `neutral-900` | rails, sunken wells, composer field |
| `--bg-layer` | `#262626` | `neutral-800` | assistant cards, selected rows, popovers |
| `--bg-hover` | `#303030` | `neutral-750` (between 800 and 700) | hover |
| `--bg-active` | `#3a3a3a` | — | pressed |
| `--text-base` | `#f5f5f5` | `neutral-100` | content |
| `--text-muted` | `#a3a3a3` | `neutral-400` | secondary |
| `--text-faint` | `#737373` | `neutral-500` | labels, metadata |
| `--line` | `#404040` | `neutral-700` | hairlines, field borders |
| `--line-strong` | `#525252` | `neutral-600` | focus and pressed borders |
| `--accent` | `#60a5fa` | `blue-400` | links, focus ring, selection |
| `--accent-text` | `#93c5fd` | `blue-300` | link hover |
| `--danger` | `#fca5a5` | `red-300` on `red-900/30` | errors |
| `--user-fill` | `rgba(37, 99, 235, 0.20)` | `blue-600/20` | the user's own message |
| `--code-fill` | `rgba(255, 255, 255, 0.08)` | `--app-code-bg` | inline code and fences |

Light theme is the same ramp inverted on `#fafafa` paper: `#0a0a0a` ink, `#e5e5e5` lines, the same blue at
`blue-600` for text and `blue-600/10` for the user's fill. Monospace stays; it is not a dark-mode effect.

## Type

- Family: **one** family for the whole window, `--mono` as defined above. `--ui` resolves to it too, so a
  stylesheet written against `--ui` inherits the reference's voice without edits.
- Scale: 10 (uppercase labels), 11 (metadata), 12 (secondary), 13 (body), 16 (empty-state word only).
  Nothing above 16.
- Labels: 10px, uppercase, `letter-spacing: 0.08em`–`0.1em`, `--text-faint`. Section heads, role labels,
  status words. They are the only uppercase text.
- Body: 13px, `line-height: 1.5`; prose and transcript text are mono too, never a serif or sans face.
- Weight: 400 everywhere, 500 only for an active row or a heading. No bold.
- Numbers, paths, tokens: mono by inheritance, with `font-variant-numeric: tabular-nums` where they align.

## Shape

- Radius: `4px` on buttons, fields and cards; `6px` only on a message block. Nothing is pill-shaped
  except a select's own control, which keeps `4px`.
- Borders are `1px solid var(--line)`; the reference never uses a shadow. A popover is a border on
  `--bg-layer`, not a glow.
- Rhythm: 8px between blocks, 4px inside a control, 12px padding in a card, 16px in a panel.
- Rows: 28px list rows, 36px settings rows, 48px for a row that carries two lines.
- The left rail is fixed at 240px; the transcript column is centred with `max-width: 48rem` inside it.

## Composition rules

1. **One canvas, then cards.** Never paint a second background behind a card; the card is the lighter
   neutral.
2. **A label above every region that changes kind**: a section head, a role label, a status word.
3. **Actions live at the end of the row they act on**, bordered, 12px, one word or two.
4. **The composer is a bar, not a floating card**: hairline on top, sunken field, one filled primary
   action at the end.
5. **Status is written, never implied by colour**: `ACTIVE`, `IDLE`, `FAILED` beside the thing.
6. **Casing carries structure**: uppercase only for the 10px labels; everything else is sentence case.
7. **No gradient, no shadow, no glow, no decorative icon.** One accent colour, and it means a link or a
   focus ring.

## What this changes here

The current window is opencode's slate palette with a sans UI face and blue selection blocks. Adopting
this reference means: the neutral ramp above, mono for all text including prose, uppercase micro-labels,
rounded hairline cards instead of filled bands for messages and settings rows, and the composer bar. The
`theme.js` contract (`data-theme`, `--scale`) does not change — only the values in `public/style.css` and
the surfaces that hardcode a wrong radius or weight.
