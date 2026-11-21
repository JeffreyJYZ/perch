# Wave 57 — rail tab customisation, an onboarding draft, reduce motion

**Load `crust` and `modern-web-guidance` first.** HEAD `51dee09`. Three lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | row |
| --- | --- | --- |
| rail | `public/ui/sidebar.js`, new `public/ui/sidebar-tabs.js`, new `public/ui/settings-appearance.js` (rail part), `public/ui/sidebar.css`, `src/store/settings.ts` + new `settings-rails.ts`, tests | Sidebar view |
| onboard | `public/ui/onboarding.js`, `onboarding.css`, tests | First-launch onboarding |
| motion | `public/ui/settings-appearance.js` (motion part, coordinate with rail via separate files if needed), new `public/ui/motion.js`, `public/style.css`, `public/ui/*.css` (one rule each, only where an animation exists), tests | Appearance |

## rail

- Settings gains an `Appearance → Rail tabs` group: `Sessions` is always on; `Files` and `Sources` are
  checkboxes, and the three rows can be reordered with Up/Down buttons. The result persists as
  `railTabs: string[]` (an order of the three ids); absent means `["sessions","files","sources"]`, and a
  hidden tab is simply absent from the list.
- A hidden tab's pane must remain reachable: if Files is hidden, opening a source or the file viewer switches
  the rail to Sessions instead of a pane that is not in the tablist; hiding the currently active tab selects
  the first visible one. `Sessions` can never be hidden or removed.
- Tests: hiding Files removes its tab and persists without it; reordering persists `[sources,sessions,files]`
  and the DOM order follows; a settings file with an unknown id drops it; Sessions cannot be hidden.

## onboard

- The onboarding panel gains a `Start a draft session` primary beside the existing actions: it asks
  `worktree.recent` once, takes the first path (or falls back to the folder the app was launched from when
  the list is empty) and calls `session.new { worktree }`, then lets the normal open path take over.
- Below the steps, a `Projects` list shows up to three recent worktrees as rows; choosing one starts a
  session there through the same command. No second session opener.
- Tests: the draft button posts `session.new` with the first recent path; an empty recent list falls back to
  the launch folder; choosing a project row posts the same command with that path; a refusal is one line in
  the panel, never a note.

## motion

- `Appearance` gains `Reduce motion` (default off, stored `reduceMotion`). `motion.js` sets
  `data-motion="reduce"` on the root; one CSS block disables transitions, the running pulse and the
  streaming caret for that attribute, and nothing else. Absent means today's motion.
- Tests: enabling sets the attribute and persists; disabling removes it; a settings file without the key
  renders the attribute absent; the stylesheet block exists and only targets `[data-motion="reduce"]`.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network · no app
launch · `rg` not `grep` · report the rail order shape, the draft command payloads, the motion block, and
the four exit codes.
