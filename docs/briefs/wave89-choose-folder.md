# Wave 89 — “Choose folder…” does nothing

**Load `crust` first.** HEAD `00c7c6f`, crust v0.2.12. Two lanes, disjoint files. No app launch.
200-line cap per file, tests included.

## Measured

User report: the project picker's `Choose folder…` produces no visible response. Evidence from
`…/app.crust.perch-crust/logs/app.jsonl`:

```
dispatch worktree.pick ok, ms:0, keys:[]   ×12 in roughly two seconds
```

So the picker was clicked repeatedly and every call resolved immediately with no path. `main.ts`
`pickWorktree()` catches errors and prints them to `console.log`, which is not mirrored into `app.jsonl`
unless `logging.console`; the plugin's refusal `message` is ignored when `paths` is absent.

## Lane backend — `src/dialog-pick.ts` (new), `main.ts`, tests

- Make the pick truthful and observable: log one `log.warn` line naming the outcome/status and any refusal
  message (never the chosen path), and return `{ path: string | null, reason?: string }` so the page can tell
  cancel from failure.
- Find why `openPanel({ directory: true })` resolves immediately instead of a sheet. Read crust v0.2.12's
  `platform/darwin/dialog.ts`, `panel-shim.ts` and the runtime plugin mount; prefer the runtime's own dialog
  plugin or the supported adapter path over a second hand-built adapter if that is the mismatch. Fix the cause
  in a built bundle, not just dev.
- Do not change UI files.
- Tests with an injected adapter: picked path returns it; cancel returns null with no reason; a refusal returns
  null plus its message; a thrown error returns null plus that message. No real panel in tests.

## Lane frontend — `public/ui/project-picker.js`/`.css` + tests

- Disable `Choose folder…` while a pick is in flight; the 12 clicks in two seconds are a real defect even after
  the backend is fixed.
- If the answer carries a reason, keep the picker open and draw a 13px muted line under the button
  (`Folder picker failed: <reason>`), not silence.
- A null path with no reason is a cancel: no note, button re-enabled.
- Tests: double click issues one pick; refusal shows the line; cancel leaves no line; re-enable after settle.

## Rules

`rg`, never `grep` · no app launch, no network, no new dependencies · every file ≤ 200 lines · four gates in the
foreground with exit codes · report files, quoted assertions, exit codes.
