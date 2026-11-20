# Wave 28 — a session goal the model actually sees, and logs you can save

**Load `crust` and `modern-web-guidance` first.** Two lanes, disjoint files.

| lane | owns | row |
| --- | --- | --- |
| goal | `src/store/goal.ts` (new), `src/store/sessions.ts`, `src/rpc/extra.ts`, `src/protocol/commands.ts`, `src/agent/loop/turn.ts`, `public/ui/composer.js`, `public/ui/goal-line.js` (new), `public/ui/goal-line.css` (new), tests | Goal |
| logs | `public/ui/debug-bar.js`, `public/ui/debug-bar.css`, `crust.config.ts`, tests | Export logs |

## goal

- `session.goal { id, op: "set" | "get" | "clear", text? }` → `{ ok, goal }`. The goal lives in the
  session's existing `<id>.meta.json` beside the log, so it survives a reload and moves with the session.
  `clear` removes the key rather than storing an empty string.
- **The model must see it.** When a goal is set, the turn's first system message carries
  `Session goal: <text>` — added in `turn.ts` where the wire messages are built, and it must survive
  compaction (compaction rewrites history, not this message). A test captures the request body and
  asserts the string is present, and absent after `clear`.
- Composer: a single 11px line above the textarea, `Goal · <text>`, with `Edit` and `Clear` ghost controls;
  Edit turns the line into an input prefilled with the goal (Enter saves, Escape cancels); it is absent
  when no goal is set and never changes the composer's height by more than the line itself.
- Refusals, exact: `session.goal needs a session id`, `goal text is empty`.
- Tests: set → meta file holds it and the next request carries the system line; clear → gone from both;
  Edit/Enter saves and Escape cancels; the line is hidden with no goal.

## logs

- The debug bar gains a `Save…` control that opens `dialog.savePanel` (suggested `perch-log.txt`) and
  writes the **visible rows** as text through `fs.writeTextFile`. A cancelled panel writes nothing and
  says nothing.
- `crust.config.ts` gains the `dialog` and `fs` capabilities with exactly `dialog:savePanel` and
  `fs:writeTextFile`, granted to `main`, plus an `fs.scope` limited to the home directory — not `/`.
- A refusal (denied scope, plugin absent) is one line in the bar, verbatim; a success line reads
  `Saved <n> lines to <path>.`
- Tests: Save calls savePanel then writeTextFile with the visible text; cancel → zero writes; a refused
  write draws the sentence.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app, never move the cursor · `rg` not `grep` · report the goal's storage, the exact system line, the
grant lines, and the four exit codes.
