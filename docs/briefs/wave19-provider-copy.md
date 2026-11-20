# Wave 19 — provider setup that can be checked, and copy/quote in the transcript

**Load `crust` and `modern-web-guidance` first.** Two lanes, disjoint files. The file-tree lane waits for
`app.js`/`index.html`, which the onboarding lane still owns, so it is not here.

| lane | owns | rows closed |
| --- | --- | --- |
| provider | `public/ui/settings.js`, `public/ui/settings-pane.css`, `settings.pane.test.js` | Provider connect, model list check |
| copy | `public/ui/transcript.js`, `public/ui/transcript-items.js`, `public/ui/transcript.css`, `transcript.copy.test.js` | Copy message, quote into prompt, copy code, copy tool output |

## provider — make the settings pane tell you whether it works

- Base URL gains three preset chips (OpenRouter `https://openrouter.ai/api/v1`, OpenAI
  `https://api.openai.com/v1`, Local `http://127.0.0.1:11434/v1`); a chip fills the field, it does not
  save. The field stays free text.
- A `Check` button calls `model.list` with the **saved** settings and draws, inside the pane, either
  `N models available.` (N from the answer) or the backend's sentence verbatim. While it runs the button
  reads `Checking…` and is disabled.
- A refused check never writes a transcript note and never the banner — it is a pane line.
- API key: when `keyStored` is true the field shows placeholder `Key stored` and an empty input means
  "leave it"; a `Clear key` control stores an empty key after a second press. The field never reads the
  key back.
- Tests: a preset fills the field without saving; Check success draws `N models available.`; a refusal
  draws the exact sentence; saving with an empty field after `keyStored` does not overwrite the key.

## copy — take a message out, or put it back in the composer

- Assistant and user messages reveal a small hover/focus action row: `Copy`, `Quote`. Copy writes the
  message text to the clipboard (`navigator.clipboard.writeText`, with a `document.execCommand("copy")`
  fallback for the webview) and briefly changes the label to `Copied`; Quote prefixes each line with
  `> ` and appends it to the composer draft with a blank line between, focusing the composer.
- Every fenced code block gets a `Copy` button in its corner, copying the block's raw text.
- A tool card gets `Copy` for its output; a truncated output copies what is shown and the label says
  `Copied (truncated)`.
- Buttons are real `<button>`s with `aria-label` naming the action and the target; reveal uses the same
  opacity + `:focus-within` pattern the sidebar actions use, so keyboard reaches them.
- Tests: Copy calls the clipboard with the message text; Quote puts `> ` lines into the draft and focuses
  it; a code block copies its raw text; a truncated tool copy carries the suffix.

## Rules

200-line cap including tests · four gates in the foreground with exit codes · no network in tests (the
clipboard is stubbed) · never launch the app, never move the cursor · `rg` not `grep` · report: the pane
lines, the exact refusals shown, the copy labels, and the four exit codes.
