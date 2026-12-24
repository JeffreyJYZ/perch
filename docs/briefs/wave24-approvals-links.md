# Wave 24 — approvals that can be trusted, and a session you can open in a window

**Load `crust` and `modern-web-guidance` first.** Two lanes, disjoint files.

| lane | owns | rows |
| --- | --- | --- |
| approvals | `src/store/settings.ts`, `src/agent/loop/approvals.ts` (new), `src/agent/loop/turn.ts`, `public/ui/settings.js`, `public/ui/settings-pane.css`, tests | Auto-accept permissions |
| links | `main.ts`, `src/menu.ts`, `src/deeplink.ts` (new), `crust.config.ts`, `public/ui/app.js`, tests | Deep links, Multi-window routing |

## approvals — one rule set, enforced where the tool runs

- Settings gain a `permissions` block: `{ autoApprove: "off" | "readOnly" | "all" }`, default `off`, and a
  list of tool names always allowed. The pane draws a three-way choice and the list as comma-separated
  names saved through the existing `settings.save`.
- The loop asks the rule set **before** it draws an approval card: `readOnly` auto-approves tools marked
  read-only (`read`, `glob`, `grep`, `search`, `fetch`, `todo`), everything else still asks; `all` skips
  every card; `off` is today's behaviour. The rule set never widens what a tool can reach — it only
  removes the question.
- A tool in the always-allowed list is approved even when the mode is `off`; that is the point of the
  list. An unknown name in the list is ignored with one note, never a crash.
- Tests: `off` still asks for `bash`; `readOnly` lets `read` through and asks for `write`; `all` lets
  `bash` through; an always-allowed `bash` is approved under `off`; a bad mode falls back to `off` and
  the save says so in words.

## links — `perch://session/<id>`, and a second window on a session

- `crust.config.ts` registers scheme `perch` via the `deep-link` plugin, with the minimum config that
  plugin requires (read its API page first; if a macOS registration step is needed, say so).
- `src/deeplink.ts`: parse `perch://session/<id>` and `perch://new?worktree=<path>`; push
  `{ action: "session.open", args: { id } }` onto the existing `ui-state` queue, so the page opens it
  through the same channel the menus use. A malformed link logs one `warn` and does nothing.
- A menu item `Open Session in New Window` calls `window.create { label, title, url: "/?session=<id>" }`
  with a label derived from the session id; the page reads `?session=` at boot and opens that session
  before the first render, and `?worktree=` starts a new session in that folder.
- Tests: both link shapes parse; a malformed one is ignored; the created window's url carries the id;
  boot with `?session=` calls `session.open` once with that id and with no query calls nothing extra.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app, never move the cursor · `rg` not `grep` · report: the approval matrix, the link shapes, the
window url, and the four exit codes. If the deep-link plugin needs a bundle-only registration, omit the
OS half and say so.
