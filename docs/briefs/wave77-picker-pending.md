# Wave 77 — the model picker never shows a blank pane

**Load `crust` and `modern-web-guidance` first.** HEAD `89e69da` plus in-flight lanes. One lane. No app
launch, no network. 200-line cap per file, tests included.

Frame: `docs/design/preview/model-picker-real.png` (captured at 4 s). The filter and REASONING row render, then
the list area is empty while `model.list` is still in flight. A later frame at 9 s shows the list. So the picker
has no pending state, and an empty or failed list is indistinguishable from a slow one.

## Job

- Add a visible pending row while the list is unresolved: 12px mono muted, `Loading models…`, occupying the
  first list row without shifting the filter or REASONING row.
- On a resolved empty list: `No models — check the provider key or base URL.` at 12px muted, still one row.
- On failure: the refusal sentence (the existing `failure()` text), one row, and a `Retry` text button that
  re-runs the same list call. No fabricated model rows.
- Pending/empty/error rows are not selectable, are skipped by Arrow keys, and do not change the remembered
  selection or favorites.
- The REASONING row stays visible and usable in all three states.

## Ownership

Own `public/ui/model-picker.js`, its CSS and tests. Do not edit composer, settings-index, home, transcript,
session-boot or `src/agent`.

## Tests

Pending first, then resolved list (pending row gone); empty list shows the empty sentence and no selectable
rows; failure shows the refusal text and Retry re-invokes `model.list`; Arrow keys skip the status row.

`rg`, never `grep` · no new dependencies · every file ≤ 200 lines · four gates in the foreground with exit codes ·
report files, quoted assertions, exit codes.
