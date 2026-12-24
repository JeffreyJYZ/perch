# Wave 106 — one capture at a time, enforced

Two sibling runs each produced **0 frames** while reporting a clean focus and a process guard naming the other's
runtime. Concurrent captures share the worktree, the cache dir and the app port, so they clobber each other and
each blames the other.

## Job

1. **Exclusive lock** around the whole capture run: `~/Library/Caches/perch-capture/.lock` created with
   `O_EXCL` (or `mkdir`, which fails atomically), containing pid, label and start time.
2. **Behaviour**: if the lock exists, the run prints `capture locked by <label> pid <pid> since <time>` and waits
   up to 180s, polling every 2s, then exits non-zero with `capture still locked` — never proceeding in parallel.
3. **Stale lock**: if the recorded pid is not alive, take over and log `took over stale lock`.
4. **Release** in the same finally/signal handlers that already kill processes, so a crash or Ctrl-C frees it.
5. **Per-run process baseline**: count only descendants this run launched (or take the baseline after acquiring
   the lock and attribute survivors by parent), so a sibling's runtime never fails my run and mine never fails
   theirs.
6. **Tests**: two simulated runs — the second must wait then exit non-zero; a stale lock (dead pid) must be taken
   over; a normal run must create and remove the file; parallel attempt must never reach the launch step.

## Verify

Run the matrix twice back to back: the second must wait for the first, then both produce 18 frames, and the
combined process count returns to baseline after each.

## Rules

`rg`, never `grep`. No dependency. Every file ≤ 200 lines. Four gates in the foreground with exit codes.
