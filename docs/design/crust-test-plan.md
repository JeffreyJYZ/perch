# perch-crust capture harness -> crust test

## 1. `crust test`

Invocation: `crust test [file] [--seconds n] [--dir path] [--config path] [--entry path]` (SKILL.md:373; `--dir/--config/--entry` on all commands, SKILL.md:377). App and config resolve from `--dir`/`--config`/`--entry` (default `src/main.ts` then `main.ts`); `--config` outside `--dir` is refused (changelog 0.2.51). Evidence lands in `.crust/test/<stamp>-<pid>/` with `manifest.json`, `app.jsonl`, runtime stderr, test stdout/stderr, generated runner entry (changelog 0.2.51). `--seconds` default 120 is the whole-run deadline; exits with the script's code (SKILL.md:373). Env set by the run: `CRUST_TEST=1`, `CRUST_TESTING_ACTIVATION=never`, `CRUST_TESTING_SPACE=own` (SKILL.md:512-513). Grants `testing:*` + `window:capture` with no config edit (SKILL.md:513). Focus restored only if the run actually took it; a `never` run records why it skipped (changelog 0.2.51). Runtime runs in its own process group so children cannot survive teardown (changelog 0.2.51). A throwing teardown is written to the manifest (changelog 0.2.51).

## 2. `connectTestApp`

`import { connectTestApp } from "crust/test"` (SKILL.md:515). It opens its own connection, re-reads the handshake, probes the console, instead of reusing the runner's `drive`/`capture` globals (SKILL.md:515-516). It can call `window.capture { label }` (SKILL.md:519-524), `browser.capture { label }` (macOS only; SKILL.md:601-606), and every `testing.*` command (SKILL.md:609-625); `label` omitted means the first open window, except `hold`/`release` where it is required (SKILL.md:609-610).

## 3. What `crust test` sets and grants

Activation `never`, space `own` (macOS), `testing:*` + `window:capture` (SKILL.md:512-513, 650-654). Focus restore only on actual focus take (changelog 0.2.51). Process cleanup via own process group (changelog 0.2.51). A project's `security` block still denies by default and grants per label (SKILL.md:138-142); docs silent on whether it can revoke the run's in-process grants.

## 4. One run, one boot

One launch per invocation, one script (SKILL.md:500-501). The script may drive state then capture repeatedly (SKILL.md:661-673). Docs silent on parallel captures or multiple scripts per run.

## Smallest harness

Per surface/theme: one `crust test --seconds 60 --entry <cell.ts>` with `PERCH_CAPTURE=<surface>:<theme>` env, keeping the in-app seam (`src/screens.ts:182`) and `PERCH_CAPTURE` env; no new IPC.

Replaces: `launcher.ts`, `boot.ts`, `boot-wait.ts`, `activation.ts`, `focus-restore.ts`, `worktree.ts`, probe-only grants. `crust test` handles launch, dev mode, activation, space, grants, focus restore, process group, evidence.

Stays: surface list, frame hash, matrix report, geometry seam, audit rules (no crust equivalent in docs).

Migration order:
1. One-cell smoke (`crust test`, exit 0, evidence dir present). Checkpoint: gate green.
2. Replace launcher/boot/activation/focus with `crust test` + env. Checkpoint: gate green.
3. Convert matrix to per-cell scripts/env. Checkpoint: all surfaces captured.
4. Keep geometry audit, run after captures. Checkpoint: geometry report clean.
5. Delete old files; gate. Checkpoint: gate green.

Line counts: `scripts/capture-surfaces` 4892 (59 files) -> ~1.2k; `scripts/geometry-audit` 7909 -> 7909 (unchanged).

Three biggest deletions: `launcher.ts`, `boot.ts`+`boot-wait.ts`+`activation.ts`+`focus-restore.ts`, `worktree.ts`. First step: one-cell smoke capture.