# Geometry baseline

Commit `c272223` · `PERCH_GEOMETRY=1` seam · `scripts/geometry-audit.ts` · 68 surfaces · **0 violations** · **0 unmeasured** · **0 warnings** · harness **0** · ignored:a11y-hidden **492** · unknown-background **0** · scroll-overflow **11396** · computed-offset **74** · spacing-mixed **4988** (none scored). Lower is better.
Verdicts: **violations** means the UI broke a rule; **unmeasured** means the harness could not see the UI (zero elements, named per row) and fails the run; **warnings** means a real measurement shrank under 10% of the previous committed count and is listed with both numbers, never failed; **harness** counts leftover processes, capture and dump mismatches.
Flags: none (full baseline). A partial flag set is a scratch run, never the committed baseline.

Method: offscreen boot via `crust.probe.config.ts` (`activation: "none"`, `window.capture`, unchanged focus, process baseline gate scoped to this run's paths); page walks its own DOM and logs one JSON line per element, then `geometry dump <n>`.
Exclusion `ignored:a11y-hidden`: a <=1px box in both axes, a `clip`/`clip-path` mask, or `sr-only`/`visually-hidden` is the standard a11y hiding idiom. It renders no visual geometry, so its offscreen box and -1px margin cannot break grid, spacing, hit-target, overflow, clipping, contrast or type rules. Counted separately, never as a violation or a measured element.
Grid exceptions (named, never implicit): 1px --p-hairline (hairline border); 2px --p-accent-rule (accent rule stroke); 3px --p-optical-pad-3 (13px text baseline optical pad); 5px --p-optical-pad-5 (13px text baseline optical pad); 6px --p-optical-pad-6 (13px text baseline optical pad); 10px --p-optical-pad-10 (13px text baseline optical pad). 1px is the hairline token, 2px the accent rule; 3/5/6/10px are the text-row optical pads in home.css, settings-pane.css, file-tree.css and transcript.css that keep 13px text on a 4px baseline. No other value passes the grid rule.
Calibration `grid-edge`: only block-container children of a content column, compared to that column's own content box at +/-0.5px. Inline text runs inside centred containers are not block containers; before/after counts are per surface.
Calibration `spacing`: only block/flex/grid/inline-flex/inline-grid boxes form groups; inline text runs and inline-block boxes are not layout rows. A parent whose direct children differ in tag, role or class family goes to `spacing-mixed` — section boundaries and internal row patterns are not a repeated-gap group. `margin` is scored only when a same-origin stylesheet declares a literal value; undeclared margins are skipped, and `auto`/percent/calc offsets go to `computed-offset` instead of the score.
Calibration `clipping`: children past a scroll container (`overflow: auto|scroll`) are expected and counted as `scroll-overflow`, outside the score; clipping is only an `overflow: hidden|clip` ancestor cutting content, or an element whose own scrollHeight exceeds clientHeight while hidden.
Calibration `hit-target`: only button, a[href], input, select, textarea, the listed roles and focusable tabindex are targets; descendant spans, svgs and labels are not. Harness failures (missing dump/capture, leftover processes, focus changes) are counted separately, never scored.
`separator`: a settings section head draws the hairline that closes its band, and the first content row below it must not draw a second. The rule counts painted horizontal borders that a non-control container spans the section's own content box with, whose centre lies between the head's baseline and the first row's top; rules within 0.75px are one edge. More than one is a finding. A control's own box edge is not a separator, so inputs, selects, buttons and textareas are never counted, and a nested inset that does not span the content box is not one either. Two legal 1px hairlines 12px apart pass every other rule here — each is on the 4px grid and inside its own container — so only this count can see the doubling. The count is head bands out of every head found: a section may own a sub-heading (Model owns Enabled models), so that head is named as extra rather than folded into the section count.
`contrast`: hidden subtrees skipped; a gradient/backdrop-filter ancestor yields `unknown-background` (listed) instead of a pass or fail.
Prose is an element owning 40+ characters; contrast composites text colour over the nearest opaque ancestor. Counts are complete; tables show up to two examples per surface.

## transcript (dark)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 188→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 2 · spacing-mixed 47 · violations **0**. capture ok, parsed 240/240

No violations.

## transcript-bottom (dark)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 188→0 · unknown-background 0 · scroll-overflow 23 · computed-offset 2 · spacing-mixed 47 · violations **0**. capture ok, parsed 240/240

No violations.

## home (dark)

Elements 113 / reported 120 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 32 · violations **0**. capture ok, parsed 120/120

No violations.

## settings (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 363 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## appearance (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 336 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## extensions (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 358 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## about (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 354 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## timeline (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 352 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## palette (dark)

Elements 203 / reported 210 · harness 0 · ignored:a11y-hidden 7 · grid-edge 143→0 · unknown-background 0 · scroll-overflow 37 · computed-offset 1 · spacing-mixed 60 · violations **0**. capture ok, parsed 210/210

No violations.

## search-all (dark)

Elements 239 / reported 246 · harness 0 · ignored:a11y-hidden 7 · grid-edge 192→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 2 · spacing-mixed 50 · violations **0**. capture ok, parsed 246/246

No violations.

## model picker (dark)

Elements 132 / reported 139 · harness 0 · ignored:a11y-hidden 7 · grid-edge 77→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 38 · violations **0**. capture ok, parsed 139/139

No violations.

## review (dark)

Elements 123 / reported 130 · harness 0 · ignored:a11y-hidden 7 · grid-edge 61→0 · unknown-background 0 · scroll-overflow 11 · computed-offset 1 · spacing-mixed 36 · violations **0**. capture ok, parsed 130/130

No violations.

## terminal (dark)

Elements 123 / reported 130 · harness 0 · ignored:a11y-hidden 7 · grid-edge 63→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 36 · violations **0**. capture ok, parsed 130/130

No violations.

## preview (dark)

Elements 0 / no count line · harness 0 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

Declared: native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated.

No violations.

## shortcuts (dark)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 161→0 · unknown-background 0 · scroll-overflow 70 · computed-offset 1 · spacing-mixed 75 · violations **0**. capture ok, parsed 240/240

No violations.

## digest (dark)

Elements 239 / reported 246 · harness 0 · ignored:a11y-hidden 7 · grid-edge 194→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 2 · spacing-mixed 50 · violations **0**. capture ok, parsed 246/246

No violations.

## snippets (dark)

Elements 150 / reported 157 · harness 0 · ignored:a11y-hidden 7 · grid-edge 92→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 41 · violations **0**. capture ok, parsed 157/157

No violations.

## notes (dark)

Elements 151 / reported 158 · harness 0 · ignored:a11y-hidden 7 · grid-edge 92→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 42 · violations **0**. capture ok, parsed 158/158

No violations.

## quick-open (dark)

Elements 149 / reported 156 · harness 0 · ignored:a11y-hidden 7 · grid-edge 90→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 41 · violations **0**. capture ok, parsed 156/156

No violations.

## pick (dark)

Elements 125 / reported 132 · harness 0 · ignored:a11y-hidden 7 · grid-edge 67→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 36 · violations **0**. capture ok, parsed 132/132

No violations.

## preview-panel (dark)

Elements 113 / reported 120 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 32 · violations **0**. capture ok, parsed 120/120

No violations.

## browser-dock (dark)

Elements 113 / reported 120 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 32 · violations **0**. capture ok, parsed 120/120

No violations.

## browser-dock-chrome (dark)

Elements 121 / reported 128 · harness 0 · ignored:a11y-hidden 7 · grid-edge 60→0 · unknown-background 0 · scroll-overflow 5 · computed-offset 1 · spacing-mixed 34 · violations **0**. capture ok, parsed 128/128

No violations.

## tabs (dark)

Elements 150 / reported 157 · harness 0 · ignored:a11y-hidden 7 · grid-edge 94→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 40 · violations **0**. capture ok, parsed 157/157

No violations.

## provider (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 360 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## model (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 368 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## worktrees (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 371 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## language (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 366 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## tool-shell (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 363 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## notifications (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 360 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## font (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 365 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## web-search (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 360 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## keyboard-shortcuts (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 350 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## mcp-servers (dark)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 358 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## transcript (light)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 188→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 2 · spacing-mixed 47 · violations **0**. capture ok, parsed 240/240

No violations.

## transcript-bottom (light)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 188→0 · unknown-background 0 · scroll-overflow 23 · computed-offset 2 · spacing-mixed 47 · violations **0**. capture ok, parsed 240/240

No violations.

## home (light)

Elements 113 / reported 120 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 32 · violations **0**. capture ok, parsed 120/120

No violations.

## settings (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 363 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## appearance (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 336 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## extensions (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 358 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## about (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 354 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## timeline (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 352 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## palette (light)

Elements 203 / reported 210 · harness 0 · ignored:a11y-hidden 7 · grid-edge 143→0 · unknown-background 0 · scroll-overflow 37 · computed-offset 1 · spacing-mixed 60 · violations **0**. capture ok, parsed 210/210

No violations.

## search-all (light)

Elements 239 / reported 246 · harness 0 · ignored:a11y-hidden 7 · grid-edge 192→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 2 · spacing-mixed 50 · violations **0**. capture ok, parsed 246/246

No violations.

## model picker (light)

Elements 132 / reported 139 · harness 0 · ignored:a11y-hidden 7 · grid-edge 77→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 38 · violations **0**. capture ok, parsed 139/139

No violations.

## review (light)

Elements 123 / reported 130 · harness 0 · ignored:a11y-hidden 7 · grid-edge 61→0 · unknown-background 0 · scroll-overflow 11 · computed-offset 1 · spacing-mixed 36 · violations **0**. capture ok, parsed 130/130

No violations.

## terminal (light)

Elements 123 / reported 130 · harness 0 · ignored:a11y-hidden 7 · grid-edge 63→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 36 · violations **0**. capture ok, parsed 130/130

No violations.

## preview (light)

Elements 0 / no count line · harness 0 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

Declared: native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated.

No violations.

## shortcuts (light)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 161→0 · unknown-background 0 · scroll-overflow 70 · computed-offset 1 · spacing-mixed 75 · violations **0**. capture ok, parsed 240/240

No violations.

## digest (light)

Elements 239 / reported 246 · harness 0 · ignored:a11y-hidden 7 · grid-edge 194→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 2 · spacing-mixed 50 · violations **0**. capture ok, parsed 246/246

No violations.

## snippets (light)

Elements 150 / reported 157 · harness 0 · ignored:a11y-hidden 7 · grid-edge 92→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 41 · violations **0**. capture ok, parsed 157/157

No violations.

## notes (light)

Elements 151 / reported 158 · harness 0 · ignored:a11y-hidden 7 · grid-edge 92→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 42 · violations **0**. capture ok, parsed 158/158

No violations.

## quick-open (light)

Elements 149 / reported 156 · harness 0 · ignored:a11y-hidden 7 · grid-edge 90→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 41 · violations **0**. capture ok, parsed 156/156

No violations.

## pick (light)

Elements 125 / reported 132 · harness 0 · ignored:a11y-hidden 7 · grid-edge 67→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 36 · violations **0**. capture ok, parsed 132/132

No violations.

## preview-panel (light)

Elements 113 / reported 120 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 32 · violations **0**. capture ok, parsed 120/120

No violations.

## browser-dock (light)

Elements 113 / reported 120 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 32 · violations **0**. capture ok, parsed 120/120

No violations.

## browser-dock-chrome (light)

Elements 123 / reported 130 · harness 0 · ignored:a11y-hidden 7 · grid-edge 62→0 · unknown-background 0 · scroll-overflow 5 · computed-offset 1 · spacing-mixed 34 · violations **0**. capture ok, parsed 130/130

No violations.

## tabs (light)

Elements 150 / reported 157 · harness 0 · ignored:a11y-hidden 7 · grid-edge 94→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 40 · violations **0**. capture ok, parsed 157/157

No violations.

## provider (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 360 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## model (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 368 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## worktrees (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 371 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## language (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 366 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## tool-shell (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 363 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## notifications (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 360 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## font (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 365 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## web-search (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 360 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## keyboard-shortcuts (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 350 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## mcp-servers (light)

Elements 536 / reported 544 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 358 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 544/544

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

