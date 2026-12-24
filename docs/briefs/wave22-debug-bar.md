# Wave 22 — the debug bar: the run's own log, in the window

**Load `crust` and `modern-web-guidance` first.** One lane. Crust 0.2.6 writes `logs/app.jsonl` and
exposes `logging.tail` as a page plugin; the app already logs every dispatch through
`src/log.ts`. This makes that visible without a terminal.

Rows: **Debug bar** (missing) and **Export logs** (missing, page half).

| file | change |
| --- | --- |
| `public/ui/debug-bar.js` | new: bar, table, filters, copy |
| `public/ui/debug-bar.css` | new: 11px mono rows, hairline, no shadow |
| `public/ui/debug-bar.test.js` | new |
| `public/index.html` | `#debug-host` before `#banner`, and its stylesheet link |
| `public/ui/app.js` | `mountDebugBar(byId("debug-host"), ctx)` |
| `public/ui/keys.js` | chord `debug` default `mod+shift+d` |
| `public/ui/keymap.js` | add `debug` to the bindable actions and grammar if needed |
| `crust.config.ts` | `logging` capability, action `logging:tail`, granted to `main` |

## behaviour

- ⌘⇧D toggles a bottom bar 200px tall, full width, above the composer: hairline top, `--bg-deep`,
  scrolls internally. The composer stays visible and usable; toggling must not move the transcript's
  scroll position more than the layout change requires.
- The bar calls `window.crust.invoke("logging", "tail", { limit: 200, level? })` — the three-argument
  plugin form, since this is a plugin namespace, not an app command. It refreshes every 2s **only while
  open and visible**, and stops on close.
- Rows: `time · LEVEL · source · event · msg`, 11px mono, columns aligned; `warn` in a soft yellow,
  `error` in `--danger`, everything else `--text-muted`. A row's fields beyond the six are visible in a
  `title` attribute, never dumped inline.
- Filters: a level select (`debug` and above by default), a source select (`all`, `app`, `bridge`,
  `page`), and a `Copy` button that copies the visible rows as text.
- A refusal (missing grant, plugin absent) draws one line in the bar, verbatim, and stops retrying.
- Empty: `No log lines yet.`

## tests

- Opening calls `logging.tail` with the three-argument plugin form and closes cleanly; the interval stops.
- A level filter is passed through and rendered rows match it.
- A refusal is drawn verbatim in the bar and the bar does not retry.
- `Copy` copies exactly the visible rows.
- The chord resolves through `keymap.js` like every other action (default `mod+shift+d`).

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app, never move the cursor · `rg` not `grep` · report the `logging.tail` answer shape you observed in
the type, the capability line, and the four exit codes.
