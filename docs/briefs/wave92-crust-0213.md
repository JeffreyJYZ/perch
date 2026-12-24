# Wave 92 — pin crust v0.2.13 and retire the bundle workaround if it holds

**Load `crust` first.** HEAD `9782bbc`, clean tree. One lane. 200-line cap per file, tests included.

## Job

- `package.json` → `github:JeffreyJYZ/crust#v0.2.13`, `bun install` (never npm), lockfile updated.
- Read `node_modules/crust/CHANGELOG.md` for v0.2.13, especially the bundle/loader change the owner says is
  fixed there.
- If v0.2.13 now provides a bundle-safe way to load crust's darwin modules:
  - remove the literal-require workaround in `src/dialog-pick.ts` and use the documented API,
  - keep the one-line-per-module startup logging (loaded / failed with reason), because that is independent of
    how the module is reached,
  - keep the `PERCH_PICK_DIR` validation seam and its tests working.
  If it does not, keep the workaround and say exactly which changelog entry is missing.
- Update the structural loader test to whatever the new loader is; no test may fall below its previous coverage
  of dialog, keychain, menu and notifications.
- Do not launch the app and do not touch `docs/design/preview/`.

## Report

Quote the new dependency lines, the changelog entry that justified the refactor (or its absence), any source
change, and the four exit codes.
