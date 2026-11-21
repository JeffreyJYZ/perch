# Wave 43 — session details, model favorites/recent, and project records

**Load `crust` and `modern-web-guidance` first.** HEAD `d3dcc18`. Three lanes, disjoint files.

| lane | owns | partial rows |
| --- | --- | --- |
| details | `public/ui/session-menu.js`, new `session-details.js`/`.css`, tests | Session details |
| models | `src/store/settings.ts`, `public/ui/model-picker.js`, tests | Model selection |
| projects | new `src/store/projects.ts`, `src/rpc/extra.ts`, `src/protocol/commands.ts`, `public/ui/sidebar-groups.js`, `sidebar.css`, tests | Projects |

## details

- The session menu's `Stats` becomes `Details`: a native dialog with title, id, worktree, branch, model,
  then `session.stats` totals (turns, tool calls by name, failed, tokens in/out) and first/last times.
  Copy buttons on id and worktree.
- One `session.stats` and one `worktree.branch` per open; a refusal is the dialog's own line, verbatim.
- Escape closes (native dialog) and returns focus to the Details button.
- Tests: opening calls stats once and branch once; a refusal renders verbatim; closing and reopening asks
  again.

## models

- The picker remembers the last three chosen models (`recentModels` in settings) and a `favoriteModels`
  list; both render above the full list under 10px labels, deduplicated, current model marked.
- A star control on a row toggles favorite; choosing a model still saves `model` and updates recents.
- Tests: choosing writes the model and pushes it to recents (capped at 3, newest first, no duplicates);
  a starred model appears under Favorites after reopen; unstarring removes it.

## projects

- `projects.json` beside the settings file: `{ [worktree]: { name?, color? } }`, written atomically.
  `projects.list` → `{ ok, projects }`; `projects.save { worktree, name?, color? }` validates a non-empty
  worktree that exists in the session list and refuses `projects.save needs a known worktree`.
- The rail's group header shows the saved name (falling back to the folder basename) and an accent dot in
  the saved colour; a header context action `Rename project` opens an inline input; empty clears to the
  basename. No colour picker UI: three preset dots (blue, green, amber).
- Tests: a saved name replaces the basename; clearing restores it; an unknown worktree refuses; the colour
  dot uses the saved token.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the dialog fields, the recents cap, the projects file shape, and the
four exit codes.
