# Token drift: `public/ui/*.css`

Read-only. 99 shipped sheets, excluding `tokens.css`/`tokens-extra.css`, which own the literals. Counts are declarations, not selectors, except the spacing table, which counts value hits across 187 declarations. No source edited.

## Top three

| # | Drift | Count |
| --- | --- | --- |
| 1 | Spacing as raw px instead of `--p-space-*`, 187 of them off the 4px grid | 317 |
| 2 | Font size as a hardcoded px magnitude instead of `--p-type-*` | 214 |
| 3 | Legacy colour aliases (`--text-*`, `--line`, `--bg-*`) instead of `--p-fg-*`/`--p-line`/`--p-bg-*` | 555 |

## 1. Font sizes: 214 non-token, 62 tokenised

136 `font-size: calc(N * var(--scale))`, 64 `font: calc(N * var(--scale))/lh family`, 14 plain literal. `--scale` zooming is legitimate; the drift is the magnitude inside it, since `calc(var(--p-type-xs-size) * var(--scale))` says the same thing through the token. Hot files: panels.css 9, review-pane.css 9, home-empty.css 8, home.css 8, session-details.css 8.

| Value | Count | Token | Verdict |
| --- | --- | --- | --- |
| 11px | 74 | `--p-type-micro-size` | drift |
| 12px | 65 | `--p-type-xs-size` | drift |
| 13px | 36 | `--p-type-sm-size` | drift |
| 10px | 31 | none | drift |
| 14px | 1 | `--p-type-md-size` | drift |
| 9px, 12.5px, 15px, 20px | 7 | none | drift |

## 2. Spacing: 317 raw px, 187 off-grid

Of 484 non-token spacing declarations, 167 are `0`/`auto`. The rest carry px: 154 plain, 33 in `calc(* var(--scale))`, 130 on-grid but literal. Hot: home.css 10, review-pane.css 9, sidebar.css 9, snippets-picker.css 9.

| Off-grid | Hits | Verdict |
| --- | --- | --- |
| 6px | 70 | drift |
| 10px | 41 | drift |
| 2px | 32 | drift |
| 5px | 17 | drift |
| 14px | 14 | drift |
| 1px | 12 | drift, except where it paints a hairline |
| 3px, 7px, 18px, 9px, 22px | 26 | drift |
| -1px | 2 | exception, visually-hidden clip |

## 3. Colours: 0 literals, 555 alias refs

No hex and no `rgb()`/`hsl()` outside the theme files. The drift is naming: `public/style.css:12-25` maps a second vocabulary onto `--p-base-*`, so every sheet picks a dialect.

| Legacy | Refs | Should be | Verdict |
| --- | --- | --- | --- |
| `--text-base` | 101 | `--p-fg-1` | drift |
| `--line` | 97 | `--p-line` | drift |
| `--text-muted` | 94 | `--p-fg-2` | drift |
| `--text-faint` | 89 | `--p-fg-3` | drift |
| `--line-strong` | 45 | `--p-line-strong` | drift |
| `--bg-hover` | 33 | no `--p-` hover step, gap | drift |
| `--accent`, `--bg-deep` | 52 | `--p-accent`, `--p-bg-*` | drift |
| `--danger`, `--bg-base`, `--bg-layer` | 44 | `--p-danger`, `--p-bg-*` | drift |
| hairline: `--p-line` `#26303d` vs `--p-base-line` `#404040` | dark only | one role, two values | drift |

## 4. Radii, shadows, gradients

| Item | Count | Verdict |
| --- | --- | --- |
| literal `border-radius: 4px`, and 6/5/8/3/2px | 27 | drift: duplicates `--p-radius`, or no `--p-` step exists |
| `var(--radius, 4px)` restating the value | 50 | drift |
| 999px and 50% | 7 | exception, pill and circle |
| `box-shadow` with literal geometry | 3 | drift: `session-peek.css:14`, `terminal.css:14`, `transcript-nav.css:34` |
| `box-shadow` tinted from a legacy var | 3 | drift: `composer.css:95`, `transcript-nav.css:14,20` |
| `box-shadow` from `--p-shadow-*`, and 2 mask gradients | 4 | exception |

## 5. `!important` and cross-sheet duplication

| Item | Count | Verdict |
| --- | --- | --- |
| live `!important` | 13 | 12 exception (9 `file-actions.css:78-86` clip, 3 invariant zeros); `settings-wave107.css:72` drift, it "outguns" the per-module margins |
| selectors in 2+ sheets | 31 | drift: review 5 (`.rp-close` in 3 sheets), snippets 4, projects 4, `#settings .settings .provider-accounts` (`settings-wave103.css:67` + `settings-wave107.css:14,48`), `.appearance-accent-label`, `.pick-dialog`, `.pick-input`, `.transcript`, `.control-note`, `.worktree-name` |

## 6. Negative margins: 2, both exception

| file:line | Use | Verdict |
| --- | --- | --- |
| `file-actions.css:83`, `sidebar-view.css:17` `margin: -1px` | visually-hidden clip | exception |
