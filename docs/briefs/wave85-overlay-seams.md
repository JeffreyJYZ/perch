# Wave 85 — openers for the two new overlays, for real frames

**Load `crust` first.** HEAD `7220028`. One lane. No app launch, no network. 200-line cap.

Both extras work but cannot be reached by the screen seam, so they cannot be photographed:

- `public/ui/palette.js` mounts the all-session overlay on `ctx.sessionSearch` but nothing else can open it.
- `public/ui/snippets.js` returns `{ open, close, … }`, and `composer-addons.js` discards that value.

## Job

- `composer-addons.js`: keep the snippets control on `ctx.snippets` (mount assignment, no behaviour change).
- `public/ui/commands.js`: two front-end cases — `sessionSearch.open` calls `ctx.sessionSearch?.open?.()`;
  `snippets.open` calls `ctx.snippets?.open?.()`. No backend command, no prompt path.
- `src/screens.ts`: map `search-all` → `sessionSearch.open` and `snippets` → `snippets.open`; like every other
  mapping they must be refused in a built bundle.
- Tests: both screen maps return the action and refuse with a bundle marker; each command case calls the
  control once when present and does nothing when absent.

## Rules

`rg`, never `grep` · no new dependencies · every file ≤ 200 lines · four gates in the foreground with exit codes ·
quote the two mappings and the two command delegations.
