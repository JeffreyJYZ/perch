# Wave 56 — Edit Delete, timeline background/custom width, a Projects rail view

**Load `crust` and `modern-web-guidance` first.** HEAD `5e05452`. Three lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | row |
| --- | --- | --- |
| edit | `src/menu-tree.ts`, `public/ui/menu-nav.js`, `public/ui/edit-actions.js`, tests | Edit menu |
| timeline | `public/ui/settings-timeline.js`, `public/ui/layout.js`, `public/ui/transcript.css`, `src/store/settings-layout.ts`, tests | Timeline detail |
| rail | `public/ui/sidebar.js`, `public/ui/sidebar.css`, new `public/ui/projects-view.js`, tests | Sidebar view |

## edit

- `Edit` gains `Delete` beside Paste: it parks `edit.delete`, and the existing runner deletes the focused
  editable's selection (or the transcript selection) with `execCommand("delete")`. With no selection it does
  nothing at all — no backspace-like surprise, no note.
- Tests: a selected range in a textarea is deleted; with a collapsed caret the command does nothing
  (`calls == []`); a browser refusal is one console line.

## timeline

- The Timeline group gains `Background` = Canvas / Raised. Raised paints the transcript column on
  `--bg-deep` with a hairline and 16px padding, Canvas keeps today's flat look; default is Canvas and an
  absent key writes nothing.
- The Width select gains `Custom`, which reveals a number field (rem, 32–72). A custom value sets
  `--transcript-width` to that number of rem; leaving an invalid value keeps the last good width and draws
  one line, never a Save refusal.
- Tests: Raised adds the panel class and Canvas removes it; Custom 60 sets `--transcript-width: 60rem`; an
  empty custom value keeps the previous width and shows one line; defaults write no keys.

## rail

- A fourth rail tab `Projects` (after Sources) lists each distinct worktree once with its session count and
  project dot: name from `projects.list` or the folder basename, path in mono, count at the row end.
  Selecting a row switches the rail back to Sessions and filters that session list to that worktree through
  the existing search field, so there is one filter implementation, not two.
- The tab appears only when more than one worktree exists; with one it is hidden, like the project groups.
  The rail's three-tab layout rule must still hold: the four tabs fit the 176px rail at 9px with ellipsis
  rather than overlapping the main column (use `flex-wrap` or let the longest label ellipsize inside its
  own cell — prove the choice).
- Tests: two worktrees draw two project rows with counts; selecting one sets the search field to that path
  and activates the Sessions tab; one worktree hides the tab; the four-tab rule has no overlap and no
  `position: absolute`.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network · no app
launch · `rg` not `grep` · report the Delete rule, the background/custom values, the rail tab rule, and the
four exit codes.
