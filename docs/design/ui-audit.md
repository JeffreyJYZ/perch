# Wave 93 — UI audit

Read-only audit at HEAD `b50583d`. Sources: `public/style.css`, `public/style-layout.css`, 51 stylesheets under `public/ui/*.css`, inline `style.cssText` in `public/ui/*.js`, and the committed frames in `docs/design/preview/`. No app launch, no build, no network, no source edits. The full 100-row duplicated-declaration table is in `ui-audit-2.md`.

Caveat: counts were taken before a concurrent session added `public/ui/tokens.css` and edited `public/index.html`; those files are not part of this audit and were left untouched. Re-run the counts after that work lands.

## Verdict

The app is not broken; it is a 9–13px monospace wireframe. Nearly every surface is the same 1px-outlined box on near-black, with no type hierarchy, no fill hierarchy, and no softness. Three things make it read as ugly rather than deliberately terminal-like: mono everywhere, a type scale where 10px and 11px are the bulk, and 70 identical hairlines. A fourth problem is procedural: the committed frames show an older skin than the CSS at HEAD.

## 0. The frames are stale — read before judging the current UI

- `docs/design/preview/README.md:52` names `desktop.png` as the reference capture. Git: frames last refreshed at `fa97a14`; `public/ui/composer.css` changed later at `073168a`. Now: frames show a blue Send button (`fa97a14` had `.composer-send { background: var(--accent) }`). Should be: recaptured at HEAD, where `public/ui/composer.css:87` says `background: var(--text-base)` (near-white). Reason: the owner is looking at a skin the code no longer renders; `narrow.png` shows the same blue Send. Same for the old neutral ramp in both frames.

## Typography

- `public/style.css:9` now `--ui: var(--mono)`; should be `--ui: var(--sans)`. Reason: buttons, labels, hints, settings, dialogs all render in monospace, which reads as a debug console.
- `public/style.css:10` defines `--sans: system-ui, -apple-system, ...` but `public/style.css:43` uses it only under `[data-font="system"]`. Now: the good stack is opt-in behind a setting; should be the default, with `[data-font="mono"]` as the opt-in. Reason: the default path never sees a proportional face.
- `public/style.css:72` now `font: calc(13px * var(--scale))/1.5 var(--ui)`; should be `calc(15px * var(--scale))/1.6`. Reason: 13px body is below the 16px baseline, and 1.5 leaves no rhythm at small sizes.
- `public/ui/theme.js:24` now `DEFAULT_FONT = 14`, while `public/style.css:72` renders 13px at scale 1. Should be: one shared base constant, both 15. Reason: Settings displaying "14" renders 13px; the control is off by one.
- `public/ui/file-tree.css:21` now `font-size: calc(9px * var(--scale))` on uppercase text; should be `calc(11px * var(--scale))`. Reason: 9px uppercase with `letter-spacing: 0.04em` is unreadable.
- `public/ui/sidebar-groups.css:38` now `font-size: calc(9px * var(--scale))` on the `▸` disclosure glyph; should be `calc(11px * var(--scale))`. Reason: the glyph is both too small to read and too small to click.
- `public/style.css:128`, `public/ui/settings-pane.css:58`, `public/ui/palette.css:46`, `public/ui/home-empty.css:41` and `:49`, `public/ui/transcript.css:79` now all `10px` + `letter-spacing: 0.1em` + uppercase. Should be `11–12px` + `0.08em`, with one reserved 10px tier. Reason: too many label tiers collapsed into the same tiny, widely tracked treatment.
- Aggregate: 43 declarations at `12px`, 42 at `11px`, 25 at `13px`, 24 at `10px`, 2 at `9px`; only 3 declarations are above 13px (`2×15px`, `1×20px`). Should be: body 15px, secondary 13px, label 11px. Reason: there is no visual hierarchy, only a very small uniform one.
- 18 font declarations ignore the font-size setting entirely: `public/ui/digest-dialog.css:26,54,64,74,79`, `public/ui/shortcuts-dialog.css:26,63,74,81`, `public/ui/file-quick-open.css:36,43,67`, `public/ui/session-search.css:36,43,60,74`, `public/ui/composer-parts.css:60`, `public/ui/debug-bar.css:26`, `public/ui/settings-index.css:111`. Now: bare `11px`/`12px`/`13px`/`14px`. Should be `calc(Npx * var(--scale))`. Reason: changing font size in Settings leaves all dialogs unchanged.
- `public/ui/transcript.css:24` now `calc(14px * var(--scale))` while body is 13px; should track the same base as `style.css:72`. Reason: the main reading surface silently uses a different scale from chrome.

## Spacing and density

- `public/ui/composer.css:83` now `height: 28px` on the primary Send; should be `height: 36px`. Reason: the most important control is the smallest one in the composer.
- `public/ui/transcript.css:170` now `min-width: 24px; min-height: 24px` on `.tr-action`; should be `32px` both. Reason: 24px targets are misclick-prone even on desktop.
- `public/ui/panels.css:94` now `.job-stop,.schedule-cancel { padding: 1px 6px }`; should be `min-height: 28px; padding: 4px 10px`. Reason: Stop and Cancel are destructive and get the smallest hit area.
- `public/ui/sidebar.css:159` now `.session-action { padding: 1px 5px }`; should be `padding: 4px 8px`. Reason: actions are hidden until hover and tiny when revealed.
- `public/ui/settings-pane.css:31`, `:70`, `:115` now `min-height: 30px`; should be `36px`. Reason: full-window settings reuses compact toolbar sizing.
- `public/ui/sidebar.css:102-103` now `min-height: 34px; height: 34px` rows; should be `38px` with `padding: 0 10px`. Reason: dense list of 11px text with no breathing room.
- `public/ui/activity-chips.css:17` now `padding: 2px 8px`; should be `4px 10px`. Reason: chip height is about 17px, below any comfortable target.
- `public/ui/composer-parts.css:45` now `padding: 2px 4px` on `.attach-chip`; should be `4px 8px`. Reason: same, and the close button inside inherits it.

## Color and tokens

- `public/style.css:29-36` defines aliases, then 15 files restate stale fallbacks: `var(--canvas, #141416)` 4×, `var(--surface, #1c1c1e)` 2×, `var(--text, #eee)` 2×, `var(--muted, #999)` 3×, `var(--accent, #d99b55)` 4×, `var(--line-strong, #444)` 8×. Now: amber/grey fallback values. Should be: bare `var(--canvas)`, `var(--surface)`, `var(--text)`, `var(--muted)`, `var(--accent)`, `var(--line-strong)`. Reason: the tokens are always defined, so these are dead values that disagree with `--bg-base: #0a0a0a` and `--accent: #60a5fa`.
- `public/ui/digest-dialog.css:3,29,32,40,78` and `public/ui/shortcuts-dialog.css:3,29,32,40,47` now hardcode `#2c313a`, `#8b95a5`, `#5b8cff`, `#eaf0ff`, `#d7dce3`. Should be `var(--line)`, `var(--text-faint)`, `var(--accent)`, `var(--accent-text)`, `var(--text-base)`. Reason: those two dialogs render in a blue-grey theme while the rest is neutral.
- `public/ui/project-groups.css:5` now `--project-blue: #5b8cff`; should be `var(--accent)` (`#60a5fa`). Reason: a third blue, distinct from both the token and the dialog blue.
- Scrims: `rgba(0, 0, 0, 0.6)` at `public/ui/palette.css:11`, `public/ui/mcp-dialog.css:20`, `public/ui/project-picker.css:19`, `public/ui/notes.css:18`, `public/ui/session-details.css:20`, `public/ui/usage-dialog.css:21`, `public/ui/snippets-picker.css:14`; `rgb(0 0 0 / 50%)` at `public/ui/file-quick-open.css:19` and `public/ui/session-search.css:19`; `rgb(0 0 0 / 62%)` at `public/ui/digest-dialog.css:16` and `public/ui/shortcuts-dialog.css:16`. Now: 11 scrims, 3 opacities. Should be: one `--scrim: rgb(0 0 0 / 55%)` token. Reason: modal darkness changes arbitrarily between dialogs.
- `public/style.css:22` now `--accent: #60a5fa` but `public/ui/composer.css:87` and `public/style.css:96` use `var(--text-base)` for primary buttons. Should be: either `--accent` on primary actions or delete the accent token from the action story. Reason: the accent is stranded in focus rings and stale dialogs, so the UI has no intentional color accent at all.

## Borders and elevation

- `border: 1px solid var(--line)` occurs 70 times, e.g. `public/style.css:86`, `public/ui/settings-rows.css:21,70,92,124,156`, `public/ui/home.css:64,99`, `public/ui/keys.css:17,42`, `public/ui/activity-chips.css:15`, `public/ui/transcript.css:155,170`. Now: every control is an outline. Should be: filled `background: var(--bg-layer)` for default controls, outline only on hover/focus. Reason: uniform hairlines are what makes the UI look like a wireframe.
- Radius inventory: 57× `var(--radius, 4px)`, 17× `4px`, 9× `6px`, 5× `var(--radius)`, 4× `5px`, 3× `10px`, 2× `12px`, 2× `999px`, 1× each `8px`, `3px`, `2px`. Now: 11 corner languages. Should be: `6px` controls, `10px` cards, `999px` pills. Reason: mixed corners read as accretion, not a system.
- `public/ui/transcript.css:50` now `border-radius: 10px` on message cards but `public/ui/transcript.css:116` now `border-radius: 4px` on the code block inside them; should be `6px` inside `10px`. Reason: nested corner mismatch is visible in every code frame.
- `public/ui/composer.css:97` now `box-shadow: inset 0 0 0 1px var(--line)`; should be `border: 1px solid var(--line)`. Reason: a shadow is being used as a border, one of 8 distinct shadow values in the tree.
- `public/ui/palette.css:1-2` says "never a second background or a shadow", but `public/ui/digest-dialog.css:10` and `public/ui/shortcuts-dialog.css:10` use `box-shadow: 0 24px 64px rgb(0 0 0 / 55%)`. Should be: one `--shadow-overlay` token and one stated elevation rule. Reason: the written rule is contradicted by the shipped dialogs.

## Alignment and rhythm

- Horizontal gutters: `public/style-layout.css:34` `10px 24px 8px`, `public/ui/panels.css:4` `12px 24px 0`, `public/ui/home.css:7` `20px 24px 28px`, `public/ui/composer.css:13` `0 16px`, `public/ui/settings-pane.css:25` `12px 32px`. Now: 16/24/32px in the same column. Should be: one `--gutter: 24px` for all main-column chrome. Reason: content shifts sideways between transcript, docks and composer.
- `public/ui/settings-index.css:56,61-63` now `font-size: 11px`, `text-transform: uppercase`, `white-space: nowrap`, `text-overflow: ellipsis` inside the `180px` rail at `:8`. Should be: 12px sentence case with two-line wrap, or a `200px` rail. Reason: `settings-real.png` literally shows `KEYBOARD SHORTC...`.
- `public/ui/sidebar.css:196` now `.session-view { flex-wrap: wrap; row-gap: 4px }`; should keep one row at the 176px breakpoint by shortening labels. Reason: `narrow.png` shows the view chips wrapped, consuming vertical space.
- `public/ui/home.css:7` now `padding: 20px 24px 28px` while `public/ui/transcript.css:9` sets `--tr-gutter: 24px`; should be `24px` top. Reason: switching home/session shifts the heading 4px.

## States (empty / loading / error)

- `public/ui/transcript.css:139-142` now `.tr-empty { color: var(--text-faint); font-size: calc(12px * var(--scale)) }` — one dim sentence in a full-height void. Should be: centered icon, 15px headline, and one primary action. Reason: `desktop.png` shows "No messages yet…" alone in a mostly blank panel.
- `public/ui/home.css:41-45` now `.home-empty { padding: 6px 0; font-size: calc(11px * var(--scale)); color: var(--text-faint) }`; should be 12px with an action. Reason: same treatment for the second empty state.
- `public/style-layout.css:69-78` defines `.banner` and `public/ui/panels.css:101-114` defines `#banner` for the same element, both with `padding: 0 24px`, 11px, `var(--danger)`. Should be: one definition. Reason: cascade duplication; a future edit to one half silently loses.
- `public/ui/panels.css:111-113` now `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` on the error banner; should be `white-space: normal` with a reserved two-line block. Reason: the only error surface truncates its message.
- `public/ui/browser-pane.css:117-120` now pulses `opacity: 1` to `.7`; should be a static fill or a skeleton sweep. Reason: a fading box reads as broken rather than loading.
- `public/ui/composer.css:95-101` now `.composer-send.is-disabled` combines `box-shadow: inset 0 0 0 1px var(--line)` with `opacity: 0.5`; should be a single `background: var(--bg-layer); color: var(--text-faint)`. Reason: muddied disabled state stacks three faded signals.

## Motion

- `public/style.css:138-142` now only `[data-motion="reduce"] * { transition: none !important }`. Should be: the same rule wrapped in `@media (prefers-reduced-motion: reduce)`. Reason: the OS setting is ignored; only `public/ui/about-pane.css:68` and `public/ui/browser-pane.css:123` honor it.
- `public/style.css:144-149` now hardcodes four selectors for `animation: none`; should be `animation-duration: 0.01ms !important` on all elements. Reason: any animation added later opts out of reduced motion by default.
- Durations are four one-offs: `120ms` at `public/ui/activity-chips.css:22`, `.12s` at `public/ui/browser-pane.css:129` and `public/ui/review-pane.css:151`, `0.15s` at `public/ui/about-pane.css:62`, plus `1.4s`/`1.2s`/`1.5s` pulses. Should be `--motion-fast: 120ms` and `--motion-slow: 180ms`. Reason: no shared timing vocabulary.

## Token duplication inventory (summary)

- Tokens defined once: `public/style.css:3-40` (`--bg-*`, `--text-*`, `--line*`, `--accent*`, `--danger`, `--radius`, `--scale`, plus the alias block at `:29-36`).
- Tokens restated with stale fallbacks across files: 8× `--line-strong`, 7× `--scale`, 4× `--canvas`, 4× `--accent`, 3× `--muted`, 2× `--text`, 2× `--surface`, 2× `--surface-raised`, plus `--text-danger`, `--user-fill`, `--code-fill`, `--tr-gutter`, `--tr-column`, `--transcript-width`, `--density-gap`, `--density-line-height`.
- Colors: neutral ramp `#0a0a0a #171717 #262626 #303030 #3a3a3a #404040 #525252 #737373 #a3a3a3 #f5f5f5`; second grey-blue ramp `#0e1115 #141416 #14171c #1c1c1e #242a33 #262629 #2c313a #6f7d92 #8b95a5 #aab4c2 #b8c0cc #c6ced9 #d7dce3 #e4e9f0`; blues `#60a5fa #93c5fd #2563eb #5b8cff #8fb4ff #eaf0ff`; ambers `#d99b55 #d9b45b #e0a63c #8a6100`; greens `#46c07a #3fb88a`; reds `#fca5a5 #ff8f8f #d14343 #b91c1c`. Overall 87 distinct color literals.
- Radii: 11 distinct values, counts above. Shadows: 8 distinct values, counts in the declaration table. Font sizes: 8 distinct scaled sizes plus 18 unscaled literals.
- Near-clone files: `public/ui/digest-dialog.css` and `public/ui/shortcuts-dialog.css` share 34 identical declarations; `public/ui/file-quick-open.css` and `public/ui/session-search.css` share 38. That is 72 duplicated declarations from two copy-paste pairs alone.

## Shared primitives: existing vs hand-rolled

- **Button** exists only as the bare element rule `public/style.css:84-99` and `button.primary` at `:96`. Hand-rolled alternatives: `public/ui/composer.css:81` (`.composer-send`), `public/ui/home-empty.css:67`, `public/ui/settings-rows.css:16-26`, `public/ui/keys.css:37-46`, `public/ui/settings-rows.css:150-160`, `public/ui/palette.css:53`, `public/ui/activity-chips.css:13`, `public/ui/composer-parts.css:14,40,55`, `public/ui/home.css:96`, `public/ui/digest-dialog.css:31`, `public/ui/shortcuts-dialog.css:31`, `public/ui/file-tree.css:128`.
- **Field** exists as `public/style.css:101-110` and `.field-input` at `public/ui/settings-pane.css:86`. Hand-rolled: `public/ui/composer.css:16`, `public/ui/sidebar.css:72`, `public/ui/home.css:26`, `public/ui/palette.css:22`, `public/ui/composer-parts.css:8`, `public/ui/shortcuts-dialog.css:47`, `public/ui/file-quick-open.css:27`, `public/ui/session-search.css:27`.
- **Chip** has no shared primitive. Four separate implementations: `public/ui/activity-chips.css:13`, `public/ui/composer-parts.css:40`, `public/ui/settings-rows.css:16`, `public/ui/sidebar-view.css:22`.
- **Overlay** exists as `.pick-host` at `public/ui/palette.css:3-12`, used by three hosts in `public/index.html:93-95`. Ten other surfaces hand-roll their own scrim (see Color section).
- **Dialog** has no shared shell. Eleven shells: `.pick-dialog`, `dialog.mcp-dialog`, `dialog.file-quick-open-dialog`, `dialog.session-search-dialog`, `dialog.project-dialog`, `.digest-dialog`, `.shortcuts-dialog`, `dialog.snippets-dialog`, `dialog.session-details-dialog`, `dialog.usage-dialog`, `dialog.notes-dialog`. `public/ui/snippets.css:4` and `public/ui/snippets-picker.css:3` both define `dialog.snippets-dialog`, so even one dialog has two owners.
- **Label** exists as `.eyebrow` at `public/style.css:126-133`, but is restated in `public/ui/settings-pane.css:54-63`, `public/ui/panels.css:16-23`, `public/ui/palette.css:42-51`, `public/ui/digest-dialog.css:24`, `public/ui/shortcuts-dialog.css:24`.

## Top 10 defects, in the order a user notices them

1. Mono-everything default — `public/style.css:9`.
2. 9–13px type with no hierarchy — `public/style.css:72`, `public/ui/file-tree.css:21`, `public/ui/sidebar-groups.css:38`.
3. 70 identical hairline outlines — `public/ui/settings-rows.css:21,70,92,124,156` and peers.
4. No color on primary actions; blue stranded in two dialogs — `public/ui/composer.css:87`, `public/ui/digest-dialog.css:40`.
5. Empty transcript is one dim sentence in a void — `public/ui/transcript.css:139-142`.
6. 24–30px hit targets — `public/ui/composer.css:83`, `public/ui/transcript.css:170`, `public/ui/panels.css:94`.
7. Settings nav truncates "KEYBOARD SHORTC..." — `public/ui/settings-index.css:56,61-63`.
8. 11 scrims, 3 opacities, 2 dialog palettes — `public/ui/palette.css:11`, `public/ui/digest-dialog.css:3`.
9. Focus rings removed on every text field — `public/ui/composer.css:31`, `public/ui/palette.css:34`, `public/ui/settings-pane.css:100`, `public/ui/sidebar.css:84`, `public/ui/home.css:39`, `public/ui/goal-line.css:46`, `public/ui/notes.css:46`.
10. OS reduce-motion ignored, four one-off durations — `public/style.css:138`, `public/ui/activity-chips.css:22`.
