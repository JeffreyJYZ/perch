/** The separator rule: exactly one hairline between a head's baseline and the first row. */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { dumpHasBorders, measureSeparators } from "./separators.ts";
import { base, form, hairline } from "./separators-fixture.ts";

test("one hairline under the head and none below it passes", () => {
	const rows = form(
		base({ i: 3, parent: 1, tag: "div", classes: ["field"], rect: { x: 24, y: 112, w: 552, h: 40, right: 576, bottom: 152 } }),
	);
	const measured = measureSeparators("settings", "dark", rows);
	expect(measured.violations).toEqual([]);
	expect(measured.sections).toBe(1);
	expect(measured.heads).toBe(1);
	expect(measured.banded).toBe(1);
	expect(measured.subHeads).toEqual([]);
	expect(measured.perSection).toEqual([{ section: "Notifications", rules: 1, at: "39.5" }]);
});

test("two hairlines 12px apart are a finding even though each is legal on its own", () => {
	// The head's border-bottom at y=39.5 and a divider group's border-top at y=52.5.
	const divider = base({ i: 3, parent: 1, tag: "div", classes: ["field"], rect: { x: 24, y: 52, w: 552, h: 60, right: 576, bottom: 112 }, style: { ...base().style, ...hairline("top") } });
	const measured = measureSeparators("settings", "dark", form(divider));
	expect(measured.violations.map((violation) => violation.rule)).toEqual(["separator"]);
	expect(measured.perSection).toEqual([{ section: "Notifications", rules: 2, at: "39.5, 52.5" }]);
	expect(measured.violations[0]?.measured).toBe(
		"2 rules between the head and the first row at 39.5, 52.5",
	);
	expect(measured.violations[0]?.expected).toBe(
		"exactly one separator between a head and its first content row",
	);
});

test("a control's own box edge is not a separator", () => {
	const input = base({ i: 3, parent: 1, tag: "input", classes: ["field-input"], rect: { x: 24, y: 112, w: 552, h: 34, right: 576, bottom: 146 }, style: { ...base().style, ...hairline("top"), ...hairline("bottom") } });
	const measured = measureSeparators("settings", "dark", form(input));
	expect(measured.violations).toEqual([]);
	expect(measured.perSection).toEqual([{ section: "Notifications", rules: 1, at: "39.5" }]);
});

test("an inset rule that does not span the content box is not a separator", () => {
	const inset = base({ i: 3, parent: 1, tag: "div", classes: ["field"], rect: { x: 36, y: 52, w: 300, h: 40, right: 336, bottom: 92 }, style: { ...base().style, ...hairline("top") } });
	const measured = measureSeparators("settings", "dark", form(inset));
	expect(measured.violations).toEqual([]);
});

test("two boxes painting the same edge are one line, not two", () => {
	// A head with no rule of its own: the only band content is one edge painted twice
	// by a wrapper and the child sharing its box, which must merge to a single line.
	const rows = form(
		base({ i: 3, parent: 1, tag: "div", classes: ["group"], rect: { x: 24, y: 52, w: 552, h: 60, right: 576, bottom: 112 }, style: { ...base().style, ...hairline("top") } }),
		base({ i: 4, parent: 3, tag: "div", classes: ["inner"], rect: { x: 24, y: 52, w: 552, h: 60, right: 576, bottom: 112 }, style: { ...base().style, ...hairline("top") } }),
	);
	rows[2]!.style.borderBottomWidth = "0px";
	rows[2]!.style.borderBottomStyle = "none";
	const measured = measureSeparators("settings", "dark", rows);
	expect(measured.violations).toEqual([]);
	expect(measured.perSection).toEqual([{ section: "Notifications", rules: 1, at: "52.5" }]);
});

test("a dump without the border keys is reported as unmeasurable, never as clean", () => {
	// The dump is the seam's own collector; a rule whose key set it does not carry
	// reads `undefined` and would otherwise report zero on every section.
	const stale = form(
		base({ i: 3, parent: 1, tag: "div", classes: ["field"], rect: { x: 24, y: 112, w: 552, h: 40, right: 576, bottom: 152 } }),
	);
	for (const row of stale) {
		delete row.style.borderTopWidth;
		delete row.style.borderBottomWidth;
		delete row.style.borderTopStyle;
		delete row.style.borderBottomStyle;
	}
	expect(dumpHasBorders(stale)).toBe(false);
	expect(dumpHasBorders(form())).toBe(true);
	const measured = measureSeparators("settings", "dark", stale);
	// No band can be counted, so the counts are zero — and the caller must not read
	// that as a pass.
	expect(measured.perSection).toEqual([{ section: "Notifications", rules: 0, at: "" }]);
	expect(measured.violations).toEqual([]);
});

test("every committed frame's dump carries the keys the separator rule reads", () => {
	// The key list lives in the page collector, which the capture worktree overlays.
	const collector = readFileSync(new URL("../../public/ui/geometry-dump.js", import.meta.url), "utf8");
	for (const key of ["borderTopWidth", "borderBottomWidth", "borderTopStyle", "borderBottomStyle"]) {
		expect(collector, `${key} must be collected`).toContain(`"${key}"`);
	}
});
