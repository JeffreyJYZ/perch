# Wave 105 — measure every millimetre instead of judging it

Premium means consistent, and consistency is measurable. Build the instrument that proves it.

## Job

1. **Dump seam** — dev-only `PERCH_GEOMETRY=1`: after mount, walk the visible DOM and log one JSON line per element
   with tag, id, classes, `getBoundingClientRect`, computed `font-size/line-height/color/background-color/
   padding/margin/gap/border-radius/overflow`, and `scrollWidth/scrollHeight/clientWidth/clientHeight`. Bundle-refused
   like the other seams. One line `geometry dump <n> elements`.

2. **Audit script** — `scripts/geometry-audit.ts` boots the app per surface (offscreen, `activation: "none"`, crust
   `window.capture`, no focus change, process baseline gate as the capture script does), reads the dump, and
   reports violations:

   - **Grid** — every padding/margin/gap/inset is a multiple of 4; every left/right edge of a text block lands on
     the content column's grid.
   - **Alignment** — sibling controls in a row share a centre line; labels and their controls share a baseline or a
     declared alignment; checkbox and first line box align.
   - **Spacing rhythm** — gaps within a group are equal; group gaps come from the space token set; no two adjacent
     blocks with different unexplained gaps.
   - **Overflow** — no element with `scrollWidth > clientWidth + 1` unless it declares ellipsis or scroll; no
     element with `scrollHeight > clientHeight + 1` unless it scrolls.
   - **Hit targets** — every interactive element ≥ 28x28.
   - **Clipping** — no element extends past its parent's content box by more than 0 and no fixed-height container
     clips a taller child.
   - **Type** — no font-size outside the ladder; no line-height below 1.3 on prose; no more than 4 distinct sizes
     visible in one surface.
   - **Contrast** — every text node's colour against its nearest opaque ancestor background ≥ 4.5:1 (≥3:1 for
     ≥18.66px bold or ≥24px).

3. **Report** — `docs/design/geometry-report.md`, one table per surface, violations as
   `surface · element · rule · measured · expected`, and a count. Exit non-zero when any violation exists.

4. **Baseline** — run it once on the current commit and commit the report as the starting score, so every later
   lane can show the count falling.

## Rules

New script and seam only; do not restyle anything this wave. Every file ≤ 200 lines. Four gates in the foreground
with exit codes. Captures offscreen with the process baseline gate.
