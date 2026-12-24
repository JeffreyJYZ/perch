# Wave 61 — session tab layout, font family and spellcheck, About notices

**Load `crust` and `modern-web-guidance` first.** HEAD `8014562`. Three lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | row |
| --- | --- | --- |
| tabs | `public/ui/tabs.js`, `tabs.css`, `settings-appearance.js` (one mount line), `src/store/settings.ts` + new `settings-tabs.ts`, tests | Appearance |
| type | new `public/ui/settings-type.js`, `public/ui/settings.js` (mount line), `public/style.css` (`--ui` override), `public/ui/composer-dom.js` (spellcheck attr), `src/store/settings.ts` (field only), tests | Preferences and general |
| about | `public/ui/about-pane.js`, `about-pane.css`, tests | About |

`src/store/settings.ts` is shared by tabs and type: tabs owns the `tabStrip` field, type owns `fontFamily`
and `spellcheck`. Touch only your fields and keep the file under 200 lines by splitting normalization into
your own `settings-*.ts` file if needed.

## tabs

- Appearance gains `Session tabs` = `Strip` (today), `Compact`, `Hidden`. Compact keeps one 30px row showing
  the active tab's title plus `N open` and a `⋯` menu of the rest; Hidden removes the strip entirely and
  leaves mod+w, mod+1..9 and the menu as the routes. Switching applies immediately and writes `tabStrip`
  only when it is not `strip`.
- Tests: Compact renders one tab title and `3 open` for three sessions and activating from its menu works;
  Hidden removes `#tab-strip` from layout and mod+2 still activates the second session; Strip restores the
  full row; changing to Strip removes the key from the save patch.

## type

- Settings gains `Font` = `Mono` (today) / `System` and `Spellcheck in composer` (default off). Mono leaves
  `--ui` as today; System sets `--ui` to the system sans stack, so prose and controls change while code
  stays mono. Spellcheck sets the composer textarea's `spellcheck` attribute and is off unless enabled.
- Tests: System sets `--ui` to the sans stack and Mono restores the mono alias; the composer textarea has
  `spellcheck="false"` by default and `"true"` after enabling; both defaults write no keys.

## about

- The About section gains three rows under the existing fields: `Contributors` — JeffreyJYZ;
  `Third-party` — crust 0.2.11 (GPL-3.0) and the Bun runtime (MIT); `Licence` — `No licence file in this
  repository`. The crust version is read from the existing `about.get` answer, not hardcoded; the licence
  line states the repository's actual state rather than claiming one.
- Tests: the contributors row is present; the third-party row contains the same crust version `about.get`
  returned; the licence row renders the exact sentence; a missing crust version drops the version rather
  than printing `undefined`.

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network · no app
launch · `rg` not `grep` · report the three tab modes, the font/spellcheck defaults, the About rows, and the
four exit codes.
