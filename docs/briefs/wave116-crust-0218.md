# Wave 116 — crust v0.2.18

Owner: "bump .18, BIG perf boost."

Tag verified: `v0.2.18` = `4ef0c7e55321c99801f2d6837cda007c544ccbf5`.

## Job

1. `package.json` → `github:JeffreyJYZ/crust#v0.2.18`, then `bun install` (never npm). Report the lockfile resolution line.
2. Read `node_modules/crust/CHANGELOG.md` for 0.2.14 → 0.2.18 and quote the performance entries. Say which subsystem they touch (runtime boot, IPC, capture, renderer bridge) so we know what to expect in numbers.
3. Confirm nothing the app depends on moved: `crust/native/darwin` still exports `darwinDialogAdapter`, `darwinKeychainAdapter`, `darwinMenuAdapter`, `darwinNotificationAdapter`; `testing.*` commands and config shape unchanged; capture API unchanged. If any of them changed, adapt the app in this same lane and say exactly what.
4. Run the four gates in the foreground with exit codes.

## Report

The dependency and lock lines, the quoted perf entries, an explicit "native adapters unchanged" or a list of changes, and the four exit codes. Do not touch `docs/design/` and do not run captures — the coordinator re-shoots after the bump so the perf change is measured on the same frames.
