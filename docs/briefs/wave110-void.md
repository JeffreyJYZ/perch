# Wave 110 — the transcript opens inside a void

Frame: `docs/design/preview/transcript-dark-real.png` (2880×1618) at `e6a98f2`.

The transcript column is empty from the top bar down to y≈450, then shows the session heading `Transcript row tour`,
then the first turn. Roughly 340 CSS px of dead black sits above the content, and the same amount of slack sits
below the last row. A scroll container must start at its first child, not centre it.

Also visible: the session title appears twice (meta row shows project + path, then a large heading inside the
scroll area) — keep exactly one, in the header, and drop the in-scroll copy unless it is the sticky divider.

## Job

1. Find what centres the scroll content (an `align-content: center` / `justify-content: center` / flex-grow chain,
   most likely inherited from the home-setup centring rule) and scope it to the welcome surface only.
2. The first row must sit at the top of the scroll box minus the pane padding; assert `firstRow.rect.top` equals
   `scrollBox.rect.top + paddingTop` within 1px, in both themes.
3. Remove the duplicated title; the header owns the session name.
4. Both directions must stay: scrolling still works, bottom-pinning still holds while streaming, and the
   `transcript-bottom` seam still reaches the tail (its frame must keep scrollTop > 0).

## Rules

Transcript sheets and modules only. No captures — the coordinator shoots. Every file ≤ 200 lines. Gates in the
foreground with exit codes.
