# Wave 114 — shoot every screen the app actually exposes

The capture matrix shoots 9 surfaces. `src/screens.ts` exposes 20 seams, so eleven real screens have **never
been judged visually**: `appearance`, `extensions`, `about`, `search-all`, `digest`, `snippets`, `notes`,
`quick-open`, `pick`, `browser`, `tabs`.

## Job

1. Extend `scripts/capture-surfaces/surfaces.ts` to every seam in `src/screens.ts` plus the four the matrix
   already hand-drops in (`home`, `settings`, `palette`, `model`), keeping the existing names where the owner
   uses them (`transcript` for `session`, `model picker` for `model`).
2. Each row: surface name, screen seam, seed where needed (`transcript*` keeps the fixture), and the capture
   delay. Both themes, accent green.
3. Keep `preview` as `native-panel`.
4. The lock, luminance gate, distinctness rule and process-chain gate all apply unchanged — a boot error must
   abort that surface inside 8 s and print the error, not stall the run.
5. Print one table and exit non-zero if any *new* surface fails to produce a frame.

## Verify

Run the full matrix. Every seam must produce a frame or be reported with a reason; the new count should be
~11 more surfaces than before, times two themes. Paste the table and the total, plus the process chain
before/after, and confirm `focus changed` is reported honestly rather than suppressed.

## Rules

Capture tooling only; change no product code. Every file ≤ 200 lines. Four gates in the foreground with exit
codes. Do not commit the frames — the coordinator shoots the committed set.
