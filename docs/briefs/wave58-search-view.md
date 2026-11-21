# Wave 58 — commands.search, and View menu rows the app can actually honour

**Load `crust` and `modern-web-guidance` first.** HEAD `9e4037a`. Two lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | row |
| --- | --- | --- |
| search | new `src/rpc/commands-search.ts`, `src/protocol/commands.ts` (block), `src/rpc/extra.ts` wiring, `public/ui/palette.js`, new `public/ui/palette-commands.js`, tests | Search commands |
| view | `src/menu-tree.ts`, `public/ui/menu-nav.js`, tests | View menu |

## search

- `commands.search {query}` → `{ ok, commands: [{ name, description? }] }`. It searches the app's own
  protocol names (`COMMANDS`) by case-insensitive substring, sorted, capped at 20; an empty query returns the
  first 20 in declaration order. `description` comes from the protocol doc block only where a name has one —
  never invented.
- The palette gains a `Commands` section below Actions for a query of two or more characters: selecting a
  row runs the *existing action* whose command matches (the palette's own table), and a protocol name with
  no palette action is drawn as a non-selectable reference row rather than a fake command.
- Tests: `commands.search {query:"sess"}` includes `session.new`; a no-match query draws the one empty line;
  choosing a row with an action calls that action once; a name without an action is not clickable.

## view

- The View menu gains `Toggle Sidebar` (the existing `toggleSidebar` chord's own action), `Terminal` (the
  existing `terminal.toggle`), and `Reload Configuration` (the existing `config.reload`), ordered Settings,
  Search, Sidebar, Terminal, separator, zoom rows, Fullscreen, Reload.
- Each row reuses the one implementation already behind the chord or palette; no second body. `Dev tools`
  is deliberately absent: crust exposes no devtools call, so a row would be dead.
- Tests: the View leaf list matches that order; Sidebar parks `sidebar.toggle`; Terminal parks
  `terminal.toggle`; Reload parks `config.reload`; no row names `devtools`.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network · no app
launch · `rg` not `grep` · report the `commands.search` contract, the View leaf list, and the four exit codes.
