# Wave 66 — a collapsed dock by default

**Load `crust` and `modern-web-guidance` first.** HEAD `fe60246`. One lane.
Frames: `docs/design/preview/transcript-harness.png` and `-bottom.png` (stub data, harness only).
No app launches, no network.

| owns | row |
| --- | --- |
| `public/ui/jobs.js`, `public/ui/schedule.js`, `public/ui/activity-chips.js` (if needed), tests | none — polish of the transcript viewport |

## defect

With one job and one schedule, both dock panels open on their own (`el.hidden = all.length === 0`) while the
`1 job` / `1 scheduled` chips are also drawn above the composer. The transcript — the screen's whole point —
is left 170px tall at 900x640. The chips already report the work; the panels are the detail view.

## fix

- Introduce one dock state (`controls.dockOpen`, default `false`). A panel is visible only when
  `dockOpen && !empty`; the chips keep reporting counts regardless.
- `toggleDock` flips `dockOpen` and applies it to both hosts; the chip click and `mod+j` remain the two
  entries, both through that one toggle.
- A new job or schedule arriving while the dock is closed must not open it; the chip count updates. A job
  finishing while closed must not open it either.
- Closing the dock keeps its rows and order (the existing wave-42 requirement), so reopening shows them.
- Tests: with one job, the dock is closed at mount and the chip reads `1 job`; pressing the chip opens both
  hosts and pressing again closes them; a new job while closed leaves it closed and updates the count; the
  rows survive a close/open cycle.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network · no app
launch · `rg` not `grep` · report the dock state rule and the four exit codes.
