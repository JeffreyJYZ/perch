# Hover audit

Commit `a46a80f` · `bun scripts/hover-audit.ts` · 1440x900 · both themes · agent-browser CDP mouse.

Every visible interactive element is measured at rest, hovered with the browser's own pointer, and measured again.
The delta covers `color`, `background-color`, `border-color`, `box-shadow`, `transform`, `opacity`, `text-decoration`, `cursor`;
`background-image` is read as well so a gradient cannot hide behind the eight.

During the pass the transcript viewport is capped at 300px so its tail-pin cannot undo `scrollIntoView`;
element styles are untouched, and the cap is restored before the next surface.

## Totals

| theme | checked | ok | no-hover | forbidden | fill-in-card | double-state | skipped |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| dark | 70 | 62 | 6 | 0 | 2 | 0 | 301 |
| light | 70 | 62 | 6 | 0 | 2 | 0 | 301 |

`hover: 140 checked · 124 ok · 12 no-hover · 0 forbidden · 4 fill-in-card`

Surfaces: dark default 52 · files 7 · models 11; light default 52 · files 7 · models 11.

## Non-ok


- dark/default · `input.session-filter` "Search sessions" — **no-hover** · no computed change under the pointer · no computed change in the eight properties
- dark/default · `details.tr-item.tr-reasoning` "Message row — Tab reaches its actions" — **no-hover** · no computed change under the pointer · no computed change in the eight properties
- dark/default · `section.tr-item.tr-tool` "Message row — Tab reaches its actions" — **no-hover** · no computed change under the pointer · no computed change in the eight properties
- dark/default · `div.tr-item.tr-note` "Message row — Tab reaches its actions" — **no-hover** · no computed change under the pointer · no computed change in the eight properties
- dark/default · `textarea.composer-input` "Prompt" — **no-hover** · no computed change under the pointer · no computed change in the eight properties
- dark/models · `input.pick-input` "Filter models" — **no-hover** · no computed change under the pointer · no computed change in the eight properties
- dark/models · `div.pick-row.pick-model` "☆openrouter/anthropic/claude-sonnet-4.5" — **fill-in-card** · hover fills a row already inside div.pick-dialog · background-color rgba(0, 0, 0, 0) -> rgb(24, 33, 45) · s: background-color rgba(0, 0, 0, 0) -> rgb(24, 33, 45)
- dark/models · `div.pick-row.pick-model` "☆openrouter/deepseek/deepseek-v4.1-flash" — **fill-in-card** · hover fills a row already inside div.pick-dialog · background-color rgba(0, 0, 0, 0) -> rgb(24, 33, 45) · s: background-color rgba(0, 0, 0, 0) -> rgb(24, 33, 45)
- light/default · `input.session-filter` "Search sessions" — **no-hover** · no computed change under the pointer · no computed change in the eight properties
- light/default · `details.tr-item.tr-reasoning` "Message row — Tab reaches its actions" — **no-hover** · no computed change under the pointer · no computed change in the eight properties
- light/default · `section.tr-item.tr-tool` "Message row — Tab reaches its actions" — **no-hover** · no computed change under the pointer · no computed change in the eight properties
- light/default · `div.tr-item.tr-note` "Message row — Tab reaches its actions" — **no-hover** · no computed change under the pointer · no computed change in the eight properties
- light/default · `textarea.composer-input` "Prompt" — **no-hover** · no computed change under the pointer · no computed change in the eight properties
- light/models · `input.pick-input` "Filter models" — **no-hover** · no computed change under the pointer · no computed change in the eight properties
- light/models · `div.pick-row.pick-model` "☆openrouter/anthropic/claude-sonnet-4.5" — **fill-in-card** · hover fills a row already inside div.pick-dialog · background-color rgba(0, 0, 0, 0) -> rgb(233, 237, 243) · s: background-color rgba(0, 0, 0, 0) -> rgb(233, 237, 243)
- light/models · `div.pick-row.pick-model` "☆openrouter/deepseek/deepseek-v4.1-flash" — **fill-in-card** · hover fills a row already inside div.pick-dialog · background-color rgba(0, 0, 0, 0) -> rgb(233, 237, 243) · s: background-color rgba(0, 0, 0, 0) -> rgb(233, 237, 243)

## Active + hover


- dark/default · `button.rail-tab.is-active.is-underlined` "Sessions" — no second state · no hover paint over the marker
- dark/default · `li.session-row.is-active` "Fix poll cursor after reloadperch-crust · 8m ago" — no second state · no hover paint over the marker
- dark/default · `button.session-title` "Fix poll cursor after reload" — no second state · no hover paint over the marker
- dark/default · `button.tab` "Fix poll cursor after reload — Alt+Shift+arrows " — no second state · no hover paint over the marker
- dark/models · `button.pick-variant-btn.is-active` "Medium" — no second state · background-color rgb(24, 33, 45) -> rgb(48, 48, 48) · s: background-color rgb(24, 33, 45) -> rgb(48, 48, 48)
- dark/models · `div.pick-row.pick-model.pick-active.pick-accent-bar` "☆openrouter/stealth/crouton-alphacurrent" — no second state · no hover paint over the marker
- light/default · `button.rail-tab.is-active.is-underlined` "Sessions" — no second state · no hover paint over the marker
- light/default · `li.session-row.is-active` "Fix poll cursor after reloadperch-crust · 8m ago" — no second state · no hover paint over the marker
- light/default · `button.session-title` "Fix poll cursor after reload" — no second state · no hover paint over the marker
- light/default · `button.tab` "Fix poll cursor after reload — Alt+Shift+arrows " — no second state · no hover paint over the marker
- light/models · `button.pick-variant-btn.is-active` "Medium" — no second state · background-color rgb(233, 237, 243) -> rgb(225, 230, 239) · s: background-color rgb(233, 237, 243) -> rgb(225, 230, 239)
- light/models · `div.pick-row.pick-model.pick-active.pick-accent-bar` "☆openrouter/stealth/crouton-alphacurrent" — no second state · no hover paint over the marker

## Exemptions


- dark/default · `button.rail-tab.is-active.is-underlined` "Sessions" — active state is already shown; hover is intentionally suppressed
- dark/default · `button.session-title` "Fix poll cursor after reload" — active state is already shown; hover is intentionally suppressed
- dark/default · `button.tab` "Fix poll cursor after reload — Alt+Shift+arrows " — active state is already shown; hover is intentionally suppressed
- dark/models · `div.pick-row.pick-model.pick-active.pick-accent-bar` "☆openrouter/stealth/crouton-alphacurrent" — active state is already shown; hover is intentionally suppressed
- light/default · `button.rail-tab.is-active.is-underlined` "Sessions" — active state is already shown; hover is intentionally suppressed
- light/default · `button.session-title` "Fix poll cursor after reload" — active state is already shown; hover is intentionally suppressed
- light/default · `button.tab` "Fix poll cursor after reload — Alt+Shift+arrows " — active state is already shown; hover is intentionally suppressed
- light/models · `div.pick-row.pick-model.pick-active.pick-accent-bar` "☆openrouter/stealth/crouton-alphacurrent" — active state is already shown; hover is intentionally suppressed

## Scope

Visible elements only: `skipped` counts hidden, clipped, sub-8px and disabled elements. The pass opens the
default rail, the Files pane and the model picker. Settings and the command palette stay closed, so their
rows are outside these totals; that is a scope limit, not a pass.
