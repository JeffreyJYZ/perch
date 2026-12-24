# Wave 76 — a real agent cycle over the two shipped modes

**Load `crust` and `modern-web-guidance` first.** HEAD `89e69da`. One lane. No app launch, no network.
200-line cap per file, tests included.

Inventory row: `docs/design/opencode-features.md` — Agent cycle (missing).

Perch ships exactly two agents: Build and Plan, with Plan enforced at the tool seam. The reference cycles
agents from the composer. Close the row with the same cycle over the shipped pair — no fake third agent, no
custom registry.

## Job

- Register `mode.cycle` as a protocol command that flips `settings.mode` between `build` and `plan` and saves
  through the same path the composer control uses, so both stay in sync.
- Make it reachable: a palette entry with a readable name, and a keyboard chord that does not collide with an
  existing binding (check the keymap table; a free chord near the composer, and it must be listed in the
  Settings keybinds list because that list is generated from the same table).
- While a turn runs, cycling is allowed and affects the **next** tool call, not one already in flight; say so
  in the command's note only if a refusal actually happened.
- The composer Build/Plan control updates from the same state change; no second source of truth.
- Tests: cycle flips build→plan→build and persists each time; the palette lists it; the chord is bound and
  unique; the composer control reflects the cycled value; a cycle during a running turn does not cancel it.

## Rules

`rg`, never `grep` · no new dependencies · no app launch, no network · every file ≤ 200 lines · four gates in
the foreground with exit codes · report files, quoted assertions, exit codes.
