# Wave 93q — the fixture should look like a used session

Frame: `docs/design/preview/transcript-real.png`. The inspector reads `USED 0 · LIMIT 0 · COST —`, a 0% meter,
`No files pinned`, `No todos`. A demo session that never metered anything makes the rebuilt inspector look
broken, and it cannot show the warning/danger thresholds either.

## Job

Extend `src/fixtures/transcript.jsonl` (and its meta if needed) so the seeded session carries:

- real usage: 118,400 used, 180,000 limit, cost 0.42 — enough for a healthy meter,
- one pinned file with a path and a line count,
- three todos: two open, one done,
- one branch and a commit short-sha with an ahead/behind count.

Then add a second fixture variant, `transcript-warn`, at 92% used so the warning threshold is demonstrable, and
`transcript-danger` past the limit. Keep the row content identical apart from those numbers.

## Tests

- Each fixture parses and yields the expected inspector values.
- The warn variant crosses the warning class, the danger variant the danger class.
- The default fixture still covers every transcript row type (the existing coverage test must keep passing).

## Rules

Do not edit CSS or the transcript renderer. Token-free lane — data and tests only. Every file ≤ 200 lines.
Four gates in the foreground with exit codes.
