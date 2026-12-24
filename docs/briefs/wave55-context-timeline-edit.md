# Wave 55 — context pane, timeline width/density, edit clipboard rows

**Load `crust` and `modern-web-guidance` first.** HEAD `5653b0c`. Three lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | row |
| --- | --- | --- |
| context | `public/ui/meter.js`, `meter.css`, new `public/ui/context-pane.js`/`.css`, `src/rpc/session-context.ts` (new), `src/protocol/commands.ts` (context block), `src/agent/loop.ts` (last-request capture only), tests | Context pane |
| timeline | new `public/ui/settings-timeline.js`, `public/ui/settings.js` (mount line only), `public/ui/transcript.css`, new `public/ui/layout.js`, `src/store/settings.ts` + new `settings-layout.ts`, tests | Timeline detail |
| edit | `src/menu-tree.ts`, `public/ui/menu-nav.js`, new `public/ui/edit-actions.js`, tests | Edit menu |

## context

- The loop keeps the last request it actually sent per session: the system lines and the message roles with
  their text, in memory only. `session.context {id}` → `{ ok, system: string[], messages: [{role,text}] }`;
  an unknown or never-run session answers `{ ok: true, system: [], messages: [] }`, never a refusal.
- The meter popover gains two sections under its token rows: `SYSTEM` (each system line, mono, clamped to
  four lines with a full-text `title`) and `LAST REQUEST` (role label + the first 120 characters, one row
  per message). A `Copy JSON` control copies the whole answer; there is no raw HTML rendering.
- Tests: a turn with a goal puts the goal line in `system`; messages keep order and roles; an empty session
  renders both empty states without a refusal; Copy writes the exact JSON.

## timeline

- Settings gains a `Timeline` group: `Width` = Narrow / Standard / Wide (40 / 48 / 56rem transcript column)
  and `Density` = Comfortable / Compact (8px vs 4px vertical rhythm and 1.5 vs 1.35 line-height). Stored as
  `timelineWidth` and `density`; absent means Standard/Comfortable, and unrelated saves keep both absent.
- `layout.js` sets `--transcript-width` and `--density-*` on the root; `transcript.css` reads them, so the
  composer column follows the same width. Changing a value applies immediately, before Save.
- Tests: Wide sets 56rem; Compact sets the tighter values; an absent setting renders Standard/Comfortable;
  a round trip saves and re-applies both.

## edit

- `Edit` gains `Cut`, `Copy`, `Paste` and `Select All` above Undo: each parks a page action
  (`edit.cut`, `edit.copy`, `edit.paste`, `edit.selectAll`), and `edit-actions.js` runs it against the
  focused editable element (input, textarea, `[contenteditable]`) and otherwise against the transcript
  selection: `document.execCommand` for cut/copy/selectAll, `navigator.clipboard.readText` + `insertText`
  for paste. A browser refusal is one console line, never a note.
- The rows are added only when the element can be focused: with no editable and no selection, each action
  answers nothing rather than copying an empty string.
- Tests: copy on a textarea with a selection calls `execCommand("copy")` once; selectAll with nothing focused
  does nothing; paste inserts clipboard text through `execCommand("insertText")`; a rejected clipboard read
  logs one line and leaves the value unchanged.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network ·
no app launch · `rg` not `grep` · report the context answer shape, the timeline values, the edit commands,
and the four exit codes.
