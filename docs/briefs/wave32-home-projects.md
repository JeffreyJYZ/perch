# Wave 32 — a home when nothing is open, and projects in the rail

**Load `crust` and `modern-web-guidance` first.** Two lanes, disjoint files.

| lane | owns | row |
| --- | --- | --- |
| home | `public/ui/home.js` (new), `home.css` (new), `public/ui/app.js`, `public/index.html`, tests | Home |
| projects | `public/ui/sidebar.js`, `public/ui/sidebar.css`, tests | Sidebar view (projects) |

## home

- When `state.activeId` is null **and** at least one session exists, the transcript area shows a home:
  a 13px `Recent sessions` label, then up to 8 rows — title, worktree basename, and a relative time
  (`2m ago`, `3h ago`, `yesterday`) — then two ghost controls, `New session` and `Open folder…`, which do
  what the rail's New session does.
- Clicking a row opens that session through the same `openSession` path the sidebar uses.
- With no sessions the onboarding panel already owns the area: home must not draw beneath or beside it.
  With an active session, home never renders.
- No new command: the rows come from `session.list` already in state.
- Accessible: a `<nav aria-label="Recent sessions">` with a list of buttons; the panel is in flow, not a
  dialog, and takes focus only if it was the thing that was focused before.
- Tests: two sessions → two rows with relative times; clicking calls open with that id; active session →
  home absent; zero sessions → home absent (onboarding only).

## projects

- The Sessions pane groups rows by worktree: a 10px uppercase folder name (basename of the worktree) with
  the number of sessions, and its rows beneath. Groups collapse and expand with a native
  `<details>/<summary>`; the open state is memory-only.
- With exactly one worktree, no header is drawn — the flat list is today's look. With two or more, every
  group has a header, ordered by most recent session.
- A session row keeps everything it has now: title, unread count, hover Rename/Delete, active state.
- The filter (Session search) filters across groups and hides a group with no match.
- Tests: two worktrees → two headers with counts; one worktree → none; collapsing hides its rows while
  the other group stays; a filter that matches one session hides the other group.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the home DOM, the group DOM, and the four exit codes. If a file you
need is owned by the other lane, name it instead of editing it.
