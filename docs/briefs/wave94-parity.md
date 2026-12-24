# Wave 94 — did the rebuild break anything that used to work

**Load `crust` first.** HEAD `8e9525e` plus in-flight sibling work. Read-only: change no source, add no test.

`docs/design/opencode-features.md` lists 106 rows — 92 present, 9 out-of-scope, 5 blocked — plus 14 perch-only
extras. The UI was rebuilt across every surface in the last dozen commits. Nobody has checked whether behaviour
survived the skin.

## Job

For each of the 106 rows and each extra, decide from the code and the committed frames whether the behaviour is
still reachable: the control exists, it is wired to the action it claims, and its state is drawn. Do not trust
the inventory's `present` column — it was written before the rebuild.

Flag anything now unreachable or wired to nothing: a button whose action has no handler, a panel that opens
empty because the data source moved, a command removed from the palette, a keybinding that no longer resolves.

## Deliverable

`docs/design/parity-after-rebuild.md`, under 200 lines (add a second file rather than trim):

- a table: row, verdict (`ok` / `broken` / `unverifiable`), evidence (`path:line` or frame path),
- a short list of regressions in user-impact order,
- anything you could not verify and why.

## Rules

- Read-only: no source edit, no build, no app launch, no cursor, no network.
- `rg`, never `grep`; sense every scan to a path.
- Quote a file path and line for every verdict; a frame is evidence only if it is in `docs/design/preview/`.
- Mark a row `broken` only with a concrete path showing the gap — a guess is `unverifiable`.

## Report

The regression list in user-impact order, the counts per verdict, and the path.
