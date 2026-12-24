# Action coverage (visible control per bindable action)

Source: `public/ui/keymap-catalog.js` BINDABLE (32 actions). Bindings are defaults; rebinds live in settings.

| Action | Default chord | Visible control | Verdict |
|---|---|---|---|
| settings | mod+, | sidebar "Settings" button; menu View→Settings; palette "Settings" | has button |
| search | mod+f | menu View→Search; palette "Search" | menu only |
| palette | mod+k | header/sidebar "Palette" button | has button |
| newSession | mod+t | menu File→New Session; palette "New session" | menu only |
| nextSession | mod+] | menu Go→Next Session | menu only |
| previousSession | mod+[ | menu Go→Previous Session | menu only |
| nextUnread | mod+shift+] | menu Go→Next Unread | menu only |
| previousUnread | mod+shift+[ | menu Go→Previous Unread | menu only |
| toggleBottomPanel | mod+j | composer "Dock" toggle | has button |
| toggleTerminal | mod+shift+` | menu View→Terminal; palette "Terminal" | menu only |
| toggleReview | mod+shift+r | menu View→Review pane; palette "Review pane" | menu only |
| home | mod+shift+h | sidebar "Home" button | has button |
| nextProject | mod+shift+] | palette "Next project" | menu only |
| toggleSidebar | mod+b | menu View→Toggle Sidebar | menu only |
| debug | mod+shift+d | debug bar chevron | has button |
| closeTab | mod+w | menu File→Close Tab | menu only |
| reopenTab | mod+shift+t | home "Reopen last closed" row | has button |
| activateTab1..9 | mod+1..9 | tab strip clicks | has button |
| focusInput | mod+l | composer field (its own control) | has control |
| cycleMode | mod+. | composer Build/Plan switch; palette "Cycle agent" | has button |
| historyBack | mod+alt+left | menu Go→Back | menu only |
| historyForward | mod+alt+right | menu Go→Forward | menu only |
| previousMessage | alt+up | transcript "Previous message" button | has button |
| nextMessage | alt+down | transcript "Next message" button | has button |
| zoomReset | mod+0 | menu View→Actual Size | menu only |
| shortcuts | shift+? | menu Help→Keyboard Shortcuts | menu only |

Counts: 34 bindable actions — 3 with a direct button (settings via sidebar, cycleMode via composer switch, activateTab1..9 via tab clicks), 23 menu-only, 8 hotkey-only.

## Hotkey-only actions (proposed smallest control)

- **Composer dock** (`composer-actions` / header): `focusInput` → focus ring button in composer foot; `previousMessage`/`nextMessage` → up/down arrows beside the prompt (transcript navigation); `palette` → a search icon in the header rail beside Settings.
- **Home panel**: `home` → "Home" button in the sidebar foot (next to Settings); `reopenTab` → "Reopen last closed" row at top of the Recently closed list.
- **Dock host** (`jobs-host`): `toggleBottomPanel` → keep the activity chips but add a persistent "Dock" toggle button in the composer foot when no jobs exist.
- **Debug**: `debug` → collapse/expand handle on the debug bar itself (already mounted; add a chevron).

No new chrome proposed beyond these placements. All other bindable actions already have a mouse-reachable menu or button.