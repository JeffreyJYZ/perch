# perch-crust

perch-crust is a desktop app for working with a coding agent across many sessions. It is a crust app: the backend runs on Bun, the window is the system WebView, and there is no Rust toolchain and no bundled Chromium. A small JSONL log per session is the store; the page talks to the backend over crust's loopback bridge.

## Install, run, build, check

Requirements: Bun. The app is macOS-first; keychain and folder-picker integration use crust's macOS adapters.

```sh
bun install
bun run dev          # crust dev — bridge serves public/ directly, no bundler or frontend build
```

`crust dev` watches the backend and keeps the page's own dev server out of the picture. The bridge serves `public/`, so there is no Vite step and no `dev.url`.

```sh
bun run build        # crust build — on macOS assembles dist/perch-crust.app
crust doctor         # launch checks: platform, config, bridge, shim, assets, bundle
bun test             # unit and wiring tests across src/ and public/ui/
bun check            # TypeScript check
```

The debug bar in the window can save its log and tail crust's own `app.jsonl` through the `logging` plugin. The loopback HTTP server is opt-in; see Limits.

## Features

### Sessions

- Start a session in a folder you pick, then rename, delete, move to another worktree, or fork it at a chosen message.
- Keep several sessions open in a tab strip; activate a tab by number, close one, and reopen the last closed tab.
- Cycle to the next or previous session, or jump to the next one with unread events.
- Search sessions from the rail and see which ones have unread events; unread is cleared when you open a session.
- Export a session to Markdown or JSON beside its log, and import a JSON export into a new session.
- Compact the oldest exchanges of a session, undo or redo a git snapshot, and read a session's turns, tool calls, failures and tokens.

### Composer

- Send a prompt with Enter and add a newline with Shift+Enter; while a turn runs, Enter queues the next prompt instead of sending it immediately.
- Attach images with the file button or by drag-and-drop, remove them from chips before sending, and get a refusal when the chosen model cannot see images.
- Open the slash command list with a leading `/`: compact, undo, redo, diff, rename, delete, import.
- Cancel a running turn, or press Escape to clear a draft and then cancel.
- Set a session goal from the composer and see it alongside the turn.
- Answer a tool permission request with once, session, or reject from the approval card.

### Tools

- Let the agent run shell commands, patch and write files, spawn and inspect background jobs, keep a web todo list, use skills, execute code, and schedule prompts.
- Approve or reject each tool call; approvals can be remembered for the session.
- Configure MCP servers in settings; the running host reconciles them and reports a dead server once per session as a note.

### Views

- Read a transcript with prose, reasoning, tool cards, unified diffs and notes; copy, review, follow or fork from a message.
- Browse the project in the Files rail and see the files a session touched in the Sources pane; selecting a source opens it in the Files rail.
- Run an in-transcript search and view a session diff.
- Watch background jobs and scheduled prompts in their own panels.
- Toggle dark/light theme and change font size from settings or the View menu.

### Settings

- Set the provider base URL and API key; the key is write-only and stored in the macOS keychain when available.
- Pick a model from the provider's list or type a model id, and switch theme, font size and keybindings.
- Edit tool approvals and MCP servers, and turn the optional HTTP server on or off.

### Desktop

- Use the native menu for app and view actions, including Zoom In, Zoom Out and Actual Size.
- Open the app from a `perch://` deep link; registration happens at build time in the macOS bundle.
- Get one OS notification when a turn finishes while the window is hidden.
- Open more than one window from the menu.

## Keys

Default chords below are the values in `public/ui/keymap.js`, which re-exports its chord catalog and fixed send key from `public/ui/keymap-catalog.js`. The action each chord runs comes from `public/ui/keys.js`. `mod` is the Command key and also accepts Control. Rebindings live in settings; the chord an action was rebound away from answers nothing.

| Action | Key | Source and note |
| --- | --- | --- |
| Send | Enter | Fixed in `public/ui/keymap.js`; cannot be rebound |
| Newline | Shift+Enter | Enter with Shift is not send in `public/ui/keymap.js`; the composer writes a newline |
| Slash commands | / | Not a keymap chord; the leading slash opens the list in `public/ui/command-list.js` |
| Command palette | mod+k | Keymap default; opens the palette |
| Settings | mod+, | Keymap default |
| Search | mod+f | Keymap default; opens the in-transcript search bar |
| New session | mod+t | Keymap default; opens the folder picker |
| Next session | mod+] | Keymap default |
| Previous session | mod+[ | Keymap default |
| Next unread session | mod+shift+] | Keymap default |
| Activate tab 1–9 | mod+1 … mod+9 | Keymap defaults |
| Close tab | mod+w | Keymap default |
| Reopen tab | mod+shift+t | Keymap default |
| Focus input | mod+l | Keymap default; caret to the end of the composer, inert while a dialog is open |
| History back | mod+alt+left | Keymap default; reopens the previous visited session |
| History forward | mod+alt+right | Keymap default; returns along the history stack |
| Previous message | alt+up | Keymap default; scrolls to the previous transcript item, flash on landing |
| Next message | alt+down | Keymap default; scrolls to the next transcript item, no wrap |
| Toggle rail | mod+b | Keymap default |
| Debug bar | mod+shift+d | Keymap default |
| Zoom | Cmd+= / Cmd+- / Cmd+0 | Not a keymap chord; native View menu accelerators in `src/menu-tree.ts` |

## Architecture

`main.ts` boots crust, installs the macOS keychain and folder adapters, registers the app commands, and starts the HTTP server only when enabled. `src/rpc.ts` registers a handler for every name in `src/protocol/commands.ts` and routes each through one dispatch function; the page, the scheduler and the HTTP server all call that same dispatch. Behind it, `src/agent/**` owns the agent loop, provider streaming, tool registry, permissions, jobs, MCP, skills and scheduling.

Sessions live in a JSONL store under the app data directory: `src/store/session-files.ts` appends one complete event per line in an append-only log, keeps metadata in `.meta.json` files, and skips a torn last line on read. `src/store/` also holds settings, unread cursors, export/import, keybinds and git snapshots.

crust's bridge is request/response only, so `src/ui-state.ts` is a backend-to-page mailbox: native menu actions are parked there and the page drains them through the `ui.state` command on a slow tick, deduplicated by id.

`src/server/api.ts` is a second transport onto the same dispatch. It binds a loopback HTTP server on a random port, writes its token at mode 0600, and removes the token file on stop.

The visual preview harness is `scripts/preview.ts` with `scripts/preview-stub.js`. It serves the real `public/` tree on `127.0.0.1:4317` with a stub `window.crust`, so page and CSS work can be checked without launching the desktop app or a backend. Captures and the command list it answers live in `docs/design/preview/README.md`.

## Limits

- No terminal pane: there is no persistent pty without an FFI or extra dependency.
- No browser pane: the app cannot host a nested webview.
- No office preview: there are no document renderers.
- The turn-done notification fires only when the window is hidden; a foreground turn is silent.
- `crust dev` denies microphone access; capture is only granted in a built macOS bundle, and this app has no capture UI.
- The loopback HTTP server is off by default. Enable it with `server: true` in `settings.json` or `PERCH_SERVER=1`.
- The app is macOS-first. Keychain, folder picker and deep-link registration are macOS-only, and a build on another platform produces a flat binary without signing or an `.app`.
