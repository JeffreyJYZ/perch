# Wave 51 — the two frame defects in the new surfaces

**Load `crust` and `modern-web-guidance` first.** HEAD is the wave-50 tree.
Frames: `docs/design/preview/real-terminal.png`, `real-browser.png`. No app launches, no network.

| lane | owns | defect |
| --- | --- | --- |
| terminal | `public/ui/terminal.js`, `public/ui/terminal-core.js`, `terminal.css`, tests | ANSI dumped raw; dock crowds the composer |
| browser | `public/ui/browser-pane.js`, `browser-pane.css`, tests | open ran at 692x0 and was refused |

## terminal

The frame shows literal `☒[1m☒[36m…` — the shell writes SGR and erase sequences and the `<pre>` renders
them as text. Add a small parser in `terminal-core.js` (no dependency, no vendor file) that turns the pty
byte stream into readable text:

- handle `\r` as carriage return (return to column 0 and overwrite), `\b`, `\n`, and `\t`;
- consume and drop every CSI sequence (`ESC [ … final`), OSC (`ESC ] … BEL/ST`), and a lone `ESC`;
- keep SGR colour as an optional upgrade only if it costs no new module: a run may carry one class per
  colour index, but dropping colour is acceptable and the frame must read as plain text first.

The dock must not push the composer out of the window: cap it at `38vh`, make the output area the only
scroller, and keep the composer field fully visible at 900x640. The frame must show TERMINAL, readable
output, the input, and the whole composer below it.

Tests: `\r` overwrites from column 0; `ESC[36m` and `ESC[0m` are dropped; `ESC[K` clears to end of line;
a plain line is unchanged; the dock rule has `max-height: 38vh` and its own `overflow: auto`.

## browser

The frame shows `browser.open: bounds width and height must be greater than 0, got 692x0`: the pane
measured its host in the same task that inserted it, before layout. Fix the order, not the message:

- mount the host, then open on the next animation frame (or after a `ResizeObserver` reports a non-zero
  rect), and never call `browser.open` with a zero dimension — if it is still zero, wait one more frame;
- give the host a real default height (for example `min(420px, 52vh)`) so the first measurement is never
  zero, and keep the composer visible below it;
- a resize before open resolves must not queue a second open; after open, the debounced `setBounds` path
  stays as it is.

Tests: the first `browser.open` carries a non-zero width and height; a host that reports 0 once is opened
after the next frame with the measured rect; no second `open` follows from that resize; the existing
debounced `setBounds` test stays green.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network ·
never launch the app · `rg` not `grep` · report the parser rules, the open ordering, and the four exit
codes.
