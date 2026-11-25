# Wave 108 — boot is broken again, and the capture hides it

Evidence from a real run at `e6a98f2` (39 minutes, **0 frames**):

```
transcript dark  app.ready · accent boot green (env) · transcript seed · capture parked   → no frame
                 no "dispatch ui.state ok" line ever appears
settings dark    same, 30 s timeout
table crash      TypeError: undefined is not an object (evaluating 'row.accent.padEnd')
                 scripts/capture-surfaces/util.ts:44
```

## Job

1. **Find the page error.** Launch one surface offscreen and capture the console: the page throws between
   `capture parked` and `ui.state`. Read `page.error` / console entries from the run log, name the file and line,
   and fix the cause. Do not paper over it with a try/catch unless the throw is genuinely non-fatal and you can
   say why.
2. **Fail fast.** The capture must abort a surface the moment the page reports an error or `ui.state` has not
   dispatched within 8 s, printing the error and continuing to the next surface — not retrying 30 s five times.
   A run with a boot error should finish in well under a minute and say why.
3. **Fix the table.** `row.accent` is undefined for the `native-panel` row; every column access must survive an
   absent value. Add a test with a native-panel row and a row with no path.
4. **Prove it:** one surface captured again (transcript dark, 2880-wide PNG, luminance in the dark band) and the
   full table printing without a crash.

## Rules

`rg`, never `grep`. No dependency. Every file ≤ 200 lines. Offscreen only, `activation: "none"`, process baseline
gate, no focus change. Four gates in the foreground with exit codes. Report the exact error text, the file:line of
the cause, and the surface that now captures.
