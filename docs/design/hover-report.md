# Hover audit

Commit `95c7734` · `bun scripts/hover-audit.ts` · 1440x900 · both themes · agent-browser CDP mouse.

Every visible interactive element is measured at rest, hovered with the browser's own pointer, and measured again.
The delta covers `color`, `background-color`, `border-color`, `box-shadow`, `transform`, `opacity`, `text-decoration`, `cursor`;
`background-image` is read as well so a gradient cannot hide behind the eight.

A no-hover verdict requires the element, its ancestors and its whole subtree to stay unchanged;
a child revealed by `opacity`, `visibility` or `display` is hover feedback, not a miss.

During the pass the transcript viewport is capped at 300px so its tail-pin cannot undo `scrollIntoView`;
element styles are untouched, and the cap is restored before the next surface. Reduced motion is emulated
so scroll and transitions settle instantly; no colour or state rule reads it.

## Rules

- `no-hover`: the element, its ancestors and its whole subtree are unchanged under the pointer.
- `focus-only`: a text field with no hover but a `:focus-visible` border, outline or ring change. A pass; a text field owes focus, not hover.
- `fill-in-card`: a non-list row that fills inside a bordered container. List rows inside `[role="list"]`, `[role="listbox"]`, `ul`/`ol`, `.pick-list`, `.session-list` or `.file-list` are exempt: the fill is the pointer affordance.
- `forbidden`: a hover box-shadow, gradient background or moving transform.

## Totals

| theme | checked | ok | no-hover | forbidden | fill-in-card | focus-only | double-state | skipped |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| dark | 279 | 202 | 30 | 0 | 0 | 47 | 0 | 315 |
| light | 279 | 202 | 30 | 0 | 0 | 47 | 0 | 315 |

`hover: 558 checked · 404 ok · 60 no-hover · 0 forbidden · 0 fill-in-card · 94 focus-only · 0 double-state`

Surfaces: dark default 52 · files 7 · models 11 · settings 184 · palette 25; light default 52 · files 7 · models 11 · settings 184 · palette 25.

## Non-ok


- dark/default · `details.tr-item.tr-reasoning` "Message row — Tab reaches its actions" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/default · `div.tr-item.tr-note` "Message row — Tab reaches its actions" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `select.field-input.provider-select` "Provider" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `select.field-input` "Model" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `input` "Enable openrouter/stealth/crouton-alpha" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `input` "Enable openrouter/anthropic/claude-sonnet-4.5" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `input` "Enable openrouter/deepseek/deepseek-v4.1-flash" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `select.field-input` "Language" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `select.field-input` "shbashzsh" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `input.field-input.field-checkbox` "" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `input.field-input.field-checkbox` "" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `input.field-input.field-checkbox` "" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `select.field-input` "Timeline width" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `select.field-input` "Timeline density" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `select.field-input` "Timeline background" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `button.appearance-rail-move` "Move Sessions down" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `input` "Show Files rail tab" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `button.appearance-rail-move` "Move Files up" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `button.appearance-rail-move` "Move Files down" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `input` "Show Sources rail tab" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `button.appearance-rail-move` "Move Sources up" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `select.field-input` "Session tabs" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `input.field-input.field-checkbox` "Reduce motion" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `select.field-input` "Theme" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `select.field-input` "Font" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `input.field-input.field-checkbox` "Spellcheck in composer" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `input.field-input.field-checkbox` "Loopback server" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `select.field-input` "Auto-approve mode" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `button` "Save settings" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- dark/settings · `select.field-input` "MCP transport" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/default · `details.tr-item.tr-reasoning` "Message row — Tab reaches its actions" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/default · `div.tr-item.tr-note` "Message row — Tab reaches its actions" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `select.field-input.provider-select` "Provider" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `select.field-input` "Model" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `input` "Enable openrouter/stealth/crouton-alpha" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `input` "Enable openrouter/anthropic/claude-sonnet-4.5" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `input` "Enable openrouter/deepseek/deepseek-v4.1-flash" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `select.field-input` "Language" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `select.field-input` "shbashzsh" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `input.field-input.field-checkbox` "" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `input.field-input.field-checkbox` "" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `input.field-input.field-checkbox` "" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `select.field-input` "Timeline width" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `select.field-input` "Timeline density" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `select.field-input` "Timeline background" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `button.appearance-rail-move` "Move Sessions down" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `input` "Show Files rail tab" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `button.appearance-rail-move` "Move Files up" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `button.appearance-rail-move` "Move Files down" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `input` "Show Sources rail tab" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `button.appearance-rail-move` "Move Sources up" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `select.field-input` "Session tabs" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `input.field-input.field-checkbox` "Reduce motion" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `select.field-input` "Theme" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `select.field-input` "Font" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `input.field-input.field-checkbox` "Spellcheck in composer" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `input.field-input.field-checkbox` "Loopback server" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `select.field-input` "Auto-approve mode" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `button` "Save settings" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants
- light/settings · `select.field-input` "MCP transport" — **no-hover** · no computed change under the pointer · no computed change in the element, ancestors or descendants

Transcript rows: 20/20 with `.tr-actions` report ok; 4/4 without stay no-hover.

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


- dark/default · `button.rail-tab.is-active.is-underlined` "Sessions" — no second state · no hover paint over the marker
- dark/default · `li.session-row.is-active` "Fix poll cursor after reloadperch-crust · 8m ago" — no second state · no hover paint over the marker
- dark/default · `button.session-title` "Fix poll cursor after reload" — no second state · no hover paint over the marker
- dark/default · `button.tab` "Fix poll cursor after reload — Alt+Shift+arrows " — no second state · no hover paint over the marker
- dark/models · `button.pick-variant-btn.is-active` "Medium" — no second state · background-color rgb(24, 33, 45) -> rgb(48, 48, 48) · s: background-color rgb(24, 33, 45) -> rgb(48, 48, 48)
- dark/models · `div.pick-row.pick-model.pick-active.pick-accent-bar` "☆openrouter/stealth/crouton-alphacurrent" — no second state · no hover paint over the marker
- dark/settings · `button.settings-index-link` "About" — no second state · color rgb(133, 146, 163) -> rgb(245, 245, 245) · background-color rgba(0, 0, 0, 0) -> rgb(48, 48, 48) · border-color rgb(133, 146, 163) rgb(133, 146, 163) rgb(133, 146, 163) rgba(0, 0, 0, 0) -> rgb(245, 245, 245) rgb(245, 245, 245) rgb(245, 245, 245) rgba(0, 0, 0, 0) · s: color rgb(133, 146, 163) -> rgb(245, 245, 245) · background-color rgba(0, 0, 0, 0) -> rgb(48, 48, 48) · border-color rgb(133, 146, 163) rgb(133, 146, 163) rgb(133, 146, 163) rgba(0, 0, 0, 0) -> rgb(245, 245, 245) rgb(245, 245, 245) rgb(245, 245, 245) rgba(0, 0, 0, 0)
- dark/palette · `div.pick-row.pick-active.pick-accent-bar` "New session" — no second state · no hover paint over the marker
- light/default · `button.rail-tab.is-active.is-underlined` "Sessions" — no second state · no hover paint over the marker
- light/default · `li.session-row.is-active` "Fix poll cursor after reloadperch-crust · 8m ago" — no second state · no hover paint over the marker
- light/default · `button.session-title` "Fix poll cursor after reload" — no second state · no hover paint over the marker
- light/default · `button.tab` "Fix poll cursor after reload — Alt+Shift+arrows " — no second state · no hover paint over the marker
- light/models · `button.pick-variant-btn.is-active` "Medium" — no second state · background-color rgb(233, 237, 243) -> rgb(225, 230, 239) · s: background-color rgb(233, 237, 243) -> rgb(225, 230, 239)
- light/models · `div.pick-row.pick-model.pick-active.pick-accent-bar` "☆openrouter/stealth/crouton-alphacurrent" — no second state · no hover paint over the marker
- light/settings · `button.settings-index-link` "About" — no second state · color rgb(73, 84, 99) -> rgb(16, 21, 33) · background-color rgba(0, 0, 0, 0) -> rgb(225, 230, 239) · border-color rgb(73, 84, 99) rgb(73, 84, 99) rgb(73, 84, 99) rgba(0, 0, 0, 0) -> rgb(16, 21, 33) rgb(16, 21, 33) rgb(16, 21, 33) rgba(0, 0, 0, 0) · s: color rgb(73, 84, 99) -> rgb(16, 21, 33) · background-color rgba(0, 0, 0, 0) -> rgb(225, 230, 239) · border-color rgb(73, 84, 99) rgb(73, 84, 99) rgb(73, 84, 99) rgba(0, 0, 0, 0) -> rgb(16, 21, 33) rgb(16, 21, 33) rgb(16, 21, 33) rgba(0, 0, 0, 0)
- light/palette · `div.pick-row.pick-active.pick-accent-bar` "New session" — no second state · no hover paint over the marker

## Exemptions


- dark/default · `button.rail-tab.is-active.is-underlined` "Sessions" — active state is already shown; hover is intentionally suppressed
- dark/default · `button.session-title` "Fix poll cursor after reload" — active state is already shown; hover is intentionally suppressed
- dark/models · `div.pick-row.pick-model.pick-active.pick-accent-bar` "☆openrouter/stealth/crouton-alphacurrent" — active state is already shown; hover is intentionally suppressed
- dark/palette · `div.pick-row.pick-active.pick-accent-bar` "New session" — active state is already shown; hover is intentionally suppressed
- light/default · `button.rail-tab.is-active.is-underlined` "Sessions" — active state is already shown; hover is intentionally suppressed
- light/default · `button.session-title` "Fix poll cursor after reload" — active state is already shown; hover is intentionally suppressed
- light/models · `div.pick-row.pick-model.pick-active.pick-accent-bar` "☆openrouter/stealth/crouton-alphacurrent" — active state is already shown; hover is intentionally suppressed
- light/palette · `div.pick-row.pick-active.pick-accent-bar` "New session" — active state is already shown; hover is intentionally suppressed

## Scope

Visible elements only: `skipped` counts hidden, clipped, sub-8px, `aria-disabled` and disabled elements.
The pass opens the default rail, Files, the model picker, settings (one pass over every section) and the
command palette (opened by its in-page chord, no OS key). No surface needs a live backend.
