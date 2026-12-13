/**
 * Head discovery for the separator rule: which rows become heads, how many a
 * section can own, and why the printed fraction is bands out of heads. A section
 * may own an h3 sub-heading (Model owns Enabled models), so a section count is
 * never the denominator of a head-band count.
 */
import { expect, test } from "bun:test";
import { measureSeparators } from "./separators.ts";
import { base, form, hairline } from "./separators-fixture.ts";

test("two selectors matching one root and one head count each element once", () => {
	// `isSectionRoot` ORs three predicates and `isHeading` accepts either label
	// class; counting is by row identity, so an element matching several selectors
	// must not be counted several times. This is the shape that once read 15/14.
	const root = base({ i: 0, tag: "form", classes: ["settings"], rect: { x: 0, y: 0, w: 600, h: 400, right: 600, bottom: 400 } });
	const section = base({ i: 1, parent: 0, tag: "section", id: "section-model", classes: ["field", "model-pane"], rect: { x: 0, y: 0, w: 600, h: 200, right: 600, bottom: 200 } });
	const head = base({ i: 2, parent: 1, tag: "h3", classes: ["label", "field-label"], text: "Model", rect: { x: 24, y: 24, w: 552, h: 16, right: 576, bottom: 40 }, style: { ...base().style, ...hairline("bottom"), height: "16px" } });
	const row = base({ i: 3, parent: 1, tag: "div", classes: ["field"], rect: { x: 24, y: 112, w: 552, h: 40, right: 576, bottom: 152 } });
	const measured = measureSeparators("settings", "dark", [root, section, head, row]);
	expect(measured.sections).toBe(1);
	expect(measured.heads).toBe(1);
	expect(measured.banded).toBe(1);
	expect(measured.subHeads).toEqual([]);
	expect(measured.perSection).toEqual([{ section: "Model", rules: 1, at: "39.5" }]);
	expect(measured.violations).toEqual([]);
});

test("a head that wraps its own control has no band, and is named rather than passed", () => {
	// Language's label contains its select, so the head and its only row are one box:
	// there is no head to row gap to straddle. A silent skip would read as a clean pass.
	const form0 = base({ i: 20, tag: "form", classes: ["settings"], rect: { x: 0, y: 0, w: 600, h: 400, right: 600, bottom: 400 } });
	const section = base({ i: 21, parent: 20, tag: "div", id: "section-locale", classes: ["field"], rect: { x: 0, y: 0, w: 600, h: 120, right: 600, bottom: 120 } });
	const label = base({ i: 22, parent: 21, tag: "label", classes: ["field-label"], text: "Language", rect: { x: 24, y: 24, w: 552, h: 60, right: 576, bottom: 84 } });
	const measured = measureSeparators("settings", "dark", [form0, section, label]);
	expect(measured.heads).toBe(1);
	expect(measured.banded).toBe(0);
	expect(measured.skipped).toEqual(["Language"]);
});

test("a non-settings surface measures no sections at all", () => {
	const rows = [
		base({ i: 0, tag: "div", classes: ["transcript"] }),
		base({ i: 1, parent: 0, tag: "section", id: "section-x", classes: ["field"] }),
	];
	const measured = measureSeparators("home", "dark", rows);
	expect(measured).toEqual({
		sections: 0,
		heads: 0,
		banded: 0,
		perSection: [],
		subHeads: [],
		skipped: [],
		violations: [],
		unmeasurable: false,
	});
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
	// One section, three heads: the fraction is 3/3 here, never 3/1.
	expect(measured.sections).toBe(1);
	expect(measured.heads).toBe(3);
	expect(measured.banded).toBe(3);
	expect(measured.heads).toBeGreaterThanOrEqual(measured.banded);
	expect(measured.subHeads).toEqual([
		"Model (in Notifications)",
		"Enabled models (in Notifications)",
	]);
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
