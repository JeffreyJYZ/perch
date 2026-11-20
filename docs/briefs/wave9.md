# Wave 9 — the last two subsystems

**Load the `crust` skill first (`skill crust`).**

The parity list's remaining items are voice, scheduling, and serving several projects from one
process. Voice is **framework-blocked**: crust exposes no microphone or audio-capture namespace
(`node_modules/crust/src/plugins` has none), so it is not a lane — it would need a native module, and
saying so is the honest answer rather than faking it with a file picker.

The other two are real. One writer per file:

| lane | owns |
| --- | --- |
| schedule | `src/agent/schedule/**`, `src/agent/tools/schedule.ts`, `src/rpc/schedule.ts`, `public/ui/schedule.js`, tests |
| server | `src/server/**`, `main.ts`, `src/rpc.ts`, tests |

## schedule — a prompt that runs later

- `schedule` tool: `{ when, prompt, session? }` where `when` is `+30m`, `+2h`, `+1d` or an ISO
  timestamp. One entry per call; a session's schedule survives a reload by living in the data dir.
- The backend arms a timer, and a due entry runs as a normal turn in its session — the same path a
  typed prompt takes, so tools, approvals and cancellation all apply.
- A due entry whose session no longer exists is dropped with one note, not an error.
- Refusals, one sentence each: a time in the past, a time more than 30 days out, an empty prompt, a
  schedule cap of 20 per session.
- `public/ui/schedule.js`: a small list with the next due time and a cancel control per entry.
- Tests with an injected clock: due at the boundary fires once, a cancelled entry never fires, a past
  time is refused, a reload re-arms an unexpired entry.

## server — the same app, reachable from outside the window

- `src/server/api.ts` starts a `Bun.serve` on `127.0.0.1` with a random port and a bearer token written
  to `<data>/server.json` at 0600, removed on quit. Off by default; enabled by a setting.
- Routes: `GET /sessions`, `GET /sessions/:id/events?since=`, `POST /sessions/:id/prompt`,
  `POST /sessions/:id/cancel`, `GET /health`. JSON only; every route requires the token except
  `/health`, which answers `{ ok: true }` and nothing else.
- The server is a second transport onto the *same* session store and loop — not a second app. Several
  worktrees are already several sessions, so "several projects from one process" is `GET /sessions`
  filtered by worktree, not a new concept.
- A request for a session that does not exist is `404` with a JSON body naming the id; a wrong or
  missing token is `401` with no detail about what exists.
- `main.ts` starts and stops it with the app, and a failure to bind is one note, never a crashed app.
- Tests: a real `Bun.serve` on port 0 against a temp data dir — token required, an unknown session is
  404, a prompt reaches the loop, `/health` needs no token.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · tests may bind a
loopback port but must never reach the network · never launch the app, never move the cursor · `rg` not
`grep` · report per lane: the surface, the refusal sentences, the caps, the four exit codes, and the
one edge (if any) it could not close.
