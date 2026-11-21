# Wave 87 — six more extras, owned so no two lanes share a file

**Load `crust` and `modern-web-guidance` first.** HEAD `46d0c1c` (crust v0.2.12). Four lanes.
No app launch, no network. 200-line cap per file, tests included. Every feature must be real: no placeholder
rows, no invented data.

| lane | extras | owns |
| --- | --- | --- |
| help | keyboard cheat sheet · daily digest | new modules; `commands.js`, `keymap-catalog.js`, `src/rpc.ts`, `src/screens.ts` |
| archive | archive sessions | `public/ui/sidebar*.js`/`.css`, new archive module |
| notes | workspace notes · prompt history | new modules; `session-menu.js`, `composer.js`, `composer-dom.js` |
| files | file quick-open | `palette.js`, new quick-open module/CSS |

Do not edit another lane's files. `status.js`, `transcript*.js`, `settings*.js`, `tabs*`, `open-set.js`,
`app.js` and `app-bridge.js` are off limits to all four.

## help — cheat sheet + today digest

- Cheat sheet: native `<dialog>` listing every keymap action and chord from the real catalog, grouped by
  category, filterable; opened by a `?` binding (add it to the catalog and Settings keybinds) and a palette-free
  command; Escape closes, focus returns, chords render exactly as bound (no guessed modifiers).
- Digest: a `stats.daily` backend command over the real session logs (`sessions/` on disk) for the last 7 days:
  sessions opened, user turns, assistant turns, tokens in/out when the journal's usage events carry them, and
  cost only if that event actually stores it. Dialog shows per-day rows with labelled totals; missing fields
  omit their rows, never show zero-fabricated money. Opened from a command; Home is fine (no session needed).
- Also fix the snippets screen seam: `snippets` must create one session for the parked worktree and then call
  `snippets.open`, so the picker can be photographed; keep bundle refusal.

## archive — sessions out of the way, restorable

- localStorage archive set per worktree, capped at a named constant, pruned on list refresh.
- Row menu gets `Archive` (or `Unarchive`); archived sessions leave All/Recent/Unread/Pinned; an `Archived`
  chip beside Pinned lists only them.
- Opening an archived session is allowed and unarchives it, stated once. Malformed storage yields none.
- Tests: archive hides from All, Archived shows it, unarchive restores position, prune and corrupt storage.

## notes — scratchpad + prompt recall

- Notes: per-worktree text in localStorage, a `Notes` header action beside Details/Move (disabled on Home with a
  title explaining why), native dialog with textarea, debounced save, `N words` count, Escape saves and closes.
  A note never sends or touches the draft.
- Prompt history: per-worktree last 20 sent prompts in localStorage. In the composer, ArrowUp at the first line
  with an empty-or-single-line draft recalls older, ArrowDown newer; Escape restores the draft you were typing;
  multiline caret movement is untouched. History never records snippet inserts or `/ask`.
- Tests: notes round-trip and word count; ArrowUp/Down sequence; Escape restore; multiline caret does not trigger.

## files — quick-open a file

- Palette row `Go to file…` opens a native dialog; input queries the real `files.search` for the active session
  with the shared ignore-aware walker, capped list with `N more`, Arrow/Enter opens that file in the existing
  preview panel (`file-preview` path) and closes; Escape closes. Home shows `Open a session first.` and makes
  no request. No fake paths.

## Rules

`rg`, never `grep` · no new dependencies · no app launch, no network · every file ≤ 200 lines · four gates in the
foreground with exit codes · report files, quoted assertions, exit codes.
