# Wave 13 — the look

**Load `crust` and `modern-web-guidance` first (`skill crust`, `skill modern-web-guidance`), then read
`docs/design/opencode-reference.md`.** That file is the contract: tokens, sizes, radii, shapes. Do not
invent a second palette.

Current frame: `~/Documents/Screenshots/Screenshot 2026-11-20 at 21.59.17.png` — warm sepia canvas,
every control a bordered box, 28px headings, mono everywhere, hint wrapping after `/`, one failure drawn
twice, content pinned left across a wide window.

Three lanes, disjoint files. The class names below are the seam between B and C; both implement their
side exactly.

| lane | owns |
| --- | --- |
| tokens | `public/style.css`, `public/ui/sidebar.css` |
| surfaces | `public/ui/transcript.css`, `public/ui/panels.css` (+ new files if split) |
| structure | `public/index.html`, `public/ui/composer.js`, `public/ui/app.js`, `public/ui/status.js` (new) |

## tokens — the palette and the rail

- Replace the token block in `public/style.css` with the reference's dark and light values. Keep every
  old name as an alias (`--canvas: var(--bg-base)`, `--surface: var(--bg-deep)`, `--muted`, `--faint`,
  `--line`, `--line-strong`, `--link: var(--accent-text)`, `--ui`, `--mono`) so no other file breaks.
- Both themes must resolve: `:root` dark by default, `[data-theme="light"]` overrides.
- Base type: sans 13px/1.5, mono only for `code`, `pre`, paths and the composer textarea. No uppercase
  outside `.eyebrow`, which is 10px with `.08em`.
- Primitives: `button` borderless, transparent, 6px radius, hover `--bg-hover`; `.primary` is accent
  fill with dark text; `input`/`textarea` use the composer-level surface rather than their own boxes.
- Rail: 248px, `--bg-deep`, one hairline right edge, 30px rows with 6px radius, active row `--bg-active`.
  Header is the eyebrow plus a ghost Settings button. Nothing boxed.
- Keep `.sr-only`, the `--scale` knob, and the styles the settings overlay and keybind pane need.

## surfaces — transcript and composer

- Transcript: centred column, `max-width: 760px`, 24px gutters, 13.5px/1.6. User and assistant turns
  separated by spacing, not boxes; tool rows are 12px faint with a mono name. Notes lose the label box:
  2px left rule in `--line-strong`, 12.5px `--text-muted`.
- Composer (styled here, built by the structure lane):
  `.composer` = `--bg-layer` at 40% over the canvas, 1px `--line`, radius 10px, focus-within border
  `--line-strong`; `.composer-input` transparent, 13.5px/1.55, min 2 rows, no border; `.composer-foot`
  = one row, 8px gap, 10px padding; `.composer-attach` ghost 11px; `.composer-hint` 11px `--text-faint`,
  `white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0`; `.composer-send`
  primary 28px.
- `#banner` becomes a single 11px line in `--danger` with no fill; it never grows the layout.
- `panels.css` is 227 lines and the cap is 200: split the settings/keybind block into
  `public/ui/settings-pane.css` and link it from `index.html` (coordinate with the structure lane — it
  owns `index.html`, so name the exact `<link>` line in your report and it will add it).
- Jobs and schedule rows: 12px, hairline top only, stop control a ghost 11px button.

## structure — markup and one failure, one place

- `index.html`: header keeps `Session` eyebrow, but the title is one 14px line and the meta 11px; the
  turn state becomes a 10px uppercase label. Remove any wrapper that exists only to draw a box.
- Composer markup, exactly these classes:
  ```html
  <div class="composer">
    <textarea id="prompt" class="composer-input" …></textarea>
    <div class="composer-foot">
      <button id="attach" class="composer-attach" type="button">Attach</button>
      <span id="hint" class="composer-hint">Enter send · Shift+Enter newline · / commands</span>
      <button id="send" class="composer-send primary" type="button">Send</button>
    </div>
  </div>
  ```
  No `PROMPT` eyebrow, no bordered field, no big Attach button. Chips stay under the textarea.
- The hint must fit on one line at 900px: drop `drop images here`, `Esc clears the draft`, and
  `Esc again cancels a running turn` into `title` attributes rather than the visible line.
- One failure, one place: a **boot call** (`settings.get`, `model.list`, `session.list`) that fails
  draws a note and nothing else — never `ctx.state.error`, never `#banner`. Turn and stream failures
  keep the banner. `app.js`'s `invoke` gains a `boot: true` option for those three calls; `status.js`
  owns the banner text.
- Empty state appears once: sidebar says nothing beyond `New session` when there are no sessions, and
  the transcript draws the one sentence.

## Rules

200-line cap including tests, in every file you touch · four gates in the foreground with exit codes ·
no network · never launch the app, never move the cursor · `rg` not `grep` · report: files, the classes
you introduced, the token names you aliased, and the four exit codes. If a rule in the reference cannot
be applied without a file you do not own, say which file and stop there.
