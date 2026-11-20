# Wave 27 — session tabs, turn-done notifications, and importing an export

**Load `crust` and `modern-web-guidance` first.** Two lanes, disjoint files.

| lane | owns | rows |
| --- | --- | --- |
| tabs | `public/ui/app.js`, `public/index.html`, `public/ui/tabs.js` (new), `tabs.css` (new), `public/ui/keys.js`, `public/ui/keymap.js`, `public/ui/notify-ui.js` (new), `crust.config.ts`, tests | Session tabs, Recently closed tabs, Turn-done notification |
| import | `src/store/import.ts` (new), `src/rpc/extra.ts`, `src/protocol/commands.ts`, `public/ui/command-list.js`, tests | Import session |

## tabs

- A 30px tab strip above the transcript, hairline bottom, one tab per open session: title (12px,
  ellipsis at 160px), a running dot while that session's turn runs, and a close `×` on hover/focus.
  The active tab is `--bg-active` with `--text-base`; others `--text-muted`.
- Opening a session from the sidebar adds it if absent and activates it; opening the same session twice
  never duplicates a tab. Closing the active tab activates its right neighbour, else its left; closing
  the last tab shows the empty transcript, and the session itself is **not** deleted.
- `mod+t` new session, `mod+w` close the active tab, `mod+shift+t` reopen the most recently closed
  (a 5-entry stack), `mod+1…9` activate by index. All bindable through the existing keymap.
- The open set and its order live in `sessionStorage` for this window, not in the session log.
- Tests: opening twice leaves one tab; closing active picks the neighbour; `mod+w` does not delete the
  session; reopen restores it; `mod+2` activates the second.

## notification on turn end

- `notify-ui.js`: when the last turn of a session ends and `document.visibilityState !== "visible"`, ask
  `notification` to notify once, `perch — <title>` / `turn finished`. In the foreground: silent.
- Permission once at mount (`requestPermission`); denied or unavailable is one `log.warn`-style console
  line and no dialog loop. A second turn ending while hidden replaces nothing — one notification per
  boundary, not per event.
- `crust.config.ts` gains the `notification` capability and `notification:notify` grant.
- Tests: hidden + turn end → one call with that title; visible + turn end → zero calls; two boundaries
  hidden → two calls, not four.

## import

- `session.import { path }` reads a **JSON export** written by `session.export { format: "json" }`,
  validates it (an object with `events: []` or an array of events; a meta title optional), writes a new
  session and answers `{ ok, id }`. Never overwrites: a fresh id is minted.
- Refusals, exact: `session.import needs a path`, `"<path>" is not a file`,
  `"<path>" is not a perch session export`, `"<path>" holds no events`.
- `/import <path>` in the slash list routes through the same handler; the result note names the new id.
- Tests: export → import round-trips the same item count and the first item's text; a text file refuses
  with the named sentence; an export with zero events refuses; the original export file is unchanged.

## Rules

200-line cap including tests (split, never trim) · four gates in the foreground with exit codes · no
network · never launch the app · `rg` not `grep` · report the tab rules, the notification condition, the
refusals, and the four exit codes. If a chord collides with an existing binding, say which and pick
another rather than shadowing it.
