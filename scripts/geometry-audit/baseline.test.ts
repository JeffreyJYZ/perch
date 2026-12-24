/** The previous committed run's counts, parsed from the baseline's own report text. */
import { expect, test } from "bun:test";
import { previousCounts } from "./baseline.ts";

const REPORT = [
	"# Geometry baseline",
	"",
	"Commit `abc1234` · 2 surfaces · **0 violations**",
	"",
	"## keyboard-shortcuts (dark)",
	"",
	"Elements 137 / reported 137 · harness 0 · violations **0**. capture ok, parsed 137/137",
	"",
	"## keyboard-shortcuts (light)",
	"",
	"Elements 140 / reported 140 · harness 0 · violations **0**. capture ok, parsed 140/140",
	"",
	"## appearance (dark)",
	"",
	"Elements 412 / reported 412 · harness 0 · violations **0**. capture ok, parsed 412/412",
	"",
	"## <probe> (-)",
	"",
	"Elements 0 · harness 1 · violations **0**.",
].join("\n");

test("one count per surface and theme, keyed like a run row", () => {
	const counts = previousCounts(REPORT);
	expect(counts.get("keyboard-shortcuts-dark")).toBe(137);
	expect(counts.get("keyboard-shortcuts-light")).toBe(140);
	expect(counts.get("appearance-dark")).toBe(412);
	expect(counts.size).toBe(3);
});

test("the probe row is never a reference", () => {
	const counts = previousCounts(REPORT);
	expect(counts.has("<probe>--")).toBe(false);
	expect([...counts.keys()].some((key) => key.startsWith("<"))).toBe(false);
});

test("a report with no rows yields no counts rather than a guess", () => {
	expect(previousCounts("").size).toBe(0);
	expect(previousCounts("# Geometry baseline\n\nnothing measured\n").size).toBe(0);
});
