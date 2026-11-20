# Wave 15b — what the first real frame says is wrong

The preview harness (`bun scripts/preview.ts`) renders the page with a stubbed bridge, and
`docs/design/preview/desktop.png` is the frame. Five defects are visible in it and none of them need a
new feature.

**Load `crust` and `modern-web-guidance` first.** Do not touch `public/ui/app.js`, `public/ui/composer.css`
or `public/index.html` — the palette lane owns those this wave.

| # | defect in the frame | fix | files |
| --- | --- | --- | --- |
| 1 | tool head reads `readok`, `bashok` — name and status glued | name left, status right in a flex row with `space-between`; the status keeps its own span and lowercase | `public/ui/transcript-items.js`, `public/ui/transcript.css` |
| 2 | every sidebar row shows `Rename Delete`, so each row is two lines of chrome | actions reveal on row hover and on `:focus-within`, stay in the DOM and keyboard reachable, sit right-aligned on one line | `public/ui/sidebar.js`, `public/ui/sidebar.css` |
| 3 | unread marker is a filled blue circle floating above the title | one 10px muted count, right-aligned in the title row, dot only when the count is zero-sized; never wraps | `public/ui/sidebar.js`, `public/ui/sidebar.css` |
| 4 | jobs and schedules render as raw text under the composer | a compact dock **above** the composer: hairline top, 11px, `1 running` + command + ghost Stop per row; use flex `order` so no markup moves; empty = hidden | `public/ui/jobs.js`, `public/ui/schedule.js`, `public/ui/panels.css` |
| 5 | the banner can grow the layout when it speaks | reserve one 16px line, 11px `--danger`, truncate with ellipsis, never reflow the composer | `public/ui/panels.css` |

## Rules that matter

- `.main` is already `display: flex; flex-direction: column`, so `order` on `#jobs-host`, `#schedule-host`,
  `#composer` and `#banner` puts the dock where it belongs without editing `index.html`.
- The action buttons keep their accessible names; reveal with opacity/visibility, never `display: none`
  on something focusable.
- No new colour outside the tokens in `docs/design/opencode-reference.md`.
- Tests: a tool head renders name and status as separate nodes with the status content `ok`; a sidebar
  row's actions are present but not visible without hover/focus (assert the class and `aria-hidden`
  policy you choose); a dock row exists for one job and the dock is hidden when the list is empty.

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report each defect with the rule that fixes it and the four codes.
