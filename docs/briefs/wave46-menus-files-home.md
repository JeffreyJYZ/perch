# Wave 46 — File and Go menus, file-tree actions, home search

**Load `crust` and `modern-web-guidance` first.** HEAD `685f545`. Three lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | partial rows |
| --- | --- | --- |
| menus | `src/menu-tree.ts`, `public/ui/keys.js`, new `public/ui/menu-nav.js`, `public/ui/commands.js`, tests | File menu, Go menu |
| files | `public/ui/file-tree.js`, new `public/ui/file-actions.js`/`.css`, tests | File tree pane |
| home | `public/ui/home.js`, `public/ui/home.css`, tests | Session search on home |

## menus

- A **File** menu between App and Edit: `New Session` (Cmd+N, `session.new`), `Open Session…`
  (`session.open`), `Close Tab` (Cmd+W, `tab.close`), `Close Window` (window op `close`). No row that has
  no handler: each payload must be one the page already answers.
- A **Go** menu after View: `Back` (Cmd+[), `Forward` (Cmd+]), `Next Session` (Cmd+]), `Previous Session`,
  `Next Unread`, `Previous Unread`. Back/Forward use the existing `controls.history`, and the session rows
  reuse the SAME cycle functions the chords use — extract `cycle`/`cycleUnread` from `keys.js` into
  `menu-nav.js` (or export them from `keys.js`) and call one implementation from both; a second copy is a
  defect.
- Interaction with the existing Session menu: `New Session` moves to File and leaves Session (one home per
  row). Update the tests that assert the Session leaf list.
- `menu-nav.js` handles the page actions the rows park (`session.open`, `tab.close`, `session.next`,
  `session.previous`, `session.nextUnread`, `session.previousUnread`, `session.back`, `session.forward`);
  `commands.js` delegates to it in its default branch rather than growing past its cap.
- Tests: File leaves in order with their accelerators; each Go row calls the one shared cycle; Back and
  Forward call `controls.history`; Session no longer carries New Session.

## files

- Right-click a file in the rail (and a `⋯` button on the row for keyboard) offers `Reveal in Finder`,
  `Copy path` and `Download copy…`.
- `Reveal` calls `opener.openPath` with the file's directory; `Copy path` uses
  `navigator.clipboard.writeText` with one status note on success and one on refusal; `Download copy…`
  opens `dialog.savePanel` with the basename, then `file.read` and `fs.writeTextFile` to the chosen path,
  refusing cleanly when the file is not text (`truncated` or a read refusal) — the refusal is one line, not
  a note.
- No new grants: `opener:openPath`, `dialog:savePanel`, `fs:writeTextFile` already exist; if
  `dialog:savePanel` is missing from `crust.config.ts`, say so and add exactly that action.
- Tests: reveal opens the directory not the file; copy writes the path; download asks savePanel with the
  basename and writes the text to the chosen path; a refused read writes one line and no savePanel call.

## home

- A search field on the home panel filters the recent-session list by title, worktree and id, reusing the
  rail's matching rule rather than a second implementation; the field appears only when sessions exist.
- Typing filters live; `/` focuses it when home is showing; Escape clears and keeps focus.
- Empty result draws one line naming the query; clearing restores the list without another backend call.
- Tests: typing narrows to the matching title; a worktree match is included; Escape clears and the list is
  restored; no match draws the query line.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch the
app · `rg` not `grep` · report the menu leaf lists, the three file actions, the home filter rule, and the
four exit codes.
