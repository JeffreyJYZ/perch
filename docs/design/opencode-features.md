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

Perch surface is read from `src/protocol/commands.ts` and `public/ui/`. Verdicts: present, partial,
missing. The last column names the file that would close a partial or missing row.

| Feature | Perch surface | Verdict | File to close |
| --- | --- | --- | --- |
| Command palette | `mod+k` is bindable but `keys.js` has no surface | missing | `public/ui/palette.js` |
| Search commands | Only the leading-slash list in `command-list.js` | missing | `public/ui/palette.js` |
| Home | Single transcript; no home route | missing | `public/ui/home.js` |
| Session search on home | `sidebar.js` lists titles, no search field | missing | `public/ui/sidebar.js` |
| Add project | `worktree.pick` on New session | partial | `public/ui/sidebar.js` |
| Session tabs | One active session in `state.activeId` | missing | `public/ui/app.js` |
| Previous/next session | No cycling key | missing | `public/ui/keys.js` |
| Previous/next unread session | Unread dots exist in `sidebar.js` | missing | `public/ui/keys.js` |
| Recently closed tabs | No closed-tab store | missing | `public/ui/sidebar.js` |
| Sidebar toggle | Rail is always visible | partial | `public/ui/keys.js` |
| Sidebar view | One flat session list | missing | `public/ui/sidebar.js` |
| Sidebar peek | No hover preview | missing | `public/ui/sidebar.js` |
| Back and forward | No history stack | missing | `public/ui/keys.js` |
| Home toggle | No home surface to toggle | missing | `public/ui/app.js` |
| Bottom panel | `jobs.js` and `schedule.js` panels, no toggle | partial | `public/ui/jobs.js` |
| Focus input | No focus key | missing | `public/ui/keys.js` |
| Move to background | No background state | missing | `src/protocol/commands.ts` |
| Toggle review | `/diff` renders a note, no pane | missing | `public/ui/transcript.js` |
| Add selection to context | No selection capture | missing | `public/ui/transcript.js` |
| Previous/next message | No message navigation | missing | `public/ui/transcript.js` |
| Toggle MCPs | MCP pane in settings, no dialog or key | partial | `public/ui/mcp-pane.js` |
| Auto-accept permissions | Approval card has a For session decision | partial | `public/ui/settings.js` |
| Export logs | No native menu or log export | missing | `src/main.ts` |
| Reload configuration | No reload command | missing | `src/protocol/commands.ts` |
| New session | `sidebar.js` calls `worktree.pick` then `session.new` | present | — |
| Undo and redo | `/undo` only, no redo | partial | `src/protocol/commands.ts` |
| Compact session | `/compact` via `commands.js` | present | — |
| Fork from message | No fork command | missing | `src/protocol/commands.ts` |
| Export session | `session-menu.js` exports Markdown and JSON | present | — |
| Import session | No import command | missing | `src/protocol/commands.ts` |
| Rename and delete session | `sidebar.js` inline rename, two-press delete | present | — |
| Copy IDs | No ID copy control | missing | `public/ui/session-menu.js` |
| Session location | `session-menu.js` Move with worktree path | present | — |
| Session reference | No linked-session menu | missing | `public/ui/transcript.js` |
| Permission dock | `approval.js`, keys 1, 2, 3 and Escape | present | — |
| Question dock | No question renderer | missing | `public/ui/question-dock.js` |
| Elicitation dock | No elicitation renderer | missing | `public/ui/question-dock.js` |
| Web search dialog | No search provider setting | missing | `public/ui/settings.js` |
| Timeline search | `search.js`, literal find, `mod+f` | present | — |
| Quote and comment | No quote action | missing | `public/ui/transcript.js` |
| Jump to latest | No follow control | missing | `public/ui/transcript.js` |
| Turn diffs | `/diff` prints a command note | partial | `public/ui/transcript.js` |
| Background activity chips | `jobs.js` and `schedule.js` panels, no chips | partial | `public/ui/jobs.js` |
| Usage limit tray | `meter.js` shows tokens and cost, no limit tray | partial | `public/ui/meter.js` |
| Quota dialogs | No allowance or quota dialog | missing | `public/ui/settings.js` |
| Prompt composer | `composer.js`, Enter sends, Escape clears or cancels | present | — |
| Attachments | `attach.js`, picker and drag-drop with chips | present | — |
| Slash commands | `command-list.js`, five names, literal filter | present | — |
| Mode toggle | No shell mode | missing | `public/ui/composer.js` |
| Queue and steer | No queue UI and no steer delivery | missing | `public/ui/composer.js` |
| Todos pill | No todo state or pill | missing | `public/ui/composer.js` |
| Model selection | `settings.js` model select from `model.list` | present | — |
| Model variant cycle | No variant handling | missing | `public/ui/composer.js` |
| Agent cycle | No agent list or cycle command | missing | `src/protocol/commands.ts` |
| Connect provider | `settings.js` base URL and API key only | partial | `public/ui/settings.js` |
| View usage | `meter.js` turn cost only | missing | `public/ui/meter.js` |
| Voice call | No voice surface | missing | `public/ui/voice.js` |
| New session draft | Native folder picker then immediate session | partial | `public/ui/sidebar.js` |
| Project selector | `worktree.pick` picks a folder, no project list | missing | `public/ui/sidebar.js` |
| Location dialog | Native folder picker | partial | `public/ui/sidebar.js` |
| Worktree branch selector | No branch list | missing | `public/ui/sidebar.js` |
| Cycle location | No worktree cycling | missing | `src/protocol/commands.ts` |
| Settings dialog | `settings.js` opens over the page | present | — |
| Preferences and general | Base URL, model, theme, server toggle, font size | partial | `public/ui/settings.js` |
| Appearance | Dark and light theme, font size scale | partial | `public/ui/settings.js` |
| Notifications and sounds | Banner and control notes, no system alerts | missing | `src/main.ts` |
| Keyboard shortcuts | Four bindable actions, text fields, fixed send | partial | `public/ui/keybinds-pane.js` |
| Projects | No project records, only a picked folder | missing | `public/ui/settings.js` |
| Worktrees | `session.move` and `worktree.pick`, no list | partial | `public/ui/settings.js` |
| Providers and accounts | One base URL and one write-only API key | partial | `public/ui/settings.js` |
| Models settings | Dropdown of `model.list`, no enable or disable | partial | `public/ui/settings.js` |
| Extensions | MCP pane only, no plugins or skills | partial | `public/ui/mcp-pane.js` |
| Servers | One boolean server toggle | partial | `public/ui/server-field.js` |
| Experimental | No experiment flags | missing | `public/ui/settings.js` |
| Timeline detail | Font size only | partial | `public/ui/settings.js` |
| About | No about pane | missing | `public/ui/settings.js` |
| Review pane | `/diff` note under the prompt | partial | `public/ui/transcript.js` |
| File tree pane | No file browser | missing | `public/ui/sidebar.js` |
| Browser pane | No web view | missing | `public/ui/browser.js` |
| Terminal pane | `jobs.js` lists and kills jobs | partial | `public/ui/jobs.js` |
| Context pane | `meter.js` cost and `session.stats` line | partial | `public/ui/session-menu.js` |
| Session details | `session-menu.js` export, stats, move | partial | `public/ui/session-menu.js` |
| Sources pane | No source list | missing | `public/ui/transcript.js` |
| Side question | No one-shot question command | missing | `src/protocol/commands.ts` |
| Goal | No goal state | missing | `public/ui/composer.js` |
| Debug bar | No diagnostics bar | missing | `src/main.ts` |
| Office preview | Markdown only, no Office renderers | missing | `public/ui/transcript.js` |
| Updater | No update surface | missing | `src/main.ts` |
| Pairing | No pairing surface | missing | `src/main.ts` |
| SSH servers | No SSH server registry | missing | `public/ui/server-field.js` |
| WSL servers | No WSL surface | missing | `public/ui/server-field.js` |
| App menu | No native menu configured | missing | `src/main.ts` |
| File menu | No native menu configured | missing | `src/main.ts` |
| Edit menu | No native menu configured | missing | `src/main.ts` |
| View menu | No native menu configured | missing | `src/main.ts` |
| Go menu | No native menu configured | missing | `src/main.ts` |
| Window menu | No native menu configured | missing | `src/main.ts` |
| Help menu | No native menu configured | missing | `src/main.ts` |
| Zoom and fullscreen | Font size only, no webview zoom or fullscreen | partial | `src/main.ts` |
| First-launch onboarding | Boot opens the first session directly | missing | `public/ui/app.js` |
| Migration status | No migration reporting | missing | `src/main.ts` |
| Deep links | No link handler | missing | `src/main.ts` |
| Notifications and toasts | `#banner` and inline control notes | partial | `src/main.ts` |
| Server connect and auth | One server boolean in settings | partial | `public/ui/server-field.js` |
| Multi-window routing | One window, last session in `sessionStorage` | missing | `src/main.ts` |
| Locale and RTL | `lang` and `dir` from `navigator.language`, no picker | partial | `public/ui/settings.js` |

