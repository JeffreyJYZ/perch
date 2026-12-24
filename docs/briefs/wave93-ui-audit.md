# Wave 93 — UI audit: name what looks bad, with file:line

**Load `ui-ux-pro-max` first, then `crust`.** HEAD `b50583d`. Read-only lane: change no source file.

## Job

Inventory how the app is actually styled, then say plainly what reads as ugly and why.

Cover:

- `public/ui/*.css` (or wherever style lives), `index.html`, and any inline `<style>`.
- Layout modules under `public/ui/` that build chrome: header, sidebar/rail, composer, docks, overlays, dialogs.
- Committed real frames in `docs/design/preview/` — compare them against the CSS that produced them.

For each finding give: `path:line`, what it is now (quote the value), what it should be (quote a concrete replacement), and the one-line reason it looks wrong. No vague "improve contrast".

Group under: typography · spacing and density · color and tokens · borders and elevation · alignment and rhythm · states (empty/loading/error) · motion.

Also report, because the next wave needs it:

- Every color literal, radius, shadow and font-size in use, grouped, so duplicates are visible.
- Which shared primitives already exist (button, field, chip, overlay, dialog) and which screens hand-roll their own.
- The 100 most obviously duplicated CSS declarations, as counts, not a dump.

## Hard rules

- Read only. No edit, no build, no app launch, no cursor, no network.
- `rg`, never `grep`; every scan names an explicit path.
- Write the report to `docs/design/ui-audit.md`, under 200 lines. If it overflows, add
  `docs/design/ui-audit-2.md`; never trim a finding to fit.
- Quote evidence, never paraphrase a value from memory.

## Report back

Top 10 defects in the order a user would notice them, the token duplication count, and the report paths.
