# Wave 72 — model variant, without changing a request that has none

**Load `crust` and `modern-web-guidance` first.** HEAD `971d320` plus landed wave 69/71 work.
One lane. No app launch, no network. 200-line cap per file, tests included.

Inventory row: `docs/design/opencode-features.md` — Model variant cycle (missing).

## Job

- Add `variant: "low" | "medium" | "high"` to settings (absent by default) and to the model picker: a
  three-state row (`LOW / MEDIUM / HIGH`) with the current value, keyboard reachable, `aria-pressed`.
- The provider request includes `reasoning: { effort }` **only when a variant is set and the base URL is an
  OpenRouter host** (`openrouter.ai`). Absent variant must produce a byte-identical body to today's, which the
  existing tests already pin; keep that guarantee and test it explicitly.
- Other hosts never receive the field: an unknown parameter can 400 a strict provider.
- Show the chosen variant beside the model name in the picker and in the composer's existing model text, so the
  choice is visible without opening settings.
- Tests: default settings have no variant; selecting HIGH persists through `settings.save` and a fresh read;
  the OpenRouter body carries `reasoning.effort = "high"`; a non-OpenRouter body carries no `reasoning` key;
  absent variant leaves the OpenRouter body without `reasoning`.

`src/store/settings.ts` is exactly at 200 lines; split a field module rather than growing it. `src/protocol.ts`
already carries `mode`; add `variant` the same way.

## Rules

`rg`, never `grep` · no new dependencies · no app launch, no network · every file ≤ 200 lines ·
four gates in the foreground with exit codes · report files, quoted assertions, exit codes.
