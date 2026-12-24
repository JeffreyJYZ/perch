# Wave 78 — a running turn must show that it is running

**Load `crust` and `modern-web-guidance` first.** HEAD `073168a`. One lane. No app launch, no network.
200-line cap per file, tests included.

Frame: `docs/design/preview/real-conversation.png`, captured 3 s after the prompt. The header says RUNNING and
the composer offers Stop, but the transcript is the user card and then several hundred pixels of nothing: the
reasoning stream is hidden in a collapsed disclosure and no tool row has started yet. It reads as stuck.

## Job

One live activity row, owned by a new module (`public/ui/transcript-activity.js` + CSS), rendered after the
last item while `turn === "running"`:

- Before any visible assistant or tool item: `THINKING` label (11px uppercase, muted) with three animated dots,
  replaced by a static `THINKING` under `prefers-reduced-motion: reduce`.
- When reasoning deltas are streaming, show the reasoning disclosure **expanded** with the live text, labelled
  `REASONING`; it collapses when the reasoning item persists unless the person opened it themselves.
- When a tool card appears, the activity row disappears; the tool card is the activity.
- When the assistant starts streaming, the activity row disappears and the assistant draft takes over.
- No layout shift when the row is added or removed; the transcript keeps its follow-the-tail behaviour.

## Ownership

Own the new module and CSS, plus additive hooks in `public/ui/transcript.js` / `transcript-items.js` if needed
(the stream lane is finished). Do not edit settings-index, model-picker, composer, app.js or session-boot.

## Tests

Empty running turn shows THINKING; reasoning delta shows expanded REASONING and removes THINKING; tool item
removes both; idle removes everything; reduced motion yields no animation class. Quote the THINKING→REASONING
transfer and the tool-removes-activity assertions.

`rg`, never `grep` · no new dependencies · every file ≤ 200 lines · four gates in the foreground with exit codes ·
report files, quoted assertions, exit codes.
