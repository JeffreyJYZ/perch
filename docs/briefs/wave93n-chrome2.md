# Wave 93n — the 1440 frame's remaining chrome defects

Frame: `~/.cache/perch-crust/wave93l-layout.png` (1440x900 default, seeded fixture).

1. **The session title appears twice.** Once in the meta block (`SESSION / Transcript row tour`) and again as
   a toolbar heading that truncates to `Transcript row to…` even though there is a full-width row available.
   One title, one place, and it must not truncate at the default width.
2. **A stray full-width hairline** runs under the toolbar heading to the right edge and past the transcript
   column. It belongs to no block and reads as a broken border.
3. **The right inspector pane is missing at 1440.** The approved still has it: context meter, branch, files,
   todo, session counter. It may only hide below a real breakpoint (the new minimum width, 1024), never at the
   default size.
4. **Row radius exceeds the token.** Assistant and tool blocks round visibly more than the 4px token; check
   whether a legacy rule still wins and retire it in your own sheet.

Own the header, toolbar, divider and pane-visibility media query. Do not edit transcript row internals —
a sibling is finishing the blank rows.

Re-capture with the seeded fixture at the default size and confirm all four in the PNG.
