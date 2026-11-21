# Wave 67 — settings that breathe, and two blockers that stop anyone reaching it

**Load `crust` and `modern-web-guidance` first.** HEAD `fe60246`. Two lanes, disjoint files.
No app launches, no network.

Reference: `docs/design/ai-client-oss-reference.md` and its settings frame — a centred page, uppercase
section heads over hairlines, bordered rows with room, 13px body, 32px controls.

| lane | owns | job |
| --- | --- | --- |
| functional | `public/ui/settings.js`, `public/ui/provider-pane.js`, `public/ui/model-picker.js`, tests | key save; Escape |
| layout | `public/ui/settings-pane.css`, `public/ui/settings-rows.css`, tests | the settings surface |

## functional

- **Key save is blocked today by an ordering bug**: `settings.js` returns early with
  `Model: choose or type a model id` while `model.list` needs the very key that Save would store. Save must
  accept an empty model: omit `model` from the patch when empty and keep every other field. A model is still
  required to *send*, not to save provider settings.
- `provider-pane.js` gains a `Save key` button beside `Clear key`, calling the same `settings.save` path with
  `{ baseUrl, ...takeKey() }` so a person does not have to find the form's Save at the bottom. Empty key =
  no-op with one hint; a refusal is the pane's own line.
- **Escape in the model picker only works while the input has focus.** Move the Escape handling to the dialog
  container (or a document keydown scoped to the open picker), so Esc closes after arrowing to a row, and
  restore focus to the composer.
- Tests: saving with an empty model stores the key and leaves `model` absent; Save key posts the key patch
  once; Escape on a focused row closes the picker and returns focus; Escape does not close anything when the
  picker is closed.

## layout

- Settings becomes a full-window overlay, not a 340px drawer: `inset: 0`, the header sticky at the top, and
  a centred content column `max-width: 720px` with `padding: 24px 32px 64px`.
- Rhythm and type, scoped to `.settings`: sections `28px` apart with a hairline above, section heads 10px
  uppercase at `0.1em`, body and field text 13px, hints 12px, labels 10px. Inputs and selects `min-height:
  34px; padding: 6px 8px`; buttons `min-height: 30px; padding: 5px 12px`; bordered rows `padding: 12px`
  with `12px` gaps. No text below 10px anywhere in the panel.
- The provider key row, the catalogue chips and the timeline/appearance rows keep their structure and take
  the new control sizes; nothing may overflow the content column at 900px or 560px window widths.
- Tests: `.settings-root` is `inset: 0` (not a fixed 340 width); `.settings` has the 720 max-width and the
  24px padding; the control min-heights are present; no rule inside the settings stylesheets sets a font
  smaller than `10px * var(--scale)`.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network · no app
launch · `rg` not `grep` · report the save-without-model result, the Escape result, the new shell rules, and
the four exit codes.
