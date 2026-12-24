# Wave 44 — activity chips, keybind record/reset, and an MCP dialog

**Load `crust` and `modern-web-guidance` first.** HEAD `e9d1790`. Three lanes, disjoint files. No app launches.

| lane | owns | partial row |
| --- | --- | --- |
| chips | new `public/ui/activity-chips.js`/`.css`, `public/ui/composer.js`, tests | Background activity chips |
| keys | `public/ui/keybinds-pane.js`, `public/ui/keymap-catalog.js`, `src/store/settings.ts`, tests | Keyboard shortcuts |
| mcp | new `public/ui/mcp-dialog.js`/`.css`, `public/ui/palette.js`, `public/ui/commands.js`, tests | Toggle MCPs |

## chips

- A row of chips above the composer, left of the hint: `1 job`, `2 scheduled` (11px, ghost, hairline),
  derived from the existing `jobs` and `schedule` commands on the panels' refresh tick — no new backend.
- Clicking a chip toggles the bottom dock (the same `toggleBottomPanel` action the chord uses), so the
  chip is a second entry to one surface. Hidden when both counts are zero; clicking never starts a turn.
- Tests: one running job draws `1 job`; two schedules draw `2 scheduled`; a click calls the dock toggle
  once; zero draws no chips.

## keys

- Each keybind row gains `Record` (press a chord to capture it, Esc cancels), `Unbind` and the pane a
  `Reset all` control. A recorded chord goes through the same grammar and conflict refusal; `Unbind`
  writes an explicit `null` for that action so it answers nothing; `Reset all` clears the saved table.
- Recording shows the captured chord before it is applied and refuses a conflict with both action names.
- Tests: recording `mod+y` saves it and the old chord stops answering; Esc during record changes nothing;
  unbinding leaves the action answerless; Reset all restores every default.

## mcp

- A palette row `MCP servers` opens a native dialog listing every server with its transport, a toggle,
  and Remove (second press) — the same operations `mcp-pane.js` performs in settings, through the same
  `settings.save` path. The dialog is a second entry, not a second implementation.
- Escape closes; focus returns to the palette. A save refusal draws verbatim inside the dialog.
- Tests: the palette row opens it; toggling calls `settings.save` with the server list carrying the change;
  Remove needs two presses; a refusal is drawn in the dialog.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the chip text, the keybind controls, the dialog rows, and the four codes.
