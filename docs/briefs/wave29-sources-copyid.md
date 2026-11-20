# Wave 29 — sources the session actually touched, and the id you need to paste

**Load `crust` and `modern-web-guidance` first.** Two lanes, disjoint files.

| lane | owns | row |
| --- | --- | --- |
| sources | `public/ui/sources.js` (new), `sources.css` (new), `public/ui/app.js`, `public/index.html`, tests | Sources pane |
| copyid | `public/ui/session-menu.js`, `public/ui/session-menu.test.js` | Copy IDs |

## sources

- The rail's tab row gains a third tab, `SOURCES`, beside Sessions and Files. Its pane lists every file
  path the **active session's tools** touched, derived from the transcript items already in state — never
  a new backend command.
- One row per unique path: the path in 11px mono, and a right-aligned marker — `read 2`, `edited 1` —
  where the number is how many calls touched it. `write`, `edit` and `patch` count as edited and sort
  first; `read` and `glob` results do not create rows (a glob is not a file).
- Clicking a row switches to the Files tab and opens that path in the existing viewer. A path that no
  longer exists shows the viewer's own refusal, not a new sentence.
- Empty state: one muted line `No files touched yet.`; a session switch recomputes from that session's
  items.
- Tests: two reads of one path draw one row with `read 2`; a write sorts above a read; clicking calls the
  file viewer with that path; a session switch clears a previous session's rows.

## copyid

- The session menu gains `Copy ID` beside Export/Stats/Move: a ghost 11px control that copies the active
  session id and shows `Copied` for two seconds, then returns to its label.
- No session → the control is disabled with `title="No active session"`, like the others.
- Clipboard via the same `navigator.clipboard.writeText` + `execCommand` fallback the transcript uses; a
  failure says `Copy failed` in the menu's own note line, never the banner.
- Tests: clicking copies exactly the id; the label returns after the timeout; disabled without a session.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the tab DOM, the row shape, the two labels, and the four exit codes.
If the file viewer cannot be called from the sources pane without editing a file the other lane owns, say
so and stop there.
