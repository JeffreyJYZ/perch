# Wave 26 — a prompt sent while a turn runs is queued, not refused

**Load `crust` and `modern-web-guidance` first.** One lane, because the contract crosses backend and page
and must land as one thing. Rows: **Queue and steer**.

| area | files |
| --- | --- |
| backend | `src/agent/loop/queue.ts` (new), `src/agent/loop/turn.ts`, `src/agent/loop.ts`, `src/rpc/prompt.ts`, `src/protocol/commands.ts` |
| page | `public/ui/composer.js`, `public/ui/queue-strip.js` (new), `public/ui/queue-strip.css` (new), `public/ui/app.js`, `public/index.html` |
| tests | `src/agent/loop/queue.test.ts`, `public/ui/queue-strip.test.js`, plus one in `composer.test.js` |

## contract

- `prompt { id, text, attachments?, delivery? }`, `delivery: "steer" | "queue"`, default `steer`.
  A prompt for a **running** session is accepted, never refused: appended to that session's queue and
  answered `{ ok: true, queued: true, position: N }`.
- A queued prompt runs when the current turn ends, through the same path a typed prompt takes, in order.
  A steered prompt runs at the same boundary — the difference is only whether the person asked to wait
  for the current turn or to jump next; document the choice in one comment.
- `queue { id, op: "list" | "remove", at? }` → `{ ok, items: [{ text }] }`; `remove` needs `at` and
  refuses `queue.remove needs an index` / `no queued prompt at <n>`.
- A `queue` event `{ type: "queue", items: [{ text }] }` is emitted whenever the queue changes, and
  `session.open` includes the current queue in its answer, so a reopened session draws the strip.
- Cancelling a turn does not discard the queue; deleting the session does.
- A prompt for an idle session with `delivery: "queue"` runs immediately — queue means "after whatever is
  running", and nothing is running.

## page

- While the turn is running, the composer's Send queues instead of being disabled, and the hint reads
  `Enter queues · Shift+Enter newline · / commands`; the button label stays `Send`.
- A strip above the composer lists queued prompts: 11px, one row each, the text truncated to one line,
  a ghost `×` with `aria-label="Remove queued prompt N"`. It appears only when the queue is non-empty and
  never moves the composer's own height.
- Sending shows the new chip immediately from the answer's position (no wait for the poll), and a
  removal redraws from the command's `items`.
- Escape in the composer still clears the draft; it does not touch the queue.

## tests

- while running: a prompt is queued, answered with a position, and the queue event carries it;
- turn end: the queued prompt runs through the same turn path and the queue is empty afterwards;
- remove at an index removes exactly that one; a second remove of the same index names `no queued prompt`;
- idle + `delivery: "queue"` runs immediately;
- a page test: Send during a running turn invokes `prompt` with `delivery: "queue"` and draws one chip;
  `×` calls `queue { op: "remove" }` and the chip disappears.

200-line cap including tests (split by responsibility, never trim) · four gates in the foreground with
exit codes · no network · never launch the app · `rg` not `grep` · report the contract as shipped, the
queue event shape, the strip's DOM, and the four exit codes.
