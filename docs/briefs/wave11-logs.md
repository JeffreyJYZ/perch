# Wave 11 — logs that name the fault, and polling that cannot flicker

**Load the `crust` skill first (`skill crust`).** Crust is pinned to `v0.2.6` (`node_modules/crust`
reports `0.2.6`), which added the log system: `import { log } from "crust"`, then
`log.info("msg", { fields })`, or `log.tag("name")`.

Two lanes, disjoint files.

| lane | owns |
| --- | --- |
| logging | `src/log.ts` (new), `main.ts`, `src/rpc.ts`, `src/agent/provider/*`, `src/server/api.ts`, tests |
| polling | `public/ui/app.js`, `public/ui/jobs.js`, `public/ui/schedule.js`, tests |

## logging — every command says what happened

- `src/log.ts`: one thin module, `export const log = createLog("perch")` style, plus helpers
  `commandLine(name, args, ms, result)` and `errorLine(name, error)`. Nothing else.
- `main.ts`: log boot start, the number of commands registered, and `ready`. On a startup throw, log
  `error` with the message **before** the process dies, so "nothing opened" is never silent again.
- `src/rpc.ts`: wrap the `dispatch` function so every call logs one line — command name, duration,
  `ok: true|false`, and on failure the error message. This is the function the page, the scheduler and
  the HTTP server all go through, so one wrap covers three transports. **Do not** log arguments
  wholesale: log a short shape (`{ keys: [...] }`) — a prompt or an API key must never reach a file.
- Provider failures (`src/agent/provider/*`): log status and a truncated body on a non-2xx, at `warn`.
  Never the auth header, never the full prompt.
- `src/server/api.ts`: one line on bind (port, path) and one on a bind failure.
- Tests: a dispatch failure logs `ok:false` and the sentence; a successful dispatch logs `ok:true`; a
  secret-shaped argument is absent from the line. Use the logger's own file if it can be pointed at a
  temp dir, otherwise spy on the module — but the assertion must be on real text.
- `src/rpc.ts` is at exactly 200 lines: if a wrap pushes it over, move the dispatch wrapper into a new
  file and import it. Split, never trim.

## polling — a refusal is drawn once, in the panel that caused it

- `app.js`'s `invoke` gains a quiet path: `invoke(name, args, { quiet: true })` returns undefined on
  failure **without** touching `ctx.state.error` and **without** writing a transcript note.
- `jobs.js` and `schedule.js` use the quiet path for their refresh, catch their own failures, and draw
  one line inside their own panel (`.jobs-error`) naming the sentence. The line is replaced, not
  appended, so 40 polls produce one line.
- A panel that got a refusal stops polling for that reason until a user action or an event arrives —
  no 1.5 s retry storm. Refresh interval stays 1.5 s only while healthy.
- The panels must not throw out of `refresh()`: `void refresh()` with a rejection is an unhandled
  rejection today.
- Tests: ten failing polls produce exactly one transcript note (zero from the panel) and one panel
  line; a healthy poll after a failure clears it; `quiet` does not set the banner.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network in tests ·
never launch the app, never move the cursor · `rg` not `grep` · report per lane: the surface, the exact
log line shape, the caps, the four exit codes, and any edge left unreachable with the file that would
close it.
