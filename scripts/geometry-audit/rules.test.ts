/** Pure rule checks against synthetic dumps; no app, no log, no focus. */
import { expect, test } from "bun:test";
import { parseColor, contrast } from "./color.ts";
import { a11yHidden, hiddenSubtree, indexRows, label, notATarget, parseDump, partitionRows, type ElementRecord, type Violation } from "./dump.ts";
import { scrollOverflowCount } from "./clipping.ts";
import { gridEdgeBefore, layoutRules, sides } from "./layout.ts";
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
		authoredMargin: "0px",
		text: "",
		rect: { x: 0, y: 0, w: 40, h: 20, right: 40, bottom: 20 },
		scroll: { w: 40, h: 20, cw: 40, ch: 20 },
		style: {
			fontSize: "13px",
			lineHeight: "20px",
			color: "rgb(255, 255, 255)",
			backgroundColor: "rgb(0, 0, 0)",
			padding: "4px",
			margin: "0px",
			gap: "8px",
			borderRadius: "4px",
			overflow: "visible",
			overflowX: "visible",
			overflowY: "visible",
			textOverflow: "clip",
			position: "static",
			fontWeight: "400",
			display: "block",
			height: "20px",
		},
		...overrides,
	};
}

const rules = (rows: ElementRecord[]): string[] => {
	const { kept } = partitionRows(rows);
	return [
		...layoutRules("home", "dark", kept),
		...typeContrastRules("home", "dark", kept),
	].map((v: Violation) => v.rule);
};

test("shorthand expansion covers one, two, three and four values", () => {
	expect(sides("4px")).toEqual([4, 4, 4, 4]);
	expect(sides("4px 8px")).toEqual([4, 8, 4, 8]);
	expect(sides("4px 8px 12px")).toEqual([4, 8, 12, 8]);
	expect(sides("1px 2px 3px 4px")).toEqual([1, 2, 3, 4]);
	expect(sides("normal")).toEqual([0, 0, 0, 0]);
});

test("grid flags off-grid spacing; grid-edge needs a content column", () => {
	const bad = row({ text: "hello", rect: { x: 5, y: 0, w: 40, h: 20, right: 45, bottom: 20 }, style: { ...row().style, padding: "7px", gap: "7px" } });
	expect(rules([bad])).toContain("grid");
	expect(rules([bad])).not.toContain("grid-edge");
	expect(rules([row({ text: "hello", rect: { x: 4, y: 0, w: 40, h: 20, right: 44, bottom: 20 } })])).not.toContain("grid-edge");
});

test("overflow is a finding only without scroll or ellipsis", () => {
	const clipped = row({ scroll: { w: 80, h: 20, cw: 40, ch: 20 } });
	expect(rules([clipped])).toContain("overflow");
	const scrolled = row({ scroll: { w: 80, h: 20, cw: 40, ch: 20 }, style: { ...row().style, overflowX: "auto" } });
	expect(rules([scrolled])).not.toContain("overflow");
	const ellipsis = row({ text: "long", scroll: { w: 80, h: 20, cw: 40, ch: 20 }, style: { ...row().style, textOverflow: "ellipsis" } });
	expect(rules([ellipsis])).not.toContain("overflow");
});

test("hit targets below 28px and clipping past a clipped parent are findings", () => {
	const tiny = row({ tag: "button", rect: { x: 0, y: 0, w: 20, h: 20, right: 20, bottom: 20 } });
	expect(rules([tiny])).toContain("hit-target");
	const hidden = { overflow: "hidden", overflowX: "hidden", overflowY: "hidden" };
	const parent = row({ i: 0, style: { ...row().style, ...hidden } });
	const child = row({ i: 1, parent: 0, rect: { x: 60, y: 0, w: 40, h: 20, right: 100, bottom: 20 } });
	expect(rules([parent, child])).toContain("clipping");
	const scroller = row({ i: 0, style: { ...row().style, overflow: "auto", overflowX: "auto", overflowY: "auto" } });
	expect(rules([scroller, child])).not.toContain("clipping");
	expect(scrollOverflowCount([scroller, child])).toBe(1);
});

test("unequal sibling gaps break the spacing rhythm", () => {
	const parent = row({ i: 0 });
	const a = row({ i: 1, parent: 0, rect: { x: 0, y: 0, w: 20, h: 10, right: 20, bottom: 10 } });
	const b = row({ i: 2, parent: 0, rect: { x: 0, y: 14, w: 20, h: 10, right: 20, bottom: 24 } });
	const c = row({ i: 3, parent: 0, rect: { x: 0, y: 30, w: 20, h: 10, right: 20, bottom: 40 } });
	expect(rules([parent, a, b, c])).toContain("spacing");
});

test("type ladder, prose line height and size count are measured", () => {
	expect(rules([row({ style: { ...row().style, fontSize: "15px" } })])).toContain("type-ladder");
	const prose = "x".repeat(50);
	expect(rules([row({ text: prose, style: { ...row().style, fontSize: "13px", lineHeight: "16px" } })])).toContain("type-line");
	const many = [11, 12, 13, 14, 18].map((size) => row({ style: { ...row().style, fontSize: `${size}px` } }));
	expect(rules(many)).toContain("type-count");
});

test("contrast fails below AA and passes at AA for opaque ancestors", () => {
	expect(rules([row({ text: "hello", style: { ...row().style, color: "rgb(40, 40, 40)", backgroundColor: "rgb(0, 0, 0)" } })])).toContain("contrast");
	expect(rules([row({ text: "hello" })])).not.toContain("contrast");
	expect(contrast(parseColor("#ffffff")!, parseColor("#000000")!)).toBeCloseTo(21, 1);
});

test("labels are stable and torn log lines never produce elements", () => {
	expect(label(row({ id: "send" }))).toBe("#send");
	expect(label(row({ classes: ["primary", "small"], text: "Go" }))).toBe("div.primary.small \"Go\"");
	expect(parseDump('{"msg":"geometry:element {oops"}\n')).toEqual([]);
});

test("the a11y hiding idiom is partitioned out of every rule", () => {
	const sr = row({ text: "hidden", classes: ["sr-only"], style: { ...row().style, margin: "-1px" } });
	const tiny = row({ i: 1, rect: { x: 0, y: 0, w: 1, h: 1, right: 1, bottom: 1 } });
	const clipped = row({ i: 2, style: { ...row().style, clipPath: "inset(50%)" } });
	const visible = row({ i: 3, text: "visible" });
	expect([sr, tiny, clipped].every(a11yHidden)).toBe(true);
	expect(a11yHidden(visible)).toBe(false);
	const { kept, ignored } = partitionRows([sr, tiny, clipped, visible]);
	expect(ignored).toBe(3);
	expect(kept.map((item) => item.i)).toEqual([3]);
	expect(rules([sr, tiny, clipped])).toEqual([]);
});

test("named grid exceptions pass while an unnamed off-grid value fails", () => {
	for (const padding of [1, 2, 3, 5, 6, 10]) {
		expect(rules([row({ style: { ...row().style, padding: `${padding}px` } })])).not.toContain("grid");
	}
	expect(rules([row({ style: { ...row().style, padding: "7px" } })])).toContain("grid");
});

test("grid-edge measures block children of a column against the column content box", () => {
	const column = row({ i: 0, id: "transcript", style: { ...row().style, padding: "0px" }, rect: { x: 4, y: 0, w: 100, h: 100, right: 104, bottom: 100 } });
	const aligned = row({ i: 1, parent: 0, text: "ok", rect: { x: 4, y: 0, w: 100, h: 20, right: 104, bottom: 20 } });
	const off = row({ i: 2, parent: 0, text: "off", rect: { x: 8, y: 0, w: 100, h: 20, right: 108, bottom: 20 } });
	const inline = row({ i: 3, parent: 0, text: "inline", style: { ...row().style, display: "inline" }, rect: { x: 8, y: 0, w: 100, h: 20, right: 108, bottom: 20 } });
	expect(rules([column, aligned])).not.toContain("grid-edge");
	expect(rules([column, off])).toContain("grid-edge");
	expect(rules([column, inline])).not.toContain("grid-edge");
	expect(gridEdgeBefore([column, aligned])).toBeGreaterThanOrEqual(0);
});

test("hit-target skips hidden subtrees, disabled and tabindex -1 controls", () => {
	const small = { rect: { x: 0, y: 0, w: 20, h: 20, right: 20, bottom: 20 } };
	expect(rules([row({ tag: "button", ...small })])).toContain("hit-target");
	const hidden = row({ i: 0, hidden: true });
	expect(rules([hidden, row({ i: 1, parent: 0, tag: "button", ...small })])).not.toContain("hit-target");
	expect(rules([row({ tag: "button", disabled: true, ...small })])).not.toContain("hit-target");
	expect(rules([row({ tag: "button", tabindex: "-1", ...small })])).not.toContain("hit-target");
});

test("contrast skips hidden subtrees and reports gradient backdrops as unknown", () => {
	const hidden = row({ i: 0, hidden: true });
	const child = row({ i: 1, parent: 0, text: "hidden", style: { ...row().style, color: "rgb(0,0,0)" } });
	expect(rules([hidden, child])).not.toContain("contrast");
	const gradient = row({ i: 0, style: { ...row().style, backgroundImage: "linear-gradient(red, blue)" } });
	const text = row({ i: 1, parent: 0, text: "on gradient", style: { ...row().style, color: "rgb(0,0,0)", backgroundColor: "rgba(0,0,0,0)" } });
	expect(rules([gradient, text])).not.toContain("contrast");
	expect(unknownBackgrounds([gradient, text])).toEqual([label(gradient)]);
});

test("hidden subtrees and non-targets are identified from dumped attributes", () => {
	const parent = row({ i: 0, hidden: true });
	const child = row({ i: 1, parent: 0 });
	expect(hiddenSubtree(indexRows([parent, child]), 1)).toBe(true);
	expect(hiddenSubtree(indexRows([parent, child]), 0)).toBe(true);
	expect(hiddenSubtree(indexRows([row({ i: 0 }), row({ i: 1, parent: 0 })]), 1)).toBe(false);
	expect(notATarget(row({ disabled: true }))).toBe(true);
	expect(notATarget(row({ tabindex: "-1" }))).toBe(true);
	expect(notATarget(row())).toBe(false);
});

test("parent resolves by dump id after a hidden row shifts array positions", () => {
	const hidden = row({ i: 0, classes: ["sr-only"] });
	const parent = row({ i: 1, style: { ...row().style, padding: "0px", overflow: "hidden" }, rect: { x: 100, y: 0, w: 400, h: 200, right: 500, bottom: 200 } });
	const child = row({ i: 2, parent: 1, rect: { x: 112, y: 10, w: 100, h: 30, right: 212, bottom: 40 } });
	const { kept, ignored } = partitionRows([hidden, parent, child]);
	expect(ignored).toBe(1);
	expect(kept.map((item) => item.i)).toEqual([1, 2]);
	expect(layoutRules("terminal", "dark", kept).map((item) => item.rule)).not.toContain("clipping");
});

test("terminal log write rows parse, the truncated page echo does not", () => {
	const record = JSON.stringify(row({ id: "send" }));
	const text = [
		`2026-11-24T00:00:00.000Z INFO plugin log.write geometry:element ${record}`,
		"2026-11-24T00:00:00.000Z WARN page page.console geometry:element {\"i\":0,\"id\":\"sen",
		"2026-11-24T00:00:00.000Z INFO plugin log.write geometry dump 1 elements",
	].join("\n");
	expect(parseDump(text).map((item) => item.id)).toEqual(["send"]);
});
