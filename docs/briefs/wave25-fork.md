# Wave 25 — branch a conversation at a message

**Load `crust` and `modern-web-guidance` first.** One lane. Rows: **Fork from message** and the message
action row it joins.

| file | change |
| --- | --- |
| `src/store/fork.ts` | new: `forkSession(id, seq)` |
| `src/rpc.ts` | one handler + one line in `extra.ts` if that is where the table lives |
| `src/protocol/commands.ts` | `session.fork` |
| `public/ui/transcript-actions.js` | a `Fork` action beside Copy/Quote on a message |
| `public/ui/transcript-actions.test.js` or a new fork test | proof |

## behaviour

- `session.fork { id, seq }` writes a **new** session: same worktree and model, title `<title> (fork)`,
  and every event up to and including the message at `seq` copied verbatim. The original is never
  modified — assert its log byte-equals what it was before.
- The answer is `{ ok, id }`; the page opens it with the same `session.open` path the sidebar uses and
  the transcript resets to it. The new session appears in the sidebar list.
- A `seq` that is not a message (a usage row, a status row, a missing seq) refuses with
  `no message at <seq>`; a missing id is `session.fork needs a session id`; a session mid-turn is
  `a turn is running`.
- The fork action is on assistant and user messages, not on tool rows or notes. It is a real button,
  revealed by the same opacity + `:focus-within` rule as Copy/Quote, labelled `Fork from here`.
- A refusal is drawn as the existing note, verbatim.

## tests

- forking at the third message gives a session whose items equal the original's first three, and the
  original's file is unchanged;
- the new id differs and its meta carries `(fork)`;
- `no message at <seq>` for a usage/status seq;
- the button renders on a message and calls `session.fork` with that message's seq.

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the copied-event rule, the refusals, the test that proves the original
is untouched, and the four exit codes.
