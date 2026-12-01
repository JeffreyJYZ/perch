# Visual preview harness

Render the real page without launching the desktop app or connecting a backend.

```
bun scripts/preview.ts        # http://127.0.0.1:4317/
```

The server serves `public/` on `127.0.0.1:4317` with explicit content types and a no-store header.
`/` is `public/index.html` with one classic `<script src="/preview-stub.js">` inserted at the start
of `<body>`. Classic scripts run during parsing; the app's module scripts are deferred, so
`window.crust` is ready before `theme.js` and `app.js` execute. CSS and markup changes in `public/`
are reflected on refresh — the wrapper is rebuilt from the file on every request.

## Stub answers

`window.crust` exposes `ready`, `invoke(name, args)` and a debug record at `window.__preview`
(`calls`, `handlers`, `sessions`, `transcript`). The two-argument app form is the only form; an
unknown name still resolves, so no page call ever shows a refusal note.

| command | answer |
| --- | --- |
| `session.list` | 4 sessions, each with title, worktree, model and timestamps |
| `session.new` | new `SessionMeta` for the chosen worktree |
| `session.open` | `{ meta, items }` — 12 items for the first session, consistent prefixes for the others |
| `session.rename` / `session.delete` / `cancel` / `permission.answer` | `true`, with in-memory state updated |
| `session.export` | `{ ok: true, path }` |
| `session.stats` | turns, tool calls, failures, tokens |
| `session.move` | updated `SessionMeta` |
| `prompt` | appends a user item, a preview reply and an idle status to that session |
| `poll` | tail probe returns the replay cursor; later polls return new events with a usage meter |
| `settings.get` / `settings.save` | theme `dark`, fontSize `13`, keyStored `true`, base URL, model, chords |
| `model.list` | 3 models with names, context windows, pricing and one vision model |
| `worktree.pick` | `{ path: "~/dev/apps/perch-crust" }` |
| `diff` / `compact` / `undo` | typed ok answers with a unified diff, a summary and a restored path |
| `jobs` | `{ ok: true, jobs }` — 2 jobs, one running; `kill` and `output` also answer |
| `schedule` | `{ ok: true, entries }` — 1 entry; `add`/`create`/`save` and `cancel` also answer |
| `unread.list` / `unread.seen` | per-session counts; `seen` clears the count and returns the cursor |

Transcript composition: user and assistant prose, one reasoning disclosure, three tool cards (one
with a unified diff preview), one assistant message with a fenced `diff` block, and one note.

## Captures

Private session, one viewport at a time:

```
agent-browser session id --scope worktree --prefix perch-preview
agent-browser --session perch-preview-0be3dd9f2601 set viewport 1440 900
agent-browser --session perch-preview-0be3dd9f2601 open http://127.0.0.1:4317/
agent-browser --session perch-preview-0be3dd9f2601 wait --text "Fix poll cursor after reload"
agent-browser --session perch-preview-0be3dd9f2601 screenshot docs/design/preview/desktop.png
agent-browser --session perch-preview-0be3dd9f2601 set viewport 900 640
agent-browser --session perch-preview-0be3dd9f2601 screenshot docs/design/preview/narrow.png
agent-browser --session perch-preview-0be3dd9f2601 close
```

`desktop.png` is 1440x900; `narrow.png` is 900x640. The session was closed and the server stopped
after capture — nothing listens on port 4317.

## Native preview in the capture matrix

`bun scripts/capture-surfaces.ts` shoots the documented surfaces through `window.capture` with
`testing.activation: "none"`, so no window takes focus. Every row carries an `accent` column:
`PERCH_ACCENT=green` sets the default hue before first paint, so both themes are shot with the same
restrained accent. The `preview` row is reported as
`native-panel`: the panel crust's `preview` plugin shows is a native sibling view, absent from the
app's own webview render, so an offscreen webview capture cannot see it. No frame is fabricated for
that row. The webview refusal skin in `public/ui/preview-skin.js` is not mounted by the running app,
so it is not offered as a `preview-refusal` frame either. `native-panel` is a recorded limitation,
not a missing seam.

## Which frames are evidence

Only `<surface>-<theme>-real.png` is current: 32 surfaces × dark and light, written by
`bun scripts/capture-surfaces.ts`, 64 files. These are the frames `claims-audit.md` and
`geometry-report.md` cite. Ten of those surfaces are the settings pane's own sections —
`provider`, `models`, `worktrees`, `language`, `tool-shell`, `notifications`, `font`,
`web-search`, `keyboard-shortcuts`, `mcp-servers` — so a rule that only paints in one
section is visible in a frame instead of living in a sheet nobody photographed.

Every other PNG here predates the UI rebuild and is history, not evidence — `desktop.png`,
`narrow.png`, `real-*.png`, `settings-*.png`, `transcript-harness*.png`, and the bare
`<surface>-real.png` files from before the matrix took a theme column. They show the old UI, so a
finding read off one of them is a finding about code that no longer exists. Use them only to see what
changed.
