# Wave 80 — the browser pane shows loading, not a grey void

**Load `crust` and `modern-web-guidance` first.** HEAD `7f60e56`. One lane. No app launch for you; no network.
200-line cap per file, tests included.

Frame: `docs/design/preview/browser-real.png`. The dock is open with `https://github.com` prefilled, Go and
Close present, allowed origins listed, and the webview area is an empty grey rectangle with no status at all.
At 4 s the page may still be loading; the pane cannot tell that from a failed load or an empty one.

## Job

- Opening the pane with a prefilled URL starts that load (if it does not already) and shows a status strip
  directly above the webview: `Loading github.com…` at 11px mono muted, with the host only, never credentials.
- On load completion the strip disappears. On failure it reads `Could not load github.com` plus the reason,
  with a `Retry` text button that re-issues the same URL.
- While loading, the webview area shows a quiet placeholder (no spinner), and the URL field/Go stay usable.
- The empty state (no URL) says `Enter a URL` and does not draw a meaningless grey box.
- Respect reduced motion: no pulsing placeholder.

## Ownership

Own `public/ui/browser-pane.js`, `public/ui/browser-pane.css` and their tests. Do not edit terminal, palette,
transcript, settings or session-boot files.

## Tests

Prefilled open shows Loading + host; load success hides it; failure shows the reason and Retry re-loads;
empty URL shows the hint and no placeholder; reduced motion omits the placeholder animation class.

`rg`, never `grep` · no new dependencies · every file ≤ 200 lines · four gates in the foreground with exit codes ·
report files, quoted assertions, exit codes.
