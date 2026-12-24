# Settings defect inventory — wave 103

Captured from `docs/design/preview/settings-dark-real.png` and read back into the
mounted DOM. Every item names the source line that produces it. Inventory first;
the fixes live in a new settings wave sheet only.

## Flat structures: controls with no wrapper or group inset

- `public/ui/provider-pane.js:154` — ten siblings appended straight into `.provider-pane`:
  accounts, presets, label, input, hint, check row, label, input, Clear, Save, key state.
  No group boxes, no inset, so every block touches the next.
- `public/ui/provider-accounts.js:102` — `label, select, add, remove, form` on one flat line;
  the select and Add/Remove read as one crowded control cluster.
- `public/ui/provider-pane.js:25` + `provider-pane.js:44` — five preset chips share one row
  with no wrapper padding; the chips sit flush with the select above.
- `public/ui/provider-pane.js:16`, `provider-pane.js:48`, `provider-pane.js:51` — Base URL label,
  input, hint and Check button are four flat siblings, not one field group.
- `public/ui/provider-pane.js:68` — API key label, input, Clear/Save and hint are four flat
  siblings; the destructive and primary buttons sit directly under the input.
- `public/ui/settings.js:94` — every section is appended flat to the form; separation comes
  only from a full-bleed border, not from a group inset.
- `public/ui/settings.js:46` — motion block appended inside Appearance, a group inside a group
  with no extra inset.
- `public/ui/settings.js:59` and `settings.js:65` — Theme and Font size are naked `.field`
  wrappers between real sections: no section head, no group box.
- `public/ui/settings.js:85` — Save settings is a bare button at the end of the form.

## Two components stacked on one line

- `public/ui/settings-models.js:33` — model row holds `label, Choose…, select, input`; the
  select and input are toggled at `settings-models.js:100-101`, so two different controls
  occupy the same slot and the row reads as stacked components.
- `public/ui/settings-locale.js:21` — `label.append(select)` puts the visible label text and
  the select inline inside one label element.
- `public/ui/settings-timeline.js:75` — same label-wraps-select pattern in every timeline row.
- `public/ui/settings-notifications.js:56` — `label, checkbox, help` on a single row with no
  vertical separation between the name and its explanation.
- `public/ui/keybinds-pane.js:45` — `label, input, Record, Unbind` — four controls in one row.
- `public/ui/mcp-pane.js:81` — `name, transport, target label, target, Add` — five controls in
  the add row, appended at `mcp-pane.js:83` without an inset.

## Elements that render nothing or a placeholder

- `public/ui/settings-models.js:44` — empty `.model-enabled-list` draws a bordered box.
- `public/ui/settings-worktrees.js:30` and `settings-worktrees.js:41` — empty list plus a
  control note that starts blank.
- `public/ui/mcp-pane.js:59` / `mcp-pane.js:141` — note plus empty list; the note only gets
  copy at `mcp-pane.js:142` when the list is empty.
- `public/ui/settings-skills.js:36` / `settings-skills.js:39` — list holds a note that stays
  empty once skills exist.
- `public/ui/about-pane.js:80` / `about-pane.js:115` — `—` values before load and an about
  line that starts empty.
- `public/ui/connect-pane.js:21`, `connect-pane.js:30`, `connect-pane.js:80` — `Off`, `—` and
  an empty line; token row hidden at `connect-pane.js:43-60`.

## Rhythm and height conflicts

- `public/ui/settings-pane.css:58` — label gap 8px; `settings-pane.css:77` — field gap 10px.
  Two different vertical rhythms in one pane.
- `public/ui/settings-pane.css:48` — section gap 28px with a full-bleed hairline at
  `settings-pane.css:50`; the next section head touches its first control.
- `public/ui/settings-pane.css:42` — 24px/32px/64px column padding; nested groups at
  `settings-pane.css:46-50` inherit no inset, so controls can start flush with the border.
- Control heights disagree across sheets: `settings-pane.css:71` (30px buttons),
  `settings-pane.css:90` and `settings-pane.css:103` (34px inputs/selects),
  `settings-rows.css:19` (30px chips), `settings-rows.css:67` (34px model rows),
  `settings-rows.css:121` (36px MCP rows), `settings-rows.css:153` (30px picks),
  `settings-index.css:54` (30px nav links) against `settings-wave93.css:23` (36px rows).
- `public/ui/settings-rows.css:13` and `settings-rows.css:39` — 8px gaps inside groups vs
  the 10px `.field` gap above; no one field recipe.
- `public/ui/settings-pane.css:126` — submit has a 16px top margin but no group wrapper.
