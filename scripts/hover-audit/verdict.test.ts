import { describe, expect, test } from "bun:test";
import type { Capture, NodeState } from "./capture.ts";
import { FOCUS_PROPS } from "./selectors.ts";
import { classify, diffProps, interactiveOf } from "./verdict.ts";

const base = ["rgb(1, 1, 1)", "rgba(0, 0, 0, 0)", "none", "rgb(2, 2, 2)", "none", "none", "1", "none", "auto"];
const subBase = ["1", "visible", "rgb(1, 1, 1)", "rgba(0, 0, 0, 0)", "none", "block", "none"];
const at = (index: number, value: string, style = base) => style.map((item, i) => (i === index ? value : item));
const subAt = (index: number, value: string, style = subBase) => style.map((item, i) => (i === index ? value : item));

function capture(over: Partial<Capture> = {}): Capture {
	return {
		id: 0,
		tag: "button",
		cls: "",
		role: "",
		label: "",
		active: false,
		rowish: false,
		listRow: false,
		textEntry: false,
		nativeControl: false,
		appHover: false,
		nativeClick: false,
		clickHandler: false,
		actionRow: false,
		focusable: true,
		hasActions: false,
		marker: false,
		card: null,
		own: base,
		borderWidths: ["0px", "0px", "0px", "0px"],
		pseudo: ["none|rgba(0, 0, 0, 0)|0px|rgba(0, 0, 0, 0)|none", "none|rgba(0, 0, 0, 0)|0px|rgba(0, 0, 0, 0)|none"],
		nodes: [{ key: "s", kind: "full", style: base }],
		...over,
	};
}

const after = (before: Capture, own = before.own, nodes = before.nodes, pseudo = before.pseudo) => ({ own, nodes, pseudo });

describe("hover verdict", () => {
	test("zero delta is no-hover", () => {
		const before = capture();
		expect(classify(before, after(before)).verdict).toBe("no-hover");
	});

	test("a colour change is ok", () => {
		const before = capture();
		expect(classify(before, after(before, at(0, "rgb(9, 9, 9)"))).verdict).toBe("ok");
	});

	test("a new box-shadow is forbidden", () => {
		const before = capture();
		const result = classify(before, after(before, at(4, "0 1px 2px rgb(0, 0, 0)")));
		expect(result.verdict).toBe("forbidden");
		expect(result.reason).toContain("box-shadow");
	});

	test("a gradient background is forbidden", () => {
		const before = capture();
		const result = classify(before, after(before, at(2, "linear-gradient(red, blue)")));
		expect(result.verdict).toBe("forbidden");
		expect(result.reason).toContain("gradient");
	});

	test("a moving transform is forbidden", () => {
		const before = capture();
		expect(classify(before, after(before, at(5, "translateY(-1px)"))).verdict).toBe("forbidden");
	});

	test("an identity transform is not forbidden", () => {
		const before = capture();
		expect(classify(before, after(before, at(5, "matrix(1, 0, 0, 1, 0, 0)"))).verdict).toBe("ok");
	});

	test("a filled row inside a bordered card is fill-in-card", () => {
		const before = capture({ rowish: true, card: "div.card" });
		const result = classify(before, after(before, at(1, "rgb(24, 33, 45)")));
		expect(result.verdict).toBe("fill-in-card");
		expect(result.reason).toContain("div.card");
	});

	test("a list row may fill inside a bordered card", () => {
		const before = capture({ rowish: true, listRow: true, card: "div.pick-dialog" });
		expect(classify(before, after(before, at(1, "rgb(24, 33, 45)"))).verdict).toBe("ok");
	});

	test("the same fill without a bordered card is ok", () => {
		const before = capture({ rowish: true, card: null });
		expect(classify(before, after(before, at(1, "rgb(24, 33, 45)"))).verdict).toBe("ok");
	});

	test("a filled active row with a marker is double-state", () => {
		const before = capture({ active: true, marker: true });
		expect(classify(before, after(before, at(1, "rgb(24, 33, 45)"))).verdict).toBe("double-state");
	});

	test("a colour-only active hover is not double-state", () => {
		const before = capture({ active: true, marker: true });
		expect(classify(before, after(before, at(0, "rgb(9, 9, 9)"))).verdict).toBe("ok");
	});

	test("a colour step that moves only zero-width borders is not double-state", () => {
		const own = at(3, "rgb(1, 1, 1) rgb(1, 1, 1) rgb(2, 2, 2)");
		const before = capture({ active: true, marker: true, borderWidths: ["0px", "0px", "2px", "0px"], own });
		const next = at(0, "rgb(9, 9, 9)", at(3, "rgb(9, 9, 9) rgb(9, 9, 9) rgb(2, 2, 2)", own));
		expect(classify(before, after(before, next)).verdict).toBe("ok");
	});

	test("a painted border colour change over a marker is double-state", () => {
		const before = capture({ active: true, marker: true, borderWidths: ["0px", "0px", "2px", "0px"] });
		const next = at(3, "rgb(9, 9, 9) rgb(9, 9, 9) rgb(9, 9, 9)", before.own);
		expect(classify(before, after(before, next)).verdict).toBe("double-state");
	});

	test("a descendant opacity reveal counts as feedback", () => {
		const node = { key: "d0", kind: "sub" as const, style: subAt(0, "0") };
		const before = capture({ nodes: [{ key: "s", kind: "full", style: base }, node] });
		const nodes: NodeState[] = [{ key: "s", kind: "full", style: base }, { ...node, style: subAt(0, "1") }];
		expect(classify(before, after(before, base, nodes)).verdict).toBe("ok");
	});

	test("a descendant display flip counts as feedback", () => {
		const node = { key: "d0", kind: "sub" as const, style: subAt(5, "none") };
		const before = capture({ nodes: [{ key: "s", kind: "full", style: base }, node] });
		const nodes: NodeState[] = [{ key: "s", kind: "full", style: base }, { ...node, style: subAt(5, "block") }];
		expect(classify(before, after(before, base, nodes)).verdict).toBe("ok");
	});

	test("a native control with no app hover rule is platform-painted", () => {
		const before = capture({ nativeControl: true, appHover: false });
		expect(classify(before, after(before)).verdict).toBe("platform-painted");
	});

	test("a native control with an app hover rule is no-hover", () => {
		const before = capture({ nativeControl: true, appHover: true });
		expect(classify(before, after(before)).verdict).toBe("no-hover");
	});

	test("an inert transcript note is not-interactive", () => {
		const before = capture({ cls: "tr-item tr-note", hasActions: false });
		expect(interactiveOf(before)).toBe(false);
		expect(classify(before, after(before)).verdict).toBe("not-interactive");
	});

	test("a reasoning disclosure is interactive without actions", () => {
		const before = capture({ tag: "details", cls: "tr-item tr-reasoning", nativeClick: true, hasActions: false });
		expect(interactiveOf(before)).toBe(true);
		expect(classify(before, after(before)).verdict).toBe("no-hover");
	});

	test("a summary, click handler or button role is interactive without actions", () => {
		const summary = capture({ tag: "summary", cls: "tr-label", nativeClick: true, hasActions: false });
		const handler = capture({ cls: "custom-row", nativeClick: false, clickHandler: true, hasActions: false });
		const role = capture({ cls: "custom-row", role: "button", hasActions: false });
		expect(interactiveOf(summary)).toBe(true);
		expect(interactiveOf(handler)).toBe(true);
		expect(interactiveOf(role)).toBe(true);
	});

	test("a delegated action row is interactive without onclick or actions", () => {
		const before = capture({ cls: "pick-row pick-active", focusable: false });
		expect(interactiveOf({ ...before, actionRow: true })).toBe(true);
		expect(interactiveOf(before)).toBe(false);
	});

	test("an app control with no change is no-hover", () => {
		const before = capture();
		expect(classify(before, after(before)).verdict).toBe("no-hover");
	});

	test("focus props report the border change", () => {
		const before = ["none", "0px", "rgb(0, 0, 0)", "none", "rgb(1, 1, 1)", "rgba(0, 0, 0, 0)"];
		const next = before.map((value, i) => (i === 4 ? "rgb(9, 9, 9)" : value));
		const delta = diffProps(before, next, FOCUS_PROPS);
		expect(delta).toEqual([{ prop: "border-color", before: "rgb(1, 1, 1)", after: "rgb(9, 9, 9)" }]);
	});
});
