# Wave 104 — the composer bar, unpacked

Owner, second zoom: "too crowded and stuffed. that bar." Five boxed controls, a long hint and a clipped model id
share one 40px row.

T3's composer is calm because it shows almost nothing: an input, a model, a send, and a menu for the rest.

## Target row

```
[ model ▾ ]                                        [ ⋯ ] [ Send ]
```

- **Visible by default:** model (text + caret, no border), overflow `⋯`, Send. Nothing else.
- **Overflow menu:** build/plan mode, attach, snippets, and anything else currently boxed — each with its chord.
- **Mode is not a chip in the row.** If a mode is non-default, show it once as a small muted prefix inside the
  input line (`plan`), never as a filled toggle competing with the primary action.
- **Hint:** gone from the bar. A blocking reason replaces the placeholder text (`Choose a model to write…`) and
  keeps `aria-describedby`; a shortcut hint appears only on first use and fades.
- **Weight:** model at `--p-fg-2`, overflow icon `--p-fg-3` until hover, Send is the only accent-filled element and
  only when enabled.

## Tests

- The bar renders exactly three interactive children at rest: model, overflow, send.
- Opening the overflow exposes mode/attach/snippets with their chords and traps focus, Escape closes.
- A blocking reason appears in the placeholder and is described by aria-describedby; no separate hint node exists
  in the bar.
- Send is the only element carrying the accent fill class in that row.
- Nothing in the row clips mid-word at the 1024 minimum.

## Rules

Tokens only. Own the composer row and its menu; do not edit rail tabs, transcript, panes or overlays. Every file ≤
200 lines. Four gates in the foreground with exit codes, then capture the transcript in both themes plus one frame
with the overflow open.
