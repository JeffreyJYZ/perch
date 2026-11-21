# Wave 69 — plan mode, a real usage view, and a capture seam that cannot fail quietly

**Load `crust` and `modern-web-guidance` first.** HEAD `971d320`, clean tree, branch `feat/crust-rewrite`.
Three lanes, disjoint files. No app launch, no network. 200-line cap per file, tests included.

Reference: `docs/design/ai-client-oss-reference.md` and `docs/design/preview/transcript-harness.png`.
Inventory rows these close: `docs/design/opencode-features.md` — Mode toggle (missing), View usage (missing),
and the capture seam used by every probe.

| lane | owns |
| --- | --- |
| plan-mode | `public/ui/composer-mode.js`, `composer-mode.css`, new backend guard module + tests |
| usage | `public/ui/meter.js`, new `public/ui/usage-dialog.js`/`.css` + tests |
| capture | `public/ui/state-tick.js` capture action + its tests |

## plan-mode

opencode desktop has a Build/Plan selector in the composer. Add one, and make Plan real:

- A compact segmented control beside the composer's model affordance: `Build` / `Plan`, 11px mono,
  uppercase tracking, 24px tall, current mode inverted. Keyboard reachable, `aria-pressed`.
- Plan mode is enforced **where tools run**, not only in the prompt: any mutating tool call
  (file write/edit, shell command, patch, git restore) is refused with a clear result the model sees,
  naming the mode. Read-only tools keep working.
- Mode persists in settings (`mode: "build" | "plan"`), survives restart, and is per app, not per session.
- The composer shows a one-line `PLAN — read-only` hint while active.
- Tests: the guard refuses write/shell in plan and allows read tools; build mode allows all; the control
  renders both states and persists through `settings.save`; the refusal text names Plan.

Keep the backend guard in one new module with one exported predicate so both the loop and tests agree.

## usage

The meter currently shows last-turn and session totals. Add **View usage**:

- Clicking the meter opens a modal (`min(560px, calc(100vw - 48px))`) using native `showModal`, Escape and
  focus return. Rhythm matches `settings-page-harness.png`: 10px uppercase labels, 13px mono values,
  24px padding, 30px close action.
- Contents are only data the app actually has: turns, input tokens, output tokens, cached tokens if the
  stats carry them, session total, and a per-model breakdown when `session.stats` returns one.
- **Never invent an allowance, quota, dollar budget or reset time.** If a value is absent, the row is absent.
- Tests: five-plus labelled metrics from a fixture stats object; a missing field omits its row; the dialog
  opens and closes with native behaviour; no `$`, `quota` or `allowance` string appears in rendered output.

## capture

Probe `real-turn2.sh` showed `capture parked` and then no file, with nothing in `app.jsonl` saying why:
`captureAction` reports failure only through `console.warn`, which the app log never sees.

- Every capture attempt must end in a line the host log can read: `capture wrote <path>` or
  `capture failed: <message>`, emitted through a backend-visible command (the app's own log command if it
  exists; otherwise the existing note/error channel), not only `console.warn`.
- A refused `fs.writeBinary` must be reported with the refusal message, not swallowed.
- Tests: a fake crust whose capture succeeds logs the path; one whose `writeBinary` rejects logs the refusal
  text; one with no png logs that reason. No test may write a real file.

## Rules

`rg`, never `grep` · `fd`, never `find` · no new dependencies · no app launch · no network ·
every file ≤ 200 lines · four gates in the foreground with exit codes (`bun test`, `bun check`,
`crust doctor`, `crust build`) · report the files, the quoted test assertion, and the four exit codes.
