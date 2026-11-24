# Wave 93l — header stacking, overflow, window default

Frame: `docs/design/preview/transcript-real.png` (rebuilt UI, seeded session, no model call).

## Defects, in the frame

1. **Two header rows collide.** The `SESSIONS FILES SOURCES` strip sits on top of the session action row
   (`Export MD · Export JSON · Details · Move · branch · Copy ID · IDLE`), and the transcript heading
   `Transcript row to…` is clipped behind both. One row must own the top; the other must not paint over it.
2. **Horizontal overflow.** `Send` is cut off at the right edge and the tab strip runs past the viewport. At
   the minimum window width nothing may overflow: the composer meta row wraps or truncates by rule, never by
   falling off screen.
3. **Window default is too small.** The dev window came up around 896x630 logical. Default to 1440x900 and
   set a minimum width that the layout actually supports.

## Owns

Header/tab strip stacking, session action row, composer meta row overflow, window default and minimum size
(`main.ts` window options and the desktop capability config), and the CSS that positions them
(`chrome*.css`, `chrome-tokens.css`, plus a new sheet if needed).

## Not yours

Transcript rows, syntax, diff (sibling lane). Right pane, overlays, settings.

## Tests

- A test asserts one header owner: the tab strip and the session action row do not both claim the same
  sticky/top offset.
- A test asserts the composer meta row declares wrapping (or a tokens-only truncation rule) so no child can
  overflow the viewport at the minimum width.
- A test asserts the window default and minimum size constants.
- Re-run the seeded capture with `PERCH_SEED_SESSION=transcript` and confirm no clipped `Send` in the PNG.

## Rules

Tokens only, no literal hex. Every file ≤ 200 lines. Four gates in the foreground with exit codes. Do not
touch `docs/design/`, do not edit transcript or pane sheets.
