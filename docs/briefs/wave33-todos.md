# Wave 33 — the todo list the model keeps, where the person can see it

**Load `crust` and `modern-web-guidance` first.** One lane. Row: **Todos pill**.

| file | change |
| --- | --- |
| `src/agent/tools/todo.ts` | export the per-worktree list and a change counter |
| `src/rpc/extra.ts` | `todo.list { id }` |
| `src/protocol/commands.ts` | `todo.list` |
| `public/ui/todo-pill.js` (new), `todo-pill.css` (new) | composer pill + popover |
| `public/ui/composer.js` | mount the pill above the input |
| tests | `src/rpc/todo.test.ts`, `public/ui/todo-pill.test.js` |

## behaviour

- `todo.list { id }` resolves the session's worktree and returns `{ ok, items }` from the same map the
  `todo` tool writes (`todoList(worktree)`), so the page and the model see one list, never a copy.
  Refusal: `todo.list needs a session id`.
- The composer shows a pill only when the list is non-empty: `2/5 todos`, 11px, ghost, right-aligned in
  the goal line's row or on its own hairline row above the textarea — pick one and keep the composer's
  height stable.
- Clicking toggles a popover: one row per item with a status glyph (`✓` completed, `•` in progress,
  `○` pending), the text, and the active (in-progress) item emphasised. Escape closes and returns focus
  to the pill; no item is editable here.
- The pill refreshes on each `status: idle` event and when a session opens; it never polls.
- Tests: two of five completed → `2/5 todos`; empty list → no pill; a click draws five rows with the
  right glyphs; the pill updates when idle touches a new list; a session switch reloads that session's
  worktree list.

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the pill's text, the popover DOM, and the four exit codes.
