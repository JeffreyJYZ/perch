/** Authored margins and layout-box-only spacing. */
import { expect, test } from "bun:test";
import type { ElementRecord } from "./dump.ts";
import { layoutRules, spacingMixedCount } from "./layout.ts";
import { computedOffsetCount, marginVerdict } from "./margins.ts";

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
		rect: { x: 0, y: 0, w: 50, h: 20, right: 50, bottom: 20 },
		scroll: { w: 50, h: 20, cw: 50, ch: 20 },
		style: { display: "block", margin: "0px", padding: "0px", gap: "0px", position: "static" },
		...overrides,
	};
}

test("literal authored margins are grid-eligible, auto/calc offsets are bucketed", () => {
	expect(marginVerdict(row())).toBe("literal");
	expect(marginVerdict(row({ authoredMargin: "0 var(--p-space-2) 0.6em" }))).toBe("literal");
	expect(marginVerdict(row({ authoredMargin: "0 auto" }))).toBe("computed-offset");
	expect(marginVerdict(row({ authoredMargin: "" }))).toBe("undeclared");
});

test("a computed centring offset leaves the score and enters computed-offset", () => {
	const centered = row({
		id: "notice-refusal",
		authoredMargin: "0 auto",
		style: { ...row().style, margin: "195.44px" },
	});
	const rules = layoutRules("transcript", "dark", [centered]);
	expect(rules.map((item) => item.rule)).not.toContain("grid");
	expect(computedOffsetCount([centered])).toBe(1);
});

test("an undeclared computed margin is skipped", () => {
	const orphan = row({ authoredMargin: "", style: { ...row().style, margin: "7px" } });
	expect(layoutRules("transcript", "dark", [orphan]).map((item) => item.rule)).not.toContain("grid");
	expect(computedOffsetCount([orphan])).toBe(0);
});

test("mixed-kind sibling groups are bucketed, homogeneous groups stay scored", () => {
	const parent = row({ i: 0, rect: { x: 0, y: 0, w: 200, h: 200, right: 200, bottom: 200 } });
	const tool = (i: number, y: number, extra: string[] = []) => row({ i, parent: 0, tag: "button", classes: ["tool-button", ...extra], rect: { x: 0, y, w: 20, h: 20, right: 20, bottom: y + 20 } });
	const homogeneous = [parent, tool(1, 0), tool(2, 20), tool(3, 52, ["is-active"])];
	expect(layoutRules("home", "dark", homogeneous).map((item) => item.rule)).toContain("spacing");
	expect(spacingMixedCount(homogeneous)).toBe(0);
	const mixed = [parent, tool(1, 0), row({ i: 2, parent: 0, tag: "input", classes: ["session-filter"], rect: { x: 0, y: 24, w: 20, h: 20, right: 20, bottom: 44 } })];
	expect(layoutRules("home", "dark", mixed).map((item) => item.rule)).not.toContain("spacing");
	expect(spacingMixedCount(mixed)).toBe(1);
});

test("spacing measures layout boxes, never inline text runs", () => {
	const parent = row({ i: 0, text: "group", rect: { x: 0, y: 0, w: 100, h: 100, right: 100, bottom: 100 } });
	const a = row({ i: 1, parent: 0, style: { ...row().style, display: "inline" }, rect: { x: 0, y: 0, w: 10, h: 20, right: 10, bottom: 20 } });
	const b = row({ i: 2, parent: 0, style: { ...row().style, display: "inline" }, rect: { x: 45, y: 0, w: 10, h: 20, right: 55, bottom: 20 } });
	const c = row({ i: 3, parent: 0, style: { ...row().style, display: "inline" }, rect: { x: 100, y: 0, w: 10, h: 20, right: 110, bottom: 20 } });
	expect(layoutRules("transcript", "dark", [parent, a, b, c]).map((item) => item.rule)).not.toContain("spacing");
});
