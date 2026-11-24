# Wave 93w — the copy control that floats over nothing

Frame: `~/dev/rdm/perch-captures/w93p-top2.png`. A `Copy` button sits at the transcript's right edge, above the
first user turn, belonging to no row and overlapping the column.

## Job

Message-level actions belong to their row: they appear on hover or keyboard focus within that row, sit inside
its top-right padding, and never occupy space when hidden. Confirm whether this control is a duplicated
per-message action or a stray header control, then make it row-scoped and hover/focus-only.

If the same control exists for assistant and tool rows, give all three the same placement rule and one class.

## Tests

- Hidden by default: the action button is not visible (or is `visibility: hidden`) without hover/focus.
- Visible when its row is hovered, and when the row's action is focused by keyboard.
- The button is a descendant of its row, not of the transcript container.
- No absolutely positioned action renders outside a row's box (assert its offset parent is the row).

## Rules

Tokens only. Every file ≤ 200 lines. Do not edit header, composer, inspector, settings or palette files.
Four gates in the foreground with exit codes, then re-capture the seeded transcript and confirm the floating
`Copy` is gone from the idle frame.
