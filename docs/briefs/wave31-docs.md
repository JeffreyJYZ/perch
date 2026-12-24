# Wave 31 — make the claim checkable: inventory refresh and the app's README

**Load `crust` and `modern-web-guidance` first.** Two lanes, docs only, no source edits.

| lane | owns | does |
| --- | --- | --- |
| inventory | `docs/design/opencode-features.md` | re-verdict all 106 rows against today's tree |
| readme | `README.md` (new) | the app a person can run |

## inventory

- Read `src/protocol/commands.ts`, `src/rpc/extra.ts`, `public/ui/*`, `src/agent/loop/*` and the current
  `docs/design/opencode-features.md`. For **every** row, set the verdict to what the tree does today:
  `present` only when a person can reach it from the page, `partial` when a surface exists but is
  limited, `missing` otherwise, with the closing file for anything not present.
- Add a `blocked` state where the reason is external and name it in the row: terminal (no persistent
  pty without FFI/dependency), browser pane (no nested webview), office preview (no renderers),
  updater/pairing/SSH/WSL servers (crust/platform scope), voice (crust 0.2.5 microphone is bundle-only
  and this app has no capture UI yet).
- End with a counts table as **bullets**, never a markdown table (a status table gets read as feature
  rows by parity tooling): present, partial, missing, blocked, total.
- Do not soften a row: a handler nobody can reach is `missing`, not `present`.

## readme

- `README.md`: what perch is, that it is a crust app (Bun + system WebView, no Rust), install, run
  (`bun install`, `bun run dev`), build (`crust build`), test (`bun test`, `bun check`, `crust doctor`).
- A feature list grouped by surface — sessions, composer, tools, views, settings, desktop — each line
  naming what a person can do, not an internal module.
- A keys table: send, newline, slash commands, palette, settings, search, tabs, session cycling, rail
  toggle, debug bar, zoom. Read the defaults from `public/ui/keymap.js` and `public/ui/keys.js`, never
  from memory.
- A short architecture section: `main.ts` → `src/rpc.ts` → `src/agent/**`, the JSONL session store,
  the `ui-state` channel, the loopback HTTP server, and where the preview harness lives.
- A limits section that is honest: terminal, browser pane, office preview, turn-done notification needs
  the window hidden, `crust dev` denies microphone, the HTTP server is off by default, and the app is
  macOS-first.
- No badge, no emoji, no marketing adjectives. Plain prose and tables.

## Rules

No code edits · no network · `rg` not `grep` · report: the counts, the five blocked rows, and the README's
section list.
