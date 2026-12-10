/** The audit retries only the transient off-Space boot, never a genuine empty dump. */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const SOURCE = new URL("./surface-run.ts", import.meta.url);

test("the retry is gated on the off-space evidence, not on an empty dump", () => {
	const source = readFileSync(SOURCE, "utf8");
	// The gate: retry only when the window left the active Space and no dump landed.
	expect(source).toContain("if (!first.offSpace || first.run.dumpCount !== undefined) return first.run;");
	// And the flag must come from the shared classifier the capture matrix uses,
	// both for the retry gate and for the signals an unmeasured row reports.
	expect(source).toContain("offActiveSpace(logText)");
	expect(source).toContain("offActiveSpace(facts.logText)");
});

test("a genuine zero-element dump is not retried away", () => {
	// `dumpCount` is `0` for a real dump and `undefined` for a missing one: a surface
	// that truly dumps nothing still fails, because its count is not undefined.
	const source = readFileSync(SOURCE, "utf8");
	expect(source).toContain("first.run.dumpCount !== undefined");
	expect(source).not.toContain("first.run.count > 0");
});
