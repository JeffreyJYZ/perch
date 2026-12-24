# Wave 93t — settings reads like a form, not a page

Frame: `docs/design/preview/settings-real.png`.

## Defects

1. **A dead right half.** The content column stops around x=1500 of 1851 and the remaining area is empty black.
   Constrain the content to a readable measure and centre it in the content area, so the page has one axis.
2. **A stray empty field.** Below `Filter models` there is a full-width box with an accent-tinted border and no
   content. Find what renders it — an empty list or a control with no items — and either hide it in that state
   or give it the real empty copy.
3. **Primary action inverted.** `Save key` looks secondary while `Clear key` carries a filled danger tint, so
   the destructive action reads as the primary. Save is the accent-filled primary; Clear is a ghost with danger
   text and a danger hairline on hover only.
4. **Duplicate sections.** `MODEL` and `ENABLED MODELS` render inside the Provider section while also existing
   as their own nav entries. Each block appears once, under its own nav item.
5. **Control rhythm is inconsistent.** `Add`/`Remove`/provider chips are ~40px tall while rows are 36px, and the
   native select keeps a heavy platform border. One control height token, one field recipe.
6. **Header is oversized for its content.** A 10px `SETTINGS` label floats in a ~72px band. Use the header
   height token and put the section name there.

## Rules

Tokens only; no literal hex. New declarations in `settings-wave93.css` (or a second wave sheet); existing rules
untouched. Every file ≤ 200 lines. Four gates in the foreground with exit codes, then re-capture settings with
`scripts/capture-surfaces.ts` and confirm (1), (2), (3) in the PNG.
