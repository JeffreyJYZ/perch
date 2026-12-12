# Copy audit: repeated strings

Read-only pass over shipped strings in `public/ui/**/*.js` and `src/**/*.ts` (tests and harnesses excluded), plus the settings markup in `public/index.html` and the section modules. Every pair was checked in source order; no captures or edits. Locations are `path:line`.

One table, duplicates first, then pairs that are deliberate. Verdict `duplicate` means the second string adds no information the first has not already given.

| Location | Duplicate pair | Verdict |
|---|---|---|
| `public/ui/mcp-dialog.js:32` + `public/ui/mcp-pane.js:69` | Dialog title "MCP servers", then the pane's own head "MCP servers" in the body | duplicate |
| `public/ui/provider-pane.js:122` + `public/ui/settings-key-guard.js:5,49` | "API key saved." under the key field, plus "API key saved. Choose a model." in the pane note, from one save | duplicate |
| `public/ui/server-field.js:17,27` | Label "Accept local requests", hint "Accept local HTTP requests from the next launch onward." | duplicate |
| `public/ui/provider-pane.js:179,181` | Placeholder "API key stored", status "API key stored. The value is never shown; paste a new one to replace it." | duplicate |
| `public/ui/terminal-dock-dom.js:37,53` | Empty line "Run a command to see it here." and input placeholder "run a command…" | duplicate |
| `public/ui/connect-pane.js:165` + `public/ui/server-field.js:27` | Toggle note "Applies on the next launch." and hint "from the next launch onward." | duplicate |
| `public/ui/project-picker.js:34,47` | Empty line "Choose a project to add one." and button "Choose a project…" | duplicate |
| `public/ui/keybinds-pane.js:20,25-30` | Card head "Keyboard shortcuts" and row label "Shortcuts" (`actionLabel("shortcuts")`) | duplicate |
| `public/ui/settings-worktrees.js:32` + `public/ui/worktree-filter.js:32` | Head "Worktrees" and field label "Filter worktrees" | duplicate |
| `public/ui/home-rows.js:109,132` | Search placeholder "Search recent sessions" and section label "Recent sessions" | duplicate |
| `src/agent/loop/compact.ts:155-156` | Note "summary: no conversation to compact yet" and reply "no conversation to compact yet" | duplicate |
| `public/ui/model-picker-status.js:17-22` + `src/rpc/wire.ts:19` | Notice title "No API key" and visible reason "provider key is not set" | duplicate |
| `public/ui/model-picker-status.js:19-22` + `src/rpc/wire.ts:9` | Notice title "No provider URL" and visible reason "provider base URL is not set" | duplicate |
| `public/ui/settings-notifications.js:9,14,19` | All three hints end with the same clause, "even in the foreground." | duplicate |
| `public/ui/settings-models.js:6,46` | Head "Enabled models" and empty "No models are enabled…" | deliberate |
| `public/ui/settings-worktrees.js:10,32` | Head "Worktrees" and empty "No worktrees yet…" | deliberate |
| `public/ui/notes.js:83,89` | Dialog title "Notes" and placeholder "Write a note for this session…" | deliberate |
| `public/ui/shortcuts-dialog.js:83,91` | Title "Keyboard shortcuts" and placeholder "Filter shortcuts" | deliberate |
| `public/ui/palette.js:47,53` | Title "Commands" and placeholder "Filter commands and sessions" | deliberate |
| `public/ui/settings-shell.js:16,22` | Label "Tool shell" and hint "Shell for the agent's bash tool…" | deliberate |
| `public/ui/home-empty.js:9` + `public/ui/projects-view.js:136` | Same "No projects yet…" empty line on two surfaces | deliberate |
| `public/ui/settings-skills.js:32,36` | Head "Extensions" and count label "Skills" | deliberate |
| `src/menu-tree.ts:85,167` | "About perch" in App and in Help | deliberate |
| `public/ui/approval.js:21` + `public/ui/question-dock.js:37` | "Needs you" head on the approval card and the question dock | deliberate |
| `public/ui/status.js:29,32` | Visible chip "No model selected" and the same string as its title tooltip | deliberate |

Excluded by rule: `aria-label` copies of visible labels (for example `settings-locale.js:11/14`, `settings-models.js:19/22`, `search.js:74/75`), and every settings index nav entry that names its own section head.

**Duplicate count: 14 pairs.**
