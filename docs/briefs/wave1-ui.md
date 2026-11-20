# Wave 1 — the page

You are building the page of **perch-crust**, a rewrite of a Rust+Rune agent harness in crust
(Bun + the system WebView). Repo `/Users/jyz/dev/apps/perch-crust`, branch `feat/crust-rewrite`,
scaffold at `f09f76c`.

Your whole surface is `public/`: `index.html`, `style.css`, and whatever modules you add under
`public/`. The backend is another lane's; the bridge is the only connection.

Read first:

1. `src/protocol.ts` — every type you receive and the exact `COMMANDS` names you may call. Do not
   invent a command and do not assume a field that is not there.
2. `public/index.html` + `public/style.css` — the scaffold page, which you replace.
3. `crust.config.ts` — the window is 900×640 at the scaffold's size; you may ask for a smaller
   default in your report but do not edit the config (another lane owns the backend files; the
   config is shared — state the change you want instead).
4. `~/dev/apps/perch/docs/specs/feature-parity.md` — read the first 60 lines for what the app does.

## Visual direction (this is the part that must be good)

- **Dark by default**, with a light theme the settings toggle switches to. The palette is a neutral
  near-black canvas, one warm accent used sparingly (focus rings, the running indicator), and text
  in three steps of contrast. Nothing blue-tinted except links.
- **Typographic and quiet**, not a dashboard: uppercase `tracking-widest` section labels in small
  caps, generous line height in the transcript, monospace for anything the model or a tool wrote,
  hairline separators instead of cards with shadows.
- **No icon soup.** A control is words first; an icon only where a word would be ambiguous.
- **Never** copy opencode's desktop layout: no rounded card grid, no coloured per-tool badges, no
  pill-shaped everything. This should look like a text instrument.
- System font stack for UI (`system-ui`, `ui-sans-serif`), `ui-monospace` for code. No webfonts, no
  CDN, no imports from the network — the page must work offline.

## What it must do (wave 1)

- **Sidebar**: every session from `session.list`, the active one marked; a New session button that
  calls `worktree.pick` then `session.new`; rename in place (double-click or a right-click menu,
  your call); delete with a second press to confirm. Empty state says how to start.
- **Transcript**: `session.open` gives `items`; draw each kind from `protocol.ts` — user, assistant
  (markdown-ish: bold, inline code, fenced blocks, lists — write a small renderer, never `innerHTML`
  from model text), reasoning (quieter, collapsible), note, and tool cards showing name, target,
  status and output (collapsed to a few lines, click to expand).
- **Streaming**: a `poll {cursor}` loop that stays cheap — no overlapping polls, interval ~120 ms
  while a turn is running and idle backoff to ~1 s, and it must resume from the stored cursor after
  a reload. `delta` events append to the open assistant item; `item` events insert whole ones.
- **Composer**: textarea, Enter sends, Shift+Enter newline, Esc clears a running turn's input or
  cancels the turn (say which in the UI), send disabled while empty. A running turn shows a stop
  control.
- **Approval card**: a `permission` event draws a card with the tool, the target and the preview
  (diff or command), and three answers — once, for the session, reject — each calling
  `permission.answer`. Keyboard: number keys 1/2/3, Escape rejects. The card must be the focused
  element when it appears.
- **Settings panel**: base URL, model (a picker over `model.list` with a typed fallback), theme,
  and an API key field that is write-only — it never shows a stored key, only whether one is stored
  (`keyStored`). Save calls `settings.save`; a refusal is one line naming the field.
- **Empty and error states in words**: no session, no key, provider refused, turn cancelled. Never
  a spinner with no explanation.

## Hard rules

- **Plain HTML + CSS + modern JS modules. No framework, no build step, no dependency** — crust
  serves `public/` as-is and a bundler is the thing this rewrite exists to avoid.
- **Every file at most 200 lines.** Split: `ui/sidebar.js`, `ui/transcript.js`, `ui/composer.js`,
  `ui/approval.js`, `ui/settings.js`, `ui/poll.js`, `ui/markdown.js`, `ui/state.js`.
- **Never `innerHTML` with model or tool text** — build nodes, or sanitise explicitly. A tool output
  is untrusted.
- **Accessibility is part of done**: real `<button>`, labels on every field, `aria-live` for the
  streaming line, focus moves into the approval card, and every control reachable by keyboard.
  crust's `window.crust.a11y.pageTree()` must find a sensible tree.
- **No cursor movement, no agent-desktop.** Verify with `crust doctor`, `crust build`, and by
  reading the page source; the `testing` namespace needs `CRUST_TEST=1` and belongs to the next
  wave, not to you.
- Run everything in the foreground inside one call: `bun test` (if you add page tests under
  `public/` they must run with `bun test`), `crust doctor`, `crust build`. Report the exit codes.
- `rg` never `grep`, `fd` never `find`, explicit paths. No new docs; your report is the doc.

## Deliverable

Report: the file list with line counts, the palette and type scale as literal values, how the poll
loop backs off and where the cursor lives, the markdown renderer's rules (what it does not support),
the keyboard map, the three command exit codes, and one screenshot's worth of description of the
first screen — not a screenshot, a description, so I can check it against the brief. Post one
paragraph to the board with `board({ post: "...", group: "perch-crust/wave1" })` when you finish.
