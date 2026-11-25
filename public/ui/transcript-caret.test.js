// Streaming caret: a real, visible glyph after the last text run. The DOM test
// resolves the CSS token the same way the browser's computed style does.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, make, textOf } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const TOKENS = read("tokens.css");
const STATES = read("transcript-wave93-states.css");

const token = (raw) => {
	const name = raw.replace(/^--/, "");
	const hit = new RegExp(`--${name}:\\s*([^;]+);`).exec(TOKENS);
	expect(hit, name).not.toBeNull();
	return hit[1].trim();
};
const resolve = (name) => {
	const value = token(name);
	const nested = /^var\((--[\w-]+)\)$/.exec(value);
	return nested ? resolve(nested[1]) : value;
};
const px = (name) => Number(resolve(name).match(/([\d.]+)px/)[1]);

function rule(css, selector) {
	const hit = new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(css);
	expect(hit, selector).not.toBeNull();
	return hit[1];
}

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
	state.patch({
		activeId: "s1",
		items: [{ kind: "assistant", text: "the last piece is the", streaming: true }],
	});
	const root = make("div");
	mountTranscript(root, ctx);
	return { root, restore() { globalThis.document = previous; } };
}

test("the streaming caret sits immediately after the last text run", () => {
	const h = harness();
	try {
		const caret = find(h.root, "trs-caret");
		expect(caret).not.toBeNull();
		const prose = find(h.root, "tr-body");
		const parent = caret.parent;
		let owner = parent;
		while (owner && owner !== prose) owner = owner.parent;
		expect(owner, "caret stays inside the prose block").toBe(prose);
		const last = parent.children[parent.children.length - 1];
		expect(last, "caret follows the last text run").toBe(caret);
		expect(textOf(parent)).toContain("the last piece is the");
	} finally {
		h.restore();
	}
});

test("the caret's computed size and colour come from the accent token", () => {
	const css = rule(STATES, ".trs-caret");
	const width = px("p-space-1");
	expect(width).toBeGreaterThanOrEqual(2);
	expect(css).toContain("width: var(--p-space-1)");
	expect(css).toContain("height: var(--p-type-prose-line)");
	const declared = /background:\s*var\((--p-accent)\)/.exec(css);
	expect(declared).not.toBeNull();
	expect(resolve(declared[1])).toBe(resolve("p-color-accent"));
});

test("the caret gap is 1–2px and blink is gated by reduced motion", () => {
	const css = rule(STATES, ".trs-caret");
	const gap = /margin-left:\s*calc\(var\(--p-space-1\)\s*\/\s*(\d+)\)/.exec(css);
	expect(gap).not.toBeNull();
	expect(px("p-space-1") / Number(gap[1])).toBeGreaterThanOrEqual(1);
	expect(px("p-space-1") / Number(gap[1])).toBeLessThanOrEqual(2);
	expect(STATES).toMatch(/@media\s*\(prefers-reduced-motion:\s*no-preference\)/);
});
