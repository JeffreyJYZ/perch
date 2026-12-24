# Wave 70 — git must resolve when the runtime's PATH is thin

**Load `crust` first.** HEAD `971d320`. One lane. No app launch, no network. 200-line cap.

Proven by a real probe (`real-turn3.log`):

```
dispatch worktree.branch failed: branch list failed: git could not start:
ENOENT: no such file or directory, posix_spawn 'git'
```

`src/agent/git/git-run.ts` spawns `["git", ...args]` with `env: { ...process.env }`. A crust-launched
backend can carry a PATH without `/usr/bin`, and a Finder launch carries a minimal one, so every git action
(branch row, diff, snapshot, restore) dies before it starts.

## Job

- Resolve the git binary once and use that absolute path: honour `PATH`, then fall back to the known
  locations `/usr/bin/git`, `/opt/homebrew/bin/git`, `/usr/local/bin/git`. Cache the resolution; never
  spawn a shell to find it.
- When no git exists at all, the error must say so in one sentence, not `ENOENT posix_spawn`; the branch
  row and diff pane then show an unavailable state instead of a raw spawn error.
- Do not change snapshot semantics or any caller's contract.
- Tests: a fake `PATH` with no git resolves `/usr/bin/git`-style fallback; a PATH-independent resolver test
  with an injected `exists` predicate; a missing-git case returns the named error, not ENOENT.

## Rules

`rg`, never `grep` · no new dependencies · gates in the foreground with exit codes (`bun test`, `bun check`,
`crust doctor`, `crust build`) · report the resolver, quoted assertions and the four exit codes.
