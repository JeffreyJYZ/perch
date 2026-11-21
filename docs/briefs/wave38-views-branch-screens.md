# Wave 38 — render the states we have never seen, and close three rows

**Load `crust` and `modern-web-guidance` first.** Three lanes.

| lane | owns | rows |
| --- | --- | --- |
| views | `public/ui/sidebar.js`, `sidebar.css`, `src/store/settings.ts`, `public/ui/settings.js`, tests | Sidebar view options / Recent |
| branch | `src/git/branch.ts` (new), `src/rpc/extra.ts`, `src/protocol/commands.ts`, `public/ui/session-menu.js`, tests | Worktree branch selector |
| screens | `main.ts`, `src/screens.ts` (new), `src/screens.test.ts`, `public/ui/commands.js`, tests | — (verification seam) |

## views

- The Sessions pane gains a three-way view control (11px ghost segmented): `All`, `Recent`, `Unread`.
  `Recent` is sessions active in the last 7 days; `Unread` is sessions with an unread count. The choice
  persists in settings (`sessionView`), defaults to `All`, and combines with the text filter.
- Groups still render under `All` and `Recent`; under `Unread` a group with no unread session is hidden.
- Empty states: `No sessions in the last 7 days.` / `No unread sessions.` / `No session matches "<q>".`
- Tests: Recent hides an older session; Unread hides a read one; the choice is saved and re-read; a
  filter composes with the view.

## branch

- `worktree.branch { id }` → `{ ok, branch, branches: string[] }` for the session's worktree (short names,
  current first, sorted). `worktree.checkout { id, branch }` runs `git checkout <branch>` in that worktree
  and answers `{ ok, branch }`.
- Refusals, exact: `worktree.branch needs a session id`, `no worktree for "<id>"`,
  `"<branch>" is not a branch in this worktree`, `the worktree has uncommitted changes; commit or stash
  first`, `checkout failed: <first line of git stderr>`.
- The session menu shows `main`-style branch text beside Move; clicking lists branches in a small dialog
  and checks one out after the dirty-check. A session mid-turn refuses with `a turn is running`.
- Tests: list returns the current branch first; a bogus name refuses; a dirty tree refuses before running
  git; checkout switches in a temp repo; mid-turn refuses.

## screens

- `src/screens.ts`: pure `screenActions(name, worktree)` → ui-state actions:
  `session` → `[{ action: "session.new", args: { worktree } }]`,
  `settings` → `settings.open`, `palette` → `palette.open`, `model` → `model.pick`,
  `light` → `theme.toggle`, `queue` → `prompt`? (skip queue), unknown → `[]`.
- `main.ts`: when `PERCH_SCREEN` is set **and** the app is not a built bundle (dev), push those actions
  once at `ready`. This is a verification seam, not a product feature: it is how an agent captures the
  palette, settings, model picker and light theme without synthesizing OS input.
- `public/ui/commands.js`: add `palette.open` → `controls.palette?.open()`.
- Tests: the pure mapping for each name; unknown yields none; the dev-only guard refuses when the bundle
  marker is present.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app (the screens lane is the one exception allowed to run it, under `probe-run`, and to stop it) ·
`rg` not `grep` · report the view control, the branch refusals, the seam's mapping, and the four codes.
