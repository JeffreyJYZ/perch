# Wave 7 — the rest of the parity list

**Load the `crust` skill first (`skill crust`).**

Five items left from the old app's inventory, split so no two lanes want one file. Read
`src/protocol.ts`, `src/rpc.ts`, `src/store/**`, `public/ui/app.js` and the `mount(root, ctx)`
convention before writing.

| lane | owns | feature |
| --- | --- | --- |
| sessions | `src/rpc.ts`, `src/store/export.ts`, `public/ui/session-menu.js` | export, stats, move |
| keys | `src/store/settings.ts`, `public/ui/keymap.js` | rebindable chords |
| unread | `src/store/unread.ts`, `public/ui/sidebar.js` | seen/unseen per session |
| jobs | `src/agent/tools/bash.ts`, `src/agent/jobs/**`, `public/ui/jobs.js` | background commands |

## sessions — export, stats, move

- `session.export {id, format}` → `{ ok, path }` writing beside the log: `markdown` (transcript with
  tool calls collapsed to one line each) or `json` (the events as-is). Never outside the data dir;
  a path that exists is refused rather than overwritten.
- `session.stats {id}` → turns, tool calls by name, failed calls, tokens in/out, first and last
  timestamps — computed from the log, no new index.
- `session.move {id, worktree}` moves the log's worktree binding after validating the directory
  exists; a running turn refuses in one sentence. The sidebar reflects it without a restart.
- Tests: an export of a fixture session is byte-stable, a second export refuses, stats on a session
  with a failed tool counts it, move on a running session is refused.

## keys — rebindable chords

- A keybind table in settings: `settings` (⌘,), `search` (⌘F), `palette` (⌘K), `send` (Enter stays
  fixed), `newSession`. Defaults are today's chords.
- One `parse`/`format` pair: `mod`, `ctrl`, `alt`, `shift`, then a key; a chord that cannot be parsed,
  or one two actions want, is refused in words naming both.
- `keymap.js` matches `KeyboardEvent` against the table; a rebound chord takes effect on the next
  press, and the old chord answers nothing.
- Tests: defaults unchanged with an empty table, a rebound chord fires and the old one does not, a
  conflicting pair is refused with both action names.

## unread — seen state

- `src/store/unread.ts`: per-session `lastSeenSeq` in a small JSON beside the logs; a session with
  events after it is unread.
- The sidebar draws a dot and the count of new events; opening the session marks it seen at the
  current tail, and the dot clears without a reload.
- A session that ends a turn while not open becomes unread; a cancellation note does not count twice.
- Tests: unseen → seen on open, a new event after seen goes unread, the count is events not turns.

## jobs — background commands

- `bash` gains `background: true`: spawns detached, returns `{ jobId, pid }` immediately, keeps a
  process-wide registry (cap 16), and a `jobs` tool lists `{ id, command, startedAt, running, exitCode? }`
  and can read or kill one by id.
- A job's output is captured to a temp file and read capped, so a chatty job cannot exhaust memory.
- `public/ui/jobs.js`: a small panel listing jobs with a stop control, refreshed on the event stream.
- Tests: a background job outlives its tool call and is listed, `jobs` reads its output, kill stops it,
  and a non-zero exit is reported as a finished job rather than a failure of the tool.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network in tests ·
never launch the app, never move the cursor · `rg` not `grep` · report per lane: the surface, the
refusal sentences, the caps, the four exit codes, and any edge left unreachable — naming the file that
would close it.
