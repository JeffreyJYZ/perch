# Wave 50 — terminal, preview, embedded browser (crust 0.2.10 APIs)

**Load `crust` and `modern-web-guidance` first.** HEAD `dfb9c96`. `crust.config.ts` already declares
`pty: {}`, `preview`, `browser.origins` and the three capability grants — do not edit it; if a grant is
missing, report it instead of widening it. No network beyond what the browser pane loads, no app launch.

| lane | owns | row |
| --- | --- | --- |
| terminal | `public/ui/terminal.js`, `terminal.css`, `app.js`, `keys.js`, `keymap-catalog.js`, `palette.js`, tests | Terminal (was blocked) |
| preview | `public/ui/file-actions.js`, `file-actions.css`, tests | Office preview (was blocked) |
| browser | `public/ui/browser-pane.js`, `browser-pane.css`, `src/menu-tree.ts`, `public/ui/menu-nav.js`, `public/ui/commands.js`, tests | Browser pane (was blocked) |

## terminal

- A bottom terminal dock, self-mounted by `terminal.js` (create its host and a `<link>` for its CSS at
  runtime — do **not** edit `index.html`). Toggle with `mod+shift+`` ` and a palette row `Terminal`.
- One pty at a time: `crust.invoke("pty", "open", { cols, rows })`; output is `crust.listen("pty-data", …)`
  — the payload frames are base64, so decode and append into a `<pre>`. Keystrokes go through a focused
  `<input>` (or `keydown` on the focused pre) and `pty.write`; Enter writes `\r`, Backspace `\x7f`,
  Ctrl+letter its control byte. Resize calls `pty.resize` from the pane's grid size, debounced.
- Closing the dock writes `pty.close`; reopening starts a new one. A refusal draws its `message` verbatim
  in one line of the dock, never a transcript note.
- `the dock` is a region with `role="log"` and an accessible name; the input is labelled. No xterm, no
  dependency, no vendor file — a plain scrolling pre is the contract.
- Tests: open is called once with cols/rows; a base64 frame decodes into the pre; Enter writes `\r`;
  closing writes `pty.close`; a refusal renders verbatim; the chord and the palette row call one toggle.

## preview

- The file row menu gains `Preview`, which calls `crust.invoke("preview", "show", { path })` for any file;
  a `.docx`, `.pdf` or image renders in the system panel without Office. `Escape` and a second `Preview`
  press call `preview.hide`. The file viewer's own overlay gets a `Close preview` control too.
- A refusal (`outside-scope`, `not-a-file`, `not-implemented`, `no-handler`) draws its `message` verbatim
  in one line under the row, and never opens another app.
- Tests: Preview asks the plugin once with the absolute path; a second press hides; a refusal is drawn
  verbatim and no `openPath` call happens; Escape hides while the panel is open.

## browser

- A browser pane opened from `View → Browser` (menu row) and closed from its own header. It self-mounts a
  host region (create the element and its `<link>` at runtime, no `index.html` edit) inside the main column,
  above the composer.
- On open: `browser.open { label, url, bounds }` using the host's `getBoundingClientRect()`; the surface
  is a native sibling, so the host must stay a solid rectangle (no rounded corners over it) and a
  `ResizeObserver` plus window resize must call `setBounds` with the current rect, debounced.
- The header carries a URL field (default `https://github.com`), a Go control and Close. A refused origin
  draws crust's own message verbatim; the pane lists the allowlisted origins from
  `https://github.com` and `https://developer.mozilla.org` as text so a person knows the boundary.
- `state` is read once after open and drawn as a status word (`loading`, `title`), never as a badge.
- Closing calls `browser.close` and removes the host; a second Close is a no-op.
- Tests: open passes the host rect as bounds; a resize calls setBounds with the new rect, debounced;
  Go calls navigate with the typed URL; Close calls browser.close once; a refusal is drawn verbatim.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network in tests
(stub `window.crust`) · never launch the app · `rg` not `grep` · report the calls made, the refusals
handled, and the four exit codes.
