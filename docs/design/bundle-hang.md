# Bundle hang on launch — mechanism, confidence, confirming experiment

Scope: `dist/perch-crust-stable.app` built from HEAD `8c1a5a5`, crust `v0.2.23` (installed tree is
0.2.28), launched as `./…/MacOS/crust-app > log 2>&1` from a backgrounded shell. Static analysis only;
nothing was launched for this report.

Line numbers below are from the installed `node_modules/crust` at `0.2.28`. The bundle ran `0.2.23` —
`package.json` was bumped to `0.2.28` by another lane mid-session, and the bundle has no
`Contents/Frameworks`, which `0.2.25` introduced — but no changelog entry between `0.2.23` and `0.2.28`
touches the pump or the occlusion gate; every one is about capture, packaging or the guard. The
mechanism is therefore version-stable across the range, and `git diff v0.2.23 v0.2.28 -- <file>` is the
check if a fix lands.

## 1. How the darwin run loop actually pumps AppKit

There is no `-[NSApplication run]` and no `NSApplicationMain` anywhere in the tree (`rg` over
`src/platform/darwin` finds only the shim's own `CFRunLoopRunInMode` calls). AppKit is pumped by hand
from a JS timer:

- `src/app-types.ts:117` — `PUMP_INTERVAL_MS = 16`.
- `src/app.ts:167` — `app.run()` calls `platform.pump(PUMP_INTERVAL_MS)` *after* `ready`.
- `src/platform/darwin/platform.ts:78-81` — `pump()` arms the chain, each tick calling
  `shim().symbols.shim_pump(mode)`.
- `src/platform/darwin/pump.ts:69-95` — the chain. `step()` runs `beforeTick`, calls `tick()`, reads its
  numeric status, then re-arms with `setTimeout(step, interval)` at `:94`.
- `src/platform/darwin/pump.ts:76` — `const interval = status === -1 ? slowMs : intervalMs`. The
  documented meaning of `-1` is "every window occluded" (`:8`, `OCCLUDED_PUMP_INTERVAL_MS = 100`).
- `src/platform/darwin/shim/50_app.c:142-169` — `shim_pump`. Three branches, and this is the whole
  argument:

| branch | line | what it does |
| --- | --- | --- |
| no `NSApplication` | `:150` | `CFRunLoopRunInMode(mode, 0.004, 0)` |
| gate says occluded | `:151-153` | `result = -1;` — **and nothing else** |
| healthy | `:155-165` | `nextEventMatchingMask:…dequeue:` → `sendEvent:` → `updateWindows`, else a `0.25 ms` run-loop slice |

So the thing that makes the main thread return to `nextEventMatchingMask:` is one 16 ms `setTimeout`
tick. The healthy branch dequeues an event with a **nil deadline** (returns at once) and hands the rest
to `CFRunLoopRunInMode(mode, 0.00025, 0)` (`:164`) — the run loop is serviced, just in a quarter-millisecond
slice. The `-1` branch at `:151-153` services **nothing**: no event dequeue and no run-loop slice.

## 2. Starved by Bun, or never yields to AppKit? — the brief's hypothesis is refuted

`kevent64` on the main thread is Bun's loop parked waiting for I/O. That is the *shape of an idle
main thread*, not evidence of starvation, because a pending `setTimeout` forces Bun to wait with a
timeout rather than indefinitely. Bun does wake for these timers, and the tree proves it twice:

- `src/app-loop.ts:114-126` runs an *independent* 16 ms `setInterval` (the deep-link drain) and deep
  links deliver in this app.
- The perf lanes measured the pump at 49–55 ticks/s idle and ~13 ticks/s while occluded
  (`node_modules/crust/docs/reviews/perf/05-pump.md`, the occluded table) — a chain that Bun never woke
  for could not produce either number.
- The bridge kept answering (`ui.state` `ms:3`) on the same thread as the timer chain
  (`runtime.ts` starts the bridge in-process), so the JS loop was demonstrably turning.

Therefore: **the pump is not starved. It is running, and `shim_pump` is returning `-1` on every tick**,
because `-1` is the only path that leaves AppKit with zero event servicing while the timer keeps
re-arming and the process keeps answering bridge calls at ~0.1 % CPU.

That also explains the sample exactly: 799 of 815 samples in `kevent64 + 8` is the JS thread waiting for
its next 100 ms timer, with no AppKit work in the stack at all. A starved loop and a skipped loop look
identical on a stack; the bridge answers distinguish them.

## 3. Why `-1` is reachable for a window the user can see

The gate is `shim_any_window_painting` (`50_app.c:115-137`), which after a 120-tick grace
(`:112-117`, ≈1.9 s at 16 ms) returns 0 unless some window has `NSWindowOcclusionStateVisible` (bit 2,
`:92-96`).

A visible, ordered-front window **does not necessarily carry that bit** when its app never activated.
crust's own changelog states the measurement: a window "on screen at (20,20), 120×90, alpha 1, ordered
front, never sets the composited bit (`occlusionState` stays 8192) because the app never activated"
(`node_modules/crust/CHANGELOG.md:65`). 8192 has bit 2 clear, so the gate reads *occluded*.

The launch conditions relevant to that:

| condition in the brief | can it change pump behaviour? |
| --- | --- |
| `> log 2>&1` (file, not TTY) | **No.** A file never blocks a write. (An unread *pipe* could: a blocked `console.log` on the main thread would be a real hang, but that is not this launch.) |
| `--guard` child | **No.** `startApp` reads the guard marker before the lock, AppKit or any pump and exits (`runtime.ts:43`), so the guard is a separate process polling liveness. It cannot touch the parent's timer. |
| `setActivationPolicy: 0` (Regular) | Not the cause; it is the correct policy (`appkit.ts:24`). |
| `active no` in the boot log | **Expected, not evidence.** It is printed in `platform.start()` (`platform.ts:67-68`), which `app.ts:157` calls *before* `openWindows` at `:160`. No window exists yet at that line. |
| manual pumping, never `-[NSApplication run]` | **This is what makes it fatal.** With a native `run` loop, stopping the manual pump would only stop your ticks. Here, stopping the pump stops *all* event servicing. |

`window-create.ts:146-159` orders the window front, then calls `activateForWindow`. For a directly-exec'd,
background-launched process that activation is the one call macOS may refuse (`activation.ts:101-117`
documents the refusal), and a refusal leaves a visible window that never sets bit 2 — the exact state
the changelog measured.

macOS decides "Application Not Responding" from whether the process drains its event queue; a process
that never calls `nextEventMatchingMask:` never dequeues the WindowServer's responsiveness ping. That is
why the UI can look correct (WebKit painted during the ~1.9 s grace), the backend can serve every bridge
call (its socket wakes Bun), CPU can read 0.1 %, and the Dock still says "not responding".

## 4. Confidence

- **High**: the pump is not starved by Bun; `kevent64` is a consequence of the gate, not the cause.
  Backed by `pump.ts:76`, `50_app.c:151-153`, `app-loop.ts:114-126` and the bridge log.
- **High**: the `-1` branch is a permanent AppKit starvation, and it is wrong on its own terms. The
  intended case is a *minimised* window (`05-pump.md`), where skipping AppKit costs nothing the user can
  see. Applying it to a non-active-but-visible window stops menus, clicks, resize and the Dock's
  responsiveness check while the app is visibly on screen.
- **Medium-high that this specific run hit it**: requires `anyPainting` to be false. `on active space 0`
  in the boot log is consistent (logged at create time by `window-create.ts:181-186`) but is a snapshot
  taken *before* the window settles, so it is corroboration, not proof. The gap is the one unmeasured
  fact: whether the gate actually opened.

## 5. Evidence that would confirm vs rule out

**Confirms** (any one):
- `CRUST_PUMP_STATS=1` a built run: `PUMPSTATS … tps=~10` instead of ~50. Below 120 ticks / 10 s is the
  backoff; `pump.ts:82-92` prints the line every 120 ticks, and `09-ab.md:74-80` already recorded this
  exact fingerprint ("the pump had dropped below the next 120-tick report") as "backoff fired".
- A `sample` of the main thread that contains **no** `shim_pump`, `nextEventMatchingMask` or
  `CFRunLoopRunInMode` frame at all — only Bun's poll. ~50 stacks/s of a healthy pump make that frame
  essentially unmissable.
- Logging `status` once per second and seeing a permanent `-1`.
- Reading `-[NSWindow occlusionState]` on that window (the perf CLI already exposes it through
  `perf_occlusion_state`, `src/cli/perf/launch.ts:109`) and getting 8192.
- A `sample` containing AppKit *drawing* work (`displayIfNeeded`, `CGContext*`, `WebView`) but never the
  pump frame would point at a different culprit: a first long synchronous paint inside one tick, after
  which the sample would still show the pump. Absence of the pump frame is what distinguishes "never
  pumped" from "pumped then blocked"; the gate predicts the former, and it is what a frame-by-frame
  comparison of the 14 non-`kevent64` samples should show.

**Rules it out**:
- `tps≈50` with `-1` never appearing → the pump is healthy and the freeze is elsewhere (a blocked
  `console.log` on a full pipe would be the next suspect; not applicable to a file).
- `sample` showing `shim_pump` regularly with `-1` absent → look at a synchronous syscall inside a
  bridge handler holding the thread instead.
- The window reports `occlusionState` with bit 2 set → the gate never opened, and the mechanism here is
  wrong.

## 6. Whose fix is it

**crust, not this app.** `perch-crust` sets no `app.activate` override (its config has `activate`
absent, so `always`) and no window flag that changes the gate; every line involved is framework code
(`pump.ts`, `50_app.c`, `window-create.ts`). The defect is the conflation of two different questions in
`shim_pump`: "should we *paint*" and "should we *service the event queue*". An occluded window still
needs its queue drained — macOS's responsiveness check, and a click that would bring it back, both live
in that queue. The 100 ms backoff belongs on the paint-affecting work only; the `-1` branch should still
call `nextEventMatchingMask:` with a nil deadline (it costs one call that returns immediately) and
otherwise skip only the run-loop slice.

The app-side workaround, if one is wanted before a framework release, is `app.activate: "always"` — it
already is the default — or activating before the first window; neither is a fix, because a user who
switches away re-enters the same gate.

## 7. Cheapest confirming experiment (non-visual)

**crust already has the seam.** `CRUST_PUMP_STATS=1` (`pump.ts:35`, off by default, no other change)
makes the pump print `PUMPSTATS count=… tps=… mean=… p95=…` every 120 ticks, and `PUMPSTATS` lands on
stdout, which the launch already redirects to a file. So:

1. Launch the same bundle the same way with `CRUST_PUMP_STATS=1`, capture the log.
2. Read two lines, no screenshot, no interaction, no second window: `tps≈10` (or a single line then
   silence, as `09-ab.md` saw) means the gate opened and the backoff fired; `tps≈50` means it did not.

This needs the owner to run it, since it launches a window — it is *non-visual* (nothing to look at,
no clicks), not windowless. There is no fully headless path: the gate reads a live `NSWindow`'s
`occlusionState`, and `shim_window_occluded` needs real AppKit.

A zero-window cross-check that this session could have run, and which needs no seam at all: `sample` of
a live pid for 2 s and an absence test on the stack. It is weaker (a probability argument, not a
reading), so it is the supporting measurement, not the confirming one.

Both are pinned by no test today. The two suites that touch this — `pump-cadence.test.ts` and
`pump-pool.test.ts` — assert the `-1` branch *exists* and backs off; neither asserts what it must not
do, which is to starve event servicing. A source-shape assertion (the `-1` branch calls
`nextEventMatchingMask:`) would have caught this and needs no AppKit to run.
