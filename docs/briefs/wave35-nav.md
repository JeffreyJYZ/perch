# Wave 35 — moving through a conversation and a history

**Load `crust` and `modern-web-guidance` first.** One lane. Rows: **Focus input**, **Back and forward**,
**Previous/next message**, **Add selection to context**.

| file | change |
| --- | --- |
| `public/ui/keys.js`, `keymap.js` | three new bindable chords |
| `public/ui/app.js` | session history stack |
| `public/ui/transcript.js`, `transcript.css` | message navigation, selection quote |
| tests | keys, app history, transcript nav |

## focus input

- `focusInput`, default `mod+l`: focus the composer textarea with the caret at the end, select nothing,
  scroll it into view. Works from anywhere in the page including the rail; does nothing while a dialog
  (palette, model picker, search) is open.

## back and forward

- `historyBack` `mod+alt+left`, `historyForward` `mod+alt+right`: a stack of sessions visited in this
  window. Opening a session pushes the previous one; back pops to it without pushing again; forward
  returns. Opening a session by any path (rail, tab, home, palette) records history — one recorder, not
  four.
- The stack holds 20, is memory-only, and clears on reload.
- Tests: A→B→C then back twice gives B then A; forward gives B; opening a new session after going back
  drops the forward entries; repeated opens of the same session do not stack.

## previous/next message

- `previousMessage` `alt+up`, `nextMessage` `alt+down`: move the transcript viewport to the previous or
  next message boundary (a `.tr-item`), keeping ~16px of context above it, and mark the landed item with
  a 1.5s `is-flash` class that fades — no colour-only signal beyond that flash, and the key does not
  steal focus from the composer.
- At the first/last message the key does nothing; it never wraps.
- Tests: from the tail, `alt+up` scrolls to the previous item's offset minus 16 and adds the class; at the
  first item a second press leaves scrollTop unchanged; `alt+down` returns.

## selection quote

- Selecting text inside a `.tr-body` shows a small floating `Quote selection` button 8px above the
  selection; clicking appends `> ` lines of the selection to the composer draft and focuses it, using the
  existing quote path. Escape or a click elsewhere dismisses it. A collapsed selection shows nothing.
- Tests: a selection draws one button; clicking writes the quoted lines and focuses the composer;
  Escape removes it.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the chords, the history shape, the flash class, and the four exit codes.
