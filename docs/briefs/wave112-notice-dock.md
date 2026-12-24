# Wave 112 — the blocking notice belongs above the composer

Frame: `docs/design/preview/transcript-dark-real.png` and `home-dark-real.png`.

A refusal ("No provider key") currently renders as a band inside the transcript flow — under the last assistant
row on the transcript surface, and inline under step 02 on home. On the transcript that means the thing stopping
you from sending sits at the bottom of a scrolled conversation, where it moves out of view exactly when you scroll
back to read.

## Job

On the **transcript** surface only: dock the blocking notice directly above the composer, outside the scroll
region, full transcript measure, one line at wide widths — title, muted reason, one text action. It must never
scroll away, never overlap the composer, and disappear the moment the condition clears.

Home keeps its inline copy under step 02 — that placement is correct there and must not change.

## Tests

- The notice is not a descendant of the transcript scroll container; it is a sibling above the composer.
- Its rect does not intersect the transcript's or the composer's rects.
- Scrolling the transcript to both extremes leaves the notice's rect unchanged.
- When the refusal is cleared, the node is removed (not just hidden with `display: none` left in the DOM count).
- Home still renders its notice inside step 02.

## Rules

Tokens only. Transcript + notice sheets only. Every file ≤ 200 lines. No captures. Four gates in the foreground.
