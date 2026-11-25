# Wave 115 — the first 300 ms

Nobody has looked at what the window shows between launch and `ui.state` dispatch. Every frame we judge is
taken after the UI is ready, so a blank flash, an unstyled shell or a wrong-coloured background would be
invisible to all of it — and it is the first thing a user sees every launch.

## Job

1. Measure it: boot the app offscreen and capture at ~120 ms, ~250 ms and ~500 ms after `app.ready`, in both
   themes. Report what is on screen at each: blank, background only, partial chrome, or the whole thing.
2. If the first paint is blank or shows the default WebView white against a dark theme, add a minimal boot shell
   in `index.html`: correct canvas colour from the theme boot script (already blocking, so the attribute is set
   before paint), the rail width and a single muted line where the transcript will be, sized so nothing reflows
   when the real UI mounts.
3. No spinner theatre and no skeleton rectangles on text that has not loaded — one line of muted copy on the
   correct canvas is enough, and it must be removed, not faded, when the app is ready.
4. Confirm no layout shift: the rail and composer must occupy their final positions in the boot frame.

## Tests

- A test asserts the boot frame's background equals the theme canvas for both themes (read the blocking script's
  attribute and the CSS that consumes it).
- A test asserts the boot shell exists in `index.html`, is inside the app root, and is removed once the UI
  mounts (assert absence after mount, not `display: none`).
- A test asserts the rail and composer widths in the boot shell equal the tokens used after mount.

## Rules

No new dependency. Every file ≤ 200 lines. Offscreen only, `activation: "none"`, no OS screenshot, process chain
counted before and after. Four gates in the foreground with exit codes.
