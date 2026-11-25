/** Scroll containers are not clipping defects; hidden ancestors are. */
import { expect, test } from "bun:test";
import { scrollOverflowCount } from "./clipping.ts";
import { indexRows, type ElementRecord } from "./dump.ts";
import { layoutRules } from "./layout.ts";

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
		authoredMargin: "0px",
		text: "",
		rect: { x: 0, y: 0, w: 100, h: 100, right: 100, bottom: 100 },
		scroll: { w: 100, h: 100, cw: 100, ch: 100 },
		style: { overflow: "visible", overflowY: "visible", overflowX: "visible", padding: "0px", position: "static" },
		...overrides,
	};
}

const child = (i: number, parent: number) => row({ i, parent, rect: { x: 0, y: 140, w: 100, h: 40, right: 100, bottom: 180 } });

test("a child past a scroll container is counted but never flagged as clipping", () => {
	const scroller = row({ i: 0, style: { ...row().style, overflowY: "auto" } });
	const rows = [scroller, child(1, 0)];
	const rules = layoutRules("palette", "dark", rows);
	expect(rules.map((item) => item.rule)).not.toContain("clipping");
	expect(scrollOverflowCount(rows)).toBe(1);
});

test("an overflow:hidden ancestor cutting a child is a clipping violation", () => {
	const hidden = row({ i: 0, style: { ...row().style, overflowY: "hidden" } });
	const rows = [hidden, child(1, 0)];
	expect(layoutRules("terminal", "dark", rows).map((item) => item.rule)).toContain("clipping");
	expect(scrollOverflowCount(rows)).toBe(0);
});

test("a scroll container between child and hidden ancestor suppresses clipping", () => {
	const hidden = row({ i: 0, style: { ...row().style, overflowY: "hidden" } });
	const scroller = row({ i: 1, parent: 0, style: { ...row().style, overflowY: "scroll" } });
	const rows = [hidden, scroller, child(2, 1)];
	expect(layoutRules("palette", "dark", rows).map((item) => item.rule)).not.toContain("clipping");
	expect(scrollOverflowCount(rows)).toBe(1);
});

test("an element whose own scrollHeight exceeds clientHeight while hidden is a real clip", () => {
	const clipped = row({ style: { ...row().style, overflowY: "hidden" }, scroll: { w: 100, h: 200, cw: 100, ch: 100 } });
	expect(layoutRules("terminal", "dark", [clipped]).map((item) => item.rule)).toContain("clipping-fixed");
	expect(indexRows([clipped]).get(0)).toBe(clipped);
});
