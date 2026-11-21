# Wave 53 — skills pane, review side pane, provider catalogue

**Load `crust` and `modern-web-guidance` first.** HEAD `7fc2328`. Three lanes, disjoint files.
No app launches, no network, no credentials.

| lane | owns | partial rows |
| --- | --- | --- |
| skills | new `src/rpc/skills.ts`, `src/protocol/commands.ts` (skills block), new `public/ui/settings-skills.js`, `public/ui/settings.js` (mount only), tests | Extensions |
| review | new `public/ui/review-pane.js`/`.css`, new `public/ui/review-pane-core.js`, `src/menu-tree.ts`, `public/ui/menu-nav.js`, tests | Review pane, Turn diffs |
| provider | `public/ui/provider-pane.js`, new `public/ui/provider-catalog.js`, tests | Connect provider |

## skills

- `skills.list {worktree?}` → `{ ok, skills: [{ name, description, root }] }`, using the existing
  `discover()` from `src/agent/skills/discover.ts` (never a second walker). The worktree defaults to the
  app's own cwd when the argument is absent or not a string; a discovery failure refuses
  `skills.list needs a readable worktree`.
- Settings gains an `Extensions` section after MCP: each skill is a bordered row with its name, a 11px
  description, and its root in mono faint; a 10px `SKILLS` count sits above. An empty list draws one line:
  `No skills found in .perch/skills, ~/.agents/skills or ~/.claude/skills`.
- Tests: two discovered skills render two rows with their roots; the empty list draws the exact line; a
  discovery error is one line in the section, never a transcript note; the handler returns names sorted.

## review

- A right-hand review pane, opened from `View → Review pane` and a palette row, closed from its header.
  It lists the active session's changed files from `diff {id}` — path in mono, a `+n −n` count, and each
  row expands to the same diff text the transcript's review row shows (reuse the diff renderer, no second
  parser).
- It refreshes on open and on session switch; a refusal draws the reason verbatim, and an empty diff draws
  `No changes in this session`. The pane is a flex sibling on the right of the transcript, `240px`, and the
  composer keeps its width below both.
- Tests: opening asks `diff` once and draws a row per file; expanding a row shows the same text the
  transcript row renders for that file; an empty diff draws the exact line; switching sessions re-asks once.

## provider

- `provider-pane.js` gains a catalogue row above the base URL field: `OpenRouter`, `OpenAI`, `Ollama`,
  `LM Studio` and `Custom`. Choosing one fills the base URL with its canonical endpoint
  (`https://openrouter.ai/api/v1`, `https://api.openai.com/v1`, `http://127.0.0.1:11434/v1`,
  `http://127.0.0.1:1234/v1`) and never writes the key; `Custom` focuses the field and changes nothing.
- The stored key is never read into the DOM. A refusal to save still draws in the pane's own line.
- Tests: each preset fills the exact URL and calls no save; Custom leaves the value and focuses the field;
  choosing a preset does not clear a stored key (the save payload omits apiKey).

## Rules

200-line cap per file, tests included · four gates in the foreground with exit codes · no network in tests ·
never launch the app · `rg` not `grep` · report the `skills.list` contract, the review pane's diff reuse,
the preset URLs, and the four exit codes.
