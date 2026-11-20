# Wave 6 — close the edges

**Load the `crust` skill first (`skill crust`).**

Wave 5 shipped three engines and left three edges missing. This wave has no new feature in it: it
wires what exists so a person can use it, and it is small on purpose.

| lane | owns | does |
| --- | --- | --- |
| images | `src/rpc.ts`, `src/agent/loop.ts`, `src/agent/loop/turn.ts`, `src/agent/loop/messages.ts`, `src/agent/provider/*`, tests | carry an attachment from `prompt` into the request body, and set `ModelInfo.vision` |
| commands | `public/ui/composer.js`, `public/ui/commands.js`, `public/ui/transcript.js`, tests | a `/` command surface that reaches `compact`, `undo` and `diff`, and draws their answers |

## images — bytes actually reach the provider

- `prompt {id, text, attachments?}` accepts the shape `protocol.ts` already defines; a prompt with an
  image and no text is valid.
- The turn builds the user message with `promptContent(text, attachments)` from `protocol.ts` — a
  string when there are none (so every existing path is unchanged), content parts when there are.
- `listModels()` sets `vision` from the provider's own statement (the helper exists in
  `protocol.ts`: `statedVision`). When it is absent the model is treated as text-only, and the
  composer's existing refusal is then correct rather than blanket.
- Tests, and these are the whole point: a turn's captured request body carries an `image_url` part
  with a `data:` URL and the base64 bytes intact; a text-only turn still sends a plain string; a model
  without `vision` is refused before any request.
- Cap: attachment bytes are not logged, not put in an event, and not written to the session log —
  the log records `{ name, mediaType, bytes: <count> }`, never the payload. A test asserts the log has
  no base64.

## commands — one place a person names an action

- Typing `/` at the start of an empty composer opens a short list: `compact`, `undo`, `diff`, `rename`,
  `delete`. Filtering is literal. Enter takes the row into the composer, a second Enter runs it, Escape
  closes.
- A command's answer is drawn as a note in the transcript — `compact` says what it folded, `undo`
  names every path it restored, `diff` draws each file's diff in a monospace block with the path above
  it, `rename` and `delete` act on the active session and say what they did.
- A refusal is the backend's own sentence, drawn as-is. Never a generic "command failed".
- Unknown command: `no command named "<x>"; try compact, undo, diff, rename or delete`.
- Keys must not collide with the composer's Enter/Shift+Enter/Esc or the approval card's 1/2/3 — the
  list only exists while the composer starts with `/` and is otherwise closed.
- Tests: the list opens and filters, a row runs and its note appears, a refusal is drawn verbatim, an
  unknown name lists the real ones, and Esc returns the composer to ordinary typing.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · each lane reports the
one test that proves its edge, quoting the assertion · no network · never launch the app, never move
the cursor · `rg` not `grep` · `protocol.ts` changes only if unavoidable, and announced on the board
with the exact shape.
