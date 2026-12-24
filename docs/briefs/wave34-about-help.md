# Wave 34 — About, Help, and a configuration reload that is not a restart

**Load `crust` and `modern-web-guidance` first.** One lane. Rows: **About**, **Help menu**, **Reload
configuration**.

| file | change |
| --- | --- |
| `src/rpc/extra.ts` | `config.reload` and `app.info`-ish data if not already present |
| `src/protocol/commands.ts` | `config.reload` |
| `src/menu-tree.ts` | Help → Keyboard Shortcuts, About perch |
| `public/ui/settings.js`, `settings-pane.css` | About section |
| `public/ui/about-pane.js` (new) | the pane itself |
| `public/ui/palette.js` | `About` and `Reload configuration` rows |
| tests | the two commands, the pane, the menu rows |

## about

- A section at the bottom of Settings: name, version, app id, crust version (`node_modules/crust` package
  version at build time is fine to read at runtime from the package), model, data directory, and the log
  path. Copy-value buttons for the last two.
- Values come from `app.info()` (already exposed to the page) plus one `settings.get`; nothing hardcoded.

## help

- Help menu: `Keyboard Shortcuts` pushes `{ action: "settings.open", args: { section: "keybinds" } }` on
  the ui-state channel (the channel exists; the page opens the pane and scrolls to the keybind section),
  and `About perch` pushes `{ action: "settings.open", args: { section: "about" } }`.
- If the page side of `section` scrolling is owned by another lane this wave, name the exact line it must
  add instead of editing that file.

## reload

- `config.reload` calls the same `mcp.reconcile` path a settings save already calls, then re-reads the
  settings file and answers `{ ok, servers: <count> }`. It never restarts the app and never opens a window.
- A palette row `Reload configuration` invokes it and draws `Configuration reloaded: N servers.` as a
  note.
- Tests: the command calls reconcile once and returns the count; the palette row invokes it; a failure is
  the backend's sentence.

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the About fields, the two menu rows, the exact reload answer, and the
four exit codes.
