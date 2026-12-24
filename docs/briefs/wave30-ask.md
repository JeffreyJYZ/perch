# Wave 30 — a side question that does not touch the conversation

**Load `crust` and `modern-web-guidance` first.** One lane. Row: **Side question**.

| file | change |
| --- | --- |
| `src/agent/ask.ts` (new) | one-off provider call |
| `src/rpc/extra.ts` | `ask` handler |
| `src/protocol/commands.ts` | `ask` |
| `public/ui/commands.js`, `public/ui/command-list.js` | `/ask <question>` |
| tests | `src/agent/ask.test.ts`, one in `commands.test.js` |

## behaviour

- `ask { id, text }` sends one completion with the session's model and key: a system line
  `Answer the question directly and briefly. You have no tools; do not pretend to use them.` and one user
  message. No transcript history, no tools, no approval cards, `stream: false`.
- The answer comes back as `{ ok, text }` and the page draws it as a note:
  `$ <question>` then the answer — the note is a transcript item, never appended to the session log's
  model history, so the next turn is unaffected (assert the next request body has no `ask` content).
- Refusals, exact: `ask needs a session id`, `ask needs a question`, `ask needs a model and a key`.
- A non-2xx from the provider is `ask failed: <status> <first 120 characters of body>`.
- `/ask` in the slash list takes an argument with a trailing space; the note names no session.
- Tests: a captured request carries exactly the system line and the question, `stream` false, no
  `tools`; the next normal turn's body has no `ask` text; each refusal sentence; a 401 body becomes the
  `ask failed:` line.

200-line cap including tests · four gates in the foreground with exit codes · no network (the fetch is
faked) · never launch the app · `rg` not `grep` · report the captured body shape, the refusals, and the
four exit codes.
