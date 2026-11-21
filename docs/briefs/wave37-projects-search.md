# Wave 37 — recent projects, a session moved to the background, and a search endpoint you can set

**Load `crust` and `modern-web-guidance` first.** Two lanes, disjoint files.

| lane | owns | rows |
| --- | --- | --- |
| projects | `src/rpc/extra.ts`, `src/protocol/commands.ts`, `public/ui/app.js`, `public/ui/tabs.js`, `public/ui/project-picker.js` (new), `.css` (new), `public/index.html`, tests | Project selector, Move to background |
| search | `src/agent/tools/search.ts`, `src/store/settings.ts`, `public/ui/settings.js`, `settings-pane.css`, tests | Web search dialog |

## projects

- `worktree.recent` → `{ ok, entries: [{ worktree, title, at }] }`, derived from `sessions.list()`: one
  entry per unique worktree, newest session first, capped at 8.
- **New session** opens the picker instead of the native folder dialog: a small 320px dialog listing the
  recent worktrees (basename, full path in 11px mono, relative time) plus `Choose folder…` which calls the
  existing `worktree.pick`. Choosing a recent one calls `session.new { worktree }` — the same command the
  native path uses. Escape closes; no session is created on cancel.
- **Move to background**: a tab's context action (right-click or the tab's `⋯` on hover) and a palette
  row move the session out of the tab strip without closing it — the session keeps running, unread keeps
  counting, and opening it from the rail brings it back into the strip. `tabs.background(id)` is memory
  state; nothing is written to the log.
- Tests: picker lists two worktrees once each; choosing one calls `session.new` with that path; cancel
  calls nothing; backgrounding removes the tab but the session stays in state and reopens into the strip.

## search

- Settings gains `searchEndpoint` (string, default empty) under a `Web search` group: one field and a
  hint `Leave empty to use the built-in endpoint.`; saved through the normal `settings.save`.
- `search.ts` resolves its endpoint per call: an explicit `endpoint` argument wins, then the saved setting,
  then the built-in default. No registry rebuild, no restart; an empty setting is not a value.
- A saved value must be an http(s) URL; the store refuses anything else with
  `searchEndpoint must be an http(s) URL`.
- Tests: the setting is used when the argument is absent; the argument wins over it; saving a non-URL is
  refused with that sentence; clearing the field falls back to the built-in default.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network in tests · never
launch the app · `rg` not `grep` · report the picker DOM, the background rule, the endpoint resolution
order, and the four exit codes.
