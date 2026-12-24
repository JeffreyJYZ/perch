# Wave 93e — transcript: turns, tool rows, diff, thinking, error

**Load `crust` first.** HEAD `0cf0955`. Target: `docs/design/mock/shell.png`. Tokens in
`public/ui/tokens.css` (prefix `--p-`), linked first.

## Owns

Inside the transcript column only: user turn, assistant turn, tool-call row (header line + collapsed body),
code/read block with real syntax colours, diff block (hunk header, add, delete, no-change), thinking row,
error/tool-result block, and the transcript's own empty and loading states.

## Not yours

Rail, header, composer, overlays, dialogs, right pane, settings, review, terminal. A sibling lane owns the
frame. **Do not edit `public/index.html`** — the frame lane adds its link there and yours would collide.

## How

- New styling in `public/ui/transcript.css` (+ `transcript-*.css` if it overflows). Register it from your own
  module by appending one `<link id="perch-transcript-css">` to `<head>` before the first row renders, with a
  test asserting it is inserted once and only once even after re-mount.
- Colours from `--p-` tokens, including the syntax ramp (`--p-syntax-*`). No literal hex.
- Mono for code, diffs, ids, metrics. Sans for assistant prose at the still's 13/20 with a readable measure.
- Rows dense: 28/32px. Block gaps 24/28. Radius 4. Hairlines only, no shadows.
- Diff rows must read at a glance: add/delete tinted with the semantic soft colours, gutter glyphs, hunk line
  in the function blue, and never full-saturation background.
- Every state drawn: collapsed, expanded, streaming (partial text + caret), failed, empty.

## Tests

DOM tests for each row type: markup classes, the syntax spans, diff glyph and tint classes, thinking row
pending vs done, error block carrying its exit code, streaming caret present while partial and gone when
final. One test asserts a single stylesheet link after two mounts.

## Rules

`rg`, never `grep`. No new dependencies. Every file ≤ 200 lines including tests — split by row type.
Four gates in the foreground with exit codes. Do not launch the app, do not touch `docs/design/`.

## Report

Files with line counts, quoted assertions, four exit codes, tokens added.
