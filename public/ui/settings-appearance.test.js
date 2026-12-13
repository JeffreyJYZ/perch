// Appearance rail group. Fake DOM and fake bridge; no network, no app.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { make } from "./test-dom.js";
import { mountRailAppearance } from "./settings-appearance.js";

const CSS = readFileSync(new URL("./settings-appearance.css", import.meta.url), "utf8");
function block(selector) {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at) + 1);
}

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

test("rail-tab rows: sentence case, one baseline, 28px icon pair, extremes disabled", () => {
	const h = harness(["sessions", "files", "sources"]);
	try {
		const view = mountRailAppearance(h.ctx);
		const rowBlock = block("#settings .settings .appearance-rail-row[data-rail-tab]");
		const labelBlock = block("#settings .settings .appearance-rail-row[data-rail-tab] .field-label");
		const moveBlock = block("#settings .settings .appearance-rail-row[data-rail-tab] .appearance-rail-move");

		expect(labelBlock).toContain("text-transform: none");
		expect(rowBlock).toContain("align-items: baseline");
		expect(rowBlock).toContain("min-height: var(--sw103-control-height)");
		const dimmed = block("#settings .settings .appearance-rail-row[data-rail-tab] input:disabled");
		expect(dimmed).toContain("appearance: none");
		expect(dimmed).toContain("background: var(--p-bg-canvas)");
		expect(dimmed).toContain("border-color: var(--p-line-strong)");
		expect(dimmed).toContain("cursor: default");
		const glyph = block("#settings .settings .appearance-rail-row[data-rail-tab] input:disabled:checked::after");
		expect(glyph).toContain("border-left: 2px solid var(--p-fg-3)");
		const toggles = readFileSync(new URL("./settings-appearance-toggles.css", import.meta.url), "utf8");
		const checkAt = toggles.indexOf('#settings .settings .appearance-rail-row[data-rail-tab] input[type="checkbox"]');
		expect(checkAt).toBeGreaterThanOrEqual(0);
		expect(toggles.slice(checkAt, toggles.indexOf("}", checkAt))).toContain("order: 3;");
		expect(moveBlock).toContain("width: var(--p-row-sm)");
		expect(moveBlock).toContain("height: var(--p-row-sm)");

		const rows = findClass(view.element, "appearance-rail-rows").children;
		expect(rows).toHaveLength(3);
		for (const row of rows) {
			const label = (row.children || []).find((kid) => String(kid.className).includes("field-label"));
			expect(label).toBeTruthy();
			const shouted = String(label.textContent).split(/\s+/).filter((word) => /^[A-Z]{4,}$/.test(word));
			expect(shouted).toEqual([]);
			const moves = (row.children || []).find((kid) => String(kid.className).includes("appearance-rail-moves"));
			expect(moves.children).toHaveLength(2);
			for (const btn of moves.children) {
				expect(btn.children[0].tagName).toBe("svg");
				expect(btn.children[0].attributes["aria-hidden"]).toBe("true");
			}
		}
		const first = rows[0];
		const last = rows.at(-1);
		const firstId = first.attributes["data-rail-tab"];
		const lastId = last.attributes["data-rail-tab"];
		expect(byLabel(view.element, `Move ${LABELS_TEXT[firstId]} up`).disabled).toBe(true);
		expect(byLabel(view.element, `Move ${LABELS_TEXT[firstId]} down`).disabled).toBe(false);
		expect(byLabel(view.element, `Move ${LABELS_TEXT[lastId]} up`).disabled).toBe(false);
		expect(byLabel(view.element, `Move ${LABELS_TEXT[lastId]} down`).disabled).toBe(true);
	} finally {
		globalThis.document = h.previous;
	}
});

const LABELS_TEXT = { sessions: "Sessions", files: "Files", sources: "Sources" };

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
