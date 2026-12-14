# Probe path audit (docs-grounded)

Ground truth: `~/.agents/skills/crust/SKILL.md` and live pages `https://crust.jyz.land/docs/reference/config`, `/docs/guides/accessibility`. No source opened; gaps marked "docs silent".

## Levers

### `crust.probe.config.ts`

- `testing.activation: "none"` — keep. Alias for "never" (SKILL.md:91-92, :619-622). Launch activates by default; without it the probe steals focus.
- `testing.space: "own"` — keep. Places windows on a non-current Space; never switches the human's Space (SKILL.md:97-101). Off-Space WKWebView still paints/captures.
- `PERCH_PROBE_SPACE` (off → unset) — keep. Escape hatch only; docs silent on the env toggle.
- `testing.hold` / `testing.release` grants — change. Docs say an own-Space view needs no occlusion hold (SKILL.md:101, :502), so the hold is only needed for cross-command races; keep grants but stop treating hold as required for capture.
- `fs:readTextFile` release marker — keep. Documented fs command (SKILL.md:324); used as the release signal.
- removed `setAlwaysOnTop` grant/float — keep removed. Raising is the one call that can take the front (SKILL.md:505-508); `ignoreOcclusion` + `prime` cover the off-Space case.

### `scripts/capture-surfaces/`

- `screencapture -l` — keep. Docs silent; native-diff tooling, not a crust API.
- launcher `CRUST_TEST=1` — keep. Required: `testing` namespace only registers with it (SKILL.md:605-606).
- `assertNoActivation` — keep. Validates the config against the documented activation rules (SKILL.md:619-622).
- `focus-restore.ts` (observation vs attribution) — keep. Docs silent on focus restoration; harness-only classification, no product impact.
- per-boot `focusBefore/During/After` + `classifyFocus` — keep. Drives the "focus switched by owner" vs "our fault" split; summary uses it.
- `screencapture`/capture lock serialisation — keep; docs silent.

### `public/ui/capture-action.js`

- `ignoreOcclusion` — change. Cannot wake a view WebKit already stopped compositing (SKILL.md:511); in the fullscreen-frontmost state it only speeds a blank answer (SKILL.md:560-564). Keep as a latency cut, but never treat its `ok` as content.
- `prime` — keep. Sets the composited bit for one capture; harness-only, refused in a shipped bundle (SKILL.md:512-517, :553). Required for a real picture in the fullscreen state.
- retry — keep. Docs silent on retry count; one retry is harmless and matches the per-call prime semantics.
- removed `setAlwaysOnTop` float — keep removed (see above).

### Window size

- `WINDOW_DEFAULT` 1440x900 — keep. App override of crust's 1100x760 default (SKILL.md:83); docs say width/height are content points (live config page).
- captured 2880x1618 (content 1440x809 @ scale 2) — keep, but note: docs are silent on OS clamping; the 809 vs 900 gap (menu bar/Dock) is a harness observation, not a documented rule.
- width/height are content points — keep. Documented (live config page: "content width in points" / "content height in points").

## Contradictions

1. Live config page (`https://crust.jyz.land/docs/reference/config`) says "It needs no prime and no occlusion hold: a WKWebView on a non-current Space still paints and captures" — contradicts SKILL.md:555-572, where in the fullscreen-frontmost state `prime` is required for a real picture and `ignoreOcclusion` returns a blank. The doc describes the normal off-Space case; the harness hits the fullscreen case.
2. SKILL.md:101 says space "own" needs no prime/hold, while SKILL.md:511-517 says prime is needed once WebKit stops compositing. Same scope split as (1); not a real conflict, but the doc must name which state each sentence covers.

## Ranked changes (most fragility reduction)

1. Make capture success require a pixel-content check, not `ok`/`hasPng` — the blank answer is indistinguishable from a real frame (SKILL.md:567-572). Lane can do in `capture-action.js` without product code.
2. Drop the `ignoreOcclusion` branch and its retry from `capture-action.js`, keep `prime` only — removes a path that only produces a faster blank (SKILL.md:511, :560-564). Lane can do without product code.
3. Remove the `testing.hold`/`testing.release` grants from `crust.probe.config.ts` — docs say own-Space views need no hold (SKILL.md:101, :502). Lane can do without product code.

Deliverable: `docs/design/testing-audit.md`. No code changes, no capture runs.

## Status after the `crust test` cutover (2026-12-14)

- **Ranked change 1 landed**: `scripts/capture-surfaces/frame-copy.ts` fails a landed frame with fewer than 32 distinct colours and names the surface, so a blank answer can no longer pass as evidence. Committed as `c54fd8b`.
- **Ranked changes 2 and 3 are void**: `capture-action.js` was deleted in the cutover, and `crust.probe.config.ts` carries no `hold`/`release` grants, so there is no `ignoreOcclusion` branch left to drop.
- **The sections above are historical** and describe the pre-cutover harness; read them for the reasoning, not for a task list.
- **Added since, in the same spirit as change 1**: the runner reaps orphaned probe runtimes whose parent is gone (`bde2111`), and bounds the fake HOMEs and `.crust/test` evidence directories it creates (`cf20745`).