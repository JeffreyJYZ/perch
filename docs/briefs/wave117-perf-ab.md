# Wave 117 — measure the 0.2.18 boost, both versions, same machine

The changelog claims the macOS pump no longer waits inside AppKit every tick (0.78 ms, 54 ticks/s, idle CPU
1.7% → 0.7%, frame p50 22 → 17 ms). Our app's boot numbers on 0.2.13 were: 137 ms partial chrome, 251 ms full UI,
502 ms steady. Prove or disprove the delta on this app.

## Method

Two throwaway worktrees of the same commit: A pinned `crust#v0.2.13`, B pinned `crust#v0.2.18`. Everything else
identical.

For each, **three launches per theme** with `activation: "none"` and no captures taken during the timing window:

1. `app.ready` → first `ui.state ok` dispatch, from the run log.
2. `app.ready` → page reports its first painted frame (the boot-frame seam already exists: `PERCH_BOOT_FRAME`).
3. One capture of the transcript surface, timed from launch to PNG written.
4. Idle CPU for 20 s after the UI is up, read from `ps` samples (mean of 5), as a percentage.

Report medians and the min/max spread per metric per version. Then state the delta plainly, including "no
significant difference" if that is what you measure — do not manufacture a win.

## Rules

- Offscreen only, `activation: "none"`, no OS screenshot, no window activation.
- Whole launch chain killed by recorded PID/group after every run; assert chain 0 before and after each version.
- Do not change the app; the pin is the only difference. Worktrees go under `~/dev/worktrees/perch-crust/`.
- Every file ≤ 200 lines; four gates are not needed for a measurement script, but the repo must be left clean.

## Report

One table: metric · 0.2.13 median (min–max) · 0.2.18 median (min–max) · delta %. Plus the run counts and the
chain evidence.
