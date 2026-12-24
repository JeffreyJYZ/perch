# Wave 17 — first launch, and moving between sessions without the mouse

**Load `crust` and `modern-web-guidance` first.** Read `docs/design/opencode-reference.md`; one lane,
files `public/index.html`, `public/ui/app.js`, `public/ui/keys.js`, `public/ui/keybind`-adjacent only if
needed, plus new files for onboarding.

Rows closed: **First-launch onboarding**, **Previous/next session**, **Previous/next unread session**,
**Sidebar toggle**.

## onboarding — three steps, then gone

- With no provider key stored and no sessions, the transcript area shows a short panel: a 14px line
  `Welcome to perch.`, then three rows with a 10px uppercase index and one sentence each — add a provider
  key, choose a folder, send a prompt — and one primary button `Open settings`.
- With a key but no sessions: one row `Choose New session and pick a folder to begin.` and the button
  opens the folder picker (`session.new`), not settings.
- With a key and sessions but no active session: nothing new — the existing empty state stays.
- Dismissal is implicit: once a session exists the panel never renders again. No "do not show" flag.
- Tests: no key → settings button; key but no sessions → `session.new`; sessions present → not rendered.

## keys — next/previous, unread, rail

- `nextSession` (`mod+]`), `previousSession` (`mod+[`), `nextUnread` (`mod+shift+]`), `toggleSidebar`
  (`mod+b`) join the existing bindable table with those defaults, so a rebound chord replaces them the
  same way search and palette already work.
- Cycling wraps in session-list order. `nextUnread` uses the unread counts the sidebar already reads and
  wraps; with nothing unread it answers nothing at all (no note, no banner).
- `toggleSidebar` hides the rail (`data-sidebar="hidden"`, grid becomes one column) and the main column
  keeps its scroll position; pressing again restores it. The state is in memory only.
- Tests: with three sessions, `nextSession` from the first opens the second and from the last the first;
  `nextUnread` skips a read session; `toggleSidebar` flips the attribute twice and the grid class
  follows; with nothing unread no command is invoked.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app, never move the cursor · `rg` not `grep` · report: the new chords, the onboarding conditions,
the test names, and the four exit codes.
