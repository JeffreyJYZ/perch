# Wave 1 — backend core

You are building the Bun backend of **perch-crust**, a rewrite of a Rust+Rune agent harness in
crust (Bun + the system WebView). The repo is `/Users/jyz/dev/apps/perch-crust`, branch
`feat/crust-rewrite`, scaffold committed at `f09f76c`.

Read these first, in this order:

1. `src/protocol.ts` — the contract. It is fixed; every type the page sees is there, and
   `COMMANDS` is the complete list of names the page calls. Do not add a type the page does not
   need, and do not change a field without saying so in your report.
2. `crust.config.ts` — capabilities are deny-by-default; the page may only call `app:invoke`.
3. `main.ts` — the scaffold's hello-world, which you replace.
4. `~/dev/apps/perch/docs/specs/2026-11-10-perch-design.md` and
   `~/dev/apps/perch/docs/specs/feature-parity.md` — the old app's design and its parity inventory.
   Read for behaviour, not code: the Rust is not a template for TypeScript.
5. `~/dev/apps/perch/crates/perch-agent/src/turn.rs` and `rounds.rs` if you want the exact loop
   shape that was measured working — optional.

## What to build

`src/agent/provider.ts` — an OpenAI-compatible chat-completions client:
- streaming (`stream: true`), SSE parsed incrementally, deltas yielded as they arrive;
- `tools` in the request, `tool_calls` accumulated across deltas and returned whole at the end of a
  choice;
- retry on 429/408/5xx and transport errors, honouring `retry-after`, up to a small fixed budget;
  never retry once text has been shown;
- a `listModels()` against `GET /models` answering `ModelInfo[]` from `src/protocol.ts`;
- the key never logged, never returned to the page.

`src/agent/loop.ts` — one turn per prompt:
- rounds: request → deltas → tool calls → results → next request, capped;
- every event goes through a per-session event bus that numbers `seq` from 1 and keeps the last N
  so `poll {cursor}` can answer;
- cancellation: one turn ends exactly once, and a cancel emits `status idle` and a `note`;
- on cap, one final request with no tools, and the answer is the report;
- reasoning content, when the provider sends it, becomes a `reasoning` item.

`src/store/session.ts` — append-only JSONL per session under the app's data dir:
- `<data>/sessions/<id>.jsonl`, one event per line, `fsync`-free and crash-tolerant (a torn last
  line is skipped and counted);
- `list`, `create`, `open` (replay into `Item[]` + a cursor at the end), `rename`, `delete`;
- the id is `YYYYMMDD-HHMMSS-<n>` and the title is the first prompt cut to one line, or `/rename`.

`src/store/settings.ts` — `<data>/settings.json`, fields exactly `baseUrl`, `model`, `theme`;
the API key via crust's `keychain` plugin (`keychain.set/get/delete`), never in the JSON and never
in an event. A missing or corrupt settings file is defaults plus one note, never a crash.

`src/rpc.ts` — the 13 commands from `protocol.ts`, registered as `app.command(name, handler)`:
`session.list/new/open/rename/delete`, `prompt`, `cancel`, `poll`, `permission.answer`,
`settings.get/save`, `model.list`, `worktree.pick` (crust `dialog.openPanel` with
`directory: true`, answering `{ path }` or `{ path: null }` when cancelled).

`main.ts` — bootstrap: register the commands, `app.on("ready")` logging one line, and
`app.on("window-all-closed")` quitting. Replace the greet example entirely.

Wave 2 will add the tool registry and the permission gate. Design for that seam now: the loop
takes a tool executor interface, and `permission.answer` is already in the contract, so a turn can
block on an approval without any later reshaping.

## Hard rules

- **Bun and TypeScript only.** No Rust, no cargo, no bundler, no npm package beyond `crust`
  (installed). Import from `"crust"` only in backend code, never in the page.
- **Every file at most 200 lines, tests included.** Split by responsibility; never trim a comment
  or a test to fit.
- **Tests with `bun test`**: cover the SSE parser, a two-round tool turn against a fake fetch, the
  retry rule, JSONL replay with a torn line, settings round-trip with a fake keychain, and the poll
  cursor. No test may touch the network or the real user data dir — inject a temp dir.
- **Types are checked by `bun check` if available**; otherwise `bunx tsc --noEmit` is not required,
  but the code must be honest TypeScript (no `any` unless the wire truly is unknown, then narrow it
  immediately).
- **Run everything in the foreground inside one call and wait**: `bun test`, `crust doctor`,
  `crust build`. Report the three exit codes.
- `rg`, never `grep`; `fd`, never `find`; explicit paths.
- **Never move the cursor, never use agent-desktop, never open a window to test** — backend only.
- No new docs; your report is the doc.

## Deliverable

Report: the module list with line counts, the exact shape of one provider request and one streamed
round, how a poll cursor survives a page reload, the three command exit codes, and every place you
had to deviate from `protocol.ts` (there should be none). Post one paragraph to the board with
`board({ post: "...", group: "perch-crust/wave1" })` when you finish.
