# Wave 93y — the done todo draws its line through two rows

Frame: `docs/design/preview/transcript-real.png`, inspector `TODO` list.

The completed item `Fold cache reads into the prompt total` wraps to two lines and the strikethrough runs across
the wrapped text like a struck-out block, with the line visibly colliding at the wrap. An open item wrapping to
two lines reads fine, so the defect is specific to the done state.

## Job

Draw completion so it reads at any length: keep one strikethrough per line (a per-line decoration, not one rule
across the box), or prefer a muted colour plus a check glyph over a line through wrapped prose. Pick one and
make it consistent with the checked-box affordance. Checked and unchecked rows keep the same left rhythm and
line height, and the checkbox stays aligned to the first line when text wraps.

## Tests

- A done two-line todo renders the strikethrough on each line box, not as a single centred rule (assert the
  wrapper has no line-through and the line containers do).
- Checked row keeps the same row height as an unchecked row of equal line count.
- First-line alignment: the checkbox's top offset equals the first line box's top offset.

## Rules

Tokens only. Do not edit the header, composer, transcript rows or palette. Every file ≤ 200 lines. Four gates in
the foreground with exit codes, then re-capture and confirm the todo list in the PNG.
