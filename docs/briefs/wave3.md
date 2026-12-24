# Wave 3 — MCP, skills, code mode

**Load the `crust` skill first (`skill crust`).**

Wave 2 gave the app ten tools. This wave gives it a way to acquire more without a rebuild (MCP), a
way to load instructions the model wrote for itself (skills), and a way to run a program when no
single tool fits (code mode).

Read first: `src/agent/tools/types.ts` (the `Tool` shape), `src/agent/tools/registry.ts`,
`src/agent/tools/index.ts` (the one place a tool is registered — append, never rewrite),
`src/agent/loop/tools.ts`, `src/protocol.ts`, and `~/dev/apps/perch/crates/perch-mcp/src/host.rs` for
the behaviour MCP had in the Rust app (transport, reconcile, per-call notes).

## Lane split

| lane | owns | touches elsewhere |
| --- | --- | --- |
| MCP | `src/agent/mcp/**`, its tests, and **`src/rpc.ts` for this wave** | one line in `src/agent/tools/index.ts` if it also registers a tool |
| skills | `src/agent/skills/**`, `src/agent/tools/skill.ts`, tests | one line + one call in `src/agent/tools/index.ts` |
| code mode | `src/agent/codemode/**`, `src/agent/tools/execute.ts`, tests | one line + one call in `src/agent/tools/index.ts` |

`rpc.ts` has exactly one writer this wave — the MCP lane — because it is the file all three would
otherwise want. If skills or code mode need a command (they should not), say so on the board with
`to` naming the MCP lane and let it add the line.

## MCP

- Servers come from settings (`mcpServers`, the same shape perch used: name, transport `stdio` with
  command/args, or `http` with url), editable in the settings pane later; this wave reads them and
  reconciles.
- stdio transport spawns the command, speaks JSON-RPC over stdin/stdout with newline framing, and
  kills the child on quit or on a reconcile that drops it.
- `initialize` → `tools/list` → each remote tool becomes a local `Tool` named `mcp__<server>__<tool>`
  whose schema is the server's own. A call forwards `tools/call` and returns its text content.
- A server that fails to start or to list is one note in the transcript naming the server and the
  reason; it never fails the turn and never looks like a tool error.
- Reconcile is idempotent: adding, removing or disabling a server while the app runs connects/drops
  only what changed.
- Every test uses a fake transport (a pair of in-memory streams) or a fake child process — no real
  MCP server, no network.

## Skills

- A skill is a directory with `SKILL.md`: YAML-ish front matter (`name`, `description`) and a body.
- Discovery: the app's own `skills/` dir, `~/.agents/skills`, `~/.claude/skills`, and
  `<worktree>/.perch/skills` up to the root; nearest wins on a duplicate name.
- `skill` tool: `{ name }` → the skill's body, capped (64 KiB) with the cut named, and a refusal
  listing the known names when the name is unknown.
- A skill's body is data the model asked for — never executed, never interpolated into a prompt
  outside the tool result.
- Tests write temp skill trees and assert discovery order, the duplicate rule, the cut, and the
  unknown-name refusal.

## Code mode

- `execute` takes `{ code }` — JavaScript — and runs it in a `node:vm` context with no `require`,
  no `process`, no network, and a wall-clock timeout.
- Inside, `tools.<name>(args)` awaits a registered tool, so a program can call `read`/`glob`/`grep`
  and combine results. The result is the program's last expression, serialised, capped.
- A thrown error returns `{ ok: false, reason }` with the message and the line, not a stack trace
  pasted into the transcript.
- This is the one place arbitrary code runs, so: the timeout is enforced with a vm option or a
  worker that is terminated, and the tool bridge is the only capability. Say in your report exactly
  what the sandbox does and does not stop — an honest boundary is worth more than a claim.
- Tests: a program that reads a temp file through `tools.read`, one that throws and is refused, one
  that exceeds the timeout and is killed, and one that tries `require`/`process` and fails.

## Rules for all three

- 200-line cap per file, tests included. `bun test`, `bun check`, `crust doctor`, `crust build` in the
  foreground, exit codes reported. No network in tests, no real child process, never launch the app,
  never move the cursor. `rg` not `grep`. Report per lane: the schema the model sees, the failure
  shape, the caps, and the exact refusal sentences.
