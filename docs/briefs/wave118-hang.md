# Wave 118 — the matrix hung for eight minutes and lied about it

A real run at `b704c40` wrote its last frame at 11:23:46 and produced nothing for the next 8 minutes. Evidence
gathered while it was stuck:

```
run pid 10103, up 12:27 · last frame browser-dark 11:23:46 (next surface is tabs)
launcher child, age 7 seconds → it was relaunching the same surface forever
~/Library/Caches/perch-capture/.lock → none, while the run was live
output pipeline buffered, so the log was empty and the hang was invisible
```

## Bugs to fix

1. **`tabs` never converges.** Its seam boots two sessions (`+new x2` in the surface table). Find why that row
   cannot reach `ui.state`/capture — likely the second `session.new` never resolves, or the seam's ready wait
   keys on the first dispatch only.
2. **No per-surface budget.** Add: max 3 attempts, total budget 60 s per surface, then print one `FAIL <surface>:
   <reason>` line and move on. A run must never spend more than ~4 minutes per theme total.
3. **The lock is not held.** It was absent during a live run. Either it is released too early or created on a
   different path — fix and assert the lock file exists and contains this run's pid for the whole run, including
   between surfaces.
4. **Progress must be visible while it runs.** Print one line per attempt to **stderr** immediately (`surface
   theme attempt 2/3 …`), and flush. Do not rely on the caller's pipeline.

## Verify

Run the full matrix with output redirected straight to a file (no pipe). Show: total wall time, the per-surface
attempt count for `tabs`, the lock held during the run (cat it mid-run), the process chain 0 → 0, and the table.

## Rules

Capture tooling only, no product code. Every file ≤ 200 lines. Gates in the foreground with exit codes.
