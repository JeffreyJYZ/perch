/** Regression: computed `none none` filters must not make every backdrop unknown. */
import { expect, test } from "bun:test";
import { backdrop } from "./color.ts";
import { indexRows, label, type ElementRecord } from "./dump.ts";
import { typeContrastRules, unknownBackgrounds } from "./type-contrast.ts";

function row(overrides: Partial<ElementRecord> = {}): ElementRecord {
	return {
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
		authoredMargin: "",
		text: "",
		rect: { x: 0, y: 0, w: 40, h: 20, right: 40, bottom: 20 },
		scroll: { w: 40, h: 20, cw: 40, ch: 20 },
		style: {
			fontSize: "13px",
			lineHeight: "20px",
			color: "rgb(255, 255, 255)",
			backgroundColor: "rgb(0, 0, 0)",
			backgroundImage: "none",
			backdropFilter: "none",
			webkitBackdropFilter: "none",
			fontWeight: "400",
			display: "block",
		},
		...overrides,
	};
}

test("two computed none filters resolve to a flat backdrop and get measured", () => {
	const parent = row({ i: 0, style: { ...row().style, backgroundColor: "rgb(255, 255, 255)" } });
	const child = row({
		i: 1,
		parent: 0,
		text: "white on white",
		style: { ...row().style, backgroundColor: "rgba(0, 0, 0, 0)" },
	});
	const rows = [parent, child];
	expect(unknownBackgrounds(rows)).toEqual([]);
	const found = backdrop(indexRows(rows), 1);
	expect(found && "color" in found && found.color.r).toBe(255);
	const violations = typeContrastRules("transcript", "dark", rows);
	expect(violations.some((item) => item.rule === "contrast")).toBe(true);
});

test("a real filter on an ancestor stays unknown", () => {
	const blurred = row({ i: 0, style: { ...row().style, backdropFilter: "blur(4px)" } });
	const child = row({
		i: 1,
		parent: 0,
		text: "on blur",
		style: { ...row().style, backgroundColor: "rgba(0, 0, 0, 0)" },
	});
	expect(unknownBackgrounds([blurred, child])).toEqual([label(blurred)]);
	expect(typeContrastRules("transcript", "dark", [blurred, child]).some((item) => item.rule === "contrast")).toBe(false);
});

test("a prefixed-only filter also stays unknown", () => {
	const prefixed = row({ i: 0, style: { ...row().style, webkitBackdropFilter: "blur(2px)" } });
	const child = row({ i: 1, parent: 0, text: "on blur", style: { ...row().style, backgroundColor: "rgba(0, 0, 0, 0)" } });
	expect(unknownBackgrounds([prefixed, child])).toEqual([label(prefixed)]);
});
