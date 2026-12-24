# Wave 14 — two surfaces opencode has and perch does not

**Load `crust` and `modern-web-guidance` first.** Read `docs/design/opencode-reference.md` for the
visual contract; both surfaces use the same tokens (no new palette).

One lane, four new files plus the three mount lines it must also add. It runs after the look wave is
committed, so `public/ui/app.js`, `public/index.html` and `public/ui/panels.css` are free.

| surface | new files | mount |
| --- | --- | --- |
| command palette | `public/ui/palette.js`, `public/ui/palette.css`, `public/ui/palette.test.js` | `#palette-host` in `index.html`, `mountPalette(...)` in `app.js` |
| model picker | `public/ui/model-picker.js`, `public/ui/model-picker.css`, `public/ui/model-picker.test.js` | `#model-host`, `mountModelPicker(...)` |

## palette — one keystroke to any action

- ⌘K / Ctrl+K opens an overlay: a filter input, a list, 10px uppercase section labels, 30px rows, the
  active row on `--bg-active`. Esc closes and returns focus to the composer. Arrow keys move, Enter runs,
  Tab does not leave the list (focus stays inside while open).
- Sources, in this order: **Actions** (New session, Settings, Search, Compact, Undo, Diff, Toggle theme,
  Model) then **Sessions** (title + worktree, running marker). Filtering is a literal case-insensitive
  substring over the row label.
- An action calls the same command the button does — `session.new`, `settings` overlay, `compact`,
  `undo`, `diff`, `theme` — never a copy of the logic. A backend refusal is drawn by the existing note
  path, verbatim.
- Accessible: `role="dialog"` `aria-modal="true"`, input `role="combobox"` `aria-expanded="true"`
  `aria-controls`, list `role="listbox"`, rows `role="option"` with `aria-selected`. Focus moves to the
  input on open and back to the composer on close.
- The keybind `palette` already exists in `keymap.js` (default ⌘K): wire it through the existing
  `keys.js` resolution, do not add a second listener.
- Tests: ⌘K opens with focus in the input; typing filters to one row; Enter runs it and the overlay
  closes; Esc closes without running; a refusal is drawn verbatim; the palette does not open when the
  composer holds text and the chord is pressed with modifiers other than the bound chord.

## model picker — pick from what the provider actually lists

- `Model…` in the palette and a `model` control in the settings pane both open it. It calls
  `model.list` (the backend's own list, never a hardcoded one), shows `provider/model` ids in mono,
  filters literally, marks the current model, and on Enter saves through `settings.save { model }`.
- No key configured: the backend's refusal sentence is drawn in the dialog verbatim — never "no models".
- Empty list: one line, `The provider lists no models for this key.`
- Tests: the list comes from the command's answer; selecting one calls `settings.save` once with that
  id; a refused call shows the backend sentence; Esc closes without saving.

## Rules

200-line cap including tests (the cap is why both surfaces are plain DOM, not a framework) · four gates
in the foreground with exit codes · no network in tests · never launch the app, never move the cursor ·
`rg` not `grep` · report: files, the two mounts, the keybind path, and the four exit codes.
