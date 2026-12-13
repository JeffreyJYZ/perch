# perch-crust — agent notes

## Capture matrix

- **The matrix boots a detached `HEAD` worktree, so an uncommitted seam is invisible unless its file is in `SEAM_FILES`** (`scripts/capture-surfaces/seam.ts`). `src/screens.ts` and `src/screen-sections.ts` are overlaid for exactly that reason: without them a new section parks nothing, reads as `no-seam`, and the run still exits 0.
- **A `no-seam` row is not a failure by itself** — `shootSurface` refuses to retry it, because retrying re-reads the same empty mapping. `undeclaredNoSeam` is the run-level gate that fails when the surface table never declared that reason.
- **Surface rows are derived from the pane's own nav, never a guess** — `scripts/capture-surfaces/surfaces-sections.ts` and its test mount the real settings pane and read `sectionsOf()`. A section added to the pane fails that test until it gains a row.
- **`settings.open` carries a section value the index resolves**, matched against `section-<id>` or the nav label case-insensitively. Web search and MCP servers paint no id, so their rows pass the label.
- **A settings section frame is scrolled so the named section parks under the head band, and the sections below it stay in shot** — it is not a crop of one card, so judge the named section at the top of the frame and read the rest as context; both themes, `<section>-<theme>-real.png`, 2500 ms.

## Geometry audit

- **The `separator` rule is the only one that can see a doubled hairline** — two legal 1px rules 12px apart are each on the 4px grid and inside their own container, so grid, spacing, clipping and contrast all pass. `scripts/geometry-audit/separators.ts` counts painted horizontal borders on non-control containers that span the section's content box, merged within 0.75px, between a head's baseline and the first row's top. More than one fails.
- **Section roots and heads are found the way the pane's nav finds them**, so every nav entry is a band the rule counts. `isSectionRoot` is exported and asserted against the real mounted pane in `surfaces-sections.test.ts`.
- **A control's own box edge is not a separator** — inputs, selects, buttons and textareas are excluded, and so is any inset that does not span the content box.
- **The per-section count is printed for every settings surface** (`Separators: B/H head bands counted · S sections · <section> <n> · no band <section> · extra heads <head> (in <section>)`), so a section that went unmeasured is named, not assumed clean.
- **The fraction is head bands out of every head found, never section roots** — a section may own an h3 sub-heading (Model owns Enabled models), so section roots get their own number and each head that is not a section root is named as an extra head; the numerator therefore can never exceed the denominator.
- **A head that wraps its own control (Language) and a card with no rows (Worktrees) have no band**; they are listed, not skipped silently.
- **A card's last row must not draw a rule, and its foot is the card inset alone** — the rhythm gap (`--sw103-field-gap`) sits between rows, so wave107 pays it out of the inset with `padding-bottom: calc(inset - gap)`; a `:last-child` reset cannot work because an `:empty` note is still the last child (Timeline).

## House rules here

- **200 lines per file, no exceptions** — `scripts/capture-surfaces/split.test.ts` enforces the entry and named modules; the capture entry is at the cap, so a new run-level check belongs in `run-check.ts`.
- **`scripts/` is outside `tsconfig.include`, so `bun check` never type-checks it** — a dropped import in `scripts/capture-surfaces.ts` passed `bun check` and only threw after a nine-minute capture run, once every frame had already landed. `scripts/capture-surfaces/entry-names.test.ts` is the guard: every called identifier must be imported, declared, or a known global. Extend that gate, do not weaken it.
- **`rg`, never `grep`; `sd`, never `sed`; `fd`, never `find`.**
- **Gates, in the foreground**: `bun test`, `bun check`, `crust doctor`.
- **The capture run must take no focus and leave no process**: `processes crust/src/runtime: baseline 0 after 0`, `focus unchanged`.
- **A geometry row with `capture missing` / `harness 2` and `on active space 0` in its log is the human switching apps, not a code failure** — the offscreen window leaves the active Space and the dump never lands. Re-run that surface alone; if it passes, the run flaked, not the rule. Do not commit a baseline carrying that row as red.
- **A declaration is not a behaviour — read the computed style before calling a CSS defect** — `keys.css` declared a two-line grid that the pane sheet overrode with `display: flex`, so it was inert and the visual change came from label wrapping instead; the same mistake read three sheets painting `.preset-chip` as three live rules.
- **One audit per tree state, run by the coordinator — a lane reports its change, never its own sweep** — the capture lock serialises sweeps, so three lanes queueing one each meant two waited the full 600 s and failed while the third held it; measuring once after the lanes land costs ten minutes instead of thirty.
- **A lane that backgrounded a capture ends its turn; never `sleep`/`tail`/`cat` to watch it** — the completion notification is the only wake, and three lanes repeated the wait-on-wait pattern in one night, each burning a shell and reporting nothing the notification would not.
- **A control is not data until its handler is read** — `.session-branch` was restyled flat as if decorative, but it opens the branch dialog, so its lost padding failed the 28x28 hit-target rule on 8 surfaces in both themes.
- **The dialog scrim is one rule in `public/style.css`, not per-dialog sheets** — `dialog::backdrop { background: var(--p-scrim) !important }` lives there, so searching `public/ui/*.css` alone reports the scrim token unused when it is the only thing painting it; per-dialog sheets carry only `overflow` and `overscroll-behavior`.
- **A pty test that closes on exit loses buffered frames** — `src/pty-env.test.ts` read an env var as missing because the `pty-exit` handler closed the terminal before the last data frame arrived; the child now prints a marker and blocks until the harness closes it, so the fix is keep-alive, never a longer wait.
- **Formatting is not a gate here and 17 files deviate from biome default width** — there is no repo `biome.json` and no `fmt` script, so `bunx biome check <file>` reports the global 80-column default; never reformat one file alone, it manufactures an inconsistent diff for a filter that is not in the gate.
- **A test DOM that models `children` as an array hides WebKit-only failures** — `Alt+Down` threw `(root.children).filter is not a function` because an `HTMLCollection` has no `filter`, while the test stub used an array; spread before filtering and give the stub the real shape, or the suite passes and the app throws.
- **`PERCH_THEME` is a forced override, so a theme switch inside one boot never flips `data-theme`** — `src/theme-effective.ts` returns the forced theme whatever the store says, so a probe that saves settings mid-run measures the wrong theme; run one boot per theme instead.
- **A contrast delta proves difference, not hierarchy** — the disabled rail checkbox measured ΔE76 45 from its enabled sibling and still drew the eye, because it sat farther from the row background; the pass condition is that a disabled control sits closer to the row background, with its glyph carrying state.
