# Wave 73 — Home, the first screen now that the list is empty

**Load `crust` and `modern-web-guidance` first.** HEAD `971d320` plus landed wave 69–72 work.
Frame: `docs/design/preview/home-real.png` (at HEAD, so the rail is still the old 234px; density has since
set 220px). Reference: `docs/design/ai-client-oss-reference.md`. No app launch, no network. 200-line cap.

## Measured defects

- The composer is live on Home with `Send a message…`, but there is no session; a send can only produce
  `No session open. Create one before sending.` A dead control is worse than no control.
- Two CTAs of equal weight (`New session`, `Start a draft session`) and one numbered step card, then an
  empty PROJECTS label and roughly 500px of nothing.
- The screen never states the configured provider host or model, so a fresh person cannot tell whether
  anything is set up.

## Job

- On Home (`activeId == null`) the composer is visibly disabled: placeholder `Start a session to write…`,
  Send disabled, no fake success, and a focusable hint that points at the primary action. It returns to
  normal the moment a session opens. Escape/`/` do nothing while disabled.
- One primary action (`New session`) at 15px semibold, one secondary text action (`Draft a session`) at
  13px muted — not two equal buttons.
- Replace the single step card with a compact three-step block (choose a folder → pick a model → send), each
  12px mono, numbers muted, 10px uppercase headings; no boxed card larger than 64px tall.
- A muted context line under the heading: provider host and model from the real settings (`openrouter.ai`,
  `baidu/ernie-5.5-flash-preview:free`), and `no key stored` only when the real key state says so. Never
  invent a provider name when settings are empty.
- PROJECTS with no projects states `No projects yet` at 12px muted; it does not render an empty heading over
  void.
- Vertical rhythm: welcome block starts at the same 24px gutter as the transcript, max width 760px.

## Rules

Own `public/ui/home-rows.js`, a new `public/ui/home-empty.js`/`.css`, `public/ui/home*.test.js`, and the
composer's disabled path in `public/ui/composer.js`/`composer-dom.js`. Do not edit `session-boot.js`, `app.js`,
`state.js`, `transcript*.js`, sidebar CSS, meter/usage files or `src/agent`.

Tests: disabled composer sends nothing and has no error note; opening a session enables it; the context line
renders the real settings and omits itself when they are empty; PROJECTS empty text appears; the three steps
are present in order.

`rg`, never `grep` · no new dependencies · every file ≤ 200 lines · four gates in the foreground with exit
codes · report files, quoted assertions, exit codes.
