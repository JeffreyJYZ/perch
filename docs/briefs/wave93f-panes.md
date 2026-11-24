# Wave 93f — panes, overlays, dialogs

**Load `crust` first.** HEAD `0cf0955`. Target: `docs/design/mock/shell.png`. Tokens in
`public/ui/tokens.css` (prefix `--p-`), linked first.

## Owns

- Right pane: context meter (bar + used/limit/cost figures), branch block, files-in-context list, todo list,
  session counter footer.
- Overlay shell and every modal: backdrop, panel, header/body/footer, close affordance, scroll region.
- Dialog primitives: command palette, model picker, folder picker, details dialog, cheat sheet, digest, notes,
  quick-open — their frame and list rows only.

## Not yours

Rail, header, composer (frame lane). Transcript rows, tool/diff/thinking/error blocks (transcript lane).
`public/index.html` — do not edit it; register your stylesheet from your own module.

## How

- New styling in `public/ui/panes.css` + `public/ui/overlay.css` (split further if over 200 lines each).
  Register from your module with one stable link id, tested for single insertion across two mounts.
- Colours only from `--p-` tokens. Mono for labels, numbers, ids; sans only for long prose. Tabular figures
  for every number in the pane.
- Meters use the accent with a soft track; semantic colours only where a threshold actually means something
  (near limit = warning, over = danger).
- Backdrop dims the app, never blurs or gradients it. Panel hairline, radius 4, no shadow theatre.
- Empty states are designed: "No files pinned", empty todo, empty search results — one line of copy plus a
  quiet hint, never a blank box.

## Tests

DOM tests: context meter width follows the percentage and crosses its threshold classes; todo rows render
checked/unchecked; overlay opens/closes and traps focus; each dialog renders its empty state; one test asserts
a single stylesheet link per file after two mounts.

## Rules

`rg`, never `grep`. No new dependencies. Every file ≤ 200 lines including tests. Four gates in the foreground
with exit codes. Do not launch the app, do not touch `docs/design/`.

## Report

Files with line counts, quoted assertions, four exit codes, tokens added.
