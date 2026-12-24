# Wave 119 — clear the worktree graveyard

`~/dev/worktrees/perch-crust/` holds 17 directories from capture, geometry and lane runs:

```
capture-1795531143400-44715  capture-1795547910069-87013  capture-1795553554224-92943
capture-1795576743514-10103  geometry-1795566765041-96152 geometry-1795567078631-5596
geometry-1795567353842-14869 geometry-1795567420116-19333 geometry-1795568672846-59759
chrome-final  chrome-geometry  chrome-last  chrome-rhythm  refusal-inline
wave43-baseline  wave43-models-only  wave93l  wave93x
```

Each is a git worktree plus a `node_modules` symlink, so they cost little disk but they are clutter and they
make `git worktree list` unreadable.

## Job

1. For each directory, check: is its run still alive (any process whose cwd is that path), and does it hold
   uncommitted changes (`git -C <dir> status --porcelain`)?
2. Remove the ones that are dead **and** clean: `git -C ~/dev/apps/perch-crust worktree remove --force <dir>`.
3. Leave anything with uncommitted work or a live process, and list it with the reason.
4. Then `git worktree prune`, and report `git worktree list` afterwards.

## Rules

Never remove a worktree with uncommitted changes — if a stale one has work, report it instead and let the owner
decide. Never touch `~/dev/apps/perch-crust` itself or any directory outside `~/dev/worktrees/perch-crust/`.
Report the removed count, the kept list with reasons, and the final `git worktree list` line count.
