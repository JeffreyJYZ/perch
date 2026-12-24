# Wave 93r — one command that shoots every surface

**Load `crust` first.** HEAD `8edb0d5`. Today frames come from ad-hoc probe scripts in a temp dir; that is why
half the committed stills went stale without anyone noticing.

## Job

Build `scripts/capture-surfaces.ts` (bun) that takes one worktree at HEAD and produces the committed preview
set in `docs/design/preview/`, deterministically, with no model call:

```
transcript        PERCH_SEED_SESSION=transcript
transcript-bottom PERCH_SEED_SESSION=transcript PERCH_SCREEN=transcript-bottom
home              PERCH_SCREEN=home (or the app's welcome state)
settings          PERCH_SCREEN=settings
palette           the command palette overlay
model picker      the model overlay
review            PERCH_SCREEN=review
terminal          PERCH_SCREEN=terminal
preview           PERCH_SCREEN=preview
shortcuts         PERCH_SCREEN=shortcuts
```

Per surface: boot `crust dev` in a worktree with `CRUST_TEST=1`, wait for `app.ready`, let the screen seam act,
capture at the documented delay, kill the process, and record `path`, byte size, PNG dimensions and the log
lines that prove the seam ran. Fail loudly when a surface produced no frame.

Print one table at the end: surface, path, bytes, dimensions, seam evidence. Non-zero exit if any surface is
missing or if two captures are byte-identical when they should differ.

## Rules

- Use `probe-run` for every launch so focus is restored; never leave a process behind.
- Captures and worktrees live outside the repo tree; only the final PNGs land in `docs/design/preview/`.
- If a surface has no seam, print it as `no-seam` in the table with the reason. Do not invent a seam and do not
  edit `src/screens.ts` — a sibling owns that file right now.
- Every file ≤ 200 lines; split the surface table into its own module if needed.

## Report

The command to run, the table from a real run on HEAD, and the exit code.
