# Wave 93b — the target look, as a still we can point at

**Load `ui-ux-pro-max` first.** HEAD `b50583d`. One lane, additive only: everything you write lives under
`docs/design/mock/`. Touch no app source, no config, no existing frame.

## Direction (fixed, do not redesign)

Opencode's language, at higher density:

- Near-black canvas, one step lighter for panels, hairlines only, no shadows, no gradients, no glass.
- **Monospace is welcome and wanted** — chrome, labels, metadata, titles may all be mono. Long prose in the
  transcript may fall back to the UI sans so paragraphs stay readable.
- **The palette is NOT monochrome.** A grey-only screen is the failure: the canvas stays near-black, but there
  is a real accent hue on interactive and selected states, semantic colours for success/warning/danger, and
  proper syntax colours in code and diffs. Let surfaces carry a faint hue tint rather than dead neutral grey.
- Strict 4px grid, dense rows (28-32px), generous vertical rhythm between blocks, never between rows.
- One restrained accent, used for focus, selection and the single primary action. Nothing else is colored.
- Uppercase micro-labels with wide tracking for section heads. Numbers right-aligned, tabular.
- Every state designed: empty, loading, error, disabled, focus, selected.
- No purple-on-black AI slop, no neon everything: one accent hue carrying interaction, semantic colours only
  where a state needs them, syntax colours only inside code.

## Deliverable

`docs/design/mock/shell.html` — a single self-contained file (inline `<style>`, no network, no webfont
files; reach type through the CSS generics `ui-sans-serif` / `ui-monospace`), 1440x900, showing the whole
app frame at once:

```
menu-bar strip (app name, session title, status chips)
left rail     projects + sessions, one selected, one archived, search field
main          transcript: user turn, assistant turn with a tool call row and a diff snippet,
              a thinking row, one error state
composer      multi-line input, model chip, send, attach, queue hint
right pane    context/cost meter, branch, todo list
```

Then capture it: `agent-browser` headless, private session id for this task, viewport 1440x900,
device scale 2, save `docs/design/mock/shell.png`. Use `session id --scope worktree --prefix uimock`.
Never `close --all`. Close only your own session when the PNG exists.

## Report

The type scale, spacing scale and color ramp you settled on as concrete values, plus both paths and the
PNG's pixel size.
