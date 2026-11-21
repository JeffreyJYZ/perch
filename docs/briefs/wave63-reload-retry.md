# Wave 63 — a reload that reloads, and a Retry for MCP servers

**Load `crust` and `modern-web-guidance` first.** HEAD `74cdc26`. Two lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | row |
| --- | --- | --- |
| reload | `src/rpc/extra.ts` (config.reload block), new `src/rpc/reload.ts`, `public/ui/palette-effect.js`, tests | Reload configuration |
| retry | `src/rpc.ts` (`mcp.retry` handler), `src/protocol/commands.ts` (mcp block), `public/ui/mcp-pane.js`, tests | Servers |

## reload

- `config.reload` becomes a real reload: it re-reads settings from disk, reconciles the configured MCP
  servers, re-discovers skills for the app's cwd, and answers
  `{ ok, servers, skills, settings }` where `settings` is the same view `settings.get` returns. Agents,
  commands and plugins are not named in the answer because this app has no registry for them — that is stated
  in the report, not implied.
- The palette effect applies the returned settings immediately: theme, font size, page zoom, locale and the
  tab-strip layout — so a hand-edited settings.json takes effect without restarting. It then draws one note:
  `Configuration reloaded: N MCP servers, M skills.`
- Tests: a settings file changed on disk is read and its theme applied; the note names both counts; a
  reconcile failure draws the backend's message verbatim; the answer carries the settings view.

## retry

- `mcp.retry {name}` reconciles the configured MCP servers once and answers `{ ok, servers }`, refusing an
  unknown name with `mcp.retry needs a configured server`. The MCP pane gains a `Retry` button per row beside
  Enable/Disable and Remove, and a refusal is one line in the pane.
- Tests: Retry calls `reconcile` once and the answer carries the server count; an unknown name refuses
  verbatim and does not reconcile; the button exists on a row and calls the handler with that server's name.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network · no app
launch · `rg` not `grep` · report the answer shape, the applied settings, the retry refusal, and the four
exit codes.
