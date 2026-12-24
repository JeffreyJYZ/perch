/** Only interactive controls have hit targets; their text descendants never do. */
import { expect, test } from "bun:test";
import type { ElementRecord } from "./dump.ts";
import { layoutRules } from "./layout.ts";

const small = { x: 0, y: 0, w: 20, h: 13, right: 20, bottom: 13 };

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
		rect: small,
		scroll: { w: 20, h: 13, cw: 20, ch: 13 },
		style: { display: "inline", position: "static", overflow: "visible", padding: "0px", margin: "0px", gap: "0px" },
		...overrides,
	};
}

const hasTarget = (overrides: Partial<ElementRecord>): boolean =>
	layoutRules("transcript", "dark", [row(overrides)]).some((item) => item.rule === "hit-target");

test("a small span inside a tab is never a hit target", () => {
	expect(hasTarget({ tag: "span", classes: ["tab-label"], text: "Transcript row tou" })).toBe(false);
	expect(hasTarget({ tag: "button", classes: ["tab"] })).toBe(true);
});

test("anchors need href, roles and focusable tabindex are targets", () => {
	expect(hasTarget({ tag: "a", href: "/x" })).toBe(true);
	expect(hasTarget({ tag: "a" })).toBe(false);
	expect(hasTarget({ role: "tab" })).toBe(true);
	expect(hasTarget({ tabindex: "0" })).toBe(true);
	expect(hasTarget({ tabindex: "-1" })).toBe(false);
});
