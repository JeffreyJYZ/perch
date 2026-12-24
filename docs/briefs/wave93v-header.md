# Wave 93v — the header's facts disagree

Frame: `~/dev/rdm/perch-captures/w93p-top2.png`.

1. **The project label leaks a fixture id.** The meta row reads `seed/transcript · /Users/jyz/dev/apps/perch-crust`
   — that first token is the seed fixture's identity, not the project. Show the project name (the worktree's
   basename or the stored project title), and the path as the quiet second half.
2. **Three different branches on one screen.** The action row chip says `feat/crust-rewrite`, the inspector says
   `perch-crust`, the meta row shows a path. One source, one value, everywhere — inspector, chip and tooltip.
3. **`no model` in the composer while `Send` stays enabled.** Either the session's model comes from the stored
   default, or Send is disabled with a one-line reason. A live primary button with no model is a lie.
4. **The title has a dangling rule.** `Transcript row tour` carries a hairline that stops part-way across the
   row. If it is a title underline it must span the row; otherwise remove it.

Own the header, meta row, action chips and composer state. Do not edit the transcript's message rows — a
sibling handles the stray copy control.

Re-capture the seeded transcript and confirm all four in the PNG. Tests: project label never equals the seed
name; branch chip and inspector read the same value; Send disabled when no model; no partial-width rule.
