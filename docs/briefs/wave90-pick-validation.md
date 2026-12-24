# Wave 90 — validate pick → session without the mouse

**Load `crust` first.** HEAD `e7a7ff0`. Two lanes, disjoint files. No app launch by lanes, no network.
200-line cap per file, tests included. Seams are dev-only and refused in a built bundle.

Goal: prove in the real app what happens after a folder is picked, without OS input or a human click.

## Lane backend — `PERCH_PICK_DIR`

- When `process.env.PERCH_PICK_DIR` is set **and** the process is not a built bundle, `worktree.pick`
  returns that absolute directory through the same `{path, reason?}` contract, logs
  `folder pick validation: <path>` through `log`, and never touches the native panel.
- With the env absent the real adapter path is unchanged. A non-absolute or missing directory is refused with
  a reason, not accepted.
- Tests: env path returns it with no adapter call; absent env uses the adapter; relative path refused; bundle
  marker ignores the env.

## Lane frontend — screen `pick`

- Add a dev-only screen action `pick`: open the project picker, then press its `Choose folder…` control in the
  page (the same handler a person triggers), so the real pick → `session.new` path runs. No coordinates, no OS
  input; a DOM click is fine.
- Wait until the picker dialog is open before the click; if the control is missing, log one warning and stop.
- `screenActions("pick", worktree)` returns the action(s); refused under the bundle marker like every screen.
- Tests: mapping + bundle refusal; the seam calls the control once after open; missing control warns once.

## Verification (coordinator)

After both land: gate, commit, build stable, then a probe with `PERCH_PICK_DIR=<temp dir>` and
`PERCH_SCREEN=pick`, capture at 4 s, and read the frame plus `app.jsonl` and the new session's meta to prove the
chosen directory became the session worktree.

## Rules

`rg`, never `grep` · no new dependencies · no app launch by lanes · every file ≤ 200 lines · four gates in the
foreground with exit codes · report files, quoted assertions, exit codes.
