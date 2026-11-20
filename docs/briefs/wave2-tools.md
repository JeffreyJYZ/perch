# Wave 2 — the tool set

**Load the `crust` skill first (`skill crust`).** Not because tools touch the bridge — they barely
do — but because its `shell`/`fs` plugin rules are the ones a tool must not re-implement badly.

Wave 1 shipped `src/agent/tools/{registry,types}.ts` and no tools at all. The registry is
name-dispatched: `specs()` is computed from what is registered, so a new tool needs no loop edit.
That is the seam every lane below plugs into.

Read first: `src/agent/tools/types.ts` (the `Tool` shape), `src/agent/tools/registry.ts`,
`src/agent/loop/tools.ts` (how a round executes calls), `src/agent/permission.ts` (what is gated),
and `src/protocol.ts` (`PermissionRequest`, `Item`).

## Shared rules for every tool

- **Confined to the session's worktree.** Every path argument resolves inside it or the tool refuses
  in words naming the path — no silent skip, no `..` escape, no symlink walk out.
- **Output is bounded.** A tool that can produce an unbounded answer (a file, a command, a search)
  caps it and says how much was cut, with the size. A model that cannot see the cut lies to itself.
- **A refusal is `{ ok: false, reason }`**-shaped and reaches the model as the tool result, never an
  exception that kills the turn.
- **No tool writes outside the worktree**, and `bash` runs with the worktree as cwd.
- **A tool never prints its own progress to stdout** — the backend's stdout is the app's log.
- Every tool is a file with its own `bun test` against a temp dir; no network in tests.
- **200-line cap per file, tests included.**

## Lane split

| lane | owns | tools |
| --- | --- | --- |
| fs | `src/agent/tools/read.ts`, `write.ts`, `edit.ts`, `glob.ts`, `grep.ts`, + their tests | read (with line range), write (create/overwrite), edit (exact-string replace, must match once), glob (ignore-aware, sorted), grep (pattern + path, line numbers, cap) |
| exec | `src/agent/tools/bash.ts`, `patch.ts`, + tests | bash (one command, timeout, combined output, exit code in the answer, background flag deferred), patch (unified diff, all-or-nothing, refuses a partial apply) |
| web + todo | `src/agent/tools/fetch.ts`, `search.ts`, `todo.ts`, `agent/tools/web/*`, + tests | fetch (one URL, text extraction, size cap), search (a search endpoint, title/url/snippet, dedup), todo (a list that replaces whole, one in_progress) |

Each lane also registers its tools in `registry.ts` **in its own file**, not by editing a shared
list: export a `register(registry)` from each tool module and let one line in `src/agent/tools/index.ts`
call them in order. If `index.ts` does not exist, the first lane to need it creates it and says so on
the board; the others only append their import there, one line each, and nobody else touches it.

## What "done" means

`bun test` green with each tool's own cases, `bun check` clean, `crust doctor` and `crust build`
exit 0. Report per tool: the schema the model sees, the confinement rule as implemented, the cap and
how a cut is named, and the refusal cases with their exact sentences. `bash` additionally reports its
timeout, how output is merged (stdout+stderr order) and what a non-zero exit looks like to the model.
