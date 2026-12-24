# Wave 121 — prove the last six changes by measurement, no app launches

Everything after `977cafe` lacks pixel evidence: faint-token lift, project-label humanising, settings nav
spy, zoom label, picker panel height, success classifier. Two earlier "green" claims were wrong because the
gate was broken, so tests alone are not accepted here.

Build **one** headless pass that renders the app's own modules — not a launched app, not a screenshot — and
prints measured values. Use the existing test DOM harness (`public/ui/test-dom.js`) plus `linkedom`-style
stubs already in the repo; do not add a dependency.

## Measurements to print (numbers, not booleans)

| # | item | measured value required |
| --- | --- | --- |
| 1 | chip wrap | row count, each chip's `right` vs container content `right`, min gap between adjacent chips |
| 2 | role labels | `You` and `Assistant` contrast ratio against their own bubble, both themes |
| 3 | legacy faint | `--p-base-text-faint` resolved colour and its ratio on panel + raised, both themes |
| 4 | project label | rail sub line text, header label text, for `~/dev/worktrees/perch-crust/capture-123-456` |
| 5 | settings nav | marked item for programmatic opens of `appearance`, `extensions`, `about` |
| 6 | zoom | rendered value string |
| 7 | picker panel | computed height and its arithmetic (head + copy + gap + hint + action + insets + borders) |
| 8 | session row | row height vs content height (no clipping), both themes |

Write it as `scripts/ui-metrics.ts` printing one aligned table, and commit the output to
`docs/design/ui-metrics.md` with the commit sha so the numbers are dated evidence.

## Re-read frames, for what numbers cannot express

Using the frames already on disk at `977cafe`, answer in the same doc: does anything look unfinished that
no rule can catch — a label that reads awkwardly, an empty region, a control with no affordance? One line
each, or `none`.

## Rules

No app launch, no capture, no focus change. Every file ≤ 200 lines. Four gates in the foreground.
