/** A short matrix must fail loudly and say where it stopped. */
import { expect, test } from "bun:test";
import { coverage, incompleteReason } from "./completeness.ts";
import type { SurfaceRun } from "./report.ts";

const SURFACES = [
	{ name: "home", theme: "dark" },
	{ name: "notes", theme: "dark" },
	{ name: "home", theme: "light" },
	{ name: "notes", theme: "light" },
] as const;

const run = (surface: string, theme: string): SurfaceRun => ({
	surface,
	theme,
	count: 1,
	violations: [],
	evidence: "",
});

test("every selected row reported is complete and yields no reason", () => {
	const gap = coverage(
		[run("home", "dark"), run("notes", "dark"), run("home", "light"), run("notes", "light")],
		SURFACES,
	);
	expect(gap.measured).toBe(4);
	expect(gap.missing).toEqual([]);
	expect(incompleteReason(gap)).toBe("");
});

test("a run that stops at the theme boundary names the last row and the gap", () => {
	const gap = coverage([run("home", "dark"), run("notes", "dark")], SURFACES);
	expect(gap.measured).toBe(2);
	expect(gap.last).toBe("notes-dark");
	expect(incompleteReason(gap)).toBe(
		"incomplete: 2/4 rows, last surface notes-dark; missing home-light, notes-light",
	);
});

test("the failure row is never counted as coverage and never becomes last", () => {
	const gap = coverage([run("home", "dark"), run("<probe>", "-")], SURFACES);
	expect(gap.measured).toBe(1);
	expect(gap.last).toBe("home-dark");
	expect(incompleteReason(gap)).toContain("missing notes-dark");
});

test("a missing row is named in full, and a long gap is truncated after four", () => {
	const many = Array.from({ length: 6 }, (_, i) => ({ name: `s${i}`, theme: "dark" }));
	const gap = coverage([], many);
	expect(gap.measured).toBe(0);
	expect(gap.last).toBe("none");
	expect(incompleteReason(gap)).toContain("missing s0-dark, s1-dark, s2-dark, s3-dark +2 more");
});
