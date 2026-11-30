import { describe, expect, test } from "bun:test";
import type { Capture } from "./capture.ts";
import { classify } from "./verdict.ts";

const base = ["rgb(1, 1, 1)", "rgba(0, 0, 0, 0)", "none", "rgb(2, 2, 2)", "none", "none", "1", "none", "auto"];
const at = (index: number, value: string, style = base) => style.map((item, i) => (i === index ? value : item));

function capture(over: Partial<Capture> = {}): Capture {
	return {
		id: 0,
		tag: "button",
		cls: "",
		role: "",
		label: "",
		active: false,
		rowish: false,
		marker: false,
		card: null,
		own: base,
		pseudo: ["none|rgba(0, 0, 0, 0)|0px|rgba(0, 0, 0, 0)|none", "none|rgba(0, 0, 0, 0)|0px|rgba(0, 0, 0, 0)|none"],
		nodes: [{ key: "s", style: base }],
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

	test("a descendant reveal counts as feedback", () => {
		const before = capture({ nodes: [{ key: "s", style: base }, { key: "d0", style: at(6, "0") }] });
		const nodes = [{ key: "s", style: base }, { key: "d0", style: at(6, "1") }];
		expect(classify(before, after(before, base, nodes)).verdict).toBe("ok");
	});
});
