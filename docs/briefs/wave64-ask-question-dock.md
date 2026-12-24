# Wave 64 — an `ask` tool and the question dock

**Load `crust` and `modern-web-guidance` first.** HEAD `74c27c9`. Two lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | rows |
| --- | --- | --- |
| backend | new `src/agent/question.ts`, new `src/agent/tools/ask.ts`, `src/agent/tools/index.ts` (one append), `src/agent/tools/types.ts`, `src/agent/loop/tools.ts`, `src/agent/loop.ts`, `src/rpc.ts` (hub + handler), `src/protocol.ts` (events), `src/protocol/commands.ts`, tests | Question dock (backend half) |
| page | `public/ui/state.js`, `public/ui/app.js` (mount), new `public/ui/question-dock.js`/`.css`, `public/ui/notify-ui.js`, tests | Question dock, Notifications and sounds |

## backend

- `QuestionHub` holds at most one pending question per session: `ask(session, { text, options })` returns a
  promise, `answer(id, value)` resolves it, `cancel(session, reason)` rejects it. A second ask while one is
  pending rejects with `ask: a question is already waiting`.
- Events: `{ seq, at, type: "question", question: { id, text, options } }` on ask and
  `{ seq, at, type: "question-resolved", id, answer }` on answer or cancel. Add both to the `AgentEvent`
  union so no cast is needed.
- The `ask` tool: `{ text, options? }` (2–4 options, each ≤80 chars) → the answer as output; a cancel is a
  failed result `question cancelled`. It carries `readOnly` semantics (no approval card).
- `question.answer { id, answer }` resolves the pending question and refuses `question.answer needs a
  pending question` for an unknown id. A cancelled turn rejects every pending question for that session.
- Tests: ask emits one question event and resolves on answer; a second ask refuses; unknown id refuses
  verbatim; abort rejects the pending promise; the tool returns the chosen option.

## page

- `state.js` tracks `question` (id/text/options) from the event and clears it on `question-resolved`.
  `reset` clears it.
- `question-dock.js` self-mounts above the composer: the text, one button per option, and a single-line
  input with Send for a free answer. Clicking or Enter invokes `question.answer { id, answer }` once and
  disables the dock until the resolved event arrives; Escape hides the dock without answering (the backend
  keeps waiting). The dock is a labelled `region` and its buttons are real buttons.
- `notify-ui.js` treats a new question like an approval card: the ask tone under `soundOnAsk` and one
  hidden-window-only notice titled `perch — Needs an answer`. Answering or resolving clears the alert.
- Tests: a question event draws one dock with N option buttons; choosing one calls `question.answer` once
  with that option and disables further clicks; a resolved event removes the dock; a second question while
  one is shown does not spawn a second dock; foreground ask plays the tone and posts nothing.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network · no app
launch · `rg` not `grep` · report the hub refusals, the dock behaviour, the alert rule, and the four exit codes.
