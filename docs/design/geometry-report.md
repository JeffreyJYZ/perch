# Geometry baseline

Commit `b428b22` · `PERCH_GEOMETRY=1` seam · `scripts/geometry-audit.ts` · 70 surfaces · **0 violations** · **0 unmeasured** · **0 warnings** · harness **0** · ignored:a11y-hidden **506** · unknown-background **0** · scroll-overflow **11542** · computed-offset **78** · spacing-mixed **5102** (none scored). Lower is better.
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

Elements 110 / reported 117 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 32 · violations **0**. capture ok, parsed 117/117

No violations.

## settings (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 361 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## appearance (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 331 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## extensions (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 357 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## about (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 354 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## timeline (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 342 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## palette (dark)

Elements 200 / reported 207 · harness 0 · ignored:a11y-hidden 7 · grid-edge 143→0 · unknown-background 0 · scroll-overflow 37 · computed-offset 1 · spacing-mixed 60 · violations **0**. capture ok, parsed 207/207

No violations.

## search-all (dark)

Elements 239 / reported 246 · harness 0 · ignored:a11y-hidden 7 · grid-edge 192→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 2 · spacing-mixed 50 · violations **0**. capture ok, parsed 246/246

No violations.

## model picker (dark)

Elements 129 / reported 136 · harness 0 · ignored:a11y-hidden 7 · grid-edge 77→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 38 · violations **0**. capture ok, parsed 136/136

No violations.

## review (dark)

Elements 120 / reported 127 · harness 0 · ignored:a11y-hidden 7 · grid-edge 61→0 · unknown-background 0 · scroll-overflow 11 · computed-offset 1 · spacing-mixed 36 · violations **0**. capture ok, parsed 127/127

No violations.

## terminal (dark)

Elements 120 / reported 127 · harness 0 · ignored:a11y-hidden 7 · grid-edge 63→0 · unknown-background 0 · scroll-overflow 5 · computed-offset 1 · spacing-mixed 36 · violations **0**. capture ok, parsed 127/127

No violations.

## preview (dark)

Elements 0 / no count line · harness 0 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

Declared: native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated.

No violations.

## shortcuts (dark)

Elements 230 / reported 237 · harness 0 · ignored:a11y-hidden 7 · grid-edge 161→0 · unknown-background 0 · scroll-overflow 70 · computed-offset 1 · spacing-mixed 75 · violations **0**. capture ok, parsed 237/237

No violations.

## digest (dark)

Elements 258 / reported 265 · harness 0 · ignored:a11y-hidden 7 · grid-edge 212→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 2 · spacing-mixed 57 · violations **0**. capture ok, parsed 265/265

No violations.

## snippets (dark)

Elements 147 / reported 154 · harness 0 · ignored:a11y-hidden 7 · grid-edge 92→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 41 · violations **0**. capture ok, parsed 154/154

No violations.

## notes (dark)

Elements 148 / reported 155 · harness 0 · ignored:a11y-hidden 7 · grid-edge 92→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 42 · violations **0**. capture ok, parsed 155/155

No violations.

## quick-open (dark)

Elements 146 / reported 153 · harness 0 · ignored:a11y-hidden 7 · grid-edge 90→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 41 · violations **0**. capture ok, parsed 153/153

No violations.

## pick (dark)

Elements 122 / reported 129 · harness 0 · ignored:a11y-hidden 7 · grid-edge 67→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 36 · violations **0**. capture ok, parsed 129/129

No violations.

## preview-panel (dark)

Elements 110 / reported 117 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 32 · violations **0**. capture ok, parsed 117/117

No violations.

## browser-dock (dark)

Elements 110 / reported 117 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 32 · violations **0**. capture ok, parsed 117/117

No violations.

## browser-dock-chrome (dark)

Elements 118 / reported 125 · harness 0 · ignored:a11y-hidden 7 · grid-edge 60→0 · unknown-background 0 · scroll-overflow 19 · computed-offset 1 · spacing-mixed 34 · violations **0**. capture ok, parsed 125/125

No violations.

## browser-dock-error (dark)

Elements 118 / reported 125 · harness 0 · ignored:a11y-hidden 7 · grid-edge 60→0 · unknown-background 0 · scroll-overflow 19 · computed-offset 1 · spacing-mixed 34 · violations **0**. capture ok, parsed 125/125

No violations.

## tabs (dark)

Elements 147 / reported 154 · harness 0 · ignored:a11y-hidden 7 · grid-edge 94→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 40 · violations **0**. capture ok, parsed 154/154

No violations.

## provider (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 360 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## model (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 368 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## worktrees (dark)

Elements 663 / reported 671 · harness 0 · ignored:a11y-hidden 8 · grid-edge 596→0 · unknown-background 0 · scroll-overflow 427 · computed-offset 2 · spacing-mixed 131 · violations **0**. capture ok, parsed 671/671

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## language (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 368 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## tool-shell (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 363 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## notifications (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 360 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## font (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 365 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## web-search (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 360 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## keyboard-shortcuts (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 345 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## mcp-servers (dark)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 358 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## transcript (light)

Elements 233 / reported 240 · harness 0 · ignored:a11y-hidden 7 · grid-edge 188→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 2 · spacing-mixed 47 · violations **0**. capture ok, parsed 240/240

No violations.

## transcript-bottom (light)

Elements 232 / reported 239 · harness 0 · ignored:a11y-hidden 7 · grid-edge 188→0 · unknown-background 0 · scroll-overflow 23 · computed-offset 2 · spacing-mixed 47 · violations **0**. capture ok, parsed 239/239

No violations.

## home (light)

Elements 110 / reported 117 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 32 · violations **0**. capture ok, parsed 117/117

No violations.

## settings (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 361 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## appearance (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 331 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## extensions (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 357 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## about (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 354 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## timeline (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 342 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## palette (light)

Elements 200 / reported 207 · harness 0 · ignored:a11y-hidden 7 · grid-edge 143→0 · unknown-background 0 · scroll-overflow 37 · computed-offset 1 · spacing-mixed 60 · violations **0**. capture ok, parsed 207/207

No violations.

## search-all (light)

Elements 239 / reported 246 · harness 0 · ignored:a11y-hidden 7 · grid-edge 192→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 2 · spacing-mixed 50 · violations **0**. capture ok, parsed 246/246

No violations.

## model picker (light)

Elements 129 / reported 136 · harness 0 · ignored:a11y-hidden 7 · grid-edge 77→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 38 · violations **0**. capture ok, parsed 136/136

No violations.

## review (light)

Elements 120 / reported 127 · harness 0 · ignored:a11y-hidden 7 · grid-edge 61→0 · unknown-background 0 · scroll-overflow 11 · computed-offset 1 · spacing-mixed 36 · violations **0**. capture ok, parsed 127/127

No violations.

## terminal (light)

Elements 120 / reported 127 · harness 0 · ignored:a11y-hidden 7 · grid-edge 63→0 · unknown-background 0 · scroll-overflow 5 · computed-offset 1 · spacing-mixed 36 · violations **0**. capture ok, parsed 127/127

No violations.

## preview (light)

Elements 0 / no count line · harness 0 · ignored:a11y-hidden 0 · grid-edge 0→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 0 · spacing-mixed 0 · violations **0**. native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated

Declared: native-panel: the preview panel is native, so it cannot be captured offscreen; no frame is fabricated.

No violations.

## shortcuts (light)

Elements 230 / reported 237 · harness 0 · ignored:a11y-hidden 7 · grid-edge 161→0 · unknown-background 0 · scroll-overflow 70 · computed-offset 1 · spacing-mixed 75 · violations **0**. capture ok, parsed 237/237

No violations.

## digest (light)

Elements 258 / reported 265 · harness 0 · ignored:a11y-hidden 7 · grid-edge 212→0 · unknown-background 0 · scroll-overflow 56 · computed-offset 2 · spacing-mixed 57 · violations **0**. capture ok, parsed 265/265

No violations.

## snippets (light)

Elements 147 / reported 154 · harness 0 · ignored:a11y-hidden 7 · grid-edge 92→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 41 · violations **0**. capture ok, parsed 154/154

No violations.

## notes (light)

Elements 148 / reported 155 · harness 0 · ignored:a11y-hidden 7 · grid-edge 92→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 42 · violations **0**. capture ok, parsed 155/155

No violations.

## quick-open (light)

Elements 146 / reported 153 · harness 0 · ignored:a11y-hidden 7 · grid-edge 90→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 41 · violations **0**. capture ok, parsed 153/153

No violations.

## pick (light)

Elements 122 / reported 129 · harness 0 · ignored:a11y-hidden 7 · grid-edge 67→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 36 · violations **0**. capture ok, parsed 129/129

No violations.

## preview-panel (light)

Elements 110 / reported 117 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 32 · violations **0**. capture ok, parsed 117/117

No violations.

## browser-dock (light)

Elements 110 / reported 117 · harness 0 · ignored:a11y-hidden 7 · grid-edge 57→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 32 · violations **0**. capture ok, parsed 117/117

No violations.

## browser-dock-chrome (light)

Elements 120 / reported 127 · harness 0 · ignored:a11y-hidden 7 · grid-edge 62→0 · unknown-background 0 · scroll-overflow 19 · computed-offset 1 · spacing-mixed 34 · violations **0**. capture ok, parsed 127/127

No violations.

## browser-dock-error (light)

Elements 118 / reported 125 · harness 0 · ignored:a11y-hidden 7 · grid-edge 60→0 · unknown-background 0 · scroll-overflow 19 · computed-offset 1 · spacing-mixed 34 · violations **0**. capture ok, parsed 125/125

No violations.

## tabs (light)

Elements 147 / reported 154 · harness 0 · ignored:a11y-hidden 7 · grid-edge 94→0 · unknown-background 0 · scroll-overflow 0 · computed-offset 1 · spacing-mixed 40 · violations **0**. capture ok, parsed 154/154

No violations.

## provider (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 360 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## model (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 368 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## worktrees (light)

Elements 663 / reported 671 · harness 0 · ignored:a11y-hidden 8 · grid-edge 596→0 · unknown-background 0 · scroll-overflow 427 · computed-offset 2 · spacing-mixed 131 · violations **0**. capture ok, parsed 671/671

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## language (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 368 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## tool-shell (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 363 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## notifications (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 360 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## font (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 365 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## web-search (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 360 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## keyboard-shortcuts (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 345 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

## mcp-servers (light)

Elements 533 / reported 541 · harness 0 · ignored:a11y-hidden 8 · grid-edge 457→0 · unknown-background 0 · scroll-overflow 358 · computed-offset 1 · spacing-mixed 115 · violations **0**. capture ok, parsed 541/541

Separators: 15/15 head bands counted · 14 sections · extra heads Enabled models (in Model) · Provider 1 · Model 1 · Enabled models 0 · Worktrees 1 · Language 1 · Tool shell 1 · Notifications 1 · Timeline 1 · Appearance 1 · Font 1 · Web search 1 · Keyboard shortcuts 1 · MCP servers 1 · Extensions 1 · About 1.

No violations.

