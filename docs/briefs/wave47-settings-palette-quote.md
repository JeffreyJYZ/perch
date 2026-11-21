# Wave 47 — settings depth, palette file search, quote with a comment

**Load `crust` and `modern-web-guidance` first.** HEAD `5e93439`. Three lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | partial rows |
| --- | --- | --- |
| settings | `public/ui/settings.js`, new `public/ui/settings-models.js`/`settings-worktrees.js`/`settings-locale.js`, `public/ui/theme.js`, `src/store/settings.ts`, tests | Models settings, Worktrees, Locale and RTL |
| palette | `src/rpc/files.ts`, `src/protocol/commands.ts` (file block), `public/ui/palette.js`, new `public/ui/palette-files.js`, tests | Command palette |
| quote | `public/ui/transcript-actions.js`, tests | Quote and comment |

## settings

- **Models**: a list of `model.list` ids with a per-model enable control and an empty-query filter. A
  disabled model is hidden from the composer picker but still selectable by typing its id; the stored
  shape is `enabledModels: string[] | null` where `null` means "all enabled" so an existing settings file
  keeps working. Refusal: `settings.save needs a model list` when `model.list` failed.
- **Worktrees**: a list of the distinct worktrees from `session.list`, each with its session count, a
  `Switch` action (`session.move` picker) and `Reveal` through `opener.openPath`; no removal (deleting a
  worktree is not this app's job).
- **Locale**: a `Language` select with `Auto`, `English`, `中文`, `العربية`; `auto` uses
  `navigator.language`. `theme.js`'s `setLocale` applies the chosen value and the page's `lang` and `dir`
  (`ar` is rtl), stored as `locale`.
- Tests: a disabled model disappears from the picker list but a typed id still saves; a legacy settings
  file without `enabledModels` shows every model; the worktree list counts sessions and Switch calls
  `session.move`; choosing `العربية` sets `dir="rtl"` and `lang="ar"`, and `Auto` restores the navigator
  value.

## palette

- A new command `files.search {id, query, limit?}` → `{ ok, paths }`: ignore-aware walk of the session's
  worktree (reuse `walkFiles` from `src/agent/tools/fs-shared.ts`), case-insensitive substring on the
  relative path, capped at 20, and a refusal for a missing session.
- The palette gets a `Files` section for the active session: a query of two or more characters asks
  `files.search` once, debounced, and a chosen path opens it through the existing file-open path (the
  Files rail, not a new viewer). Stale answers for an older query must be dropped.
- The existing action and session rows gain a highlighted match: the matched substring is wrapped in
  `<mark>` and the row still reads as plain text for a screen reader (`aria-label` keeps the full text).
- Tests: a search answers two paths and a chosen path calls the file-open path once; a one-character query
  sends nothing; an out-of-order answer for a previous query is ignored; `mark` wraps only the match.

## quote

- `Quote` gains a comment step: the quote is inserted as today, and a small popover above the button takes
  an optional comment. Submitting inserts `> ` lines followed by a blank line and the comment; cancelling
  inserts the quote alone. Enter submits, Shift+Enter newlines, Escape cancels, and focus returns to the
  composer with the caret at the end.
- The popover is a native `popover` and its input is labelled; no second composer and no turn is started.
- Tests: a comment lands after the quoted block; cancelling inserts the quote with no comment; Escape
  restores focus to `#prompt`; an empty comment inserts the quote alone.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch the
app · `rg` not `grep` · report the settings shapes, the `files.search` contract, the comment insertion
order, and the four exit codes.
