# Wave 52 — queue undo, home projects/recently closed, turn sounds

**Load `crust` and `modern-web-guidance` first.** HEAD `3dd5408`. Three lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | partial row |
| --- | --- | --- |
| queue | `src/agent/loop/queue.ts`, `src/rpc/prompt.ts`, `src/protocol/commands.ts` (queue block), `public/ui/queue-strip.js`, tests | Queue and steer |
| home | `public/ui/home.js`, `public/ui/home.css`, `public/ui/tabs-store.js`, tests | Home |
| sound | `public/ui/notify-ui.js`, new `public/ui/notify-sound.js`, `src/store/settings.ts`, `src/rpc.ts`, new `public/ui/settings-notifications.js`, tests | Notifications and sounds |

## queue

- `queue {id, op:"restore", at, text, delivery?}` inserts a removed prompt back at `at` (clamped to the
  list), so undo is real rather than a client copy. A missing or empty `text` refuses
  `queue.restore needs the prompt text`.
- The strip keeps the last removal only: `Undo` appears in the strip row area with the removed text as its
  accessible name; pressing it sends `restore` and redraws from the answer. A second removal replaces the
  pending undo; a turn boundary clears it. Nothing is restored automatically.
- Tests: remove then restore puts the item back at its original index; the answer redraws the row; a restore
  without text refuses verbatim; a second removal replaces the first undo.

## home

- **Projects**: group the recent sessions under their project name from `projects.list` (saved name, else
  the folder basename), newest session first, max 8 total. A project row carries the saved colour dot.
- **Recently closed**: a section under Recent listing ids from the tab store's recent stack (cap 5),
  resolved to titles from the session list; selecting one opens it through `session.select`. Ids whose
  session is gone are skipped.
- **Time groups**: the recent list is labelled `Today`, `Yesterday`, `Earlier` from the session's own
  `updatedAt` (or the field the list already carries), with no extra backend call.
- Tests: a saved project name replaces the basename; a missing project falls back to basename; recently
  closed lists only live ids and opens one through `session.select`; a session from today lands under
  `Today`, an older one under `Earlier`.

## sound

- Settings gains a `Notifications` group: `Sound on turn end` (default off) and `Sound on failure`
  (default on), stored as `soundOnDone`/`soundOnFail`. `notify-sound.js` owns one WebAudio context created
  on the first enabled play, a short two-note chime for done and a lower single tone for failure; no audio
  file, no dependency, no autoplay before a user gesture.
- The notifier calls the sound on the running→idle edge and on a failed turn even while the window is
  visible; the OS notification stays hidden-window-only as today. Sound refusal (no AudioContext, or a
  rejected context) is one console line, never a transcript note.
- Tests: a done edge with `soundOnDone` plays the chime once and the OS notification is still skipped in the
  foreground; failure plays the low tone with `soundOnFail`; both off plays nothing; a settings save round
  trips both booleans.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network ·
never launch the app · `rg` not `grep` · report the op contract, the home sections, the sound rules, and
the four exit codes.
