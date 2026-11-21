# Wave 74 — replay must agree with the live fold, and a deleted worktree must say so

**Load `crust` first.** HEAD `c35c187`. Two lanes, disjoint files. No app launch, no network.
200-line cap per file, tests included.

## Evidence, from the committed build

Probe frame `docs/design/preview/real-conversation.png` (restored session) shows reasoning text inside an
`ASSISTANT` card. The journal `…/sessions/20261121-192315-1.jsonl` is:

```
status running
item user
delta round-1-r "The user asks…"        ← reasoning
item reasoning  (same text)
item tool skill running
item tool skill failed
delta round-2   "A worktree is a linked checkout…"
item assistant  (same text)
status idle
```

`public/ui/state.js` routes `-r` correctly live. `src/store/replay.ts` does not: it only consumes a delta when
its text equals an **assistant** item, then pushes every other delta as `{ kind: "assistant" }`. So on reopen,
`round-1-r` becomes an assistant card beside the persisted reasoning item.

Second evidence, same probe: `worktree.branch failed: git could not start: ENOENT: no such file or directory,
posix_spawn '/opt/homebrew/bin/git'`. The binary exists and runs. The session's worktree had been removed, and
the spawn inherits that as `cwd`; a missing cwd surfaces as ENOENT naming the executable.

## Lane replay — `src/store/replay.ts` + tests

- Route a delta by id exactly like the live fold: id ending `-r` is reasoning, plain id is assistant.
- A persisted item consumes deltas of its **own kind** by text (reasoning item vs `-r` deltas, assistant item vs
  plain deltas), so neither a reasoning nor an answer draft survives beside its record.
- An unconsumed reasoning delta replays as `{ kind: "reasoning" }`, never assistant.
- Replay the journal above byte-exact and assert kinds `user, reasoning, tool, tool, assistant`, that no item
  text contains `The user asks`, and that the reasoning text appears exactly once. A cancelled turn with only a
  `-r` delta replays as one reasoning item.

## Lane cwd — `src/agent/git/git-run.ts` (+ resolver if needed) + tests

- Before spawning, if the requested `cwd` does not exist, return a named reason such as
  `worktree missing: <path>` — never a spawn ENOENT naming git. The branch row and diff pane then show a
  sentence a person can act on; Move already exists in the header.
- Keep the absolute-git resolver and the env merge unchanged.
- Tests: missing cwd returns the named reason while git itself resolves; existing cwd still spawns; the message
  contains the path and not `ENOENT` / `posix_spawn`.

## Rules

`rg`, never `grep` · `fd`, never `find` · no new dependencies · no app launch, no network · every file ≤ 200 lines ·
four gates in the foreground with exit codes · report files, quoted assertions, exit codes.
