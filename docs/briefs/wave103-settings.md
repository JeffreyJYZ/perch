# Wave 103 — settings: rhythm, padding, and whatever is actually broken

The owner: "settings has so many broken elements, all stuffed together without padding."

## Job

1. **Inventory first.** Open every settings section and list, with `path:line`, what is broken: elements rendered
   with no wrapper, controls of mismatched height, fields touching each other, stray empty boxes, labels with no
   value, things that look like two components stacked on one line. Write it to `docs/design/settings-defects.md`
   before changing anything.
2. **One rhythm.** Adopt one vertical scale from the space tokens and apply it everywhere: field label to field
   6px, field to field 12px, group to group 28px with a hairline and a section head, section to section 36px.
   Rows that pair a label with a control are 36px and vertically centred.
3. **One control height.** Buttons, selects, inputs and chips share a single height token. Nothing 40px next to
   something 36px.
4. **Padding.** The content column keeps a real inset from its edges and from the rail; no control may start
   flush against the panel border. Nested groups get inset padding, not full-bleed.
5. **Kill the broken elements** the inventory finds — remove a wrapper that renders nothing, or give it content.

## Tests

- Assert one height token is used by every control class in settings (no literal heights).
- Assert the group spacing tokens appear between sections and that section heads are not adjacent to a control.
- Assert no settings control sits at zero padding from its container edge.
- A golden structural test per section: the expected wrapper → head → rows shape.

## Rules

New declarations in a settings wave sheet; existing rules untouched. Tokens only. Do not edit the composer,
rail, transcript, panes or overlays. Every file ≤ 200 lines. Four gates in the foreground with exit codes, then
capture settings in both themes and re-read the frames against the inventory list.
