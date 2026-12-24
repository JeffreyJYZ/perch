# Wave 84 — three perch-only extras that earn their place

**Load `crust` and `modern-web-guidance` first.** HEAD `df5776f`. Three lanes, disjoint files.
No app launch, no network. 200-line cap per file, tests included.

These are extras beyond the 106-row reference; add each to the inventory's extras list only after it works.

## Lane search — find text across every session

`public/ui/search.js` searches the open transcript; the rail filters titles. Add a global search:

- A protocol command `sessions.search` over every session log (title, user, assistant, notes; skip tool
  payloads and reasoning by default) returning session id, title, worktree, matched line with the query
  highlighted position, and timestamp. Cap results and say `N more` rather than truncating silently.
- Front end: an overlay opened from the palette (`Search all sessions`) using native `<dialog>`; input,
  results grouped by session, arrow/Enter opens the session (existing `session.open`) and lands on the match
  (existing transcript search or scroll-to-item), Escape closes with focus return.
- Empty, pending and no-match states are explicit; no fake rows.
- `app.js` is at 199 lines, so mount from a new module or split a mount helper rather than exceeding the cap.
- Tests: a two-session fixture finds a phrase in the second and not the first; cap reports the remainder;
  Enter invokes `session.open`; empty state for no matches.

## Lane snippets — saved prompts without leaving the composer

- A snippets store under the data dir (`snippets.json`, 0600, atomic) with `list`/`save`/`remove`, names
  unique, text capped by a named constant, no secrets.
- Composer: a `Snippets` text action beside Attach opens a small native picker; pick inserts at the caret,
  Shift+pick replaces the draft, and a `Save draft as snippet…` action names it. Keyboard: Enter inserts,
  Escape closes, focus returns to the composer.
- A snippet never sends on its own and never empties the draft on insert.
- Tests: save/list/remove round-trip; duplicate name replaces after confirmation semantics (or is refused —
  state which); insert at caret; Shift+insert replaces; Escape leaves the draft untouched.

## Lane pins — sessions you actually return to

- No backend change: pins live in `localStorage` per worktree, keyed by session id, capped by a named
  constant, pruned when a session disappears from the list.
- Rail: a star on each session row (visible on hover/focus, always for pinned), a `Pinned` filter chip beside
  All/Recent/Unread, and pinned rows first within their group. Toggle is one click, keyboard reachable,
  `aria-pressed`.
- A pinned session that is deleted loses its star on the next list refresh; a corrupt stored value is ignored.
- Tests: toggle persists and reorders; the filter shows only pinned; pruning drops a deleted id; malformed
  storage yields no pins.

## Rules

`rg`, never `grep` · no new dependencies · no app launch, no network · every file ≤ 200 lines · four gates in
the foreground with exit codes · report files, quoted assertions, exit codes.
