# Wave 16 — three rows from the inventory, no shared files

**Load `crust` and `modern-web-guidance` first.** Read `docs/design/opencode-features.md` for the rows
and `docs/design/opencode-reference.md` for the look. HEAD is `5965429` plus waves 14–15; the palette
lane owns `public/ui/app.js`, `public/index.html` and `palette.*`/`model-picker.*` — nobody touches
those here.

| lane | owns | row closed |
| --- | --- | --- |
| search | `public/ui/sidebar.js`, `public/ui/sidebar.css`, `sidebar.search.test.js` | Session search on home |
| redo | `src/agent/git/restore.ts`, `src/agent/git/snapshot.ts`, `src/rpc.ts`, `src/protocol/commands.ts`, `public/ui/command-list.js`, tests | Undo and redo |
| follow | `public/ui/transcript.js`, `public/ui/transcript.css`, `transcript.follow.test.js` | Jump to latest |

## search — a filter over the rail

- A single-line filter above the session list: placeholder `Search sessions`, 11px, borderless, a
  hairline bottom on focus, `/` does not steal the composer's slash surface (the composer handles its
  own key when focused).
- Filtering is a literal case-insensitive substring over title, worktree and id; no fuzzy matching.
- With a query and no match: one muted line `No session matches "<q>".`; clearing restores the list.
- Escape clears and returns focus to the list; the filter is not a session field and never invokes a
  command.
- Tests: typing `poll` leaves the one matching row; `zzz` draws the sentence; Escape restores and clears.

## redo — put the tree back the way undo found it

- `restore()` already rewrites the worktree to a snapshot. Redo keeps the **pre-restore** state: before
  a restore, capture a snapshot of the current tree through the same scratch-index path, push it on a
  per-session redo stack (cap 10), and `redo` restores that.
- `undo` pushes onto the stack; `redo` pops; a new turn clears the stack for that session (a redo across
  a new turn would overwrite the turn's work).
- `redo` is in `COMMANDS` and in the slash list: `/redo`. Refusals, exact: `nothing to redo` and
  `a turn is running`. `undo` keeps its own sentence.
- Tests: write a file, undo, redo, and the bytes are the pre-undo bytes; a second redo says
  `nothing to redo`; starting a new turn clears it.

## follow — jump to the tail without stealing scroll

- When the transcript is scrolled up more than one viewport while a turn streams, a small `Jump to
  latest` control appears at the bottom centre of the transcript: 11px, ghost, `--bg-layer`, radius 6,
  hairline border.
- Clicking it scrolls to the end and resumes follow; a manual scroll back to the end also resumes
  follow and hides it without a click. Escape does not dismiss it.
- While follow is on, new items scroll into view (today's behaviour); while off, they do not.
- Accessible: it is a `button` with `aria-label="Jump to latest"`, and its appearance never moves the
  transcript content.
- Tests: with a stubbed scroll height, an up-scroll during a turn shows it and keeps position; clicking
  it shows the tail and hides it; a scrolled-to-end event hides it.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app, never move the cursor · `rg` not `grep` · report: row, files, the refusal sentences, the test
that proves it, and the four exit codes.
