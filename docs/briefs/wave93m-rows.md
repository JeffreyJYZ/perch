# Wave 93m — the rows that render empty, the colour that never arrives

Frame: `docs/design/preview/transcript-real.png` (seeded fixture `transcript`, no model call).

## Defects, in the frame

1. **Five blank rows.** Between the rg block and the final assistant turn there are five rounded outlined
   boxes with no content: they are transcript rows whose body never rendered. Your tests assert the row
   types exist in the DOM — the classes are there, the text is not. Find why the body is empty for those
   row types (thinking, error, diff, tool body, read body) and render the fixture's real content.
2. **No syntax colour.** The code/read block is plain text. The syntax spans and the `--p-syntax-*` ramp
   must actually run over the fixture's TypeScript and over command output.
3. **The diff never drew.** The fixture carries one hunk with 2 additions and 2 deletions; the frame shows
   no diff block at all. It must render with add/delete tints and gutter glyphs.

## Owns

`transcript.css`, `transcript-wave93*.css`, `transcript-syntax.js`, `transcript-skin*.js` and their tests.

## Not yours

Header stacking, composer overflow, window size (sibling lane). Panes, overlays, settings.

## Tests

These must fail on today's code and pass after:

- each row type renders non-empty text matching the fixture (assert text length and a known substring),
- the code block contains at least one `trs-syn-keyword` and one `trs-syn-string` span,
- the diff block renders one hunk, two `trs-diff-add`, two `trs-diff-del` and their glyphs,
- no row node is a bare empty container.

Then re-capture with `PERCH_SEED_SESSION=transcript` and confirm the boxes carry text in the PNG.

## Rules

Tokens only. Every file ≤ 200 lines. Four gates in the foreground with exit codes. Do not touch
`docs/design/`, do not edit `chrome*.css`, `index.html`, panes or overlay sheets.
