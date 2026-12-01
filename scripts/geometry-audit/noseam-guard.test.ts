/** A selected audit surface that never opened is a harness gap, not a clean measurement. */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const ENTRY = new URL("../geometry-audit.ts", import.meta.url);

test("an audit no-seam row is counted as harness, not as a passing surface", () => {
	const source = readFileSync(ENTRY, "utf8");
	// The row must carry harness 1 and push a failure: a `no-seam` surface used to be
	// recorded with zero violations, which read exactly like a clean one.
	const block = source.slice(
		source.indexOf("if (surface.screen && module.screenActions"),
		source.indexOf("const started = Date.now()"),
	);
	expect(block).toContain("harness: 1");
	expect(block).toContain("failures.push(");
	expect(block).toContain("no-seam");
});

test("the audit prints its per-section separator counts in the published report", () => {
	const report = readFileSync(new URL("./report.ts", import.meta.url), "utf8");
	expect(report).toContain("Separators:");
	expect(report).toContain("section heads banded");
	// A section above one rule is marked in the same line, not only in the table.
	expect(report).toContain('" **FAIL**"');
});
