# Wave 88 — the four new overlays, polished to the rest of the app

**Load `crust` and `modern-web-guidance` first.** HEAD `f47c51e`. One lane. No app launch, no network.
200-line cap per file, tests included.

Frames: `shortcuts-real.png`, `digest-real.png`, `notes-real.png`, `snippets-real.png`.

## Jobs

- **Shortcuts** (`public/ui/shortcuts-dialog.js/.css`): render human labels, not internal ids. A map covers the
  known actions (`focusInput` → `Focus input`, `cycleMode` → `Cycle build/plan`, `newSession` → `New session`,
  `previousUnread` → `Previous unread`, …) and anything unmapped falls back to camelCase split with the first
  word capitalised — never a raw id. Remove the focus ring from the heading: focus the filter input with
  `{ preventScroll: true }` after `showModal`, dialog `scrollTop = 0`. Escape/Close unchanged.
- **Notes** (`public/ui/notes.js/.css`): width `min(560px, calc(100vw - 48px))`, 24px padding, textarea
  `min-height: calc(220px * var(--scale))`, `resize: vertical`, footer row with `N words` left and `Done`
  right at 30px height, heading at 10px uppercase tracking like Settings. Autosave semantics unchanged.
- **Snippets** (`public/ui/snippets.js/.css`): width `min(480px, calc(100vw - 48px))`, 24px padding, a `Close`
  action in the footer beside `Save draft as snippet…`, empty state at 13px with normal line height, rows at
  34px. Insert/replace semantics unchanged.
- **Digest** (`public/ui/digest-dialog.js/.css`): heading focus ring removed (same preventScroll pattern);
  when all seven days are zero, show one summary `No sessions in the last 7 days.` at 13px muted instead of
  seven empty blocks; otherwise keep real rows. Width `min(600px, calc(100vw - 48px))`.

## Rules

Own only those four modules and their CSS/tests. No markup change in `index.html`. Keep native `<dialog>`,
Escape and focus return. Tests: friendly label for an unmapped id; no heading outline (assert the focus call
targets the input); notes width/textarea rules in CSS; snippets Close closes; digest zero-state summary and
real-data rows both.

`rg`, never `grep` · every file ≤ 200 lines · four gates in the foreground with exit codes · report files,
quoted assertions, exit codes.
