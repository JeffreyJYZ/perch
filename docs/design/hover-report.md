# Hover audit

Commit `4063ad4` · `bun scripts/hover-audit.ts` · 1440x900 · both themes · agent-browser CDP mouse.

Every visible interactive element is measured at rest, hovered with the browser's own pointer, and measured again.
The delta covers `color`, `background-color`, `border-color`, `box-shadow`, `transform`, `opacity`, `text-decoration`, `cursor`;
`background-image` is read as well so a gradient cannot hide behind the eight.

A no-hover verdict requires the element, its ancestors and its whole subtree to stay unchanged;
a child revealed by `opacity`, `visibility` or `display` is hover feedback, not a miss.

During the pass the transcript viewport is capped at 300px so its tail-pin cannot undo `scrollIntoView`;
element styles are untouched, and the cap is restored before the next surface. Reduced motion is emulated
so scroll and transitions settle instantly; no colour or state rule reads it.

## Rules

- `no-hover`: only an app-styled interactive element whose element, ancestors and whole subtree are unchanged.
- `focus-only`: a text field with no hover but a `:focus-visible` border, outline or ring change. A pass; a text field owes focus, not hover.
- `platform-painted`: a native control with no app `:hover` rule. The platform painter owns its hover and computed style cannot see it; not a defect.
- `not-interactive`: an inert row — no disclosure, click handler, button role or action holder (a transcript note, the scroll container); no hover owed. A `<details>` reasoning row is interactive without actions.
- `fill-in-card`: a non-list row that fills inside a bordered container. List rows inside `[role="list"]`, `[role="listbox"]`, `ul`/`ol`, `.pick-list`, `.session-list` or `.file-list` are exempt: the fill is the pointer affordance.
- `forbidden`: a hover box-shadow, gradient background or moving transform.

## Totals

| theme | checked | ok | no-hover | forbidden | fill-in-card | focus-only | platform-painted | not-interactive | double-state | skipped |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| dark | 279 | 208 | 0 | 0 | 0 | 47 | 23 | 1 | 0 | 315 |
| light | 279 | 208 | 0 | 0 | 0 | 47 | 23 | 1 | 0 | 315 |

`hover: 558 checked · 416 ok · 0 no-hover · 0 forbidden · 0 fill-in-card · 94 focus-only · 46 platform-painted · 2 not-interactive · 0 double-state`

Surfaces: dark default 52 · files 7 · models 11 · settings 184 · palette 25; light default 52 · files 7 · models 11 · settings 184 · palette 25.

## Non-ok

None.

## Platform-painted


- dark/settings · `select.field-input.provider-select` ×1 — no app hover rule; platform paints hover
- dark/settings · `select.field-input` ×11 — no app hover rule; platform paints hover
- dark/settings · `input` ×5 — no app hover rule; platform paints hover
- dark/settings · `input.field-input.field-checkbox` ×6 — no app hover rule; platform paints hover
- light/settings · `select.field-input.provider-select` ×1 — no app hover rule; platform paints hover
- light/settings · `select.field-input` ×11 — no app hover rule; platform paints hover
- light/settings · `input` ×5 — no app hover rule; platform paints hover
- light/settings · `input.field-input.field-checkbox` ×6 — no app hover rule; platform paints hover

## Not interactive


- dark/default · `div.tr-item.tr-note` "Message row — Tab reaches its actions" — inert row: no disclosure, click handler, role or action holder
- light/default · `div.tr-item.tr-note` "Message row — Tab reaches its actions" — inert row: no disclosure, click handler, role or action holder

Transcript rows: 20/20 with `.tr-actions` report ok; 2/4 without actions are disclosures that report ok; 2/4 are inert.

## Text fields


- dark/default · `input.session-filter` "Search sessions" — hover focus-only · focus-visible true · outline-style none -> solid
- dark/default · `textarea.composer-input` "Prompt" — hover focus-only · focus-visible true · outline-style none -> solid
- dark/models · `input.pick-input` "Filter models" — hover focus-only · focus-visible true · outline-style none -> solid · border-color rgb(82, 82, 82) rgb(82, 82, 82) oklab(0.58434 -0.101494 0.0284597) -> rgb(82, 82, 82) rgb(82, 82, 82) rgb(47, 143, 107)
- dark/settings · `input.field-input` ×42 — hover focus-only · focus-visible true · outline-style none -> solid
- dark/settings · `input.field-input.worktree-filter-input` "" — hover focus-only · focus-visible true · outline-style none -> solid
- dark/palette · `input.pick-input` "Filter commands" — hover focus-only · focus-visible true · outline-style none -> solid · border-color rgb(82, 82, 82) rgb(82, 82, 82) oklab(0.58434 -0.101494 0.0284597) -> rgb(82, 82, 82) rgb(82, 82, 82) rgb(47, 143, 107)
- light/default · `input.session-filter` "Search sessions" — hover focus-only · focus-visible true · outline-style none -> solid
- light/default · `textarea.composer-input` "Prompt" — hover focus-only · focus-visible true · outline-style none -> solid
- light/models · `input.pick-input` "Filter models" — hover focus-only · focus-visible true · outline-style none -> solid · border-color rgb(155, 166, 184) rgb(155, 166, 184) oklab(0.515203 -0.100955 0.0275157) -> rgb(155, 166, 184) rgb(155, 166, 184) rgb(15, 122, 88)
- light/settings · `input.field-input` ×42 — hover focus-only · focus-visible true · outline-style none -> solid
- light/settings · `input.field-input.worktree-filter-input` "" — hover focus-only · focus-visible true · outline-style none -> solid
- light/palette · `input.pick-input` "Filter commands" — hover focus-only · focus-visible true · outline-style none -> solid · border-color rgb(155, 166, 184) rgb(155, 166, 184) oklab(0.515203 -0.100955 0.0275157) -> rgb(155, 166, 184) rgb(155, 166, 184) rgb(15, 122, 88)

## Active + hover


- dark/default · `button.rail-tab.is-active.is-underlined` "Sessions" — no second state · color rgb(232, 237, 245) -> rgb(47, 143, 107) · border-color rgb(232, 237, 245) rgb(232, 237, 245) rgb(47, 143, 107) -> rgb(47, 143, 107) · s: color rgb(232, 237, 245) -> rgb(47, 143, 107) · border-color rgb(232, 237, 245) rgb(232, 237, 245) rgb(47, 143, 107) -> rgb(47, 143, 107)
- dark/default · `li.session-row.is-active` "Fix poll cursor after reloadperch-crust · 8m ago" — no second state · no hover paint over the marker
- dark/default · `button.session-title` "Fix poll cursor after reload" — no second state · no hover paint over the marker
- dark/default · `button.tab` "Fix poll cursor after reload — Alt+Shift+arrows " — no second state · no hover paint over the marker
- dark/models · `button.pick-variant-btn.is-active` "Medium" — no second state · background-color rgb(24, 33, 45) -> rgb(48, 48, 48) · s: background-color rgb(24, 33, 45) -> rgb(48, 48, 48)
- dark/models · `div.pick-row.pick-model.pick-active.pick-accent-bar` "☆openrouter/stealth/crouton-alphacurrent" — no second state · no hover paint over the marker
- dark/settings · `button.settings-index-link` "About" — no second state · color rgb(232, 237, 245) -> rgb(245, 245, 245) · background-color rgba(0, 0, 0, 0) -> rgb(48, 48, 48) · border-color rgb(232, 237, 245) rgb(232, 237, 245) rgb(232, 237, 245) rgb(47, 143, 107) -> rgb(245, 245, 245) rgb(245, 245, 245) rgb(245, 245, 245) rgba(0, 0, 0, 0) · s: color rgb(232, 237, 245) -> rgb(245, 245, 245) · background-color rgba(0, 0, 0, 0) -> rgb(48, 48, 48) · border-color rgb(232, 237, 245) rgb(232, 237, 245) rgb(232, 237, 245) rgb(47, 143, 107) -> rgb(245, 245, 245) rgb(245, 245, 245) rgb(245, 245, 245) rgba(0, 0, 0, 0)
- dark/palette · `div.pick-row.pick-active.pick-accent-bar` "New session" — no second state · no hover paint over the marker
- light/default · `button.rail-tab.is-active.is-underlined` "Sessions" — no second state · color rgb(16, 21, 33) -> rgb(15, 122, 88) · border-color rgb(16, 21, 33) rgb(16, 21, 33) rgb(15, 122, 88) -> rgb(15, 122, 88) · s: color rgb(16, 21, 33) -> rgb(15, 122, 88) · border-color rgb(16, 21, 33) rgb(16, 21, 33) rgb(15, 122, 88) -> rgb(15, 122, 88)
- light/default · `li.session-row.is-active` "Fix poll cursor after reloadperch-crust · 8m ago" — no second state · no hover paint over the marker
- light/default · `button.session-title` "Fix poll cursor after reload" — no second state · no hover paint over the marker
- light/default · `button.tab` "Fix poll cursor after reload — Alt+Shift+arrows " — no second state · no hover paint over the marker
- light/models · `button.pick-variant-btn.is-active` "Medium" — no second state · background-color rgb(233, 237, 243) -> rgb(225, 230, 239) · s: background-color rgb(233, 237, 243) -> rgb(225, 230, 239)
- light/models · `div.pick-row.pick-model.pick-active.pick-accent-bar` "☆openrouter/stealth/crouton-alphacurrent" — no second state · no hover paint over the marker
- light/settings · `button.settings-index-link` "About" — no second state · color rgb(73, 84, 99) -> rgb(16, 21, 33) · background-color rgba(0, 0, 0, 0) -> rgb(225, 230, 239) · border-color rgb(73, 84, 99) rgb(73, 84, 99) rgb(73, 84, 99) rgba(0, 0, 0, 0) -> rgb(16, 21, 33) rgb(16, 21, 33) rgb(16, 21, 33) rgba(0, 0, 0, 0) · s: color rgb(73, 84, 99) -> rgb(16, 21, 33) · background-color rgba(0, 0, 0, 0) -> rgb(225, 230, 239) · border-color rgb(73, 84, 99) rgb(73, 84, 99) rgb(73, 84, 99) rgba(0, 0, 0, 0) -> rgb(16, 21, 33) rgb(16, 21, 33) rgb(16, 21, 33) rgba(0, 0, 0, 0)
- light/palette · `div.pick-row.pick-active.pick-accent-bar` "New session" — no second state · no hover paint over the marker

## Exemptions


- dark/default · `button.session-title` "Fix poll cursor after reload" — active state is already shown; hover is intentionally suppressed
- dark/models · `div.pick-row.pick-model.pick-active.pick-accent-bar` "☆openrouter/stealth/crouton-alphacurrent" — active state is already shown; hover is intentionally suppressed
- dark/palette · `div.pick-row.pick-active.pick-accent-bar` "New session" — active state is already shown; hover is intentionally suppressed
- light/default · `button.session-title` "Fix poll cursor after reload" — active state is already shown; hover is intentionally suppressed
- light/models · `div.pick-row.pick-model.pick-active.pick-accent-bar` "☆openrouter/stealth/crouton-alphacurrent" — active state is already shown; hover is intentionally suppressed
- light/palette · `div.pick-row.pick-active.pick-accent-bar` "New session" — active state is already shown; hover is intentionally suppressed

## Scope

Visible elements only: `skipped` counts hidden, clipped, sub-8px, `aria-disabled` and disabled elements.
The pass opens the default rail, Files, the model picker, settings (one pass over every section) and the
command palette (opened by its in-page chord, no OS key). No surface needs a live backend.
