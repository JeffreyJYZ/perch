# Wave 10 — the last edges

**Load the `crust` skill first (`skill crust`).**

Two features landed complete and unreachable again, both in shared files. This wave closes them and
nothing else. One lane, so there is no contention.

Each row is a test at the seam, not at the handler.

| # | edge | file | proof |
| --- | --- | --- | --- |
| 1 | `schedule` missing from `COMMANDS` | `src/protocol/commands.ts` | the page can invoke it |
| 2 | scheduler never configured, prompt handler inline | `src/rpc.ts` | `configureScheduler` called with `dispatch`, `sessionExists`, `note`, `defaultSession`; a due entry reaches the prompt path |
| 3 | tool never registered | `src/agent/tools/index.ts` | `schedule` appears in the registry the loop is offered |
| 4 | no host element | `public/index.html` | `#schedule-host` exists |
| 5 | panel never mounted | `public/ui/app.js` | one entry draws a row with its next-due label |
| 6 | `server: true` dropped by any settings save | `src/store/settings.ts`, `public/ui/settings.js` | a save from the pane keeps `server`; a field toggles it |
| 7 | durable: every `COMMANDS` name has a handler | `src/rpc.test.ts` | already exists — it must stay green, and `schedule` must be in the list it walks |

## Notes that matter

- `note` on the scheduler must **log**, not emit an event: a due entry whose session was deleted has
  no bus to emit into, and emitting would throw inside a timer.
- `defaultSession` is what lets the tool omit an explicit session id; without it the model must name
  one every time, which it will forget.
- Expired-while-closed entries are dropped with their sentence, never run late. A 3-day-old "check the
  build" firing on launch is worse than not firing.
- The server flag lives in the same settings file the pane rewrites, so this is the same class of bug
  as `fontSize`: a field the store knows and `save` forgets.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network (the server's
own tests already bind loopback) · never launch the app, never move the cursor · `rg` not `grep` ·
report as the table: edge, file changed, test name, exit codes — and if a row cannot close, say which
and why instead of marking the wave done.
