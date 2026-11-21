# Wave 36 — the Window menu, and a peek at a session before opening it

**Load `crust` and `modern-web-guidance` first.** Two lanes, disjoint files.

| lane | owns | row |
| --- | --- | --- |
| window | `src/menu-tree.ts`, `public/ui/app.js`, `public/ui/state-tick.js`, tests | Window menu |
| peek | `src/rpc/extra.ts`, `src/protocol/commands.ts`, `public/ui/sidebar.js`, `sidebar.css`, tests | Sidebar peek |

## window

- Window menu: `Minimize`, `Zoom`, `Close Window`. Each pushes `{ action: "window", args: { op } }` on the
  ui-state channel the page already drains.
- The page's tick handler resolves its own label once (`window.crust.invoke("window", "label")`) and then
  calls `window.minimize` / `window.maximize` / `window.close` with that label. A refused call is one
  console line, never a transcript note.
- `crust.config.ts` grants exactly the three new actions (`window:minimize`, `window:maximize`,
  `window:close`) — not `window:*`.
- Tests: the menu row pushes the right payload; the page handler calls the matching plugin method with
  the resolved label; two actions in one tick run both, once each.

## peek

- `session.peek { id }` → `{ ok, title, worktree, updatedAt, last }`, where `last` is the most recent
  assistant item's text trimmed to 160 characters (empty string when none). Reads the log; writes nothing.
  Refusal: `session.peek needs a session id`.
- Hovering a session row for 500ms shows a popover beside the rail: title (13px), worktree basename and
  relative time (11px faint), then `last` at 12px muted, max 3 lines, ellipsis. It closes on mouseleave,
  on focus moving away, on scroll, and on Escape; a second hover cancels the first timer.
- Keyboard: focusing a row (Tab) with the same 500ms delay shows it too; `aria-describedby` on the row
  points at the popover id while it is shown.
- One peek request per hover, no polling; a refusal draws nothing (the row keeps its title attribute).
- Tests: a hover after 500ms calls `session.peek` once and draws the text; leaving hides it; a fast second
  hover does not produce two calls; Escape hides it and returns focus to the row.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the menu payloads, the grant lines, the peek DOM, and the four codes.
