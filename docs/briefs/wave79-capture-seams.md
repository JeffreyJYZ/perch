# Wave 79 — capture when the turn is done, and map the last two surfaces

**Load `crust` first.** HEAD `7f60e56`. One lane. No app launch, no network. 200-line cap per file.

Verification seams only; a built bundle must still refuse them (`builtBundleMarker`).

## Idle capture

A fixed delay is a race: at 3 s the turn is thinking, at 12 s a focus change can throttle the page. Add
`PERCH_CAPTURE_ON_IDLE=<path>`:

- `main.ts` parks one dev-only action carrying the path (same bundle guard as `PERCH_CAPTURE`).
- `public/ui/state-tick.js` handles that action by remembering the path; the first transition of `turn` to
  `idle` **after a turn has actually run** runs the existing capture path once, then forgets it. No capture
  before any turn, no second capture on a later idle, no capture when the path is empty.
- Capture failure still ends in one `logging.write` line (the capture lane's contract).
- Tests: action arms; running → idle captures once; a second idle does nothing; an idle with no preceding
  running turn does nothing; failure logs once.

## Screen names

- `review` → `review.toggle` (the pane the View menu uses).
- `tabs` → two `session.new` actions for the parked worktree, so the tab strip has two sessions; the second is
  active.
- Tests: `screenActions("review", "/w")` returns the toggle action; `screenActions("tabs", "/w")` returns two
  `session.new` actions with that worktree; an unknown name still returns none; every mapping is still refused
  in a built bundle.

## Ownership

Own `src/screens.ts`, `main.ts`, `public/ui/state-tick.js` and their tests. Do not edit transcript, settings,
composer or any panel module.

`rg`, never `grep` · every file ≤ 200 lines · four gates in the foreground with exit codes · report files,
quoted assertions, exit codes.
