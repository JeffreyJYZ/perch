# Wave 40 — reference another session, and a Help menu that opens something

**Load `crust` and `modern-web-guidance` first.** Two lanes, disjoint files. HEAD `bc37304`.
No app launches this wave: capture attempts still activated the window, so the light/conversation
frames come from the user instead.

| lane | owns | row |
| --- | --- | --- |
| reference | `src/rpc/prompt.ts`, `src/agent/loop/turn.ts`, `src/protocol/commands.ts`, `public/ui/composer.js`, `public/ui/palette.js`, tests | Session reference |
| help | `src/menu-tree.ts`, `public/ui/commands.js`, `crust.config.ts`, tests | Help gaps |

## reference

- Typing `@session:<id>` in a prompt references another session. `promptCommand` resolves each id against
  `sessions.list()` and passes `references: [{ id, title, worktree }]` to the loop; the transcript keeps
  the text exactly as typed.
- `turn.ts` prepends one system line when references exist:
  `Referenced sessions: <title> (<id>) · <worktree>; …` — added after compaction like the goal line, so a
  fold cannot drop it. An id that no longer exists is skipped with no error.
- The palette gains `Reference session`, which inserts `@session:<active id>` at the composer caret and
  focuses it — a convenience, not a second mechanism.
- Tests: a captured request body carries the system line with the title and worktree; the same prompt with
  no reference carries none; an unknown id is skipped; the palette row inserts the token and focuses the
  composer.

## help

- Help menu gains `Documentation` and `Open logs folder` beside the existing two rows; both push a
  ui-state action (`help.docs`, `help.logs`).
- The page handles them: `help.docs` calls `opener.openUrl { url: "https://crust.jyz.land" }`; `help.logs`
  asks `about.get` for the log path, takes its parent directory, and calls `opener.openPath`.
- `crust.config.ts` grants exactly `opener:openUrl` and `opener:openPath`; a refusal is one console line.
- Tests: the menu rows push the two payloads; the page calls the opener with the right argument; a refusal
  writes one warn line and no note.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the system line, the menu payloads, and the four exit codes.
