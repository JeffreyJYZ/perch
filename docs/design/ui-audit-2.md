# Wave 93 — UI audit, part 2: duplication tables

Companion to `ui-audit.md`. Scope: `public/style.css`, `public/style-layout.css`, and all `public/ui/*.css` at HEAD `b50583d`. Counts are occurrences of the exact declaration, not distinct selectors. Read-only; no source edited. Counts predate a concurrent session's `public/ui/tokens.css`; re-run after that lands.

## The 100 most duplicated CSS declarations

| # | Count | Declaration |
| --- | --- | --- |
| 1 | 88 | `color: var(--text-faint)` |
| 2 | 78 | `color: var(--text-muted)` |
| 3 | 78 | `color: var(--text-base)` |
| 4 | 71 | `display: flex` |
| 5 | 70 | `border: 1px solid var(--line)` |
| 6 | 51 | `border-radius: var(--radius, 4px)` |
| 7 | 48 | `cursor: pointer` |
| 8 | 47 | `margin: 0` |
| 9 | 47 | `align-items: center` |
| 10 | 46 | `overflow: hidden` |
| 11 | 39 | `white-space: nowrap` |
| 12 | 39 | `text-transform: uppercase` |
| 13 | 38 | `background: transparent` |
| 14 | 37 | `font-size: calc(12px * var(--scale))` |
| 15 | 37 | `font-size: calc(11px * var(--scale))` |
| 16 | 32 | `min-width: 0` |
| 17 | 32 | `letter-spacing: 0.1em` |
| 18 | 32 | `border: 0` |
| 19 | 30 | `text-overflow: ellipsis` |
| 20 | 28 | `gap: 8px` |
| 21 | 26 | `font: inherit` |
| 22 | 25 | `display: grid` |
| 23 | 24 | `font: calc(11px * var(--scale))/1.5 var(--mono)` |
| 24 | 24 | `font-size: calc(10px * var(--scale))` |
| 25 | 24 | `background: var(--bg-deep)` |
| 26 | 23 | `overflow-wrap: anywhere` |
| 27 | 21 | `width: 100%` |
| 28 | 21 | `flex: 1 1 auto` |
| 29 | 21 | `flex: 0 0 auto` |
| 30 | 20 | `padding: 0` |
| 31 | 20 | `font-size: calc(13px * var(--scale))` |
| 32 | 19 | `display: block` |
| 33 | 19 | `background: var(--bg-layer)` |
| 34 | 18 | `overscroll-behavior: contain` |
| 35 | 18 | `border-color: var(--line-strong)` |
| 36 | 18 | `background: var(--bg-base)` |
| 37 | 17 | `line-height: 1.5` |
| 38 | 17 | `gap: 6px` |
| 39 | 17 | `background: var(--bg-hover)` |
| 40 | 16 | `list-style: none` |
| 41 | 16 | `justify-content: space-between` |
| 42 | 16 | `border-radius: 4px` |
| 43 | 15 | `overflow-y: auto` |
| 44 | 15 | `color: var(--danger)` |
| 45 | 13 | `box-sizing: border-box` |
| 46 | 13 | `border-bottom: 1px solid var(--line)` |
| 47 | 13 | `background: none` |
| 48 | 12 | `min-height: 0` |
| 49 | 12 | `gap: 12px` |
| 50 | 12 | `flex-direction: column` |
| 51 | 12 | `border-top: 1px solid var(--line)` |
| 52 | 12 | `align-items: baseline` |
| 53 | 11 | `font: calc(10px * var(--scale))/1.5 var(--mono)` |
| 54 | 11 | `flex-shrink: 0` |
| 55 | 10 | `white-space: pre-wrap` |
| 56 | 10 | `text-align: left` |
| 57 | 10 | `padding: 6px 8px` |
| 58 | 10 | `padding: 4px 10px` |
| 59 | 10 | `flex-wrap: wrap` |
| 60 | 9 | `overflow: auto` |
| 61 | 9 | `min-inline-size: 0` |
| 62 | 9 | `font: calc(12px * var(--scale))/1.5 var(--mono)` |
| 63 | 9 | `font-family: var(--mono)` |
| 64 | 9 | `display: none` |
| 65 | 9 | `color: inherit` |
| 66 | 9 | `border-radius: 6px` |
| 67 | 9 | `border-radius: 0` |
| 68 | 8 | `position: absolute` |
| 69 | 8 | `padding: 10px 12px` |
| 70 | 8 | `margin: 0 auto` |
| 71 | 8 | `line-height: 1.4` |
| 72 | 8 | `flex: 1` |
| 73 | 7 | `padding: 2px 8px` |
| 74 | 7 | `opacity: 0` |
| 75 | 7 | `font-variant-numeric: tabular-nums` |
| 76 | 7 | `font-size: calc(10px * var(--scale, 1))` |
| 77 | 6 | `padding: 5px 12px` |
| 78 | 6 | `min-height: 30px` |
| 79 | 6 | `letter-spacing: 0.08em` |
| 80 | 6 | `justify-self: end` |
| 81 | 6 | `inline-size: 100%` |
| 82 | 6 | `gap: calc(12px * var(--scale, 1))` |
| 83 | 6 | `font: calc(13px * var(--scale))/1.5 var(--mono)` |
| 84 | 6 | `border: 1px solid var(--line-strong, #444)` |
| 85 | 6 | `background: rgba(0, 0, 0, 0.6)` |
| 86 | 5 | `position: relative` |
| 87 | 5 | `position: fixed` |
| 88 | 5 | `padding: 2px 6px` |
| 89 | 5 | `margin: 8px 0` |
| 90 | 5 | `margin: 2px 0` |
| 91 | 5 | `line-height: 1` |
| 92 | 5 | `gap: 2px` |
| 93 | 5 | `gap: 16px` |
| 94 | 5 | `font-weight: 500` |
| 95 | 5 | `font-size: calc(12px * var(--scale, 1))` |
| 96 | 5 | `display: inline-flex` |
| 97 | 5 | `border: 1px solid #2c313a` |
| 98 | 5 | `border-radius: var(--radius)` |
| 99 | 5 | `border-block-end: 1px solid var(--line)` |
| 100 | 4 | `text-decoration: underline` |

Top 10 alone total 657 repeated declarations. The first three (`color: var(--text-faint)`, `var(--text-muted)`, `var(--text-base)`) total 244 and are the clearest case for a shared text primitive; `border: 1px solid var(--line)` at 70 is the clearest case for a shared surface primitive.

## Token duplication counts

| Pattern | Count | Where it drifts |
| --- | --- | --- |
| `var(--scale, 1)` | 64 | token is defined at `public/style.css:38`; fallback never used |
| `var(--radius, 4px)` | 57 | token defined at `public/style.css:27` |
| `var(--line-strong, #444)` | 8 | stale fallback; live token is `#525252` / `#d4d4d4` |
| `var(--mono, ui-monospace, monospace)` | 7 | token defined at `public/style.css:8` |
| `var(--density-gap, 8px)` | 7 | local token, fine, but repeated in every transcript module |
| `var(--density-line-height, 1.5)` | 4 | same |
| `var(--canvas, #141416)` | 4 | stale fallback; live `--bg-base` is `#0a0a0a` |
| `var(--accent, #d99b55)` | 4 | stale amber; live `--accent` is `#60a5fa` |
| `var(--muted, #999)` | 3 | stale; live `--text-muted` is `#a3a3a3` |
| `var(--text, #eee)` | 2 | stale; live `--text-base` is `#f5f5f5` |
| `var(--surface, #1c1c1e)` | 2 | stale; live `--bg-deep` is `#171717` |
| `var(--surface-raised, #262629)` | 2 | stale; live `--bg-layer` is `#262626` |
| `var(--code-fill, var(--bg-deep))` | 2 | token defined at `public/style.css:26` |

## Color literal frequency

| Value | Count | Value | Count |
| --- | --- | --- | --- |
| `#444` | 8 | `#2c313a` | 7 |
| `rgba(0, 0, 0, 0.6)` | 7 | `#d99b55` | 4 |
| `#141416` | 4 | `#8b95a5` | 3 |
| `#999` | 3 | `#5b8cff` | 3 |
| `rgb(217 155 85 / 28%)` | 2 | `rgb(0 0 0 / 62%)` | 2 |
| `rgb(0 0 0 / 55%)` | 2 | `rgb(0 0 0 / 50%)` | 2 |
| `rgb(0 0 0 / 45%)` | 2 | `#f5f5f5` | 2 |
| `#eee` | 2 | `#eaf0ff` | 2 |
| `#e4e9f0` | 2 | `#d7dce3` | 2 |
| `#b8c0cc` | 2 | `#8fb4ff` | 2 |
| `#737373` | 2 | `#525252` | 2 |
| `#46c07a` | 2 | `#262629` | 2 |
| `#2563eb` | 2 | `#1c1c1e` | 2 |
| `#14171c` | 2 | `#0a0a0a` | 2 |

## Radius, shadow and font-size inventories

- Radius: 57× `var(--radius, 4px)`, 17× `4px`, 9× `6px`, 9× `0`, 6× `50%`, 5× `var(--radius)`, 4× `5px`, 3× `10px`, 2× `999px`, 2× `12px`, 1× `8px`, 1× `3px`, 1× `2px`.
- Shadow: 3× `inset 0 0 0 1px var(--accent)`, 2× `0 24px 64px rgb(0 0 0 / 55%)`, 2× `0 18px 60px rgb(0 0 0 / 45%)`, 1× each `inset 0 0 0 1px var(--line)`, `inset 0 0 0 1px transparent`, `0 8px 24px rgba(0, 0, 0, 0.35)`, `0 2px 10px rgba(0, 0, 0, 0.25)`, `0 -8px 24px rgb(0 0 0 / 35%)`.
- Scaled font sizes: 43× `12px`, 42× `11px`, 25× `13px`, 24× `10px`, 2× `9px`, 2× `15px`, 1× `14px`, 1× `20px`. Plus fallback-form `10px * var(--scale, 1)` 7×, `12px * var(--scale, 1)` 5×, `11px * var(--scale, 1)` 1×.
- Unscaled font declarations: 18 (see Typography in `ui-audit.md`).

## Clone pairs

- `public/ui/digest-dialog.css` / `public/ui/shortcuts-dialog.css`: 34 identical declarations; the diff is mostly the class prefix, width (`600px` vs `720px`) and dialog-specific content.
- `public/ui/file-quick-open.css` / `public/ui/session-search.css`: 38 identical declarations; the diff is class prefix, width (`620px` vs `720px`), max-height and gap (`2px` vs `12px`).
- `public/ui/snippets.css:4` and `public/ui/snippets-picker.css:3` both define `dialog.snippets-dialog` with their own `::backdrop` — one dialog, two stylesheets.
- Combined: 72 declarations duplicated by the two copy-paste pairs, all carrying the same stale fallback palette.
