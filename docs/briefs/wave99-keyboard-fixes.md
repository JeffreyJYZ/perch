# Wave 99 — the five keyboard failures

Source: `scripts/keyboard-walkthrough.ts` at HEAD — 40/45 pass, and every failure below is measured, not inferred.

```
model-picker:focus-return    opener #composer-model, focus landed on #prompt — close hardcodes composer
settings:focus-enters        focus stayed on #prompt; the overlay never took it
settings:focus-trapped       three Tabs later focus was still #prompt, outside #settings
settings:escape-closes       Escape left #settings visible
palette:end-selects-last     End left the selection on palette-row-0
```

## Owners

- palette / model picker: `palette*`, `model-picker*` — focus must return to the control that opened the picker
  (`#composer-model`), and End must select the last row while Home selects the first.
- settings: opening by keyboard moves focus into the panel, Tab cycles inside it, Escape closes it and returns
  focus to the opener.
- hint announcement: an empty-draft disabled Send must also carry `aria-describedby` pointing at its hint, not
  only the no-session/no-model path.

## Rules

Each failure gets a test that fails today, driven through crust's `testing.key` where a page is needed — real key
events, no cursor. Do not edit `scripts/capture-surfaces*`, the theme seam or the light tokens. Every file ≤ 200
lines. Four gates in the foreground with exit codes.

Walkthrough exit must be 0 or list only genuinely unfixed rows.
