# Wave 8 — every edge, in one place

**Load the `crust` skill first (`skill crust`).**

Not a feature wave. Waves 6 and 7 each shipped engines whose last three lines sat in a file nobody
owned, and each lane said so honestly. This wave closes them, and each item names the test that
proves it, because "the handler exists" has now been true four times while the feature was unusable.

One lane. Files: `src/rpc.ts`, `src/protocol.ts`, `public/ui/app.js`, `public/ui/settings.js`,
`public/index.html`, `public/ui/keymap.js` (read only), `src/store/settings.ts` (read only).

| # | edge | file | proof |
| --- | --- | --- | --- |
| 1 | `settings.save` drops `keybinds` | `src/rpc.ts` | saving a chord then reading settings returns it |
| 2 | no chord fields in the pane | `public/ui/settings.js` | a field per action; a conflict shows the store's own sentence |
| 3 | search listener is hardcoded | `public/ui/app.js` | with `search` rebound to `mod+j`, `mod+f` does nothing and `mod+j` opens the bar |
| 4 | jobs panel has no host element | `public/index.html`, `public/ui/app.js` | `#jobs-host` exists and `mountJobs` is called; the panel draws a row for one job |
| 5 | `jobs` missing from `COMMANDS` | `src/protocol.ts` | the page's `invoke("app","jobs",…)` is not refused |
| 6 | `unread.forget` never called on delete | `src/rpc.ts` | deleting a session leaves no key in `unread.json` |
| 7 | `unread.list`/`unread.seen` outside `COMMANDS` | `src/protocol.ts` | both names are in the list the page reads |
| 8 | `session.export`, `session.stats`, `session.move`, `jobs` missing from `COMMANDS` | `src/protocol.ts` | the page can invoke all four; the registration loop already reads `COMMANDS` |
| 9 | `session-menu.js` is never mounted | `public/ui/app.js` | `mountSessionMenu(byId("sidebar"), ctx)` before the sidebar; the three controls exist in the DOM |

## How to prove the wave, not the handlers

Write one integration test per row, at the seam the person uses:

- **Keybinds**: dispatch a `KeyboardEvent` with the saved chord through `app.js`'s key handler and
  assert the search bar opened; then dispatch the old chord and assert nothing happened.
- **Jobs**: with one background job in the registry, `mount` the panel into a fresh DOM and assert a
  row with the command text and a Stop control exists.
- **Unread**: create, mark seen, delete, and assert the key is gone from the store file.
- **Commands**: for every name in `COMMANDS`, assert `rpc` has a handler — a loop over the list, so a
  name added later without a handler fails immediately.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never
launch the app, never move the cursor · `rg` not `grep` · report as a table: edge, file changed, the
test name that proves it, and the four exit codes. If any row cannot be closed, say which and why
rather than marking the wave done.
