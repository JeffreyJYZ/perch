// Wave 93f — meter geometry and thresholds, single stylesheet insert, token-only skin.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import {
	DANGER_AT, PANES_LINK, WARN_AT, buildMeter, compact, meterClass, mount, sessionCount,
} from "./panes.js";
import { make } from "./test-dom.js";

const CSS = readFileSync(new URL("./panes.css", import.meta.url), "utf8");
const rule = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};
const testDoc = () => ({ createElement: (tag) => make(tag) });
const rig = () => {
	const previous = globalThis.document;
	const doc = { head: make("head"), body: make("body"), createElement: (tag) => make(tag) };
	globalThis.document = doc;
	return { doc, restore() { globalThis.document = previous; } };
};

test("meter width follows the percentage and clamps into 0–100%", () => {
	const meter = buildMeter(testDoc(), { percent: 40 });
	expect(meter.fill.style.width).toBe("40%");
	meter.render({ percent: 140 });
	expect(meter.fill.style.width).toBe("100%");
	meter.render({ percent: -10 });
	expect(meter.fill.style.width).toBe("0%");
});

test("meter crosses warning then danger at the two thresholds", () => {
	expect(meterClass(40)).toBe("");
	expect(meterClass(WARN_AT)).toBe("is-warning");
	expect(meterClass(DANGER_AT)).toBe("is-warning");
	expect(meterClass(DANGER_AT + 1)).toBe("is-danger");
	const meter = buildMeter(testDoc(), { percent: WARN_AT + 5 });
	expect(meter.fill.className).toContain("is-warning");
	meter.render({ percent: 110 });
	expect(meter.fill.className).toContain("is-danger");
	expect(meter.fill.className).not.toContain("is-warning");
});

test("figures compact and money is exact to four decimals", () => {
	expect(compact(12300)).toBe("12.3K");
	const meter = buildMeter(testDoc(), { used: 12300, limit: 200000, cost: 0.0042 });
	expect(meter.used.value.textContent).toBe("12.3K");
	expect(meter.limit.value.textContent).toBe("200.0K");
	expect(meter.cost.value.textContent).toBe("$0.0042");
	expect(sessionCount({ current: 3, total: 12 })).toBe("3 / 12 sessions");
	expect(sessionCount({})).toBe("No sessions");
});

test("the panes stylesheet is inserted once across two mounts", () => {
	const r = rig();
	try {
		mount(make("div"), {});
		mount(make("div"), {});
		const links = r.doc.head.children.filter((node) => node.id === PANES_LINK);
		expect(links).toHaveLength(1);
		expect(links[0].attributes.href).toBe("/ui/panes.css");
		expect(links[0].attributes.rel).toBe("stylesheet");
	} finally { r.restore(); }
});

test("the pane skin uses tokens and tabular figures, never literal colour or shadow", () => {
	expect(CSS).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(CSS).not.toContain("box-shadow");
	expect(CSS).not.toContain("gradient");
	expect(CSS).not.toContain("blur");
	expect(rule(".p-fig-value, .p-meter-pct, .p-branch-name, .p-session-count"))
		.toContain("font-variant-numeric: tabular-nums");
	expect(rule(".p-meter-track")).toContain("var(--p-accent-soft)");
	expect(rule(".p-meter-fill")).toContain("var(--p-accent)");
	expect(rule(".p-meter-fill.is-warning")).toContain("var(--p-warning)");
	expect(rule(".p-meter-fill.is-danger")).toContain("var(--p-danger)");
});
