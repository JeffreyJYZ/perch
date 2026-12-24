# Wave 93s — the inspector must read the session, not a constant

The session store now carries what the inspector needs: `usage` (prompt 118,400 / context 180,000 / cost 0.42)
plus meta `branch`, `sha`, `ahead`, `behind`, one pin (`src/ui/ContextMeter.tsx`, 42 lines) and three todos.
The seeded frame still shows `USED 0 · LIMIT 0 · COST —`, `No files pinned`, `No todos`, because
`public/ui/panes-mount.js` hardcodes `files: []` and `todo: []` and takes usage only from live turn state.

## Job

Make the inspector read those values from the session it is showing — the same store the transcript reads —
falling back to live state while a turn is running, and to the empty copy when genuinely absent. No second
source of truth, no duplicated parsing.

Then the seeded frame must show: a filled meter at 65.8%, `118.4k` / `180.0k` / `$0.42`, branch with sha and
`↑2 ↓1`, one pinned file, three todos with one checked.

## Tests

- Mounting with a session that carries usage/pins/todos renders those exact values.
- The `transcript-warn` fixture renders `is-warning`, `transcript-danger` renders `is-danger`.
- A session with no usage keeps the empty copy, and no exception is thrown.
- Abbreviated figures match: 118400 → `118.4k`, 180000 → `180.0k`, 0.42 → `$0.42`.

## Rules

Tokens only, no literal hex. Every file ≤ 200 lines. Do not edit `src/screens.ts` (a sibling owns it), the
transcript renderer, or the fixtures. Four gates in the foreground with exit codes, then re-capture
`PERCH_SEED_SESSION=transcript` and confirm the numbers in the PNG.
