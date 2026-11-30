# UI metrics — headless pass

Commit `d63051a` · `bun scripts/ui-metrics.ts` · no app launch, no capture, no focus change. Every value below was computed by that script from the app's own modules, CSS tokens and SF Mono's advance table; none was typed into this file.

```text
#  item           measured value                                                                          arithmetic / source                                                                                                                     
-  -------------  --------------------------------------------------------------------------------------  ----------------------------------------------------------------------------------------------------------------------------------------
1  chip wrap      2 rows; rights 52.4, 123.1, 193.9, 74.8, 160.4; contentRight 252.0; minGap 8.0px        rail 264.0 - 2x12.0; font 11.0; advance 0.618em; tracking 0.66px; gap 8.0px                                                             
2  role labels    dark: You 5.33:1 / Assistant 4.78:1 | light: You 6.70:1 / Assistant 6.54:1              .tr-label var(--p-fg-3); assistant --bg-layer; user accent-soft on canvas                                                               
3  legacy faint   dark #8592a3: panel 5.63:1, raised 5.13:1 | light #495463: panel 7.10:1, raised 6.54:1  --p-base-text-faint -> --p-fg-3 -> --p-color-text-3; panel/raised ramp tokens                                                           
4  project label  rail "perch-crust · just now"; header "perch-crust"                                     worktreeName("~/dev/worktrees/perch-crust/capture-123-456")                                                                             
5  settings nav   appearance -> Appearance; extensions -> Extensions; about -> About                      aria-current on .settings-index-link after state.set("settingsSection", ...)                                                            
6  zoom           "100%" (root 100%)                                                                      createPageZoom(...).mount().mountSettingsRow() -> [data-page-zoom-value]                                                                
7  picker panel   179.0px                                                                                 head 56.0 + rule 1.0 + copy 16.0 + gap 4.0 + hint 20.0 + empty inset 0.0 + action gap 12.0 + action 36.0 + body inset 32.0 + borders 2.0
8  session row    dark 48.0 / 26.60 / +19.40 | light 48.0 / 26.60 / +19.40                                row height = --p-row-md + --p-space-4; title 13px x 1.2 + sub 11px x 1; border 1.0px each side                                          
```

## What numbers cannot express

- `settings-dark-real.png`: the first nav item, Provider, is cut in half by the sticky head; no spacing or contrast rule sees that overlap.
- `appearance-dark-real.png`: `Page zoom 100%` reads as one glued string, with Reset stranded at the far right of the row.
- `pick-dark-real.png`: step 01 says `pick the project a session works in`, which reads like editing a project rather than choosing one.

