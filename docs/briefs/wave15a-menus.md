# Wave 15a — a desktop app's own furniture: menus, zoom, notifications

**Load `crust` and `modern-web-guidance` first.** Read the menu, notification and window pages of the
API reference (`https://crust.jyz.land/docs/reference/api`, one page per area) before writing; the
installed `node_modules/crust/src/plugins/menu.ts` types are the fallback, not the first source.

The feature inventory (`docs/design/opencode-features.md`) lists six missing menu rows, partial zoom,
and partial notifications. One lane, because they all live in `main.ts`.

| file | owns |
| --- | --- |
| `src/menu.ts` (new) | the application menu |
| `src/notify.ts` (new) | notification permission + a notify helper |
| `main.ts` | install both on `ready` |
| `crust.config.ts` | only if a plugin list or a permission string is genuinely required |

## menu

- Application menu with: **App** (About perch, Settings…, Quit), **Edit** (Undo, Redo, Cut, Copy,
  Paste, Select All), **View** (Zoom In, Zoom Out, Actual Size, Toggle Fullscreen), **Session**
  (New, Search, Compact, Undo Turn), **Help** (Keyboard Shortcuts).
- Items call the app's own commands through `app.invoke(name, args)` — the same handlers the page
  uses, never a second implementation. Settings and Search post a page event or invoke what the page
  already listens for; say which mechanism you chose and why.
- Edit items that a webview handles natively (Cut/Copy/Paste/Select All) use the platform role if the
  plugin supports roles; otherwise they are omitted rather than faked.
- Zoom changes the page's `--scale` through a new `app.command("zoom", {delta|reset})` that the menu
  calls, persisted in settings, and the existing font-size field keeps working. Fullscreen toggles the
  window through the window plugin.
- `src/menu.ts` exports `installMenu(app)` and a pure `buildMenu(actions)` returning the item tree, so
  the tree is unit-tested without a platform: assert the item labels, that each `onClick` calls the
  action it names, and that no item exists with neither a role nor an action.

## notifications

- `src/notify.ts`: `ensurePermission()` once at ready (a refusal is one log line at `warn`, never a
  dialog loop), and `notify(title, body)` that no-ops when permission is not granted.
- A turn finishing while the window is not focused raises one notification naming the session title.
  Focus is `window.isOpen`/document focus — use what the plugin exposes and state the choice.
- No notification for a turn that finishes in the foreground.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app, never move the cursor · `rg` not `grep` · report: the menu tree as labels with their action,
the notification rule, the zoom persistence shape, and the four exit codes. If a menu role or a
notification API does not exist in crust 0.2.6, say so and omit that item rather than faking it.
