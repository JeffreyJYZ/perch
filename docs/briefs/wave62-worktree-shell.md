# Wave 62 — worktree delete behind safety, and a configurable tool shell

**Load `crust` and `modern-web-guidance` first.** HEAD `786bd39`. Two lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | row |
| --- | --- | --- |
| trees | new `src/store/worktree-remove.ts`, new `src/rpc/worktrees.ts` (one handler), `src/rpc/extra.ts` (one wire-through line), `public/ui/settings-worktrees.js`, `src/protocol/commands.ts` (worktree.remove), tests | Worktrees |
| shell | new `src/store/settings-shell.ts`, `src/store/settings.ts` (field only), `src/agent/tools/bash-run.ts`, new `public/ui/settings-shell.js`, `public/ui/settings.js` (mount line), tests | Preferences and general |

`src/rpc/extra.ts` is at 200 lines and is touched by trees only; split another handler out if the one-line
wire-through would pass the cap, and say which.

## trees

- `worktree.remove {id}` removes a registered git worktree only when all three guards hold: the path exists
  in the session list's worktrees, **no session** uses it, and `git status --porcelain` in that worktree is
  empty. It runs `git worktree remove <path>` through the existing injectable git runner, never `--force`.
- Refusals, verbatim: `worktree.remove needs a known worktree`,
  `worktree.remove: sessions still use this worktree`, `worktree.remove: worktree has uncommitted changes`,
  `worktree.remove: git worktree remove failed`.
- The Settings row gains `Remove` behind a second press (`Confirm: Remove worktree`), disabled with a reason
  when the guards fail, and a refusal draws one line in the section. On success the row disappears and the
  picker's recent list is refreshed.
- Tests: a dirty worktree refuses before any runner call; a worktree with a session refuses; a clean unused
  one calls the runner once with `["worktree","remove",path]` and no `--force`; a failed runner refusal is
  verbatim; the first press alone spawns nothing.

## shell

- Settings gains `Tool shell` = `sh` (default) / `bash` / `zsh`, stored as `toolShell` and absent for sh. The
  agent's bash tool runs `[shellPath, "-c", …]` from that setting; only those three absolute paths are
  accepted, and an unknown stored value falls back to `/bin/sh` rather than running it.
- Changing the setting applies to the next tool call without a restart; the composer and terminal are not
  affected.
- Tests: the default builds `/bin/sh`; `bash` and `zsh` build their absolute paths; an unknown value falls
  back to `/bin/sh`; an absent key writes no field and renders `sh`.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network · no app
launch · `rg` not `grep` · report the three worktree refusals, the shell mapping, and the four exit codes.
