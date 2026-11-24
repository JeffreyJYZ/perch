# Wave 102 — the rail tabs, and the box that pretends to be focus

First zoom the owner sent: `SESSIONS` in uppercase mono at wide tracking, inside a 1px blue box.

Three separate problems in one element:

1. **Uppercase + tracking on an interactive label** reads as a terminal status cell. Interactive text is
   sentence case, ~0.02em tracking at most, weight 500. Reserve uppercase tracking for non-interactive section
   heads.
2. **A permanent box around the active tab.** That is the focus ring being painted by selection state. Selection
   is an accent underline (2px) plus `--p-fg-1` text; the focus ring appears only with `:focus-visible` on
   keyboard focus, and is a ring, not a border on the selected element.
3. **Blue on text at full saturation.** Once the accent presets land, use `--p-accent` for the underline and
   `--p-accent-line` for the hairline; never accent-coloured text on a box.

Also: idle tabs sit at `--p-fg-3`, hover at `--p-fg-2`, and the tab row keeps one hairline under it, 32px tall,
with the long `SESSIONS FILES SOURCES` set fitting at the 1024 minimum without truncation.

## Tests

Active tab has no box-shadow/border of its own and carries the underline class; a keyboard focus applies the ring
class and a mouse click does not; label text is sentence case (assert it never renders fully uppercase); tab row
height token is used; three labels fit at minimum width.

## Rules

Tokens only. Do not edit the composer chip row, transcript, panes or overlays. Every file ≤ 200 lines. Four gates
in the foreground with exit codes, then re-capture the transcript in both themes and confirm the active tab reads
as underlined text, not a boxed cell.
