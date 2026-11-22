# Wave 91 — a folder without git is not an error

**Load `crust` first.** HEAD `e60705f`. One lane. No app launch, no network. 200-line cap.

Frame: `docs/design/preview/pick-result-real.png`. The pick validation chose a plain directory; the session
opened correctly, then the header showed a full-width red
`worktree.branch refused: branch list failed: fatal: not a git repository …`. Picking any non-git folder is
normal use; the branch refresh must report “no repository”, not a failure.

## Job

- Detect git's own `not a git repository` answer for `worktree.branch` (and the branch list it calls) and return a
  normal empty result: no branch, no error text. A genuine git failure still surfaces.
- The page draws its existing `(no branch)` state (or the Branch action disabled) with no banner and no journal
  note, because it is not a background failure.
- Do not change the dialog picker, native loader, sessions or any other surface.
- Tests: a fake git whose stderr is `fatal: not a git repository` yields the empty result and no error; a real
  failure (`permission denied`, missing binary) still yields its reason; the page mapping renders no banner.

## Rules

`rg`, never `grep` · no new dependencies · every file ≤ 200 lines · four gates in the foreground with exit codes ·
report files, quoted assertions, exit codes.
