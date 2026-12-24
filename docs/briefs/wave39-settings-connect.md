# Wave 39 — settings that read like the rest of the app, a Connect panel, and two files back under the cap

**Load `crust` and `modern-web-guide` first.** One lane. HEAD `50ec5b9`.

| file | change |
| --- | --- |
| `public/ui/settings.js` | remove the duplicate body heading; show the effective font size; soften fields |
| `public/ui/settings-pane.css` | field styling: hairline + hover fill, border only on focus |
| `public/ui/connect-pane.js` (new), `connect-pane.css` (new) | server state, URL, token, Copy |
| `src/rpc/extra.ts`, `src/rpc.ts` | `server.status` + split both files back under 200 lines |
| `src/protocol/commands.ts` | `server.status` |
| tests | pane, status shape, cap split does not change behaviour |

## settings polish (from the real frame at `docs/design/preview/real-settings.png`)

- The pane header already says SETTINGS; the body repeats a `Settings` heading. Remove the body one.
- The font-size select renders empty. It must show the value actually in effect (`14` when unset), and a
  saved value must be the selected option.
- Inputs and selects take `--bg-hover` as their fill with a hairline that becomes `--line-strong` on
  focus; no boxed white-ish field. Keep the native focus ring and labels.

## connect

- `server.status { }` → `{ ok, enabled, url?, tokenPath? }`: enabled when `<data>/server.json` exists;
  `url` and the token file path come from it; the token itself is **not** returned by this command.
- The pane's Loopback server block gains: a status line (`Off` / `Running at http://127.0.0.1:<port>`),
  the token file path with `Copy path`, and a `Reveal token` button that reads the file through a second
  command `server.token` → `{ ok, token }` (0600 file, refusal `the server is not running`) and shows it
  once with `Copy token`; hiding again clears the text from the DOM.
- The existing on/off toggle stays; changing it says it applies on the next launch.
- Tests: status off when no file; running shape from a temp file; token refusal when absent; the pane
  draws the URL and never the token until Reveal is pressed.

## cap split

- `src/rpc.ts` is 203 and `src/rpc/extra.ts` is 198 before this wave. Extract the file.* trio from
  extra.ts into `src/rpc/files-extra.ts` (handlers only) and import it, or an equivalent split by
  responsibility. Every touched file must end ≤200 lines, and the durable "every COMMANDS name has a
  handler" test must stay green.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network · never launch
the app · `rg` not `grep` · report the pane lines, the two command shapes, the split, and the four codes.
