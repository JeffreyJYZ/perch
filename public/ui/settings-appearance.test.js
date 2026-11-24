// Appearance rail group. Fake DOM and fake bridge; no network, no app.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mountRailAppearance } from "./settings-appearance.js";

function harness(order) {
	const previous = globalThis.document;
	globalThis.document = { createElement: (tag) => make(tag) };
	const state = { settings: { railTabs: order } };
	const calls = [];
	const ctx = {
		state,
		subscribe() {},
		get: (k) => state[k],
		command: (name, args) => { calls.push([name, args]); },
	};
	return { ctx, calls, previous };
}

const byLabel = (node, label) => {
	if (node.attributes?.["aria-label"] === label) return node;
	for (const kid of node.children || []) {
		const hit = byLabel(kid, label);
		if (hit) return hit;
	}
	return null;
};
const findClass = (node, cls) => {
	if ((node.className || "").split(/\s+/).includes(cls)) return node;
	for (const kid of node.children || []) {
		const hit = findClass(kid, cls);
		if (hit) return hit;
	}
	return null;
};
const rowIds = (node) =>
	(findClass(node, "appearance-rail-rows")?.children || [])
		.map((c) => c.attributes?.["data-rail-tab"])
		.filter(Boolean);
const railPatch = (calls) => calls.filter(([name]) => name === "settings.save").at(-1)?.[1]?.railTabs;

test("hiding Files persists without it and drops the row; Sessions stays checked", () => {
	const h = harness(["sessions", "files", "sources"]);
	try {
		const view = mountRailAppearance(h.ctx);
		const files = byLabel(view.element, "Show Files rail tab");
		files.checked = false;
		files.fire("change");
		expect(railPatch(h.calls)).toEqual(["sessions", "sources"]);
		expect(rowIds(view.element)).toEqual(["sessions", "sources"]);
		const sessions = byLabel(view.element, "Show Sessions rail tab");
		expect(sessions.checked).toBe(true);
		expect(sessions.disabled).toBe(true);
	} finally {
		globalThis.document = h.previous;
	}
});

test("Up/Down reorder persists [sources, sessions, files] and the rows follow", () => {
	const h = harness(["sessions", "files", "sources"]);
	try {
		const view = mountRailAppearance(h.ctx);
		// Sources moves up twice: [sources, sessions, files].
		byLabel(view.element, "Move Sources up").fire("click");
		byLabel(view.element, "Move Sources up").fire("click");
		expect(railPatch(h.calls)).toEqual(["sources", "sessions", "files"]);
		expect(rowIds(view.element)).toEqual(["sources", "sessions", "files"]);
		expect(view.read()).toEqual({ railTabs: ["sources", "sessions", "files"], accent: "system" });
	} finally {
		globalThis.document = h.previous;
	}
});

test("Sessions cannot be hidden", () => {
	const h = harness(["sessions", "files"]);
	try {
		const view = mountRailAppearance(h.ctx);
		const sessions = byLabel(view.element, "Show Sessions rail tab");
		sessions.checked = false;
		sessions.fire("change");
		expect(railPatch(h.calls)).toEqual(["sessions", "files"]);
		expect(rowIds(view.element)).toEqual(["sessions", "files"]);
	} finally {
		globalThis.document = h.previous;
	}
});
