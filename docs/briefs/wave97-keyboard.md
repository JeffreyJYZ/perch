# Wave 97 — keyboard-only walkthrough

Nobody has driven the rebuilt UI with the keyboard alone. A mouse-shaped design can still be unusable without
one, and the rebuild changed every surface.

## Job

Write a walkthrough test suite that drives the page's DOM with no pointer: tab order, activation, dismissal.

1. From a session open, Tab reaches, in order: rail search, rail list, transcript actions (only while focused
   within a row), composer, model chip, send. Assert the sequence, not just that each is reachable.
2. Every overlay (palette, model picker, folder picker, details, cheat sheet, digest, notes, quick-open, review,
   settings) opens from the keyboard, traps focus inside, closes on Escape, and returns focus to the control that
   opened it.
3. Lists respond to arrows, Home/End; Enter activates the selected row; typing filters.
4. A disabled Send is still focusable-or-skipped consistently, and the reason is announced (aria-describedby).
5. No focusable element is invisible: every tab stop has a non-zero box while focused.

## Rules

- Tests only — no restyle except where an element is genuinely unreachable by keyboard, which you may fix in a
  small sheet of your own.
- Do not edit the theme, light tokens, capture script, transcript, composer or palette modules — siblings are in
  those.
- Every file ≤ 200 lines, split by surface. Four gates in the foreground with exit codes.

## Report

The tab-order assertion, the focus-return assertion per overlay, and anything you had to fix to make the order
sane.
