/** The baseline names every rule, including the separator count and its per-section tally. */
import { expect, test } from "bun:test";
import { renderReport, type SurfaceRun } from "./report.ts";

const run = (overrides: Partial<SurfaceRun> = {}): SurfaceRun => ({
	surface: "settings",
	theme: "dark",
	count: 100,
	dumpCount: 100,
	harness: 0,
	ignoredA11y: 0,
	gridEdgeBefore: 0,
	gridEdgeAfter: 0,
	unknownBackground: [],
	scrollOverflow: 0,
	computedOffset: 0,
	spacingMixed: 0,
	violations: [],
	evidence: "capture ok, parsed 100/100",
	...overrides,
});

test("the header documents the separator rule and what it does not count", () => {
	const text = renderReport([run()], "abc1234");
	expect(text).toContain("`separator`: a settings section head draws the hairline");
	expect(text).toContain("A control's own box edge is not a separator");
	// The reason a doubled hairline needs its own rule, stated in the report itself.
	expect(text).toContain("Two legal 1px hairlines 12px apart pass every other rule here");
});

test("a counted run prints every section's rule count, failing any above one", () => {
	const text = renderReport(
		[
			run({
				separators: {
					sections: 12,
					heads: 15,
					banded: 15,
					subHeads: ["Enabled models (in Model)"],
					perSection: [
						{ section: "Provider", rules: 1, at: "40.5" },
						{ section: "Notifications", rules: 2, at: "40.5, 52.5" },
					],
				},
				violations: [
					{
						surface: "settings",
						theme: "dark",
						element: 'h3.label "Notifications" in #section-notifications',
						rule: "separator",
						measured: "2 rules between the head and the first row at 40.5, 52.5",
						expected: "exactly one separator between a head and its first content row",
					},
				],
			}),
		],
		"abc1234",
	);
	expect(text).toContain("Separators: 15/15 head bands counted · 12 sections");
	expect(text).toContain("extra heads Enabled models (in Model)");
	// The fraction is head bands out of heads, so it can never print above one.
	const line = text.split("\n").find((value) => value.startsWith("Separators:")) ?? "";
	const fraction = /(\d+)\/(\d+)/.exec(line);
	expect(Number(fraction?.[1])).toBeLessThanOrEqual(Number(fraction?.[2]));
	expect(text).toContain("Provider 1 · Notifications 2 **FAIL**");
	expect(text).toContain("separator 1");
});

test("a surface that never boots a settings form prints no separator line", () => {
	const text = renderReport([run({ surface: "home", separators: undefined })], "abc1234");
	expect(text).not.toContain("Separators:");
});
