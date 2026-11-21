# Wave 45 — tab close-group + reorder, queue move and steer, goal pause

**Load `crust` and `modern-web-guidance` first.** HEAD `64cc79a`. Three lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | partial row |
| --- | --- | --- |
| tabs | `public/ui/tabs.js`, `public/ui/tabs.css`, tests | Session tabs |
| queue | `src/agent/loop/queue.ts`, `src/rpc/prompt.ts`, `src/protocol/commands.ts`, `public/ui/queue-strip.js`, tests | Queue and steer |
| goal | `src/store/goal.ts`, `src/rpc/extra.ts`, `src/protocol/commands.ts` (goal lines only), `src/agent/loop/turn.ts`, `public/ui/goal-line.js`, tests | Goal |

`src/protocol/commands.ts` is shared by queue and goal: queue owns the `queue` block, goal owns the
`session.goal` block. Touch only your block.

## tabs

- A tab's context menu (or the strip's overflow control) gains `Close others`, `Close to the right`,
  `Close to the left` and `Close below`; each closes the named set, never the tab pressed, and never the
  last remaining tab. Order and the recently-closed stack stay correct.
- Tabs reorder by drag: HTML drag-and-drop on the tab element, dropping between neighbours, order persisted
  in the same state the strip already uses. Keyboard alternative: `Alt+Shift+Left/Right` moves the active
  tab one place, so reorder is not drag-only.
- Tests: close-to-right keeps left plus the pressed tab; close others leaves exactly the pressed tab;
  close below keeps the ones above; a drag from index 0 to 2 reorders the state; `Alt+Shift+Right` moves
  one place and clamps at the end.

## queue

- `queue {id, op:"move", from, to}` reorders the pending list and answers the redrawn items; an index out
  of range refuses `queue.move needs two in-range indexes`.
- `queue {id, op:"steer", at}` takes that queued prompt, moves it to the front and marks it `steer`, so the
  turn boundary hands it over first; answers the redrawn list. Empty queue refuses
  `queue.steer needs a queued prompt`.
- The strip gets `↑`/`↓` move buttons per row and a `Steer` button, both through those ops; no client-side
  queue copy, and a refusal draws one line in the strip.
- Tests: move 0→2 reorders items and the loop's next take is the moved head after a steer; out-of-range
  refuses verbatim; `Steer` sends `op:"steer"` with the row index and redraws from the answer.

## goal

- `session.goal` gains `op:"pause"` and `op:"resume"`; the stored goal becomes `{ text, paused }` while
  `get` still answers `{ ok, goal }` with the text and a `paused` boolean. `set` clears paused.
- `turn.ts` omits the goal system line while `paused` is true and keeps the line when it is false; a paused
  goal is still shown in the goal line with a `Paused` marker.
- `goal-line.js` gets a Pause/Resume control beside Edit and Clear; the marker and button reflect the
  stored flag after each answer.
- Tests: pause then a turn carries no goal line; resume then it carries the text again; the line renders
  `Paused` and the control calls `session.goal {op:"resume"}`.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch the
app · `rg` not `grep` · report the op names, the refusal strings, and the four exit codes.
