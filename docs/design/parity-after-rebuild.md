# Parity after the rebuild (wave 94)

Read-only audit of the working tree at HEAD `8e9525e` plus in-flight sibling work. All 106 inventory
rows and 14 perch extras were re-checked against the mounted modules in `public/ui/`, the command
router, the keymap and `src/menu-tree.ts`. The inventory's `present` column was not trusted.

`ok` = control exists, is wired, and its state has a render path in current source. `broken` =
concrete source/frame evidence that the behaviour is unreachable or contradicted. `unverifiable` =
no live surface by design (out-of-scope/blocked rows) or a claim that needs a running bundle/OS
delivery; cited rather than guessed. No verdict below rests on an unloaded skin module.

## Table

| # | Row | Verdict | Evidence |
| --- | --- | --- | --- |
| 1 | Command palette | ok | `public/ui/palette.js:33,132,150`; `palette-actions.js:13` |
| 2 | Search commands | ok | `public/ui/palette-commands.js:47,79`; `palette.js:75` |
| 3 | Home | ok | `public/ui/home.js:28`; `home-rows.js:126` |
| 4 | Session search on home | ok | `public/ui/home.js:40`; `home-rows.js:116` |
| 5 | Add project | ok | `public/ui/home-rows.js:146`; `project-picker.js:137,145`; `sidebar-groups.js:150` |
| 6 | Session tabs | ok | `public/ui/tabs.js:13`; `tabs-render.js:48,57`; `tabs-store.js:37` |
| 7 | Previous/next session | ok | `public/ui/keymap-catalog.js:119`; `menu-nav.js:29` |
| 8 | Previous/next unread | ok | `public/ui/keymap-catalog.js:121`; `menu-nav.js:40` |
| 9 | Recently closed tabs | ok | `public/ui/keymap-catalog.js:129`; `tabs-store.js:37`; `tabs.js:80` |
| 10 | Sidebar toggle | ok | `public/ui/keys-actions.js:36,99` |
| 11 | Sidebar view | ok | `public/ui/sidebar-view.js:46`; `sidebar-tabs.js:52` |
| 12 | Sidebar peek | ok | `public/ui/session-peek.js:32`; `sidebar.js:42` |
| 13 | Back and forward | ok | `public/ui/history.js:8`; `keys-actions.js:127`; `app.js:81` |
| 14 | Home toggle | ok | `public/ui/home-toggle.js:15`; `keys-actions.js:91` |
| 15 | Bottom panel | ok | `public/ui/jobs.js:50`; `keys-actions.js:83` |
| 16 | Focus input | ok | `public/ui/keys-actions.js:18,119` |
| 17 | Move to background | ok | `public/ui/tabs-render.js:55`; `tabs.js:53` |
| 18 | Toggle review | ok | `public/ui/transcript-diff.js:92`; `keys-actions.js:87`; `menu-nav.js:84` |
| 19 | Add selection to context | ok | `public/ui/transcript-selection.js:22,58`; `transcript.js:36` |
| 20 | Previous/next message | ok | `public/ui/transcript-scroll.js:61`; `keys-actions.js:135` |
| 21 | Toggle MCPs | ok | `public/ui/palette-actions.js:42`; `palette.js:39`; `commands.js:137` |
| 22 | Auto-accept permissions | ok | `public/ui/permissions-pane.js:10,18`; `approval.js:34` |
| 23 | Export logs | ok | `public/ui/debug-bar.js:141,171,174,192` |
| 24 | Reload configuration | ok | `public/ui/palette-actions.js:44`; `palette-effect.js:8`; `menu-nav.js:91` |
| 25 | New session | ok | `public/ui/commands.js:37`; `project-picker.js:63` |
| 26 | Undo and redo | ok | `public/ui/command-slash.js:37`; `src/menu-tree.ts:105` |
| 27 | Compact session | ok | `public/ui/command-slash.js:37`; `palette-actions.js:31` |
| 28 | Fork from message | ok | `public/ui/transcript-actions.js:91,97,110` |
| 29 | Export session | ok | `public/ui/session-menu.js:93,97` |
| 30 | Import session | ok | `public/ui/command-slash.js:16` |
| 31 | Rename and delete session | ok | `public/ui/sidebar.js:148,155`; `session-rename.js:4` |
| 32 | Copy IDs | ok | `public/ui/session-menu.js:100,112` |
| 33 | Session location | ok | `public/ui/session-menu.js:116,133` |
| 34 | Session reference | ok | `public/ui/composer-reference.js:5`; `palette-actions.js:35` |
| 35 | Permission dock | ok | `public/ui/approval.js:34,58,75` |
| 36 | Question dock | ok | `public/ui/question-dock.js:22,95,154`; `notify-ui.js:141` |
| 37 | Elicitation dock | unverifiable | out of scope, no server-initiated request loop: `docs/design/opencode-features.md:297-299` |
| 38 | Web search dialog | ok | `public/ui/web-search-field.js:4`; `settings.js:82,123` |
| 39 | Timeline search | ok | `public/ui/search.js:70,185`; `app.js:108-112` |
| 40 | Quote and comment | ok | `public/ui/transcript-actions.js:121`; `quote-comment.js:81` |
| 41 | Jump to latest | ok | `public/ui/transcript-scroll.js:14,48` |
| 42 | Turn diffs | ok | `public/ui/transcript.js:81-99`; `transcript-diff.js:92,113` |
| 43 | Background activity chips | ok | `public/ui/activity-chips.js:74,78`; `transcript.js:141` |
| 44 | Usage limit tray | ok | `public/ui/limit-tray.js:53`; `meter.js:24,30` |
| 45 | Quota dialogs | unverifiable | out of scope, no allowance data: `docs/design/opencode-features.md:300-303` |
| 46 | Prompt composer | **broken** | `public/ui/composer.js:78-96,142`; `header-facts.js:31`; frame `docs/design/preview/transcript-real.png` |
| 47 | Attachments | ok | `public/ui/composer.js:170-186`; `attach.js:48,72` |
| 48 | Slash commands | ok | `public/ui/command-list.js:9,45`; `command-support.js:4` |
| 49 | Mode toggle | ok | `public/ui/composer-mode.js:21,35,61`; `commands.js:117` |
| 50 | Queue and steer | ok | `public/ui/queue-strip.js:59,81`; `commands.js:72` |
| 51 | Todos pill | ok | `public/ui/todo-pill.js:55,113,134` |
| 52 | Model selection | ok | `public/ui/model-picker.js:22,127,170` |
| 53 | Model variant cycle | ok | `public/ui/model-variant.js:26,57`; `model-picker.js:41` |
| 54 | Agent cycle | ok | `public/ui/keymap-catalog.js:141`; `keys-actions.js:123`; `composer-mode.js:35` |
| 55 | Connect provider | ok | `public/ui/provider-pane.js:11,151`; `commands.js:113` |
| 56 | View usage | ok | `public/ui/meter.js:50,73`; `usage-dialog.js:61,110` |
| 57 | Voice call | unverifiable | blocked, no capture UI/grant: `docs/design/opencode-features.md:194` |
| 58 | New session draft | unverifiable | out of scope: `docs/design/opencode-features.md:195,283-285` |
| 59 | Project selector | ok | `public/ui/project-picker.js:104,96` |
| 60 | Location dialog | ok | `public/ui/project-picker.js:122,137` |
| 61 | Worktree branch selector | ok | `public/ui/session-branch.js:78,99,107` |
| 62 | Cycle location | ok | `public/ui/cycle.js:29`; `palette-actions.js:15` |
| 63 | Settings dialog | ok | `public/ui/settings.js:28`; `app.js:129-130`; `keys-actions.js:50` |
| 64 | Preferences and general | ok | `public/ui/settings.js:94,162-187` |
| 65 | Appearance | ok | `public/ui/settings-appearance.js:14,44`; `tabs-modes.js:71` |
| 66 | Notifications and sounds | ok | `public/ui/settings-notifications.js:23`; `notify-ui.js:53,69` |
| 67 | Keyboard shortcuts | ok | `public/ui/keybinds-pane.js:103,146,154` |
| 68 | Projects | ok | `public/ui/sidebar-groups.js:150`; `project-rename.js:5,29` |
| 69 | Worktrees | ok | `public/ui/settings-worktrees.js:22,84,135` |
| 70 | Providers and accounts | ok | `public/ui/provider-accounts.js:6,71,92` |
| 71 | Models settings | ok | `public/ui/settings-models.js:7,32` |
| 72 | Extensions | unverifiable | out of scope (no plugin host): `docs/design/opencode-features.md:209,286-287` |
| 73 | Servers | ok | `public/ui/mcp-pane.js:104,112,125`; `web-search-field.js:4` |
| 74 | Experimental | unverifiable | out of scope (no flag system): `docs/design/opencode-features.md:211,304` |
| 75 | Timeline detail | ok | `public/ui/settings-timeline.js:42`; `settings.js:39,171` |
| 76 | About | ok | `public/ui/about-pane.js:62,98,149` |
| 77 | Review pane | ok | `public/ui/review-pane.js:50,65,89,100`; `menu-nav.js:76` |
| 78 | File tree pane | ok | `public/ui/file-tree.js:69,110,140`; `file-actions.js:175` |
| 79 | Browser pane | ok | `public/ui/browser-pane.js:17`; `menu-nav.js:71-72` |
| 80 | Terminal pane | ok | `public/ui/terminal.js:24,85,170`; `app.js:139` |
| 81 | Context pane | ok | `public/ui/context-pane.js:25,80,86`; `usage-dialog.js:8` |
| 82 | Session details | ok | `public/ui/session-details.js:65,186,198` |
| 83 | Sources pane | ok | `public/ui/sources.js:36,61`; `app.js:99-104` |
| 84 | Side question | ok | `public/ui/command-slash.js:30-35`; `command-support.js:4` |
| 85 | Goal | ok | `public/ui/goal-line.js:52,118,127`; `composer-addons.js:8` |
| 86 | Debug bar | ok | `public/ui/debug-bar.js:70,141,171`; `keys-actions.js:103` |
| 87 | Office preview | ok | `public/ui/file-preview.js:34,55,77` |
| 88 | Updater | unverifiable | blocked, no signed feed/key: `docs/design/opencode-features.md:225` |
| 89 | Pairing | unverifiable | blocked, no second-device transport: `docs/design/opencode-features.md:226` |
| 90 | SSH servers | unverifiable | blocked: `docs/design/opencode-features.md:227` |
| 91 | WSL servers | unverifiable | blocked: `docs/design/opencode-features.md:228` |
| 92 | App menu | ok | `src/menu-tree.ts:107-118`; `commands.js:25` |
| 93 | File menu | ok | `src/menu-tree.ts:121-127`; `menu-nav.js:98-103` |
| 94 | Edit menu | ok | `src/menu-tree.ts:97-105`; `menu-nav.js:85-88` |
| 95 | View menu | ok | `src/menu-tree.ts:135-155`; `menu-nav.js:82-97` |
| 96 | Go menu | ok | `src/menu-tree.ts:159-169`; `menu-nav.js:104-109` |
| 97 | Window menu | ok | `src/menu-tree.ts:180-187`; `state-tick.js:60,75` |
| 98 | Help menu | ok | `src/menu-tree.ts:189-196`; `command-support.js:35` |
| 99 | Zoom and fullscreen | ok | `public/ui/page-zoom.js:126`; `state-tick.js:75`; `keys.js:19` |
| 100 | First-launch onboarding | ok | `public/ui/onboarding.js:20,128,131` |
| 101 | Migration status | unverifiable | out of scope (one on-disk format): `docs/design/opencode-features.md:238` |
| 102 | Deep links | unverifiable | page route exists (`public/ui/deeplink.js:9,40`); OS delivery needs a built bundle |
| 103 | Notifications and toasts | ok | `public/ui/notify-ui.js:58,121,132`; `status.js:14` |
| 104 | Server connect and auth | unverifiable | out of scope (no second-device service): `docs/design/opencode-features.md:241,292-293` |
| 105 | Multi-window routing | ok | `public/ui/deeplink.js:40`; `app.js:185-194` |
| 106 | Locale and RTL | ok | `public/ui/settings-locale.js:5,14`; `theme.js:15`; `app.js:88` |
| E1 | Scheduled prompts | ok | `public/ui/schedule.js:35,28,78`; `app.js:121` |
| E2 | Loopback server | ok | `public/ui/server-field.js:3,10`; `settings.js:61,117`; `src/server/api.ts:27` |
| E3 | Server token file | ok | `src/server/token.ts:24,25`; `src/rpc/server-extra.ts:44` |
| E4 | Transcript content copy | ok | `public/ui/transcript-actions.js:117,138,170` |
| E5 | Settings section index | ok | `public/ui/settings-index.js:88`; `settings.js:99` |
| E6 | Prompt snippets | ok | `public/ui/snippets.js:36,112,136`; `composer-addons.js:11` |
| E7 | All-session search | ok | `public/ui/session-search.js:92,122`; `palette-actions.js:19` |
| E8 | Pinned sessions | ok | `public/ui/sidebar-pins.js:82,90`; `sidebar.js:38,171` |
| E9 | Keyboard cheat sheet | ok | `public/ui/shortcuts-dialog.js:72,149`; `keys-actions.js:54` |
| E10 | Seven-day digest | ok | `public/ui/digest-dialog.js:73,107`; `commands.js:143` |
| E11 | Archived sessions | ok | `public/ui/sidebar-archive.js:89,97`; `sidebar.js:39,115` |
| E12 | Workspace notes | ok | `public/ui/notes.js:66,128`; `session-menu.js:58` |
| E13 | Prompt history | ok | `public/ui/prompt-history.js:56`; `composer.js:146` |
| E14 | File quick-open | ok | `public/ui/file-quick-open.js:21,126`; `palette-actions.js:23` |

## Regressions, in user-impact order

1. **Composer is disabled for an open session that has no stored default model.** `header-facts.js:31-36`
   accepts only `settings.model` and rejects any `seed/` id; `composer.js:78-96,142` uses that as the
   sole send/attach/Escape gate. The seeded session in `docs/design/preview/transcript-real.png` shows
   `no model`, hint `No model selected — choose one in Settings.`, and the placeholder
   `Start a session to write...` while a transcript is on screen. The placeholder contradicts the
   session and the row's own contract. This is one row (46), but it blocks every prompt path.
   In-flight sibling brief `docs/briefs/wave93x-composer.md` targets the same defect.

No other row had concrete evidence of a removed control, an unwired action or an empty data source.
The composer finding is a behaviour regression, not a cosmetic one; the sibling todo/light waves
(`docs/briefs/wave93y-todo.md`, `wave93z-light.md`) are presentation work and are not counted here.

## Unverifiable and why

- Rows 37, 45, 57, 58, 72, 74, 88-91, 101, 104: out-of-scope or blocked by design. Their evidence
  is the inventory's own scope note plus the source that would have to exist; no surface was removed
  by the rebuild, so none is counted as a regression.
- Row 102: page-side routing exists, but OS link delivery only happens in a built bundle, which this
  read-only lane did not launch.
- Native-only outcome claims (browser surface bounds, office panel, updater feed, OS banners) are
  marked `ok` only for the control/wiring half; the native half is not provable without a run. The
  committed frames in `docs/design/preview/` were used only to corroborate the composer finding.

## Counts

- 106 reference rows: ok 92, broken 1, unverifiable 13.
- 14 perch extras: ok 14, broken 0, unverifiable 0.
- Total: 120 rows — ok 106, broken 1, unverifiable 13.
