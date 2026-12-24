# Wave 93z — light theme, which nobody has looked at

**Load `crust` first.** HEAD `8e9525e` plus in-flight sibling work. The palette was designed dark-first; the app
ships a theme toggle and every surface is supposed to work in both.

## Job

1. Add a dev-only `PERCH_THEME=light|dark` seam so a capture can force a theme, bundle-refused like
   `PERCH_PICK_DIR`, defaulting to the stored preference.
2. Extend `scripts/capture-surfaces.ts` with a `theme` column: every surface is shot in both themes
   (`transcript`, `settings`, `palette`, `model picker`, `review`, `terminal`, `home`, `shortcuts`).
3. Working from those frames, fix the light theme: no dark hex leaking through, no text below AA contrast against
   its own surface, hairlines visible but not black, syntax ramp legible, accent readable on white, and states
   (selected, danger, warning, success) still distinct.
4. Collision rule: if a surface sheet is being edited by a sibling right now, fix the theme in the token layer
   only and list the surface in your report for a follow-up.

## Tests

- Theme seam: parses `light`/`dark`, refuses anything else and refuses in a bundle; applied before first paint.
- Token test: every semantic alias has a light value, and no light value equals its dark counterpart by accident
  (assert the pairs differ).
- Contrast test: for each semantic pair (fg on canvas, fg on panel, muted on panel, accent on canvas,
  on-accent on accent) compute WCAG ratio and assert AA for body sizes.

## Rules

Tokens first; no literal hex in surface sheets. Every file ≤ 200 lines. Four gates in the foreground with exit
codes. Captures must use the offscreen path — `activation: "none"`, no OS screenshot, no focus change.

## Report

The seam, the contrast table per pair, the frames per surface, and the list of surfaces left for a follow-up.
