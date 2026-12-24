# Wave 100 — chips that read as state, not as buttons competing for attention

Zoom of the composer meta row: `BUILD` is a white slab with black text, the model chip is full-saturation blue
and clips mid-glyph (`baidu/ernie-5.5-flash-p`), and five boxed controls plus a long hint all sit at the same
weight in one row.

## Job

1. **One control recipe** for every chip in that row: no border by default, `--p-bg-raised` on hover,
   `--p-accent-soft` plus accent text when selected, `--p-fg-2` text when idle. Delete the white-fill variant.
2. **Selected means quiet:** selected chip = raised surface + accent text + accent hairline, never a filled slab
   with inverted text. The loudest pixel on the row must be the composer input, not a mode toggle.
3. **Model chip:** show the short model name (`ernie 5.5 flash`), keep the full id in `title` and the aria label,
   and clip with a real ellipsis at a token width so it never cuts mid-word.
4. **Hint:** one step down the ramp (`--p-fg-3`), no box, separated from the chip cluster by space, and it
   truncates with an ellipsis rather than a hard clip. When the hint is the disabled reason it keeps its
   aria-describedby.
5. **Count:** the row carries at most build/plan, model, and one action cluster; `Attach` and `Snippets` lose
   their borders and become text actions until hovered.

## Tests

Selected chip carries the accent classes and no inverted fill; idle chip has no border; model chip text is the
short name while `title` holds the full id; a long model id ends in `…`; hint uses the faint token and carries
`aria-describedby` when it explains a disabled Send.

## Rules

Tokens only. Every file ≤ 200 lines. Do not touch the rail tabs (a sibling lane owns those), the transcript,
panes or overlays. Four gates in the foreground with exit codes, then re-capture the transcript in both themes.
