# Wave 68 — a keychain that either stores or says why, and a Details dialog worth opening

**Load `crust` and `modern-web-guidance` first.** HEAD `c47ba46`. Two lanes, disjoint files.
No app launches, no network.

Frames: `docs/design/preview/session-details-harness.png` (the cramped dialog),
`settings-page-harness.png` (the new page rhythm to match). Reference:
`docs/design/ai-client-oss-reference.md`.

| lane | owns | job |
| --- | --- | --- |
| keychain | `src/store/keychain.ts`, new `src/store/key-file.ts`, tests | save must actually store |
| details | `public/ui/session-details.js`, `session-details.css`, tests | the dialog |

## keychain

Observed: `settings.save` returns `ok: true` with keys `["baseUrl","apiKey"]`, yet no keychain item exists
(`security find-generic-password -s app.crust.perch-crust -a apiKey` exits 44). `applyKey` swallows the
driver error in a `catch` and only draws a note. That is a silent failure with a success response.

- `applyKey` must not lose the cause: catch the error, `log.warn` its message, and draw a note that names it
  (`the keychain refused the write: <message>`).
- Add a durable fallback so a key can be stored even when the platform keychain refuses an ad-hoc build:
  `<dataDir>/secret-<account>` with mode 0600, written atomically. `keyStored` and the read path must consult
  the file when the keychain has no item, and a successful keychain write must remove any stale file. Never
  log the secret, and never put it in settings.json.
- `applyKey` keeps its contract: absent leaves alone, `""` deletes from both places.
- Tests: a driver that throws on set stores the file and reports the fallback in one note; a later read finds
  it; a working driver removes the file; empty patch deletes both; the logged warning names the driver
  message but never the secret.

## details

- The dialog becomes a proper modal: `min(640px, calc(100vw - 48px))`, `24px` padding, a `SETTINGS`-style
  10px uppercase heading, rows with a 120px label column and 13px values, `12px` gaps, `30px` copy buttons.
- Stats stop being one line: a bordered block with labelled metrics (`TURNS`, `TOOLS`, `FAILED`, `TOKENS IN`,
  `TOKENS OUT`), each value in mono with tabular numbers. First and last times become two rows at 12px mono.
- Close is a 30px bordered action at the end; the dialog still uses native `showModal`, Escape, and returns
  focus to the Details button.
- Tests: the stats block has the five labelled metrics; long worktree paths wrap at separators without
  widening the dialog; Escape closes and focus returns; the layout rules assert the 640 width, 24px padding
  and 120px label column.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network · no app
launch · `rg` not `grep` · report the fallback path, the failure note, the stats metrics, and the four exit
codes.
