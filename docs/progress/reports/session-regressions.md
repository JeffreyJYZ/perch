# Session regressions — `a9dd9b3`..`461967f`

Read-only review of the scope commits plus the resulting files and the backend shapes they claim. No launch, capture, screenshot or cursor movement. Ranked worst first; each finding is `commit · file:line · what breaks · how you know`.

## `a7af9f7` — welcome checklist state (worst)

- `a7af9f7` · `public/ui/onboarding.js:121,140` · On first paint the primary button reads "Open settings" but dispatches `session.new`. · `settings` starts `null` (`public/ui/state.js:13`), so `keyed` is false and the explicit label is `SETUP_ACTION`; the click now uses `view.command`, which `primaryAction(settings)` (`public/ui/home-steps.js:67`) sets to `session.new` unless `keyStored === false`. Before this commit the click used `keyed` directly, so label and command agreed. The new tests only pass explicit `keyStored: false`/`true` (`home-empty.key-once.test.js:64,96`), never the real boot state.
- `a7af9f7` × `158aac5` · `public/ui/home-empty.css:64-68`, `public/ui/home-empty.js:52` · A satisfied step's strike runs across the whole value column, not the words. · `.home-empty-body` is `display: grid` (`home-empty.css:46`), so the `<span class="home-empty-text">` is a blockified grid item; `text-decoration` on it paints the full column width. `158aac5` fixed exactly this defect for todos by moving the decoration to an inline box (`panes.css:138-141`), but the welcome reuses `is-done` without that structure. `home-empty.state.test.js:124-131` only asserts that the CSS source contains `text-decoration: line-through`.

## `07d71eb` — setup notice and dock padding

- `07d71eb` · `public/ui/transcript-dock-pad.js:40-53`, `public/ui/app.js:118-122` · The resize/window observer is dead code, so the reserved dock height goes stale. · `watchDockPad` is the only path that installs `ResizeObserver` and a `resize` listener, and the only references outside its own module are in `transcript-dock-pad.test.js:10,88`; the app never calls it. `browser-pane.js` and `terminal.js` call `syncDockPad` only at their own open/close/bounds moments. `transcript-dock-pad.test.js:84-104` tests the observer directly, so it passes while the app is unwired.
- clean on the shared component: `refusal-notice.js:39` gets the action, `home-empty.js:73` deliberately gets none, and both get the one warning severity (`setup-notice.js:4,13`); checked both mounts.

## `d348da3`, `fc441de` — hover verdicts

- `d348da3` · `scripts/hover-audit/capture.ts:163,179`, `scripts/hover-audit/verdict.ts:103-105` · A clickable reasoning disclosure is reported as "not-interactive", hiding a real no-hover state. · `public/ui/transcript-items.js:131` creates `tr-reasoning` as `<details>` with a `<summary>`, and `transcript.css:156-158` gives that summary `cursor: pointer`. The audit marks every `.tr-item` without `.tr-actions` passive, then classifies it `not-interactive`. The report's no-hover count fell 60 → 0 by reclassification, not by adding hover (`docs/design/hover-report.md`). `tr-note` is genuinely passive; `tr-reasoning` is not.

## `a46a80f` — rail hover fill

- `a46a80f` · `public/ui/chrome.css:146-147` · The active rail tab now has no hover or press feedback at all. · The rule suppresses the global `button:hover`/`button:active` fill from `public/style.css:94-95` for every rail tab, while the remaining colour step is `:hover:not(.is-active)` — excluded on the active tab. Keyboard focus still rings via `style.css:114`; the active underline remains (`chrome.css:151`), but pointer feedback is gone. `rail-hover.test.js:24-32` only asserts that the CSS text says `background: var(--p-none)`, so it passes in this state.

## `1802b39` (+ `8c1a5a5`) — digest quiet-run copy

- `1802b39` · `public/ui/digest-dialog.js:10-12,81-99`, `public/ui/digest-range.js:6-17` · A fully quiet week lost its only actionable sentence. · `ZERO_WEEK_SUMMARY` ("No sessions in the last 7 days. Start a session to see it here.") was removed; every quiet run now renders only `No activity · <date range>`. The backend always returns seven rows including empty ones (`src/rpc/stats-daily.test.ts:31-36`), so the range is accurate, but a reader seeing only the digest no longer gets a next step. `digest-dialog.rows.test.js:44-50` asserts the new line and never checks the lost instruction. Its fixture uses non-consecutive dates (25, 29, 30 Nov), a shape the backend cannot emit; by itself that test proves nothing about real data.

## `d125be3`, `fb9e63e` — branch label

- `d125be3` · `public/ui/header-facts.js:16-19` · A git branch literally named `branch` now renders as `—`, and the test pins the wrong sentinel. · `branchLabel` maps `^(?:branch|\(no branch\))$` to `NO_BRANCH`, but the backend's no-branch answer is the empty string (`src/git/branch.ts:49,59`), not `(no branch)`. `branch-neutral.test.js:73-84` checks only the unreachable string plus `main`/`feature/branchy`; no test covers `""` or a real branch named `branch`. All three render sites do route through the helper, so the deduplication itself is sound.

## `7073f48`, `e1d7496` — dialog chrome

- `7073f48` · `public/ui/dialog-chrome.test.js:9-17` · An eighth caller of the shared head is outside the audit. · `public/ui/model-picker.js:34` calls `dialogHead`, but the test's `MODULES` list has seven and does not include it; `overlay-palette.css` is absent from `SHEETS`. Its `aria-labelledby` and title id do match (`model-picker.js:34-35`), so no behavior break found — only a coverage hole where a future head regression in the picker passes the suite.

## Tests that assert implementation, not behaviour

- `158aac5` · `public/ui/panes.lists.test.js:134-169` · Both new tests pin CSS source text and class structure (`.p-todo-line` must contain `display: inline`, `.p-todo-label` must not contain `text-decoration`); any later rule that wins the cascade and breaks the strike still passes. The comment in the second test concedes this is a structural proxy. See the welcome strike above for the missed regression.
- `fb9e63e` · `public/ui/branch-neutral.test.js:88-91` · Import-string assertion (`toContain('branchLabel } from "./header-facts.js"')`) proves the helper is referenced, not that output is right; the same file's line 106-113 source scan is an explicitly admitted "tripwire".

## `cbe888d` — crust pin to 0.2.28

- clean · `package.json:11`, `bun.lock:8,24` · Pin resolves to annotated tag `19a0c60` → commit `5ee60e2` (`v0.2.28`). Checked `v0.2.23..v0.2.28` in the local crust clone: the export map and `src/index.ts`, `src/plugins/index.ts`, `src/native/darwin.ts` are unchanged, so no import in `main.ts`/`src/*` breaks. 0.2.25 changes the native shim loading route and conditional entitlements, not app-facing API. No build was run per the brief, so this is a source-level claim, not a runtime proof.

## Clean groups

- `f969f55` · clean on the duplicated action: `sidebar.js:32` creates one head `New session` button unconditionally; `emptyLine` (`sidebar-view.js:42`) now renders one line and the same `session.new` command remains in `sidebar.js:139`. The accent-bar marker in `chrome-layout.css:132-140` is positioned inside the tab because `tabs.css:21` keeps `.tab` relative.
- `0f7d995`, `6aa8ccf` · clean on the three-state copy check. Header states (no key / key only / key+model) each leave a visible route to Settings or a new session via `home-steps.js:67`; the boot-state mismatch is filed under `a7af9f7`. The transcript line is hidden at `transcript.js:111` once items exist, and in the no-checklist state still says "once you send a message" with the composer present.
- `a883b60`, `95c7734`, `54cdc68` · clean · Section discovery was split to `settings-index-sections.js`; `reserveTail` writes one grid-rounded padding value and the `hidden` MutationObserver watches the actual scroll port (`#settings`, `index.html:115`).
- `76695f9` · clean · `QUERY_HINT` fills the empty list with an active session and yields to result/no-match copy; Home still keeps "Open a session first." (`file-quick-open.js:120,171`).
- `5e64e56` · clean · Quiet days keep their date with one `No activity` line; token and cost rows use the shared `usage-format.js` helpers and absent fields remain absent rows.
- `15340a4`, `e2cd3d3`, `7d97624` · clean · Hit target is a token-backed `min-inline-size` with base `min-height`; hover steps were added to save/reorder controls; luminance frame loops only gained a loaded-machine timeout.
- `a9dd9b3`, `b21a94d`, `e104c89`, `8c1a5a5`, `155094f`, `9f91dc1`, `1802b39` docs, `3ca0930`, `87ecb95`, `461967f` · clean · docs/frames only; no source or config behaviour to regress.
