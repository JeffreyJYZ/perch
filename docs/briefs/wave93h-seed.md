# Wave 93h — a deterministic transcript fixture, so frames need no model call

**Load `crust` first.** HEAD `a0bb2da`. One lane. This unblocks visual verification: today a screenshot of a
real transcript costs a paid model call and drifts run to run.

## Job

Add a dev-only seam `PERCH_SEED_SESSION=<name>` that, at startup, writes one session from a committed fixture
and makes the app open it. Bundle-refused, same as `PERCH_PICK_DIR`.

The fixture must exercise every transcript row the redesign touched:

```
user turn (two short paragraphs)
assistant turn with prose and an inline code span
tool-call row, collapsed, with a duration
read block: 6 lines of TypeScript with real syntax colours
diff block: one hunk, 2 additions, 2 deletions, one unchanged line
thinking row, done
error block: exit code, one file:line reference
second assistant turn, streaming: partial text plus caret
```

Ship it as a committed JSON fixture (`src/fixtures/session.json` or a `.jsonl` in the same shape the app
already reads). Reuse the existing session file format — do not invent a second one.

## Tests

- Seeding writes a session the loader reads back with the expected row count and types.
- The fixture covers every row type above (assert the set, so a missing row type fails the test).
- Bundle marker refuses the seam and writes nothing.
- Seeding twice does not duplicate the session.

## Rules

`rg`, never `grep`. No new dependencies. Every file ≤ 200 lines. Do not edit `transcript.css`, `chrome*.css`,
`panes.css`, `overlay.css` or `public/index.html` — siblings own those. Do not launch the app.

Four gates in the foreground with exit codes.

## Report

The seam name and refusal rule, fixture path, quoted assertions, four exit codes.
