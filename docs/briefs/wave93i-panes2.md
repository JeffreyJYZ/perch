# Wave 93i — review, terminal, preview, browser surfaces

**Load `crust` first.** HEAD `a0bb2da`. Target: `docs/design/mock/shell.png`. Tokens in `public/ui/tokens.css`.

## Owns

These surfaces and nothing else:

- Review pane: file list, per-file diff, accept/reject controls, empty and error states.
- Terminal pane: session rows, command line, output, exit state.
- Preview pane and browser pane: frame chrome, empty state, loading, refusal state.
- The tabs strip that hosts these panes, if it is styled separately.

## Not yours

Rail, header, composer (chrome lane — landed). Transcript rows (landed). Right pane, overlays, dialogs (landed).
Settings, home/welcome, onboarding. `public/index.html`, `transcript.css`, `chrome*.css`, `panes.css`,
`overlay.css` — do not edit any of them.

## How

- New styling in new files: `public/ui/review.css`, `terminal.css`, `preview.css` (split further at 200 lines),
  each registered from your own module with one stable link id, tested once across two mounts.
- Colour, type, space, radius, hairline from `--p-` tokens only. No literal hex, no shadows.
- Mono for diffs, commands, paths, metrics. Sans for prose only.
- Diff styling must agree with the transcript's blocks: same add/delete tints, same gutter glyphs, same hunk
  colour. Reuse the transcript's classes where they already exist rather than forking a second diff look.
- Terminal: dense rows, tabular, caret drawn, output in the muted ramp, errors in danger.
- Preview/browser: a refusal is a designed state with the reason and the next step, never raw error text.

## Tests

DOM tests per surface: review renders rows with add/delete classes and its empty state; terminal renders a
command with exit state and a failed exit uses danger; preview refusal shows reason and one action; single
stylesheet link per file after two mounts.

## Rules

`rg`, never `grep`. No new dependencies. Every file ≤ 200 lines including tests. Four gates in the foreground
with exit codes. Do not launch the app, do not touch `docs/design/`.

## Report

Files with line counts, quoted assertions, four exit codes, tokens added.
