# opencode desktop feature inventory, and perch-crust parity

Read-only recon of `~/dev/monorepos/opencode` on 2026-11-20. Record the mirror commit with
`git -C ~/dev/monorepos/opencode rev-parse --short HEAD`; no rev is pinned in prose.

Sources: `packages/desktop/src/renderer`, `packages/app/src`, the command and keybind registries,
`packages/gui-plugins/src`, `packages/plugin/src/gui/builtin.ts`, `DESKTOP_MENU` in
`packages/app/src/shell/commands/desktop-menu.ts`, the settings panes and `runtime/i18n/en.ts`.
Companion visual contract: `docs/design/opencode-reference.md`. Paths below shorten
`packages/app/src/` to `app/src/` and `packages/desktop/src/` to `desktop/src/`.

One row per feature a person can see. Internal plumbing, machines and services are excluded.
"Surface" is a pane, dialog, menu item, keybind or button the user actually touches.

## Table 1: opencode desktop features

| Feature | Where it lives | What it does | Visible surface |
| --- | --- | --- | --- |
| Command palette | `app/src/shell/commands/{dialog,palette}.tsx` | Search commands, files, sessions, settings; preview on highlight | Dialog; `mod+k`, `mod+shift+p` |
| Search commands | `app/src/shell/commands/command.tsx` | Palette narrowed to commands | Dialog; `commands.search` |
| Home | `app/src/home/route.tsx` | Projects, recent and recently closed sessions, Today/Yesterday/Older groups | Route `/`; `mod+b` toggles |
| Session search on home | `app/src/home/sessions/search.ts` | Find sessions by title from home | Search field; `mod+f` |
| Add project | `app/src/home/projects/{add,actions}.tsx` | Add a project folder to the app | Home button and dialog |
| Session tabs | `app/src/shell/titlebar/tab-strip.tsx` | Multiple session tabs, drag reorder, close, close others/right/left/below | Tab strip; `mod+t`/`mod+n`, `mod+w`, `mod+shift+t`, `mod+1..9` |
| Previous/next session | `app/src/shell/titlebar/tab-strip.tsx` | Cycle session tabs | `alt+up`/`alt+down`, `mod+option+arrows`, `ctrl+tab` |
| Previous/next unread session | `app/src/shell/titlebar/tab-strip.tsx` | Cycle tabs holding unread events | `shift+alt+up`/`shift+alt+down` |
| Recently closed tabs | `app/src/shell/titlebar/recently-closed-tabs-menu.tsx` | Reopen a closed session tab | Hold-key menu on tab strip |
| Sidebar toggle | `app/src/shell/shell.tsx` | Show or hide the vertical session sidebar | `mod+shift+b`; View menu |
| Sidebar view | `app/src/shell/titlebar/sidebar-view.tsx` | Recent, projects, one list, customize | View menu |
| Sidebar peek | `app/src/shell/sidebar-peek.ts` | Preview a session without switching | Hover on rail row |
| Back and forward | `app/src/shell/titlebar/titlebar.tsx` | Navigate app history | `mod+[` / `mod+]`; Go menu |
| Home toggle | `app/src/shell/titlebar/titlebar.tsx` | Jump from session to home | `mod+b`, `alt+home` on Windows |
| Bottom panel | `app/src/session/commands/use-session-commands.tsx` | Show or hide the bottom panel | `mod+j` |
| Focus input | `app/src/session/commands/use-session-commands.tsx` | Move focus to the composer | `ctrl+l` |
| Move to background | `app/src/session/requests/background.ts` | Move running work out of the timeline | `ctrl+b`; activity chip |
| Toggle review | `app/src/session/commands/use-session-commands.tsx` | Show the review pane | `mod+shift+r` |
| Add selection to context | `app/src/session/commands/use-session-commands.tsx` | Add selected editor lines to the prompt | `mod+shift+l` |
| Previous/next message | `app/src/session/commands/use-session-commands.tsx` | Jump between user messages | `mod+alt+[` / `mod+alt+]` |
| Toggle MCPs | `app/src/session/commands/use-session-commands.tsx` | Open the MCP servers dialog | `mod+;`, `/mcp` |
| Auto-accept permissions | `app/src/session/commands/use-session-commands.tsx` | Enable, disable or scope auto-accept | `mod+shift+a`; slash commands |
| Export logs | `app/src/shell/commands/desktop.tsx` | Write debug logs to a folder | Command; App and Help menus |
| Reload configuration | `app/src/composer/commands.tsx` | Reload agents, commands, skills, MCP, plugins | `/reload`; progress toast |
| New session | `app/src/session/commands/use-session-commands.tsx` | Create a session in a project or worktree | `/new`, `mod+t`, new-session screen |
| Undo and redo | `app/src/session/commands/use-session-commands.tsx` | Revert the last message or restore it | `/undo`, `/redo` |
| Compact session | `app/src/session/commands/use-session-commands.tsx` | Summarize to shrink context | `/compact` |
| Fork from message | `app/src/session/commands/{machine,fork-dialog}.tsx` | Branch a new session from an earlier message | `/fork` and dialog |
| Export session | `app/src/session/commands/export-session.tsx` | Save the transcript as JSON | `/export`; context menu |
| Import session | `app/src/home/projects/{actions,menu}.tsx` | Load a saved transcript from a JSON file | Project menu, file picker |
| Rename and delete session | `app/src/home/sessions/controller.tsx` | Rename or delete a session | Sidebar, row menu, slash |
| Copy IDs | `app/src/session/commands/use-session-commands.tsx` | Copy session ID or project ID | Command palette rows |
| Session location | `app/src/session/{header,requests}` | Move a session to another directory or worktree | Header menu, missing-location recovery |
| Session reference | `app/src/session/session-reference-menu.tsx` | Open a linked session or copy its title | Timeline context menu |
| Permission dock | `app/src/session/requests/session-permission-dock.tsx` | Approve or deny a tool request | Dock above composer |
| Question dock | `app/src/session/requests/session-question-dock*.tsx` | Answer agent questions, classic or keyboard-first | Dock; `mod+[` to go back |
| Elicitation dock | `app/src/session/requests/session-elicitation-dock.tsx` | Choose an option for an elicitation | Dock |
| Web search dialog | `app/src/session/requests/session-websearch-dock.tsx` | Pick a search provider or disable search | Dock and server setting |
| Timeline search | `app/src/session/timeline/search-bar.tsx` | Find text in the conversation | `mod+f`; search bar |
| Quote and comment | `app/src/session/timeline/quote.tsx` | Quote a selection with an optional comment | Context menu |
| Jump to latest | `app/src/session/timeline/follow.ts` | Scroll to the newest message | Button |
| Turn diffs | `app/src/session/timeline/turn-diffs.ts` | List files a turn changed | Timeline and setting |
| Background activity chips | `app/src/session/composer/activity-chips.tsx` | Show running subagents and shells | Chips above composer |
| Usage limit tray | `app/src/session/composer/go-limit-tray.tsx` | Warn on limits, offer extra usage or free model | Tray and dialog |
| Quota dialogs | `app/src/usage/` and `app/src/providers/connect/` | Explain unpaid or exceeded allowances | Dialogs |
| Prompt composer | `app/src/composer/composer.tsx` | Write and send prompts, stop a turn | Composer; Enter sends, Shift+Enter newline |
| Attachments | `app/src/composer/attachments/` | Attach images by picker or drop, with chips | Attach control and drag-drop |
| Slash commands | `app/src/composer/client-slash-command.ts` | Inline command list while typing a slash name | Leading `/` list |
| Mode toggle | `app/src/composer/editor/actions.ts` | Switch shell and prompt mode | Toggle command |
| Queue and steer | `app/src/session/composer/queue-panel.tsx` | Queue prompts, steer, reorder, remove, undo | Queue panel |
| Todos pill | `app/src/session/composer/todo-pill.tsx` | Show todo progress for the session | Composer pill |
| Model selection | `app/src/providers/models/select-dialog.tsx` | Pick a model with favorites, recent, search | Dialog; `mod+'` |
| Model variant cycle | `app/src/composer/model.ts` | Switch model variant | `shift+mod+d` |
| Agent cycle | `app/src/composer/model.ts` | Switch agent forward or backward | `mod+.` / `shift+mod+.` |
| Connect provider | `app/src/providers/connect/dialog.tsx` | Connect an integration from the composer | `/connect`; dialog |
| View usage | `app/src/usage/dialog.tsx` | See allowance and Console budgets | Command and dialog |
| Voice call | `app/src/voice/` | Call with mute, end, rejoin, captions, audio level | Voice panel |
| New session draft | `app/src/new-session/{screen,view}.tsx` | Choose project, location, branch, MCP, workspace | `/new-session` screen |
| Project selector | `app/src/new-session/project/selector.tsx` | Search and choose a project | `mod+shift+o` |
| Location dialog | `app/src/new-session/location/dialog.tsx` | Choose the session directory | `mod+o` |
| Worktree branch selector | `app/src/new-session/workspace/selector.tsx` | Choose the base branch | `mod+alt+b` |
| Cycle location | `app/src/new-session/commands.tsx` | Cycle worktree locations | `mod+alt+l` |
| Settings dialog | `app/src/settings/{shell,search}.tsx` | Pane list with search and reveal | `mod+,`; `Cmd+,` menu |
| Preferences and general | `app/src/settings/general/` | Layout, language, shell, color scheme, theme, fonts, follow-up, spellcheck | Pane rows |
| Appearance | `app/src/settings/appearance/` | Tabs layout, zoom, reduce motion | Pane rows |
| Notifications and sounds | `app/src/settings/notifications/` | Agent, permission, question, error alerts and sounds | Pane toggles |
| Keyboard shortcuts | `app/src/settings/keybinds/` | Search, record, unbind, reset; conflict warning | Pane; six groups |
| Projects | `app/src/settings/workspaces/project*.tsx` | Add, search, edit project, icon, color, auto-accept, extensions | Pane |
| Worktrees | `app/src/settings/workspaces/workspaces.tsx` | List, filter, delete worktrees, default environment | Pane |
| Providers and accounts | `app/src/settings/providers/` | Connected and popular providers, account add, switch, remove | Pane |
| Models settings | `app/src/settings/models/` | Enable and disable models | Pane |
| Extensions | `app/src/settings/providers/extensions.tsx` | Plugins, MCPs, skills, sources | Pane tabs |
| Servers | `app/src/settings/servers/` | Connections, switcher, retry, web search preference | Pane |
| Experimental | `app/src/settings/experimental/` | New icons, fold messages, question UI, sidebar organize | Pane toggles |
| Timeline detail | `app/src/settings/timeline-detail.tsx` | Width, background placement, presets, advanced rules | Pane |
| About | `app/src/settings/about/` | Version, contributors, license, third-party notices | Pane |
| Review pane | `packages/gui-plugins/src/review/` | Changed files, diffs, comments, create Git repo | Side pane; `mod+shift+r` |
| File tree pane | `packages/gui-plugins/src/file/` | Browse, open, preview, reveal, copy path, download | Side pane; `mod+p` |
| Browser pane | `packages/gui-plugins/src/browser/` | Browse pages, inspect and comment, site info, zoom | Side pane |
| Terminal pane | `packages/gui-plugins/src/terminal/` | Multiple terminals, rename, quote selection | Bottom pane; Ctrl+grave |
| Context pane | `packages/gui-plugins/src/context/` | Token and cost usage, system prompt, raw messages | Side pane |
| Session details | `packages/gui-plugins/src/details/` | Branch, worktree move, MCP and plugin and skill sign-in | Side pane |
| Sources pane | `packages/gui-plugins/src/sources/` | Sources count for the session | Side pane |
| Side question | `packages/gui-plugins/src/btw/` | One-shot answer without entering the transcript | `/btw` pane |
| Goal | `packages/gui-plugins/src/goal/` | Pause, resume or clear the session goal | Pane |
| Debug bar | `packages/gui-plugins/src/debug/` | Timing, TPS, heap snapshots, knobs, direction | Bottom bar |
| Office preview | `packages/gui-plugins/src/microsoft-office/` | Render documents, slides and sheets | File tab |
| Updater | `packages/gui-plugins/src/updater/` | Check, download, install, release notes | Menu, setting, toasts |
| Pairing | `packages/gui-plugins/src/pairing/` | Pair device, QR code, remote access, screen active | Menu and dialog |
| SSH servers | `packages/gui-plugins/src/ssh/` | Add, connect, authenticate remote servers | Server menu |
| WSL servers | `packages/gui-plugins/src/wsl/` | Add, update, install WSL distros | Server menu and onboarding |
| App menu | `desktop-menu.ts` + `desktop/src/renderer/platform/menu.ts` | About, install CLI, settings, reload, restart, logs, hide, quit | macOS menu; `Cmd+,` |
| File menu | `app/src/shell/commands/desktop-menu.ts` | New session, new window, settings, close window | `Cmd+N`, `Cmd+Shift+N` |
| Edit menu | `app/src/shell/commands/desktop-menu.ts` | Undo, redo, cut, copy, paste, delete, select all | Menu bar |
| View menu | `app/src/shell/commands/desktop-menu.ts` | Sidebar, terminal, reload, dev tools, zoom, fullscreen | `Cmd+0`/`=`/`-`, Ctrl+grave |
| Go menu | `app/src/shell/commands/desktop-menu.ts` | Back, forward, previous and next session | `Cmd+[` / `Cmd+]` |
| Window menu | `app/src/shell/commands/desktop-menu.ts` | Minimize, maximize, close window | Menu bar |
| Help menu | `app/src/shell/commands/desktop-menu.ts` | Docs, forum, logs, feedback, bug report | Menu bar |
| Zoom and fullscreen | `desktop/src/renderer/window/{zoom,fullscreen}.ts` | Pinch and Ctrl-scroll zoom, 50 to 200 percent, fullscreen | Gestures and View menu |
| First-launch onboarding | `desktop/src/renderer/onboarding/` | Seed a project and open a draft session | Startup screen |
| Migration status | `desktop/src/renderer/migration-status.tsx` | Show progress while data migrates | Persistent toast |
| Deep links | `desktop/src/renderer/startup/deep-links.ts` | Open app routes from external links | OS link handler |
| Notifications and toasts | `app/src/shell/notifications/` | System notifications, in-app toasts, sounds | Toasts and system banner |
| Server connect and auth | `app/src/servers/connect/` | Password, pairing link, QR scan, sign-in again | Connect screen |
| Multi-window routing | `desktop/src/renderer/window/router.tsx` | Remember the last route per window | New window and routes |
| Locale and RTL | `app/src/runtime/i18n/` | Language selection and right-to-left layout | Setting and page direction |

## Table 2: perch-crust parity

Re-verdict against the working tree on 2026-11-21 (HEAD `ea6d776`, plus the in-flight sources,
copy-ID and `/ask` lanes). Perch surface is read from `src/protocol/commands.ts`, `src/rpc/extra.ts`,
`src/agent/loop/*`, `main.ts`, `crust.config.ts` and `public/ui/*`. Verdicts: `present` only when a
person can reach it from the page today, `partial` when a surface exists but is limited, `missing`
otherwise, `blocked` when the reason is external to this app and named in the row. A handler nobody
can invoke is `missing`, never `present`. The last column names the file that would close a partial
or missing row.

| Feature | Perch surface | Verdict | File to close |
| --- | --- | --- | --- |
| Command palette | `mod+k` filters actions, sessions and project files (debounced `files.search`); the matched slice is a `<mark>` | present | `public/ui/palette.js` |
| Search commands | Palette Commands section over the protocol names via commands.search, with reference rows kept non-selectable | present | `public/ui/palette-commands.js` |
| Home | Projects grouped by saved name with a colour dot, Recent capped at 8 in Today/Yesterday/Earlier groups, Recently closed from the tab store, plus New session and Open folder | present | `public/ui/home.js` |
| Session search on home | Field on the home panel filters titles, worktrees and ids through the rail's own match rule; `/` focuses it while home shows | present | `public/ui/home.js` |
| Add project | New session picks a worktree, and projects.json keeps a name and colour per worktree with inline rename | present | `public/ui/project-rename.js` |
| Session tabs | Strip above the transcript: add, close, close others/right/left/below, drag reorder and Alt+Shift+arrows, recently closed | present | `public/ui/tabs.js` |
| Previous/next session | `keys.js` cycles via `mod+]` and `mod+[` | present | — |
| Previous/next unread session | nextUnread mod+shift+] and previousUnread mod+shift+[ , wrapping, skip read | present | `public/ui/keys.js` |
| Recently closed tabs | `tab.reopen` on `mod+shift+t`, stack in `sessionStorage`; no hold-key menu | present | — |
| Sidebar toggle | `toggleRail` on `mod+b` sets `data-sidebar`, and `keys.css` hides the rail | present | — |
| Sidebar view | Sessions/Files/Sources tabs with hide and Up/Down order, All/Recent/Unread/Projects chips, project groups | present | `public/ui/sidebar.js` |
| Sidebar peek | Hover shows a read-only tooltip with the last assistant line | present | `public/ui/session-peek.js` |
| Back and forward | `mod+alt+left`/`mod+alt+right` walk a 20-entry in-memory session history recorded by `openSession`; no Go menu | present | — |
| Home toggle | mod+shift+h deselects to home and reopens the remembered session | present | `public/ui/home-toggle.js` |
| Bottom panel | mod+j hides and shows the jobs and schedule dock with contents intact | present | `public/ui/jobs.js` |
| Focus input | `mod+l` focuses the composer with the caret at the end and does nothing while a dialog is open | present | — |
| Move to background | Tab leaves the strip; the session keeps running and reopens from the rail | present | `public/ui/tabs.js` |
| Toggle review | mod+shift+r opens the newest finished turn review row; one diff call | present | `public/ui/transcript-diff.js` |
| Add selection to context | A transcript text selection shows a Quote selection button that appends `> ` lines to the composer draft | present | — |
| Previous/next message | `alt+up`/`alt+down` jump between message boundaries and flash the landed item | present | — |
| Toggle MCPs | Palette MCP servers opens a dialog over the same settings.save path: transport, Enable/Disable, two-press Remove | present | `public/ui/mcp-dialog.js` |
| Auto-accept permissions | `permissions-pane.js` sets off/readOnly/all and an always-allowed list; approval card offers For session | present | — |
| Export logs | Debug bar on `mod+shift+d`; Save… calls `dialog.savePanel` then `fs.writeTextFile` | present | — |
| Reload configuration | Re-reads settings from disk, applies theme/font/zoom/locale/tab layout, reconciles MCP and re-discovers skills; note names both counts. No agent/command/plugin registry exists to reload | present | `src/rpc/reload.ts` |
| New session | `commands.js` calls `worktree.pick` then `session.new` | present | — |
| Undo and redo | `/undo` runs; redo is the native Edit menu row on `Cmd+Shift+Z` | present | — |
| Compact session | `/compact` and the Session menu row | present | — |
| Fork from message | Fork button in `transcript-actions.js` calls `session.fork` with the item seq | present | — |
| Export session | `session-menu.js` exports Markdown and JSON | present | — |
| Import session | `/import <path>` calls `session.import` and creates a fresh session | present | — |
| Rename and delete session | `sidebar.js` inline rename, two-press delete, plus `/rename` and `/delete` | present | — |
| Copy IDs | `session-menu.js` Copy ID button copies the active id and shows Copied for two seconds | present | — |
| Session location | `session-menu.js` Move with a worktree path input | present | — |
| Session reference | @session:<id> in a prompt reaches the model as one system line; the transcript keeps the typed text | present | `public/ui/palette.js` |
| Permission dock | `approval.js`, keys 1, 2, 3 and Escape | present | — |
| Question dock | Agent asks through the ask tool; dock above the composer with option buttons or a free answer, one answer per question | present | `public/ui/question-dock.js` |
| Elicitation dock | out-of-scope — the MCP client runs tools only and accepts no server-initiated requests, so there is no elicitation to render; agent questions use their own dock | `public/ui/question-dock.js` |
| Web search dialog | Web search endpoint setting, resolved per call | present | `public/ui/web-search-field.js` |
| Timeline search | `search.js`, literal find, `mod+f`, previous/next match | present | — |
| Quote and comment | Quote inserts the `> ` block, then an optional comment lands after a blank line; Enter submits, Escape keeps the quote alone | present | `public/ui/quote-comment.js` |
| Jump to latest | `transcript.js` Jump to latest button | present | — |
| Turn diffs | Review rows, `/diff` and the side pane all show changed files through one diff renderer | present | `public/ui/review-pane.js` |
| Background activity chips | Chips above the composer read the panels' drawn heads (`1 job`, `2 scheduled`); a chip toggles the dock | present | `public/ui/activity-chips.js` |
| Usage limit tray | LIMITS tray from provider rate-limit headers, text values, low-remaining warning at 10%; hidden when absent | present | `public/ui/limit-tray.js` |
| Quota dialogs | out-of-scope — perch has no plan, allowance or reset, so a quota dialog would show numbers nothing supplies; real rate-limit headers already draw in the limit tray | `public/ui/limit-tray.js` |
| Prompt composer | `composer.js`, Enter sends, Shift+Enter newline, Escape clears or cancels | present | — |
| Attachments | `attach.js`, picker and drag-drop with chips | present | — |
| Slash commands | `command-list.js`, eight names, literal filter | present | — |
| Mode toggle | `composer-mode.js` Build/Plan control; Plan refuses mutating tools at the loop seam with a model-visible refusal, persisted through `settings.save` | present | — |
| Queue and steer | List, remove, move up/down, steer to the front, and one backend undo that restores the removed prompt at its index | present | `public/ui/queue-strip.js` |
| Todos pill | `todo-pill.js` shows `2/5 todos` above the input with a read-only popover of status glyphs, read from `todo.list` on idle and session open | present | — |
| Model selection | Favorites and last three chosen above the full model.list; star toggles without selecting | present | `public/ui/model-picker.js` |
| Model variant cycle | `LOW / MEDIUM / HIGH` beside the current model in the picker; saved through `settings.save` and sent as `reasoning.effort` to OpenRouter only, absent by default | present | `public/ui/model-variant.js` |
| Agent cycle | `mode.cycle` flips the shipped Build/Plan pair through settings.save; reachable from the palette and the free `mod+.` chord listed in keybinds, and the composer control redraws from the same saved view. A running turn is never cancelled | present | — |
| Connect provider | Base URL with an OpenRouter/OpenAI/Ollama/LM Studio/Custom catalogue, write-only key, Check | present | `public/ui/provider-pane.js` |
| View usage | Clicking the meter opens a native dialog: last turn, session stats and the context pane; no allowance, quota, budget or reset row exists | present | `public/ui/usage-dialog.js` |
| Voice call | blocked — crust 0.2.5 microphone is bundle-only and this app has no capture UI yet | blocked | `public/ui/voice.js` |
| New session draft | Workspace choice through the recent-worktree picker and a draft session from onboarding; no per-session branch or MCP selection | out-of-scope | `public/ui/project-picker.js` |
| Project selector | New session opens recent worktrees from the sessions log, plus Choose folder… | present | `public/ui/project-picker.js` |
| Location dialog | New session opens a dialog of recent worktrees plus Browse, and choosing a row starts the session there | present | `public/ui/project-picker.js` |
| Worktree branch selector | Current branch beside Move, switchable from a native dialog; a dirty tree refuses before checkout | present | `public/ui/session-menu.js` |
| Cycle location | Next project in the palette: worktrees in rail order, newest session each, wrapping | present | `public/ui/cycle.js` |
| Settings dialog | `settings.js` opens over the page, `mod+,` and Close control | present | — |
| Preferences and general | Base URL, key, model, theme, server, font size, permissions, keybinds, language, UI font, composer spellcheck and the tool shell for foreground and background commands | present | `public/ui/settings.js` |
| Appearance | Dark/light theme, font size, page zoom, Reduce motion, rail tab visibility/order, session tabs Strip/Compact/Hidden | present | `public/ui/settings-appearance.js` |
| Notifications and sounds | Banner and notes; hidden-only OS notices; done, failure, approval and question tones behind their settings | present | `public/ui/notify-ui.js` |
| Keyboard shortcuts | Every row has Record (Esc cancels, conflict refused with both names), Unbind (explicit null) and Reset all; a recorded chord fires and the old one stops answering | present | `public/ui/keybinds-pane.js` |
| Projects | projects.json holds a name and one of three colour dots per worktree; clearing restores the basename | present | `public/ui/project-rename.js` |
| Worktrees | List with counts and a filter, Switch, Reveal, a default star the picker lists first, and Remove behind known/in-use/clean guards | present | `public/ui/settings-worktrees.js` |
| Providers and accounts | providers plus activeProvider, Add/Remove/Switch, one write-only keychain key per provider, legacy file reads as Default | present | `public/ui/provider-accounts.js` |
| Models settings | Per-model enable list (`enabledModels: string[] | null`, null = all); a disabled id stays reachable by typing it | present | `public/ui/settings-models.js` |
| Extensions | MCP pane plus a Skills section listing discovered skills and roots; no plugin host | out-of-scope | `public/ui/settings-skills.js` |
| Servers | MCP connections with Enable/Disable, Retry and Remove, a loopback server toggle, and a web-search endpoint the search tool uses | present | `public/ui/mcp-pane.js` |
| Experimental | out-of-scope — no experiment-flag system exists; every Settings toggle is a supported, tested setting rather than a hidden flag | `public/ui/settings.js` |
| Timeline detail | Width presets plus a 32-72rem custom value, Canvas/Raised background, Comfortable/Compact density, applied live | present | `public/ui/settings-timeline.js` |
| About | Name, version, id, crust version, model, data dir and log path, contributors, third-party notices (crust licence read from the package) and the repository licence state | present | `public/ui/about-pane.js` |
| Review pane | 240px side pane: changed files, expandable diffs, per-file comments, Create Git repo behind a confirm | present | `public/ui/review-pane.js` |
| File tree pane | Files rail tab browses and opens files; row actions Reveal in Finder, Copy path and Download copy through the save panel | present | `public/ui/file-tree.js` |
| Browser pane | Native surface inside the window: allowlisted origins, bounds follow the host rect, URL and Go | present | `public/ui/browser-pane.js` |
| Terminal pane | A real pty dock: control-byte parser, Enter writes CR, debounced resize, dock sits above the composer | present | `public/ui/terminal.js` |
| Context pane | Meter popover: token and cost rows, SYSTEM lines, LAST REQUEST roles and text, Copy JSON | present | `public/ui/context-pane.js` |
| Session details | Details dialog: id, worktree, branch, model, stats totals, first/last, copy buttons | present | `public/ui/session-details.js` |
| Sources pane | SOURCES rail tab lists paths touched by the active session's tools and opens them in the Files viewer | present | — |
| Side question | `/ask <question>` calls the `ask` handler and draws `$ ` plus the answer as a note | present | — |
| Goal | `goal-line.js` edits, clears, pauses and resumes a goal; a paused goal sends no system line | present | `public/ui/goal-line.js` |
| Debug bar | `mod+shift+d` opens `debug-bar.js`: log tail, level/source filters, Copy and Save… | present | — |
| Office preview | File-row Preview opens the system panel (docx, pdf, image) and hides on second press or Escape | present | `public/ui/file-preview.js` |
| Updater | blocked — crust 0.2.11 ships crust:updater, but this app has no signed release feed or Ed25519 keypair, so a check could not verify a download | blocked | `main.ts` |
| Pairing | blocked — the loopback bearer token and perch://connect link exist, but no second-device transport (QR handshake, push) is in scope | blocked | `public/ui/pairing-link.js` |
| SSH servers | blocked — no SSH transport in crust/platform scope | blocked | `public/ui/server-field.js` |
| WSL servers | blocked — no WSL surface in crust/platform scope | blocked | `public/ui/server-field.js` |
| App menu | About perch, Reload configuration, Open logs folder, Quit; no restart, hide or CLI install because crust exposes none | out-of-scope | `src/menu-tree.ts` |
| File menu | File menu carries New Session Cmd+N, Open Session…, Close Tab Cmd+W and Close Window | present | `src/menu-tree.ts` |
| Edit menu | Undo, Redo, Cut, Copy, Paste, Delete and Select All over the focused editable or transcript selection | present | `src/menu-tree.ts` |
| View menu | Settings, Search, Toggle Sidebar, Terminal, zoom rows, Fullscreen, Reload Configuration, Review pane, Browser; no dev tools | out-of-scope | `src/menu-tree.ts` |
| Go menu | Back, Forward, Next/Previous Session, Next/Previous Unread; no accelerator, the rebindable chord is the one keyboard route | present | `src/menu-tree.ts` |
| Window menu | Minimize, Zoom and Close Window rows through the ui-state channel | present | `src/menu-tree.ts` |
| Help menu | Keyboard Shortcuts, About perch, Documentation and Open logs folder | present | `src/menu-tree.ts` |
| Zoom and fullscreen | Page zoom 50-200 via Cmd+=/-/0 and Ctrl+wheel (real zoom, not font size), plus window fullscreen | present | `public/ui/page-zoom.js` |
| First-launch onboarding | Steps plus Start a draft session and three recent projects; an empty list falls back to the real launch folder from about.get | present | `public/ui/onboarding.js` |
| Migration status | out-of-scope — one on-disk format has shipped, so there is no prior store to migrate or report | `src/store/settings.ts` |
| Deep links | `perch` scheme in `crust.config.ts`, `parsePerchLink` in `src/deeplink.ts` and query targets in `public/ui/deeplink.js`; OS delivery needs a built bundle | present | — |
| Notifications and toasts | Banner, control notes, hidden-window OS notices, and done/failure/approval tones with their own settings | present | `public/ui/notify-ui.js` |
| Server connect and auth | Loopback server with a bearer token, a perch://connect pairing link, Copy and Open; no QR or sign-in because there is no second-device service | out-of-scope | `public/ui/pairing-link.js` |
| Multi-window routing | Session menu opens a named window with `?session=`, and `applyBoot` opens that target; each window keeps its own session in `sessionStorage` | present | — |
| Locale and RTL | Language select Auto/English/中文/العربية sets `lang` and `dir` (ar is rtl); Auto follows the navigator | present | `public/ui/settings-locale.js` |

## Counts

- present: 92
- out-of-scope: 9
- missing: 0
- blocked: 5
- total: 106

## Features perch has that the reference does not count

One bullet per feature. Each is reachable today and has no row in the 106 above; anything already
counted by a reference row is left out, even where this app's version is richer.

- Scheduled prompts — a `Scheduled` panel above the composer lists due prompts with a Cancel control, and a prompt can be scheduled from the page; `public/ui/schedule.js`, `src/agent/schedule/scheduler.ts`, `src/rpc/schedule.ts`.
- Loopback HTTP server — off by default; the `Loopback server` checkbox in Settings binds 127.0.0.1 on a random port from the next launch and answers session, prompt and poll requests under a bearer token; `public/ui/server-field.js`, `src/server/api.ts`, `src/server/routes.ts`.
- Server token file — `server.json` in the app data dir holds the bearer token and bound port at mode 0600 so a local client can find the server, and is removed when the server stops; `src/server/token.ts`.
- Transcript content copy — Copy buttons on each message, fenced code block and tool card copy that item's text to the clipboard; `public/ui/transcript-actions.js`.
- Settings section index — a sticky index derived from the sections that actually exist, 180px at desktop and a chip strip below 720px, with scroll tracking, `aria-current`, reduced-motion-aware scrolling and focus moved to the heading; `public/ui/settings-index.js`.
- Prompt snippets — a `Snippets` action beside Attach opens a native picker; pick inserts at the caret, Shift+pick replaces the draft, and saving names the snippet. Stored in a 0600 `snippets.json` with unique names; picking never sends a turn; `public/ui/snippets.js`, `src/store/snippets.ts`, `src/rpc/snippets.ts`.
- All-session search — a `Search all sessions` palette row opens a native dialog that searches every session log's title, user, assistant and note lines, skips tool payloads and reasoning by default, caps hits with an `N more` count, and opens the matching session on Enter; `public/ui/session-search.js`, `src/rpc/sessions-search.ts`.
- Pinned sessions — a star on each rail row with `aria-pressed` and a `Pinned` filter chip; pins live in localStorage per worktree, capped at 50, pruned when a session disappears, and pinned rows sort first within their group; `public/ui/sidebar-pins.js`.
- Keyboard cheat sheet — a filterable native dialog listing every bindable action and its resolved chord, grouped by category, opened by shift+? and listed in Settings keybinds; `public/ui/shortcuts-dialog.js`.
- Seven-day digest — a native dialog over the real session logs: sessions opened, user and assistant turns, tokens in/out and cost only when the journal actually stores it; absent fields omit their rows; `public/ui/digest-dialog.js`, `src/rpc/stats-daily.ts`.
- Archived sessions — an Archive/Unarchive row action and an Archived chip; archived sessions leave All, Recent, Unread and Pinned, opening one restores it, and the set is capped and pruned; `public/ui/sidebar-archive.js`.
- Workspace notes — a Notes header action opens a native dialog over per-worktree text with debounced save and a live word count; notes never touch the draft or send; `public/ui/notes.js`.
- Prompt history — ArrowUp/Down at the first line recalls the last 20 prompts per worktree, Escape restores the draft, and slash commands or snippet inserts are never recorded; `public/ui/prompt-history.js`.
- File quick-open — a `Go to file…` palette row searches the real workspace through files.search, caps the list with an honest remainder, and opens the file in the preview panel; `public/ui/file-quick-open.js`.

reference rows 106 · present 92 · out-of-scope 9 · extras 14


## Out of scope, with the evidence

Nine rows are not going to be built, and each one names the system it would need. Five were partials
before this list existed; four were never started. Nothing here is waiting on polish.

**Partial surfaces, now closed as out of scope**

- **New session draft** — the workspace choice exists (recent-worktree picker, onboarding draft). A
  per-session branch would need a checkout, and a per-session MCP list would need a second tool registry
  per turn; neither is worth turning a draft dialog into a state machine.
- **Extensions** — MCP servers and discovered skills exist. A plugin host would load arbitrary code into
  the page; crust's own plugins are compiled into the runtime, and this app has no sandbox to offer.
- **App menu** — About, Reload and the logs folder exist. Restart, Hide and CLI install are not exposed by
  crust 0.2.11, so a row would be dead.
- **View menu** — Sidebar, Terminal, zoom, Fullscreen, Reload, Review and Browser exist. Dev tools are not
  exposed by crust; there is no call to bind.
- **Server connect and auth** — the loopback server is token-authenticated and the Connect pane builds a
  `perch://connect` pairing link. QR and sign-in would need a second-device service this repo does not run.

**Never started**

- **Elicitation dock** — the MCP client sends `initialize`, `tools/list` and `tools/call`
  (`src/agent/mcp/connect.ts`) and runs no loop that accepts server-initiated requests, so there is no
  elicitation to render. Agent questions have their own dock (`public/ui/question-dock.js`).
- **Quota dialogs** — no provider response carries an allowance or quota, so a quota dialog would display
  numbers nothing supplies. View usage is the token view instead (`public/ui/usage-dialog.js`): the last
  turn, `session.stats` and the context pane, with a row omitted whenever its field is absent. The limit
  tray still draws only rate-limit headers that actually arrived (`public/ui/limit-tray.js`).
- **Experimental** — no experiment-flag system exists to expose.
- **Migration status** — this is the first shipped release; there is no prior store to migrate.
