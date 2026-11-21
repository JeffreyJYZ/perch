# Wave 86 — pin crust v0.2.12 and keep every gate green

**Load `crust` first.** HEAD `fc284a2`, clean tree. One lane. 200-line cap per file, tests included.

## Job

- Change `package.json` from `github:JeffreyJYZ/crust#v0.2.11` to `#v0.2.12`, run `bun install` (never npm),
  and let `bun.lock` update. This is the only network the lane may use.
- Read the v0.2.12 changelog in `node_modules/crust/CHANGELOG.md` and apply what breaking or changed APIs
  require. Do not mass-edit for style.
- Keep all four gates green: `bun test`, `bun check`, `crust doctor`, `crust build`. If a test genuinely pinned
  old behaviour that v0.2.12 intentionally changes, update the test and say which behaviour moved.
- Do not launch the app and do not touch `docs/design/preview/`.

## Report

Quote the new dependency lines from `package.json` and `bun.lock`, list any source changes with the changelog
entry that forced them, and report the four exit codes.
