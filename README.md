# perch-crust

perch-crust is a desktop app for working with a coding agent across many sessions. It is a crust app: the backend runs on Bun, the window is the system WebView, and there is no Rust toolchain and no bundled Chromium. A small JSONL log per session is the store; the page talks to the backend over crust's loopback bridge.

## Install, run, build, check

Requirements: Bun. The app is macOS-first; keychain and folder-picker integration use crust's macOS adapters.

```sh
bun install
bun run dev          # crust dev — bridge serves public/ directly, no bundler or frontend build
```

`crust dev` watches the backend and keeps the page's own dev server out of the picture. The bridge serves `public/`, so there is no Vite step and no `dev.url`.

For deterministic frames, `PERCH_THEME=light|dark` and `PERCH_ACCENT=indigo|teal|amber|green|violet` force both attributes before first paint; anything else is refused, and both seams are refused in a built bundle. Without the env the stored preferences decide. The dev-only seam writes `public/theme-boot.js`, and `crust build` restores the inert stub before embedding assets.

```sh
bun run build        # crust build — on macOS assembles dist/perch-crust.app
crust doctor         # launch checks: platform, config, bridge, shim, assets, bundle
bun test             # unit and wiring tests across src/ and public/ui/
bun check            # TypeScript check
```

The debug bar in the window can save its log and tail crust's own `app.jsonl` through the `logging` plugin. The loopback HTTP server is opt-in; see Limits.

## Features

### Sessions

- Start from onboarding with a draft session in the launch folder or one of three recent projects.
- Land on a home panel when sessions exist but none is open: recent sessions capped at 8 under Today/Yesterday/Earlier, grouped by project name with its colour dot, a Recently closed list, New session and Open folder actions, and a search field that filters titles, worktrees and ids. Onboarding takes its place when there are no sessions yet: the welcome starts at the content gutter with no empty session header, and the composer is visibly disabled until a session opens.
- Start a session in a folder you pick, then rename, delete, move to another worktree, or fork it at a chosen message.
- Keep several sessions open in a tab strip; activate a tab by number, close one, reopen the last closed tab, close the others or one side from the `⋯` menu, and reorder by drag or Alt+Shift+Left/Right.
- See sessions grouped by worktree in the rail when more than one project is present. Each group is a collapsible folder with a session count, and rail search crosses group boundaries.
- Star a session to pin it and filter the rail with `Pinned`; archive a session to clear it from All, Recent, Unread and Pinned, then restore it from `Archived`. Pins and archives are per worktree, capped and pruned when a session disappears.
- Cycle to the next or previous session, jump to the next one with unread events, or travel back and forward through the sessions you visited.
- Switch the rail between All, Recent, Unread and Projects; a Projects row filters the session list to that worktree.
- Search sessions from the rail and see which ones have unread events; unread is cleared when you open a session.
- Export a session to Markdown or JSON beside its log, import a JSON export into a new session, or copy the active session id from the session menu.
- Compact the oldest exchanges of a session, undo or redo a git snapshot, and read a session's turns, tool calls, failures and tokens.

### Composer

- Send a prompt with Enter and add a newline with Shift+Enter; while a turn runs, Enter queues the next prompt instead of sending it immediately. Move the caret to the end of the input from anywhere with mod+l.
- Reach the last 20 prompts sent in this worktree with ArrowUp and ArrowDown while the caret is on the first line; Escape restores the draft you were typing, and slash commands or snippet inserts never enter the history.
- Save reusable prompt text from the `Snippets` action beside Attach. Picking a snippet inserts it at the caret, Shift+pick replaces the draft, and a snippet never sends a turn. Notes are per worktree through the header's `Notes` action, with debounced save and a word count.
- Queued prompts collect in a strip above the composer, each with remove, move up/down and Steer controls; the last removal leaves one Undo that restores it at its original index. The strip never holds a draft and never cancels a turn.
- Attach images with the file button or by drag-and-drop, remove them from chips before sending, and get a refusal when the chosen model cannot see images.
- Open the slash command list with a leading `/`: compact, undo, redo, diff, rename, delete, import, ask. The palette also searches the app's own protocol commands by name; every row states what it does and, where the keymap binds one, the chord that reaches it, with actions, sessions, commands and files each under their own head. `/ask <question>` returns one side completion as a note and never enters the session log.
- Cancel a running turn, or press Escape to clear a draft and then cancel.
- Set a session goal in the line above the composer, with Edit, Pause/Resume and Clear controls. The goal lives in the session's metadata and the line is hidden when no goal is set; a paused goal sends no system line.
- Read the model's todo list from the small `N/M todos` pill above the composer. Click it to expand a read-only list; it re-reads on idle and on session open.
- See background work at a glance: `1 job` and `2 scheduled` chips sit above the composer when there is any, and a click opens the dock those counts come from.
- Switch Build/Plan at the head of the composer, or cycle it with mod+. from anywhere. Plan is enforced where tools run: write, edit, patch, shell and execute are refused with a result the model reads, while read-only tools keep working. The choice persists in settings.

### Tools

- Let the agent run shell commands, patch and write files, spawn and inspect background jobs, keep a web todo list, use skills, execute code, schedule prompts, and ask you a question with options that waits for your answer.
- Answer an agent question in the dock above the composer, by option or free text; Escape hides it without answering.
- Answer a permission card with once, session, or reject, using the buttons or keys 1, 2 and 3; Escape rejects.
- Choose an auto-approve mode in settings: off asks every time, readOnly skips read-only tools, all skips every card. An always-allowed tool list skips the question in any mode.
- Configure MCP servers in settings; the running host reconciles them and reports a dead server once per session as a note.

### Views

- Read a transcript with prose, reasoning, tool cards, unified diffs and notes; copy, quote, review, follow or fork from a message. Quote inserts the quoted block and then takes an optional comment after a blank line; Escape keeps the quote alone. Selecting transcript text adds a floating Quote selection button that prefixes each line into the composer draft.
- Move between message boundaries with alt+up and alt+down. The landing item flashes and the caret stays in the composer.
- Browse the project in the Files rail and see the files a session touched in the Sources pane; selecting a source opens it in the Files rail. Edited paths sort first, and each row shows the verb and a call count. A file row's menu reveals it in Finder, copies its path, or saves a copy through the native save panel.
- Run an in-transcript search and view a session diff in the transcript or in a 240px review pane with expandable per-file diffs, per-file comments, and Create Git repo when the folder has none.
- Watch background jobs and scheduled prompts in their own panels, and open a real terminal dock: mod+shift+` starts one login shell, typed keys reach the pty, output streams back, and closing the dock closes the shell.
- Preview a file in the system panel from its row menu — a .docx, .pdf or image renders without Office — and press Preview again or Escape to hide it.
- Open the embedded browser from View → Browser; it loads only the origins named in crust.config.ts and lists them, so the boundary is visible rather than implied.
- Open the context meter for token and cost rows, the system lines the last turn carried, the roles and text of its request, and a Copy JSON control. Clicking it opens View usage: turns, tool calls, failed calls, tokens in and out, session total and first/last activity, all from the session's real stats — with no invented quota or allowance row, because the app has no such source.
- Search every session at once from the palette's `Search all sessions`: title, user, assistant and note lines are matched, tool payloads and reasoning are skipped, the list caps with an `N more` count, and Enter opens the matching session on the hit.
- Quick-open a file with the palette's `Go to file…`, which searches this session's real workspace through the shared, ignore-aware walker and opens the result in the preview panel. A seven-day digest shows sessions, turns, tokens and stored cost per day, with absent fields omitted.
- Tail the run's own log in the debug bar, filtered by level and source, and use Save… to write the visible lines to a path through the native save panel.
- Zoom the whole page from 50% to 200% with Cmd+=/-, Cmd+0 or Ctrl+wheel; font size stays a separate setting.
- Watch provider rate-limit headers in a LIMITS tray beside the cost meter, with a low-remaining warning at 10%.
- Toggle dark/light theme, pick one of five accents (indigo, teal, amber, green, violet) or System default, change font size, turn on Reduce motion, and choose which rail tabs are shown and in what order from settings or the View menu; a Language select switches between Auto, English, 中文 and العربية, with right-to-left layout for Arabic. Accent is used sparingly — selection, focus, the primary action and live state — with every preset meeting AA in both themes.

### Settings

- Keep several providers, switch the active one, and store one write-only key in the macOS keychain per provider; a single-provider settings file still reads as Default. A catalog row fills the URL for OpenRouter, OpenAI, Ollama or LM Studio, and Custom leaves the field to you.
- Pick a model from the provider's list or type a model id, and switch theme, language, font size, keybindings and tool approvals. The picker keeps a starred list and the last three chosen models above the full list, and Settings can disable individual models. A `LOW / MEDIUM / HIGH` reasoning row beside the current model saves one effort; it is sent as `reasoning.effort` only to an OpenRouter host, and with no effort chosen the request body is unchanged.
- Hear a turn finish with a two-note chime, a failure and a permission card each with a lower tone, all behind their own Notifications toggles; the system notification still fires only while the window is hidden, and a card head reads NEEDS YOU.
- Set the transcript width (Narrow/Standard/Wide, or a custom 32-72rem), a Canvas or Raised background, and Comfortable/Compact density in Settings; all apply before Save.
- Toggle the session tab strip between Strip, Compact (active title plus a menu) and Hidden, where mod+w and mod+1..9 still work.
- Switch the UI font between Mono and System, turn on spellcheck in the composer, and choose the shell the agent's foreground and background commands run in (sh, bash or zsh).
- Rebind a chord by recording it — Esc cancels, and a conflict names both actions — unbind one so it answers nothing, or reset every row to its default.
- Edit MCP servers (Enable/Disable, Retry, Remove) and turn the optional HTTP server on or off. While it runs, the Connect pane builds a perch://connect pairing link with Copy and Open, and keeps the token masked on screen. The palette's MCP servers row opens the same pane in a dialog.
- Filter the worktree list, star one as the default for the New session picker, and remove an unused clean worktree behind a second press.
- Browse discovered skills under Extensions: name, description and the folder each came from, with the three searched roots named when none exist.
- Reload configuration from the palette: settings are re-read from disk and applied, MCP servers reconciled and skills re-discovered, with both counts in the note.
- Jump between settings sections from a sticky index built from the sections that actually exist — 180px on desktop, a chip strip below 720px; the active section follows the scroll and is marked for screen readers, and reduced motion turns off smooth scrolling.
- Read the About section for app name, version, app id, crust version and model, contributors, third-party notices and the repository licence state, with copy buttons for the data directory and log path.

### Desktop

- Use the native menu for app, file, edit, view, go, session, window and help actions; View toggles the sidebar and terminal and reloads configuration; Edit routes Cut, Copy, Paste, Delete and Select All to the focused field or the transcript selection. The bar also carries New Session, Close Tab, Back/Forward, session cycling, Zoom In, Zoom Out, Actual Size and Toggle Fullscreen. Menu accelerators never duplicate a keymap chord, so every routing key stays rebindable.
- Open Keyboard Shortcuts or About perch from the Help menu; each scrolls settings to its section.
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
| Cycle Build/Plan | mod+. | Keymap default; flips the mode, saves it, and affects the next tool call |
| Keyboard cheat sheet | shift+? | Keymap default; filterable list of every action and its resolved chord |
| Next session | mod+] | Keymap default |
| Previous session | mod+[ | Keymap default |
| Next unread session | mod+shift+] | Keymap default |
| Previous unread session | mod+shift+[ | Keymap default |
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
| Toggle bottom dock | mod+j | Jobs and schedule panels as one unit |
| Toggle terminal | mod+shift+` | One pty; closing the dock closes the shell |
| Toggle review | mod+shift+r | Opens the newest finished turn review row |
| Zoom | Cmd+= / Cmd+- / Cmd+0 | Not a keymap chord; native View menu accelerators in `src/menu-tree.ts` |

## Architecture

`main.ts` boots crust, installs the macOS keychain and folder adapters, registers the app commands, and starts the HTTP server only when enabled. `src/rpc.ts` registers a handler for every name in `src/protocol/commands.ts` and routes each through one dispatch function; the page, the scheduler and the HTTP server all call that same dispatch. Behind it, `src/agent/**` owns the agent loop, provider streaming, tool registry, permissions, jobs, MCP, skills and scheduling.

Sessions live in a JSONL store under the app data directory: `src/store/session-files.ts` appends one complete event per line in an append-only log, keeps metadata in `.meta.json` files, and skips a torn last line on read. `src/store/` also holds settings, unread cursors, export/import, keybinds and git snapshots.

crust's bridge is request/response only, so `src/ui-state.ts` is a backend-to-page mailbox: native menu actions are parked there and the page drains them through the `ui.state` command on a slow tick, deduplicated by id.

`src/server/api.ts` is a second transport onto the same dispatch. It binds a loopback HTTP server on a random port, writes its token at mode 0600, and removes the token file on stop.

The visual preview harness is `scripts/preview.ts` with `scripts/preview-stub.js`. It serves the real `public/` tree on `127.0.0.1:4317` with a stub `window.crust`, so page and CSS work can be checked without launching the desktop app or a backend. Captures and the command list it answers live in `docs/design/preview/README.md`.

## Limits

- The agent has no plugin host. MCP servers and discovered skills are the extension points; loading arbitrary page code is not offered.
- The native menus carry what crust exposes. Restart, Hide, CLI install and dev tools have no crust call, so no row is drawn for them.
- The updater is not enabled: crust ships `crust:updater`, but this app has no signed release feed or Ed25519 keypair, so a check could not verify a download.
- The loopback server is token-authenticated and the Connect pane builds a `perch://connect` link. There is no QR handshake or sign-in because no second-device service exists here.
- The loopback HTTP server is off by default. Enable it with `server: true` in `settings.json` or `PERCH_SERVER=1`.
- SSH and WSL servers are out of scope; a session's tools run in its worktree on this machine.
- Voice capture is not offered: crust's microphone is bundle-only and this app has no capture UI.
- A new session chooses a workspace, not a branch or a per-session MCP list; those would need a checkout or a per-turn tool registry.
- There is no experiment-flag system and no prior store to migrate, so Experimental and Migration status have nothing to show.
- Provider allowances are whatever rate-limit headers actually arrive; the limit tray never invents a quota.
- The turn-done notification fires only when the window is hidden; sounds are separate and always available.
- The app is macOS-first. Keychain, folder picker and deep-link registration are macOS-only, and a build on another platform produces a flat binary without signing or an `.app`.

The full 106-row comparison against the reference, with verdicts and reasons, is in
`docs/design/opencode-features.md`; the visual language it follows is in
`docs/design/ai-client-oss-reference.md`.
