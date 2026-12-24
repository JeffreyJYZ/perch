# Wave 41 — a home you can toggle, and moving to the next project

**Load `crust` and `modern-web-guidance` first.** One lane. HEAD `e35817c`. No app launches.

| row | files |
| --- | --- |
| Home toggle | `public/ui/app.js`, `public/ui/keys.js`, `public/ui/keymap.js`/catalog, tests |
| Cycle location | `public/ui/palette.js`, `public/ui/cycle.js` (new), tests |

## home toggle

- A bindable `home` chord, default `mod+shift+h`: with a session active it deselects it (activeId cleared,
  the home surface appears, poll loop stops for that session); with no session active it reopens the last
  remembered session (the history stack's current entry), so it toggles rather than only clears.
- The chord goes through the existing keymap resolution, so a rebound chord replaces the default.
- Tests: toggle from a session shows home and stops the poll; toggle again reopens that session; with no
  remembered session the second press does nothing.

## cycle location

- A palette row `Next project` and a chord `mod+shift+]`… only if unbound; otherwise palette only.
- It takes the distinct worktrees in the rail's order (most recent session first) and opens the most
  recent session of the next worktree after the active one, wrapping. With one worktree it answers nothing.
- Reuses the same open path (`session.select`), never a second opener.
- Tests: two worktrees → cycles to the other's newest session and wraps; one worktree → no command; the
  palette row is present and calls the same function.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the chord, the cycle rule, and the four exit codes.
