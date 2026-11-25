# Wave 113 — copy consistency, one voice

A premium UI reads as if one person wrote it. Right now the surfaces disagree with each other.

## Audit first

Collect every user-facing string from the mounted page modules and the fixtures: button labels, placeholders,
section heads, empty-state copy, hints, menu rows, dialog titles, error text. Write the inventory to
`docs/design/copy-inventory.md` grouped by surface, with `path:line` per string.

Then report the inconsistencies you find, concretely:

- sentence case vs Title Case vs UPPERCASE in the same role (labels, buttons, heads);
- trailing periods on labels that are actions, or missing periods on full sentences;
- the same concept named two ways (`session` / `chat`, `project` / `folder`, `model` / `provider`, `key` / `API key`);
- second person inconsistencies ("you" vs imperative, "your" vs "my");
- empty states that only negate ("No todos") versus instruct ("Add a todo to track this session");
- ellipsis usage (`Choose…` vs `Choose...`) and em/en dash mixing.

## Then fix

One rule per role:

- buttons and menu rows: sentence case, verb-first, no trailing period, `…` only when a further step follows;
- section heads and chip labels: sentence case;
- empty states: one negating line plus one instruction, second person, full sentence with a period;
- errors: what happened, then the next step, no raw identifiers;
- one name per concept, chosen from the most-used term in the inventory.

Apply the fixes in the modules, not in tests, and update any test that asserted the old string.

## Tests

A copy lint test that fails on: a button label ending in a period, Title Case in a button label, `...` used for an
ellipsis, two names for one concept in the same surface, and an empty state without an instruction.

## Rules

No behaviour change beyond strings. Every file ≤ 200 lines. Do not touch geometry, layout or colours.
Four gates in the foreground with exit codes.
