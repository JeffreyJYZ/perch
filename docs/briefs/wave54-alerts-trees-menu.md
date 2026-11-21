# Wave 54 — approval alerts, worktree filter/default, App menu

**Load `crust` and `modern-web-guidance` first.** HEAD `4d399fe`. Three lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | row |
| --- | --- | --- |
| alerts | `public/ui/notify-ui.js`, `public/ui/notify-sound.js`, new `public/ui/approval-alert.js`, `src/store/settings.ts`/`settings-sound.ts`, new `public/ui/settings-notifications.js` edit, tests | Notifications and sounds |
| trees | `public/ui/settings-worktrees.js`, `src/store/settings.ts` (defaultWorktree only), new `public/ui/worktree-filter.js`, tests | Worktrees |
| menu | `src/menu-tree.ts`, `public/ui/menu-nav.js`, tests | App menu |

## alerts

- A permission card arriving gets an alert: when `state.approval` transitions from null to an object, play
  the existing low tone once and post one OS notification **only while the window is hidden** — the same
  rule as a turn. A setting `soundOnAsk` (default on) gates the tone; the card itself gains a `10px
  NEEDS YOU` label so the state is written, not implied.
- Approval text is never copied into a notification body beyond the tool name and `Needs approval`.
  A second card at the same seq does not re-alert; the alert clears when the approval is answered.
- Tests: a null→card transition plays once and posts nothing while visible; hidden posts one notification
  named `Needs approval`; answering then a new card alerts again; `soundOnAsk` false plays nothing.

## trees

- Worktrees section gains a filter field (title, path and branch, case-insensitive) drawn above the list;
  typing filters in memory, clearing restores it, and the field only appears when there are two or more.
- A star on each row sets `defaultWorktree` in settings; New session's picker lists that worktree first and
  marks it `DEFAULT`. Clearing the star removes the key. Defaults to no star when the key is absent.
- Tests: typing `alpha` leaves the alpha row; clearing restores both; starring writes the path and the
  picker lists it first with the marker; unstarring removes it.

## menu

- The App submenu gains, above Quit: `About perch` (settings.open about), `Reload configuration`
  (config.reload, one note with the count), `Open logs folder` (help.logs, the existing row) and a separator.
  Rows park page actions through the same mailbox as Help; no handler duplicated.
- `Restart` and `Hide` are not offered: crust 0.2.10 exposes neither, so a row for them would be a control
  that cannot act. Say so in the report rather than adding them.
- Tests: the App leaf list is exactly the four rows plus Quit; Reload parks `config.reload`; About opens
  settings at `about`; the logs row reuses `help.logs` rather than a second implementation.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network ·
never launch the app · `rg` not `grep` · report the alert transition rule, the filter/default shapes, the
App leaf list, and the four exit codes.
