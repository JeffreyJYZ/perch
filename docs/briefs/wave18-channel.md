# Wave 18 — a backend→page channel, and the three edges it closes

**Load `crust` and `modern-web-guidance` first.** HEAD is after waves 14–17. One lane, because every row
touches `src/rpc.ts` or `public/ui/app.js`.

The menus lane found the structural gap: crust has no public backend→page publisher, so a native menu
item cannot open Settings, run Search, or apply a zoom until the page asks. Every future menu item is
blocked on the same thing. Build the channel once, then use it three times.

| # | edge | proof |
| --- | --- | --- |
| 1 | a backend→page mailbox | a menu action appears in the page's next `ui.state` answer and is consumed once |
| 2 | menu Zoom changes the page live | after `zoom +1`, the page's `--scale` and font size change without reload |
| 3 | menu Settings… / Search open their surfaces | the pending action opens the pane; a second poll does not reopen it |
| 4 | menu Redo appears once `redo` exists | item present, calls `redo {id}` — only if `redo` is in `COMMANDS` |

## the channel

- `src/ui-state.ts`: an in-memory queue of `{ id, action, args }` plus `push`, `take` (returns and clears),
  and `peek` for a test. Cap 20; a full queue drops the oldest and logs one `warn`.
- `ui.state` command answers `{ fontSize, theme, pending: Action[] }` — the font size and theme read
  from the settings store, so the page does not need a second settings call per tick.
- The page's existing tick (the one that already refreshes jobs/schedule) calls `ui.state` every
  **1000 ms only while `document.visibilityState === "visible"`**, applies `--scale` and `data-theme`
  when they differ, and dispatches each pending action through the same `ctx.command`/router the palette
  uses. Pending actions are taken once; a duplicate tick cannot run one twice.
- The page must not apply a settings value that equals the one it already has (no `--scale` write per
  tick), and a failed `ui.state` is quiet — the same quiet path the panels use.

## menu items

- Settings… pushes `{ action: "settings.open" }`, Search pushes `{ action: "search.open" }`.
- Zoom In/Out/Actual Size: keep the `zoom` handler writing `settings.fontSize`, and the channel makes it
  live. State the clamp sentence once if it hits 10 or 20.
- Redo: add the item only when `"redo"` is in `COMMANDS`; the menu lane that omitted it named the reason.
- Tests: `take` clears; a page test with a stubbed `ui.state` applies a changed scale and does not
  rewrite an unchanged one; two ticks after one push open the surface once; a failed `ui.state` writes
  no note and no banner.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app, never move the cursor · `rg` not `grep` · report: the channel's shape, the tick condition, the
menu rows now live, and the four exit codes. If `redo` has not landed by the time you start, leave that
row and say so.
