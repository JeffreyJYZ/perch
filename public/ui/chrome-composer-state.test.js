// Wave 93x — one disabled condition, one model fallback, one number vocabulary.
import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import { modelValue } from "./header-facts.js";
import { DISABLED_PLACEHOLDER, NO_MODEL_PLACEHOLDER, PLACEHOLDER } from "./composer-dom.js";
import { mount as mountComposer } from "./composer.js";
import { formatCost, formatPercent, usageLine } from "./usage-format.js";
import { format as meterFormat } from "./meter.js";
import { compact as paneCompact, formatCost as paneCost, formatPercent as panePercent } from "./panes.js";

const USAGE = { prompt: 118400, contextWindow: 180000, percent: 65.8, cost: 0.42 };

function harness({ activeId = "s1", settings = {}, sessions = [] } = {}) {
	const previous = globalThis.document;
	globalThis.document = { createElement: make, activeElement: null };
	const root = make("div");
	const ctx = {
		state: {
			turn: "idle",
			approval: null,
			activeId,
			sessions,
			get(key) {
				return { activeId, settings, models: [], sessions, usage: USAGE }[key];
			},
			set() {},
		},
		subscribe() {},
		command() {},
	};
	mountComposer(root, ctx);
	return {
		root,
		restore() { globalThis.document = previous; },
	};
}

test("stored default model fills the chip and keeps Send live", () => {
	const meta = { id: "s1", worktree: "/w/p", model: "seed/transcript" };
	expect(modelValue({ state: { get: (k) => ({ settings: { model: "acme/default" }, sessions: [meta], activeId: "s1" })[k] } })).toBe("acme/default");
	const h = harness({ settings: { model: "acme/default" }, sessions: [meta] });
	try {
		expect(find(h.root, "composer-input").placeholder).toBe(PLACEHOLDER);
		expect(find(h.root, "composer-send").disabled).toBe(true);
		find(h.root, "composer-input").value = "hello";
		find(h.root, "composer-input").fire("input");
		expect(find(h.root, "composer-send").disabled).toBe(false);
	} finally { h.restore(); }
});

test("no model anywhere disables Send with one reason and a matching placeholder", () => {
	const h = harness({ sessions: [{ id: "s1", worktree: "/w/p" }] });
	try {
		expect(find(h.root, "composer-input").disabled).toBe(true);
		expect(find(h.root, "composer-input").placeholder).toBe(NO_MODEL_PLACEHOLDER);
		expect(find(h.root, "composer-send").disabled).toBe(true);
		expect(find(h.root, "composer-hint")).toBeNull(); // the bar carries no hint node
		expect(textOf(find(h.root, "composer-reason"))).toBe("No model selected — choose one in Settings.");
		expect(find(h.root, "composer-send").getAttribute("aria-describedby")).toBe("composer-reason");
	} finally { h.restore(); }
});

test("no session keeps the start-a-session placeholder", () => {
	const h = harness({ activeId: null });
	try {
		expect(find(h.root, "composer-input").placeholder).toBe(DISABLED_PLACEHOLDER);
		expect(find(h.root, "composer-send").disabled).toBe(true);
	} finally { h.restore(); }
});

test("meta row and inspector assemble the identical usage string", () => {
	const line = usageLine(USAGE);
	expect(line).toBe("118.4k (66%) · $0.42");
	expect(meterFormat(USAGE)).toBe(line);
	expect(formatCost(0.42)).toBe("$0.42");
	expect(formatPercent(65.8)).toBe("66%");
	const inspector = `${paneCompact(USAGE.prompt)} (${panePercent(USAGE.percent)}) · ${paneCost(USAGE.cost)}`;
	expect(inspector).toBe(line);
});
