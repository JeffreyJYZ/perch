# Wave 20 — the file tree, and a turn you can review in place

**Load `crust` and `modern-web-guidance` first.** Two lanes. The tree lane owns `app.js`/`index.html`
and `src/rpc.ts`; the review lane owns only `transcript*`. HEAD is `5661f37` plus waves 18–19.

| lane | owns | rows closed |
| --- | --- | --- |
| tree | `src/files.ts`, `src/rpc/files.ts`, `src/rpc.ts`, `src/protocol/commands.ts`, `public/ui/file-tree.js`, `file-tree.css`, `public/ui/app.js`, `public/index.html`, tests | File tree pane, file viewer |
| review | `public/ui/transcript.js`, `public/ui/transcript-items.js`, `public/ui/transcript.css`, tests | Review pane, turn diffs |

## tree — browse the worktree, read a file

- Rail gains two tabs, `Sessions` and `Files` (10px uppercase). Files shows the active session's worktree
  root; a folder row expands in place; a file row opens a viewer.
- Backend, confined exactly like the tools: realpath, then `relative()` against the session worktree,
  refusing anything that escapes. Two commands:
  - `file.list { id, path? }` → `{ path, entries: [{ name, kind: "dir"|"file"|"link", size }] }`, sorted
    dirs first then name, `..` never listed, dotfiles hidden unless a `showHidden` flag is passed.
  - `file.read { id, path }` → `{ path, text, bytes, truncated }` capped at 512 KiB, refusing binary
    (a NUL in the first 8 KiB) and anything above 4 MiB before reading.
- Refusals, exact: `"<path>" is outside the session worktree.`, `"<path>" is not a file.`,
  `"<path>" is a binary file.`, `"<path>" is 6.2 MiB; files above 4 MiB are not opened.`
- Viewer: a right-hand panel with the path in 11px mono at the top and the file in a `<pre>` with line
  numbers, 12px/1.55 mono, horizontal scroll, `Escape` closes, and a `Close` ghost button. A truncated
  file says `Showing the first 512 KiB.` above the text. Empty directory: one muted line.
- Tests: list a temp tree (dirs first), read a file's text, `../` refused, binary refused, the capped read
  reports `truncated: true` and says so.

## review — a turn's diff, in the transcript, not a note

- After a completed turn that changed files, the turn gets a collapsible `Changed N files` row (11px,
  ghost) that expands into one diff block per file: path label, then a `<pre>` with `-`/`+` lines tinted
  from tokens (`--danger` at 12% for removals, a green at 12% for additions — add `--diff-add` and
  `--diff-del` to `style.css` only if you must, and say so).
- It calls the existing `diff { id }` command once per turn open, never on every render; a refusal is
  drawn as the row's own line, verbatim, and the row stops asking.
- `/diff` from the slash list still works and opens the same renderer rather than printing a note.
- Tests: a turn with two changed files draws two path labels after one `diff` call; a refusal is drawn
  verbatim; collapsing does not re-invoke.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app, never move the cursor · `rg` not `grep` · report: commands, refusals, the test that proves
each, and the four exit codes. If a row needs a file the other lane owns, say so instead of editing it.
