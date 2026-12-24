# Wave 60 — page zoom, provider limit tray, server pairing link

**Load `crust` and `modern-web-guidance` first.** HEAD `2b18a40`. Three lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | row |
| --- | --- | --- |
| zoom | new `public/ui/page-zoom.js`, `public/ui/commands.js` (zoom cases only), `public/ui/keys.js`/`keymap-catalog.js` (one action), `public/ui/app.js` (mount), `public/style.css` (`zoom` rule), tests | Zoom and fullscreen |
| limits | `src/agent/provider.ts`, `src/agent/provider/limit.ts` (new), `src/agent/loop.ts` (one event), `src/protocol/commands.ts` (event doc), `public/ui/meter.js`, new `public/ui/limit-tray.js`/`.css`, tests | Usage limit tray |
| pairing | `public/ui/connect-pane.js`, `connect-pane.css`, new `public/ui/pairing-link.js`, tests | Server connect and auth |

## zoom

- Page zoom is real zoom, not font size: `page-zoom.js` keeps a percentage (50–200, steps 10) and sets
  `document.documentElement.style.zoom`, so layout scales. `Cmd+=`, `Cmd+-`, `Cmd+0` and Ctrl/Cmd+wheel
  (with `passive: false` and `preventDefault`) route here; `Cmd+0` answers 100%.
- The View menu's zoom rows keep their names and now call the page zoom, and Settings → Appearance gets a
  read-only `Page zoom N%` line with Reset. Font size stays its own setting and is not changed by zoom.
- Tests: 100 → Cmd+= → 110 → Cmd+0 → 100; wheel up with ctrlKey increases by one step and calls
  preventDefault; clamping at 50 and 200; menu File? no — `view.zoomIn` case calls the same function.

## limits

- The provider's response headers are read for `x-ratelimit-remaining-requests`,
  `x-ratelimit-limit-requests`, `x-ratelimit-remaining-tokens`, `x-ratelimit-limit-tokens` (any casing).
  When at least one pair exists, one `limit` event is emitted per response with the parsed numbers and a
  `source: "headers"` marker; absent headers emit nothing at all.
- The meter draws a `LIMITS` tray only when such an event exists: `requests 120/200 · tokens 40.2K/1M`, and
  a one-line warning `Low requests: 12 left` when remaining is at or below 10% of the limit. It is never a
  bar, and a missing header is never rendered as zero.
- Tests: a 200 with both pairs emits one event with the exact numbers; a 200 with no headers emits none; the
  tray formats thousands and appends the low-remaining line at 10%; a limit of 0 does not divide by zero.

## pairing

- The Connect pane gains a `Connection` block when the loopback server is on: the URL from `server.status`,
  a pairing link `perch://connect?url=<url>&token=<token>` derived from `server.token`, a Copy link control
  and Open through `opener.openUrl`. The token is shown only as a masked `••••` preview plus Copy; the full
  token never lands in the DOM as text.
- Tests: a running server renders the link with the exact URL and token in the href, the visible text keeps
  the token masked, Copy writes the link once, Open calls opener with the same link, and an off server draws
  no block.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network in tests ·
no app launch · `rg` not `grep` · report the zoom clamp, the limit event shape, the pairing link shape, and
the four exit codes.
