/** The separator rule: exactly one hairline between a head's baseline and the first row. */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import type { ElementRecord } from "./dump.ts";
import { dumpHasBorders, measureSeparators } from "./separators.ts";

const base = (overrides: Partial<ElementRecord> = {}): ElementRecord => ({
	i: 0,
	parent: -1,
	tag: "div",
	id: "",
	classes: [],
	role: "",
	href: "",
	align: "",
	hidden: false,
	ariaHidden: "",
	tabindex: "",
	disabled: false,
	authoredMargin: "0px",
	text: "",
	rect: { x: 0, y: 0, w: 600, h: 40, right: 600, bottom: 40 },
	scroll: { w: 600, h: 40, cw: 600, ch: 40 },
	style: {
		fontSize: "11px",
		lineHeight: "15px",
		color: "rgb(255, 255, 255)",
		backgroundColor: "rgb(0, 0, 0)",
		padding: "24px",
		margin: "0px",
		gap: "0px",
		borderRadius: "4px",
		overflow: "visible",
		overflowX: "visible",
		overflowY: "visible",
		textOverflow: "clip",
		position: "static",
		fontWeight: "400",
		display: "block",
		height: "40px",
		borderTopWidth: "0px",
		borderTopStyle: "none",
		borderBottomWidth: "0px",
		borderBottomStyle: "none",
	},
	...overrides,
});

const hairline = (side: "top" | "bottom"): Record<string, string> => ({
	[`border${side === "top" ? "Top" : "Bottom"}Width`]: "1px",
	[`border${side === "top" ? "Top" : "Bottom"}Style`]: "solid",
});

/**
 * A settings form with one section: a head band closing at y=100, then a first row
 * starting at y=112. `rows` under test decides how many hairlines sit in that band.
 */
function form(...children: ElementRecord[]): ElementRecord[] {
	const root = base({ i: 0, tag: "form", classes: ["settings"], rect: { x: 0, y: 0, w: 600, h: 900, right: 600, bottom: 900 } });
	const section = base({ i: 1, parent: 0, tag: "section", id: "section-notifications", classes: ["field"], rect: { x: 0, y: 0, w: 600, h: 400, right: 600, bottom: 400 } });
	const head = base({ i: 2, parent: 1, tag: "h3", classes: ["label"], text: "Notifications", rect: { x: 24, y: 24, w: 552, h: 16, right: 576, bottom: 40 }, style: { ...base().style, ...hairline("bottom"), height: "16px" } });
	return [root, section, head, ...children];
}

test("one hairline under the head and none below it passes", () => {
	const rows = form(
		base({ i: 3, parent: 1, tag: "div", classes: ["field"], rect: { x: 24, y: 112, w: 552, h: 40, right: 576, bottom: 152 } }),
	);
	const measured = measureSeparators("settings", "dark", rows);
	expect(measured.violations).toEqual([]);
	expect(measured.sections).toBe(1);
	expect(measured.banded).toBe(1);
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

test("a head that wraps its own control has no band, and is named rather than passed", () => {
	// Language's label contains its select, so the head and its only row are one box:
	// there is no head→row gap to straddle. A silent skip would read as a clean pass.
	const form0 = base({ i: 20, tag: "form", classes: ["settings"], rect: { x: 0, y: 0, w: 600, h: 400, right: 600, bottom: 400 } });
	const section = base({ i: 21, parent: 20, tag: "div", id: "section-locale", classes: ["field"], rect: { x: 0, y: 0, w: 600, h: 120, right: 600, bottom: 120 } });
	const label = base({ i: 22, parent: 21, tag: "label", classes: ["field-label"], text: "Language", rect: { x: 24, y: 24, w: 552, h: 60, right: 576, bottom: 84 } });
	const measured = measureSeparators("settings", "dark", [form0, section, label]);
	expect(measured.banded).toBe(0);
	expect(measured.skipped).toEqual(["Language"]);
});

test("a non-settings surface measures no sections at all", () => {
	const rows = [
		base({ i: 0, tag: "div", classes: ["transcript"] }),
		base({ i: 1, parent: 0, tag: "section", id: "section-x", classes: ["field"] }),
	];
	const measured = measureSeparators("home", "dark", rows);
	expect(measured).toEqual({ sections: 0, banded: 0, perSection: [], skipped: [], violations: [], unmeasurable: false });
});

test("a card's h3 sub-heading is its own band, like the nav's second entry", () => {
	// Model and Enabled models paint two nav entries in one section root; a rule that
	// only read the section's first heading would never measure the second.
	const sub = base({ i: 6, parent: 1, tag: "h3", classes: ["field-label"], text: "Enabled models", rect: { x: 24, y: 160, w: 552, h: 16, right: 576, bottom: 176 }, style: { ...base().style, ...hairline("top"), height: "16px" } });
	const rows = form(
		base({ i: 3, parent: 1, tag: "div", classes: ["field"], rect: { x: 24, y: 112, w: 552, h: 40, right: 576, bottom: 152 } }),
		base({ i: 4, parent: 1, tag: "h3", classes: ["label"], text: "Model", rect: { x: 24, y: 60, w: 552, h: 16, right: 576, bottom: 76 } }),
		base({ i: 5, parent: 1, tag: "div", classes: ["field"], rect: { x: 24, y: 76, w: 552, h: 40, right: 576, bottom: 116 } }),
		sub,
		base({ i: 7, parent: 1, tag: "div", classes: ["field"], rect: { x: 24, y: 176, w: 552, h: 40, right: 576, bottom: 216 } }),
	);
	const measured = measureSeparators("settings", "dark", rows);
	expect(measured.perSection.map((item) => item.section)).toEqual([
		"Notifications",
		"Model",
		"Enabled models",
	]);
	// The sub-heading opens with its own top rule, which sits above its baseline, so
	// the band below it holds no separator and the row does not add one either.
	expect(measured.violations).toEqual([]);
	expect(measured.perSection.at(-1)).toEqual({ section: "Enabled models", rules: 0, at: "" });
});
