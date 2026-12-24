# Wave 48 — re-skin to ai-client-oss

**Load `crust` and `modern-web-guidance` first.** HEAD `fc7417f`.
**Read `docs/design/ai-client-oss-reference.md` before writing a value** — it carries the tokens, the type
scale, the shape rules and the composition rules extracted from the reference screenshots and classes.
No app launches, no network, no credentials. CSS-first: do not rename classes or change markup unless a
rule below says so.

| lane | owns | job |
| --- | --- | --- |
| tokens | `public/style.css` | the ramp, mono everywhere, shared controls |
| transcript | `public/ui/transcript.css`, `composer.css`, `queue-strip.css`, `activity-chips.css`, `goal-line.css`, `meter.css`, `todo-pill.css` | messages, composer bar, above-composer row |
| settings | `public/ui/settings-pane.css` (split if it would pass 200), `palette.css`, `model-picker.css`, `mcp-dialog.css`, `session-details.css`, `home.css`, `onboarding.css`, `keys.css`, `connect-pane.css` | settings, dialogs, home |
| rail | `public/ui/sidebar.css`, `panels.css`, `tabs.css`, `file-tree.css`, `file-actions.css`, `debug-bar.css`, `project-groups.css`, `project-picker.css` | rail, tabs, panels, popovers |

## tokens (`public/style.css`)

- Replace the palette with the doc's: `--bg-base #0a0a0a`, `--bg-deep #171717`, `--bg-layer #262626`,
  `--bg-hover #303030`, `--bg-active #3a3a3a`, `--text-base #f5f5f5`, `--text-muted #a3a3a3`,
  `--text-faint #737373`, `--line #404040`, `--line-strong #525252`, `--accent #60a5fa`,
  `--accent-text #93c5fd`, `--danger #fca5a5`, plus `--user-fill` and `--code-fill`. Light theme: the same
  ramp on `#fafafa` paper with `#0a0a0a` ink and blue-600 text.
- **One family**: define `--mono` first, then `--ui: var(--mono);` so every stylesheet written against
  `--ui` becomes mono. Body is `13px/1.5`. Keep `--scale` exactly as it is.
- Shared controls: `border-radius: 4px` (a `--radius` token), buttons `1px solid var(--line)` with
  `4px 10px` padding and 12px text; `button.primary` is the reference's filled action — `background:
  var(--text-base); color: var(--bg-base)` — not the blue accent. Inputs and textareas are
  `1px solid var(--line)` on `var(--bg-deep)`, focus border `var(--line-strong)`. Links use
  `--accent-text`; the focus ring stays `--accent`.
- `.app` rail becomes `240px`. `.main-head` keeps its hairline but its h1 is 13px/500 and its meta row is
  11px mono faint. `.eyebrow` keeps 10px uppercase at `0.1em`.
- No rule in this file may use a shadow or a gradient.

## transcript

- The transcript column is centred to `max-width: 48rem`, with 16px side padding.
- A message is a card: `border-radius: 6px`, `padding: 8px 12px`, `max-width: 80%`. User messages align
  right and use `background: var(--user-fill)`; assistant messages align left on `var(--bg-layer)`;
  notes stay on `var(--bg-deep)` with a hairline.
- `.tr-label` is 10px uppercase, `0.1em`, `--text-faint`, 4px below the card's top edge.
- Reasoning keeps its `<details>` but reads as the reference's: `1px solid var(--line)` on `--bg-deep`,
  summary 10px uppercase faint, body 12px italic muted.
- Tool cards: a bordered row (`1px solid var(--line)`, radius 4) with the name in mono 12px, args 11px
  faint, output collapsed; no fill.
- The composer is a bar: `border-top: 1px solid var(--line)`, `background: var(--bg-deep)`, its inner
  column `max-width: 48rem` centred, textarea `1px solid var(--line)` on `var(--bg-base)` with radius 4,
  the send control filled. Queue strip, chips, goal line, meter and todo pill keep their structures and
  take the same type and border language; a chip is a 11px bordered ghost.
- Every font-size stays inside the doc's 10/11/12/13 scale times `var(--scale)`.

## settings and dialogs

- Settings sections are an uppercase 10px head over a hairline, content in a centred column; each grouped
  row is `1px solid var(--line)` on `--bg-layer`, radius 4, 12px padding, actions right-aligned and
  bordered, 12px.
- The palette, model picker, MCP dialog, session details, home and onboarding follow the same card and
  label rules, and every dialog is a bordered panel on `--bg-base` with no shadow. `::backdrop` is
  `rgba(0, 0, 0, 0.6)`.
- Keys pane rows become the same bordered rows; a chord value renders in mono on `--bg-deep`.
- If a file would pass 200 lines, split it by surface (for example `settings-pane.css` into
  `settings-pane.css` + `settings-rows.css`) and import the new file from `public/index.html` beside the
  existing link — never trim rules to fit.

## rail

- The rail is `--bg-deep` with a right hairline, its head an uppercase 10px label with the same
  `+ New`-style bordered action the reference uses.
- Session rows are 28px, radius 4, name 500 at 13px, worktree and branch in mono 11px faint; selected is
  `--bg-layer` with `1px solid var(--line-strong)` and no accent bar.
- Tabs are words with a 2px underline on the active tab (the reference's own pattern), not filled pills.
- Panels, the file tree, debug bar and project groups take the hairline-and-card language; file-row actions
  inherit the same popover rules as the palette.

## Rules

200-line cap per file, including tests and CSS · four gates in the foreground with exit codes · no network ·
never launch the app · `rg` not `grep` · report the token block you wrote, one screenshot-level judgement
per surface, and the four exit codes.
