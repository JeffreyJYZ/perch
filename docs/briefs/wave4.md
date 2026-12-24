# Wave 4 — the things a person reaches for

**Load the `crust` skill first (`skill crust`).**

Four features, four lanes, one writer per contested file this wave. Read `src/protocol.ts` (the item
and event contract), `src/rpc.ts`, `src/agent/loop/**`, `public/ui/app.js` (the `mount(root, ctx)`
convention) before writing anything.

| lane | owns | contested file it owns this wave |
| --- | --- | --- |
| diff | `src/agent/git/**`, tests | **`src/rpc.ts`** (adds one command) |
| search | `public/ui/search.js`, tests | **`public/ui/app.js`** (routes it) |
| themes | `public/ui/theme.js`, `public/style.css` | **`src/store/settings.ts`** (theme + font size) |
| cost | `src/agent/loop/usage.ts`, `public/ui/meter.js` | **`src/agent/loop/turn.ts`** (one call site) |

Nobody edits another lane's contested file. If a lane needs a line in one, it posts `to` that lane on
the board and the owner adds it.

## diff — `/diff` for the turn

- `src/agent/git/diff.ts`: `fileDiff(worktree, path)` and `worktreeDiff(worktree)` over `git diff`,
  honouring the same confinement the tools use (a path outside the worktree is refused in words).
- The restore set is the files the last finished turn wrote, read from the session's own `Item[]`:
  the `tool` items whose name is `write`, `edit` or `patch` between the last two assistant endings.
  Not `git status` — that shows the person's own edits too, which is a different question.
- Command `diff {id, path?}` through `rpc.ts`, answering `{ ok, files: [{ path, diff }], truncated? }`
  or `{ ok: false, reason }`. A turn that wrote nothing says so; a path that was not in that turn is
  refused by name.
- The page draws it: that part belongs to the transcript lane's file, so this lane answers with data
  and the page lane (previous wave) already knows how to render a note — post the shape on the board
  so the next page lane can add `/diff` rendering.

## search — find in the conversation

- `public/ui/search.js`: a bar above the transcript, ⌘F, finds the *visible words* of the rendered
  items (text content, not markdown source), `n of m`, Enter/Shift+Enter next/previous, Escape closes,
  and scrolling to the hit without re-rendering the transcript.
- Case-insensitive, literal, no regex — a person searching for `(` should not have to escape it.
- A miss says `no matches`; an empty transcript says so instead of `0 of 0`.
- `app.js` routes the chord and owns the bar's element; `search.js` exports `mount` and the query.

## themes — a palette and a size a person can change

- `public/ui/theme.js` applies a theme by setting CSS custom properties on `documentElement`, from a
  table in the file: `dark` (the current palette) and `light`. A theme is data, not a second stylesheet.
- `src/store/settings.ts` gains `theme` (already in `Settings`) and `fontSize` (10–20, empty means
  default), skipped when default so an untouched file is byte-identical.
- Font size scales the root: one `--scale` variable the CSS multiplies, so no component needs a size.
- A refusal (size out of range) is clamped with a note naming what it was drawn at, never a silent
  no-op and never a refusal of the save.

## cost — what a turn cost, from the provider's own numbers

- `src/agent/loop/usage.ts`: token totals from the `done` chunk's `usage`, plus optional
  `pricing.prompt` / `pricing.completion` from `listModels()` when the provider states them.
- A model with no stated price shows tokens and **no money** — zero would be a claim that it is free.
- `turn.ts` calls it once at the end and puts the result on the turn-end event; the page's
  `meter.js` draws `12.3K (6%) · $0.0042` beside the model line, and nothing when the model states no
  context window.
- Tests: usage summed across rounds, price absent → no money field, price present → the arithmetic.

## Rules

200-line cap per file including tests · `bun test`, `bun check`, `crust doctor`, `crust build` in the
foreground with exit codes reported · no network in tests · never launch the app, never move the
cursor · `rg` not `grep` · report per lane: the schema or DOM surface, the failure sentences, the caps,
and the four exit codes.
