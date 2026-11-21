# Wave 81 — tabs for every open session, and a review pane that explains Home

**Load `crust` and `modern-web-guidance` first.** HEAD `44d6214`. Two lanes, disjoint files.
No app launch, no network. 200-line cap per file, tests included.

Frames: `docs/design/preview/tabs-real.png`, `docs/design/preview/review-real.png`.

## Lane tabs — `public/ui/tabs.js` (+ store if needed) + tests

Measured: `tabs` created two sessions (sidebar shows both, second active, header title is its worktree) and
the mode default is `strip` (`settings.json` has no `tabStrip`), yet no tab strip is rendered. The strip only
learns about sessions that arrive through one navigation path, so a `session.new` is not registered as a tab.

- Every opened session — `session.new`, `session.open`, a rail click, a palette command, a deep link — ends up
  in the tab store exactly once, in open order, with the active id selected.
- Two sessions produce two tabs under `strip`, a compact title+count under `compact`, and nothing under
  `hidden` (the existing setting still wins).
- Closing the active tab selects its neighbour; closing a tab for a deleted session removes it.
- Tests drive the same action path the screen seam uses (`session.new` twice) and assert two tabs, selected
  ids, and that a duplicate open does not create a second tab.

## Lane review — `public/ui/review-pane.js` + tests

Measured: with no active session the pane prints the red diagnostic `diff needs a session id`, and the Home
welcome remains above a split pane. A person sees an error they cannot act on.

- With `activeId == null` the pane shows one sentence at 13px muted: `Open a session to review its changes.`
  No red text, no request, no diff.
- With a session but no changed files: `No changes in this session yet.`
- The raw diagnostic stays available only if the backend genuinely refuses while a session exists; it is never
  the empty-state copy.
- Opening review on Home must not hide or reflow the welcome block beyond the existing split.
- Tests: no-session copy and zero requests; session-with-no-files copy; backend refusal still shows the reason.

## Rules

`rg`, never `grep` · no new dependencies · no app launch, no network · every file ≤ 200 lines · four gates in the
foreground with exit codes · report files, quoted assertions, exit codes.
