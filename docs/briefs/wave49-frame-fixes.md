# Wave 49 — frame defects from the first ai-client-oss pass

**Load `crust` and `modern-web-guidance` first.** HEAD is the re-skin tree; frames are in
`docs/design/preview/real-dark.png`, `real-light.png`, `real-settings.png`. Reference:
`docs/design/ai-client-oss-reference.md`. No app launches from you, no network.

## Defect 1 — the rail tab row overflows its rail

`real-dark.png`: `SOURCES` runs past the 208px rail and sits on the main head's `SESSION` label.
`public/ui/file-tree.css` `.rail-tabs` is a no-wrap flex with a 14px gap. Make the row wrap inside the
rail: `flex-wrap: wrap`, `row-gap: 4px`, `column-gap: 12px`, and give each `.rail-tab` `min-width: 0` plus
`overflow: hidden; text-overflow: ellipsis`. A tab must never paint outside the rail at any media-query
width, and no rule may widen the rail.

## Defect 2 — the empty composer is twice the height it should be

Both themes: the field is ~80px tall with no text. `public/ui/composer.css` only sets `min-height: 3.1em`
and nothing sets a ceiling, and `public/ui/composer.js` has no auto-grow. Set the empty height to
`calc(44px * var(--scale))`, `max-height: calc(160px * var(--scale))`, and add auto-grow in `composer.js`:
on `input`, set `height: auto` then `height = min(scrollHeight, 160 * scale)`, and re-apply on clear and on
a queued prompt landing. Use `field-sizing: content` behind `@supports` if you prefer, but keep the JS path
as the fallback. Tests: an empty composer is 44px; three lines grow it; twenty lines clamp at 160.

## Defect 3 — the worktree row clips its actions

`real-settings.png`: `Switch` is cut by the drawer's right edge. `public/ui/settings-rows.css`
`.worktree-row` is a single flex line. Make it wrap: `flex-wrap: wrap`, the name `flex: 1 1 100%` so it
takes its own line when the drawer is narrow, the actions `flex-shrink: 0` with `margin-left: auto`. At
340px every action must be fully visible.

## Defect 4 — one field label breaks the casing rule

`real-settings.png`: `Model` is sentence case while `BASE URL`, `API KEY`, `ENABLED MODELS` and `WORKTREES`
are uppercase. In `public/ui/settings-pane.css` make settings field labels uppercase 10px at `0.08em` in
`--text-faint`, so a label added later cannot drift. Keep the accessible name as it is
(`aria-label="Model"`), and do not change test-visible text nodes to achieve casing.

## Rules

200-line cap per file · four gates in the foreground with exit codes · no network · no app launch ·
`rg` not `grep` · report the four rules, the composer height test output, and the four exit codes.
