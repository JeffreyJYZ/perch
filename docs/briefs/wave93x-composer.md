# Wave 93x — the composer contradicts the session

Frame: `docs/design/preview/transcript-real.png` (canonical HEAD, seeded session).

1. **"Start a session to write…" while a session is open.** The transcript is right there; the composer
   placeholder still claims there is no session. Its disabled state is reading the wrong condition.
2. **`no model` chip, enabled Send, and a hint saying no model.** Three answers to one question. With no model
   on the session, fall back to the app's stored default model; only when none exists anywhere is Send
   disabled, and then the hint is the single explanation.
3. **Two formats for the same numbers.** The meta row prints `118.4K (66%) · $0.4200` while the inspector prints
   `118.4k` and `$0.42`. One formatter, used by both: lowercase `k`, two decimals for cost, integer percent in
   parentheses.

## Owns

Composer state and placeholder, model resolution and fallback, the hints line, and the header meta row's
number formatting.

## Tests

- Open session with a stored default model → chip shows it, Send enabled, placeholder is the idle prompt.
- Open session with no model anywhere → chip reads no model, Send disabled, exactly one hint.
- No session → the "start a session" placeholder, Send disabled.
- Meta row and inspector produce identical strings for the same usage (assert equality, not two literals).

Re-capture and confirm all three in the PNG.
