# Wave 5 — what is still missing, and the two gaps wave 4 left

**Load the `crust` skill first (`skill crust`).**

Wave 4 shipped a font size that is stored and drawn but **unreachable**: `rpc.ts` never passes
`fontSize` through `settings.save`, and `public/ui/settings.js` has no field for it. That is a gap
this wave must close, not a new feature.

One writer per contested file this wave:

| lane | owns | contested file it owns |
| --- | --- | --- |
| commands | `src/rpc.ts`, `public/ui/settings.js` | **both** — and it adds every command entry other lanes ask for |
| compaction | `src/agent/loop/compact.ts`, `src/agent/loop/turn.ts` | `turn.ts` |
| undo | `src/agent/git/snapshot.ts`, `src/agent/git/restore.ts` | none |
| image | `src/protocol.ts`, `public/ui/composer.js` | `protocol.ts` |

## commands — close the gap, then be the one rpc writer

1. **Font size end to end.** `settings.save` passes `fontSize` through when the argument is present
   (absent means "leave it", `""` means clear); `settings.js` draws a number field 10–20 beside the
   theme, with the refusal the store already produces (`Font size 24 outside 10–20; drawn at 20.`)
   as the field's line, never a blocked save.
2. **MCP servers in the pane.** List each server with transport, add one (name, Local/Remote,
   command or URL), enable/disable, remove after a second press. Saving goes through the same
   `settings.save` path and the existing reconcile, not a second apply path. Refusals name the field:
   empty name, duplicate name, stdio with no command, remote with no http(s) URL.
3. **Command entries for this wave.** The compaction lane wants `compact {id}`, the undo lane wants
   `undo {id}`, the image lane wants the prompt path to carry attachments. Add the entries they ask
   for through the board, with `to` naming this lane; do not implement their behaviour.

## compaction — do not let a long conversation die

- Before a request, estimate the prompt from the messages; when it exceeds the model's context window
  from `listModels()`, replace the oldest exchanges with one summary message and keep the recent tail
  verbatim. The transcript gets a `summary` note naming what was folded and what was kept.
- `/compact` forces the same thing once.
- The estimate is characters/4 with the ratio stated in the code and the report — a fake precision is
  worse than an honest approximation.
- Tests: a conversation over the window folds once and the next request is smaller; a short one is
  untouched; a forced compact on a short one still answers in words instead of doing nothing silently.

## undo — put the files back

- `snapshot.ts`: capture the worktree as a git **tree object** through a scratch `GIT_INDEX_FILE`, so
  no commit is made, no stash, no ref moves, and the person's index is never opened. Tests compare
  `git status --porcelain`, the raw `.git/index` bytes, `HEAD` and the stash list around a capture.
- `restore.ts`: the restore set is the difference between that tree and the worktree now, read from
  git rather than from the transcript, so a file written by `patch` or by `bash` is restored too.
  Bytes come back with the executable bit; a file the turn created is removed. Every path is named.
- A boundary restore is not a merge: a hand edit made after that turn is reverted too, and the note
  says so by naming every path. Refuse with one sentence when there is no snapshot, when a turn is
  running, or when nothing changed.

## image — attach a file to a prompt

- `protocol.ts`: a prompt may carry `attachments: [{ name, mediaType, bytes }]` (base64), capped
  (10 MiB per file, 4 files) and only for image media types.
- `composer.js`: a file button and drag-drop, a thumbnail chip with a remove control, and a refusal
  sentence for an unsupported type or an oversized file.
- The wire: content parts (`{ type: "image_url", image_url: { url: dataUrl } }`) alongside the text,
  for providers that accept them; a model whose provider does not state vision support gets a
  refusal sentence naming the model rather than a request that fails at the provider.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network in tests ·
never launch the app, never move the cursor · `rg` not `grep` · report per lane: the surface, the
refusal sentences, the caps, the four exit codes, and anything the wave left half-done.
