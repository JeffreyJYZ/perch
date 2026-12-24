# Wave 65 — the three section-frame defects

**Load `crust` and `modern-web-guidance` first.** HEAD `43c000c`. Two lanes, disjoint files.
Frames: `docs/design/preview/settings-extensions.png`, `settings-about.png`, `settings-appearance.png`.
No app launches, no network.

| lane | owns | defects |
| --- | --- | --- |
| skills | `src/agent/skills/parse.ts`, `public/ui/settings-skills.js`, tests | YAML block scalars; unbounded descriptions; width |
| layout | `public/ui/about-pane.css`, `public/ui/settings-rows.css` (or settings-pane.css if that is where rows live), tests | About path cells; Appearance zoom row |

## skills

- Skill frontmatter descriptions are YAML scalars. `description: >` (folded) and `description: |`
  (literal) must be read as block scalars: collect the indented continuation lines, join with spaces for
  `>` and newlines for `|`, strip the chomping indicator (`>-`, `|-`) and the trailing newline. Today the
  value comes out as the literal `">"`, which is why the pane shows a lone chevron.
- The pane clamps a description to two lines with the full text in `title`, so 279 skills stay scannable;
  a row's name, clamped description and mono root are one card, and no card may paint past the drawer's
  content width (`min-width: 0` on the grid item, `overflow-wrap: anywhere` on the root).
- Tests: `description: >` folds two lines into one string; `description: |` keeps the newline; `>-` and
  `|-` strip the indicator; the pane clamps with a class/style and sets `title` to the full text; a long
  root wraps rather than widening the card.

## layout

- About: a row is `display: grid; grid-template-columns: minmax(96px, auto) minmax(0, 1fr); align-items:
  center; gap: 12px`. The value wraps at path separators rather than per character: `min-width: 0;
  overflow-wrap: anywhere; word-break: normal`, and Copy sits with the value, not centred in a tall tower.
  Data directory and Log path must read as two lines, not eight.
- Appearance: `.appearance-rail-row` is `display: flex; align-items: center; flex-wrap: wrap; gap: 8px`,
  its label `flex: 1 1 auto; margin: 0`, and the Page zoom value/Reset share that row without overlap; the
  Up/Down buttons keep the bordered 12px action look.
- Tests: the About row rule has two columns and `minmax(0, 1fr)`; the path style has `min-width: 0` and
  `overflow-wrap: anywhere`; the appearance row is flex with a wrap and gap; no rule uses `position:
  absolute` for these rows.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network · no app
launch · `rg` not `grep` · report the scalar rules, the two layout rules, and the four exit codes.
