# Wave 71 — the conversation surface, measured from the first real frame

**Load `crust` and `modern-web-guidance` first.** HEAD `971d320` plus in-flight wave 69/70 lanes.
Frame: `docs/design/preview/real-conversation.png`. Reference: `docs/design/ai-client-oss-reference.md`.
Journal evidence: `~/Library/Application Support/app.crust.perch-crust/sessions/20261121-185102-1.jsonl`.
No app launch, no network. 200-line cap per file, tests included. Three lanes, disjoint files.

| lane | owns |
| --- | --- |
| stream | `public/ui/state.js`, `public/ui/transcript.js`, `public/ui/transcript-items.js`, tests |
| density | `public/ui/sidebar.css`, `sidebar-groups.css`, `sidebar-view.css`, transcript CSS, `public/ui/session-menu.js` |
| boot | `public/ui/app.js`, `public/ui/app-bridge.js`, one new module, tests |

Do not edit `public/ui/status.js`, `public/ui/settings.js`, `public/ui/meter.js`, `public/ui/state-tick.js`,
`public/ui/composer*.js` or anything under `src/agent` — sibling lanes own them.

## stream

The journal for one turn is exact:

```
delta round-1-r   "The user wants a short sentence reply: …"
delta round-1     "Hello from perch."
item reasoning    same text
item assistant    "Hello from perch."
```

The frame shows one draft bubble containing **both** deltas (`…No tools needed.Hello from perch.`) and then
the persisted answer again in a second card. Fixes:

- Reasoning deltas never append to the assistant text. Route by delta id (`round-N-r` is reasoning), not by
  guessing from content.
- The live draft is replaced by the persisted items when the turn ends; it must not remain beside them.
- Reasoning appears exactly once, in the existing collapsed disclosure; assistant appears exactly once.
- Tests replay the exact delta sequence above plus the two items and assert: one assistant card whose text is
  `Hello from perch.`, one reasoning disclosure, no concatenated string, no duplicate card.

`transcript.js` is at 198 lines, so new behaviour goes in a new module rather than pushing past 200.

## density

Measured from the frame (2× capture, 976 CSS px window): rail 234px, sidebar titles 14px, action buttons 40px,
header four rows before the transcript. Target, matching the reference rhythm:

- Rail 220px at the default window, sidebar title 12px mono, project/session rows 34px, counts 10px.
- Session header: title 15px + path 11px muted on one line each at most, actions 28px tall mono 11px, and the
  whole header no taller than ~120px including the SESSION label.
- Transcript column max 760px, centered in the pane; assistant cards fill the column, user cards right-aligned
  with max 620px; both use the same 24px gutter. Card radius 10px, 14px body, 11px labels.
- CSS-only where possible. `session-menu.js` may change button order/classes, not the session data.
- Tests: CSS rules assert 220px rail, 12px sidebar title, 760px transcript column, 28px action height.

## boot

The frame's header and journal disagree, and the log shows why:

```
10:52:31.478 session.new ok
10:52:31.576 session.open ok     ← boot restore re-opened the previous session
10:52:32.798 session.open ok
10:52:33.482 prompt ok           ← went to 20261121-185102-1 (old), new session jsonl stayed empty
```

- An explicit `session.new` (and any user switch) must win over a later boot restore. Parked seam actions
  must run **after** the restore settles; a prompt must land in the session whose id and path the header shows.
- A background refresh failure (the `worktree.branch` boot call) currently lands twice: a transcript note and a
  status line, both with the raw `ENOENT posix_spawn 'git'`. Background failures get **one** compact status
  line and no journal note; user-initiated actions keep their note.
- Tests: restore resolving after `session.new` leaves `activeId` on the new id; prompt receives that id; a
  failed background call emits no note while a failed user action still does.

## Rules

`rg`, never `grep` · no new dependencies · no app launch, no network · every file ≤ 200 lines ·
four gates in the foreground with exit codes · report files, quoted assertions, exit codes.
