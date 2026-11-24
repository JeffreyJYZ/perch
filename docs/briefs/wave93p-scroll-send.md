# Wave 93p — first look at the top, and a Send that fits

Frame: `docs/design/preview/transcript-real.png` (1440x808 content, seeded fixture).

1. **The transcript opens mid-block.** The frame starts inside a code block, cut at the top edge, so the
   user's first read has no beginning. A session should open scrolled to its first row; bottom-pinning may only
   hold while new content arrives and the view was already pinned to the end.
2. **`Send` is clipped.** At the composer's bottom-right a blue sliver is all that shows — the button is taller
   than the row that hosts it and the container clips it. It must sit fully inside the meta row at every
   supported width.

## Owns

Transcript initial scroll and pinning logic; composer meta row layout and the Send control.

## Not yours

Header/tabs/inspector, fixture content.

## Tests

- Opening a session scrolls to the first row; a `transcript-bottom` action still reaches the last row.
- With the view pinned to the end, appended content keeps it pinned; scrolled away, appended content does not
  move it.
- The Send control's declared height fits its row (assert the row's min-height covers the button's height
  token).

Re-capture both frames and confirm the first row is visible in the unscrolled shot and `Send` is whole.
