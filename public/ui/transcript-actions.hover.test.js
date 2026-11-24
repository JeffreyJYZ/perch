// Wave 93w: message actions belong to their row — hidden at rest, revealed by
// row hover or keyboard focus, positioned inside the row's own box.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, make } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const ITEMS = [
	{ kind: "user", text: "first", seq: 1 },
	{ kind: "assistant", text: "second", seq: 2 },
	{ kind: "tool", name: "bash", status: "ok", output: "out", seq: 3 },
];

function harness() {
	const previous = globalThis.document;
	globalThis.document = {
		createElement: make,
		createTextNode(value) {
			const node = make("text");
			node.textContent = value;
			return node;
		},
	};
	const ctx = { subs: new Set(), subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); } };
	const state = mountState({}, ctx);
	state.patch({ items: ITEMS, activeId: "s1" });
	const root = make("div");
	mountTranscript(root, ctx);
	return {
		root,
		rows: () => all(root, "tr-item"),
		restore() { globalThis.document = previous; },
	};
}

test("every action button is a descendant of its row, never of the transcript", () => {
	const h = harness();
	try {
		for (const row of h.rows()) {
			const actions = all(row, "tr-action");
			expect(actions.length, row.className).toBeGreaterThan(0);
			for (const action of actions) {
				let node = action.parent;
				let owner = null;
				while (node) {
					if (all(h.root, "tr-item").includes(node)) { owner = node; break; }
					node = node.parent;
				}
				expect(owner, `${action.getAttribute("aria-label")} has a row owner`).toBe(row);
				expect(action.parent.parent, "actions sit directly in the row").toBe(row);
			}
		}
	} finally {
		h.restore();
	}
});

test("the actions container is a direct child of the row (its offset parent)", () => {
	const h = harness();
	try {
		const css = read("transcript-actions.css");
		expect(css).toContain(".tr-item > .tr-actions");
		for (const row of h.rows()) {
			const holder = all(row, "tr-actions")[0];
			expect(holder.parent).toBe(row);
			expect(holder.tagName).toBe("div");
		}
	} finally {
		h.restore();
	}
});

test("actions are hidden by default and revealed on row hover or focus", () => {
	const sheet = read("transcript.css");
	const imports = sheet.split("\n").filter((line) => line.startsWith("@import"));
	const firstRule = sheet.split("\n").findIndex((line) => line.trim() && !line.startsWith("@import") && !line.startsWith("/*"));
	expect(imports.some((line) => line.includes("transcript-actions.css")), "actions sheet imported").toBe(true);
	expect(firstRule, "the import precedes every rule — late @imports are ignored").toBeGreaterThan(imports.length);
	const css = read("transcript-actions.css") + sheet;
	expect(css).toMatch(/\.tr-item\s*>\s*\.tr-actions[^}]*visibility:\s*hidden/);
	expect(css).toMatch(/\.tr-item:hover\s*>\s*\.tr-actions[^}]*visibility:\s*visible/);
	expect(css).toMatch(/\.tr-item:focus-within\s*>\s*\.tr-actions[^}]*visibility:\s*visible/);
	expect(css).not.toMatch(/@media\s*\(hover:\s*none\)[^}]*opacity:\s*1/);
});

test("the action container sits inside the row's top-right padding", () => {
	const css = read("transcript-actions.css");
	expect(css).toContain("position: absolute");
	expect(css).toContain("top: var(--p-space-1)");
	expect(css).toContain("right: var(--p-space-2)");
	expect(css).not.toMatch(/\d+px/);
});
