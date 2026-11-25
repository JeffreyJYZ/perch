# Wave 120 — capture an unoccluded window without stealing focus

`window.capture` answers `no png` when the probe window is fully occluded, because WebKit suspends a covered
window. Our own log says it plainly:

```
tabs dark attempt 3/3 failed: capture failed: window.capture answered no png (3/3 attempts, 37752ms)
```

Crust documents the cause and its own remedy:

> An inactive probe window is occluded, so WebKit renders 0 fps — `testing.activation: "none"` is the right way
> to avoid focus theft and the wrong way to measure frames; disable window occlusion detection in the probe
> scaffold. `crust perf` does it with `setLevel: 3` (NSFloatingWindowLevel).

## Job

1. In the **probe path only** (`PERCH_CAPTURE` set and no bundle marker), raise the window with
   `window.setAlwaysOnTop { alwaysOnTop: true }` immediately before `window.capture`, then clear it after the
   PNG is written. Floating level keeps the WindowServer compositing it, so WebKit never suspends the renderer —
   and it never activates, so focus is untouched.
2. Grant `window:setAlwaysOnTop` (and `window:isAlwaysOnTop` for readback) in `crust.probe.config.ts` only.
   `crust.config.ts` must not gain it: a shipped app that floats above everything is a defect.
3. Retry once on `no png`, with the raise applied again before the retry, and log `capture raised for occluded
   window` so the reason is visible.
4. Bundle refusal: assert that in a built bundle the raise is never called.

## Tests

- The probe path calls `setAlwaysOnTop true` before capture and `false` after, in that order.
- A dev build without `PERCH_CAPTURE` never calls it.
- A bundle marker never calls it.
- The "no png" retry happens exactly once and re-raises first.
- `crust.config.ts` does not contain `setAlwaysOnTop`.

## Verify

Capture `about` and `tabs` while another app is frontmost, and show a real PNG for both plus `focus changed: no`.
That is the whole point: a frame taken with someone else's window in front must now work.

## Rules

Every file ≤ 200 lines. Offscreen only. Gates in the foreground with exit codes.
