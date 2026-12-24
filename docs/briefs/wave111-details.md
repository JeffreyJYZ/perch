# Wave 111 — the details nobody has looked at yet

Premium shows in the parts that are never designed by accident: scrollbars, selection, zoom, and the state that
appears for 80 ms when you press something.

## 1. Scrollbars

Every scroll container in the app (`#transcript`, `.pick-list`, `.shortcuts-dialog-body`, settings list, rail
lists, terminal log) currently gets the macOS overlay scrollbar with no styling. Give them one thin treatment in
both themes: ~8px, hairline thumb, transparent track, visible only while hovering the container or scrolling,
`scrollbar-width: thin` plus `::-webkit-scrollbar` rules for the WebView.

## 2. Selection

`::selection` on text is currently the WebView default blue, which fights the accent. Set it from the accent
tokens in both themes (soft background, `--p-fg-1` text), including inside code blocks where the syntax ramp
matters.

## 3. Zoom

The window honours ⌘+/⌘−/⌘0 through the WebView, but nobody has checked the layout at 80% and 150%. Verify no
container clips, no fixed-height band cuts text, and the transcript still measures. Fix what breaks with
`min-height`/`min-width: 0` and intrinsic sizing rather than more breakpoints.

## 4. Pressed state

Every interactive element needs a visible `:active` that is not identical to `:hover` — currently most have
hover only. Add a shared pressed treatment (one step down in surface, or a 1px inset offset) to buttons, chips,
rows, tabs and the composer controls.

## Tests

- A CSS test asserts each named scroll container appears in the scrollbar sheet.
- A CSS test asserts `::selection` is declared for both themes and uses accent tokens, not a literal.
- A test enumerates interactive classes and asserts each has an `:active` rule.
- Zoom: a layout probe at 80% and 150% (headless, no app launch) asserting no element's `scrollWidth` exceeds its
  client width and no fixed-height band clips a taller child.

## Rules

Tokens only, no literals. Every file ≤ 200 lines. Do not touch transcript logic, composer logic, overlays'
structure or settings structure — styling only. Four gates in the foreground with exit codes.
