# Wave 93c — the token layer, additive and inert

**Load `crust` first.** HEAD `b50583d`. The target still is `docs/design/mock/shell.png` and its palette is
quoted below — those values are fixed, do not invent new ones.

## Job

Create `public/ui/tokens.css` as the single source of colour, type, space, radius and hairline tokens, and
link it from the app's HTML entry **before** every other stylesheet so later sheets can consume it.

Additive only: every existing declaration keeps working untouched. This wave changes zero pixels.

Exact values (from the approved still):

```
canvas #0b0f16   panel #121821   raised #18212d
hairline #26303d   hairline-strong #3a4655
text #e8edf5   text-2 #afbacb   text-3 #8592a3
accent #5e9eff   accent-soft rgba(94,158,255,.13)   on-accent #07101c
success #6fd39b  success-soft rgba(111,211,155,.10)
warning #e6b45c  warning-soft rgba(230,180,92,.10)
danger  #f0736a  danger-soft  rgba(240,115,106,.10)
syntax: keyword #e5a96b  function #79b8ff  type #67c7c1  string #9ece82
        number #e8c27a  comment #6e7b8b  punctuation #c2cad6
```

Type: mono stack `ui-monospace, SFMono-Regular, Menlo, monospace`; sans stack
`ui-sans-serif, -apple-system, system-ui, "Segoe UI", sans-serif`. Steps micro 11/16 · xs 12/16 · sm 13/20 ·
md 14/20 · lg 16/24 · prose 13/20 sans · code 12/20 mono. Space on a 4px grid, rows 28/32, radii 4,
hairlines 1px.

Name tokens with one prefix and one shape (`--p-<group>-<name>`) so they cannot collide with existing names,
and expose both a raw ramp and semantic aliases (`--p-bg-canvas`, `--p-fg-1`, `--p-line`, `--p-accent`).

## Tests

- A bun test reads `public/ui/tokens.css` and asserts every value above is present and exact.
- A bun test asserts the HTML entry links `tokens.css` before any other `.css`, so a later sheet can rely on it.
- A bun test asserts no token is declared twice.

## Rules

`rg`, never `grep`. No new dependencies. Every file ≤ 200 lines, tests included — split the token file by group
if it overflows. Four gates in the foreground with exit codes. Do not launch the app, do not touch
`docs/design/`.

## Report

The token file paths with line counts, the three quoted assertions, and the four exit codes.
