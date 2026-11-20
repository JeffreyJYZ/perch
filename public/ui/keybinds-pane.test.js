import { expect, test } from "bun:test";
import { BINDABLE, DEFAULT_CHORDS, resolveTable } from "./keymap.js";
import { mount } from "./keybinds-pane.js";
import { make } from "./test-dom.js";

function harness() {
	const previous = globalThis.document;
	globalThis.document = { activeElement: null, createElement: make };
	const listeners = new Set();
	const ctx = {
		state: { settings: null },
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
	};
	const pane = mount(ctx);
	return {
		pane,
		state: ctx.state,
		emit() {
			for (const fn of [...listeners]) fn();
		},
		restore() {
			globalThis.document = previous;
		},
	};
}

test("the pane has one field per bindable action and reads back each chord", () => {
	const h = harness();
	try {
		const inputs = [];
		for (const action of BINDABLE) {
			const input = findByAria(h.pane.element, action);
			expect(input, `no chord field for ${action}`).not.toBeNull();
			inputs.push([action, input]);
		}
		expect(BINDABLE).toContain("search");
		for (const [action, input] of inputs) {
			expect(input.placeholder).toBe(DEFAULT_CHORDS[action] || "unbound");
		}
		const [, search] = inputs.find(([action]) => action === "search");
		search.value = "mod+j";
		expect(h.pane.read().search).toBe("mod+j");
		for (const [action] of inputs) {
			if (action !== "search") expect(h.pane.read()[action]).toBe(DEFAULT_CHORDS[action]);
		}
	} finally {
		h.restore();
	}
});

test("a conflict shows the store's own sentence, not a rewritten one", () => {
	const h = harness();
	try {
		const refusal = resolveTable({ search: "mod+k" }).refusals[0];
		expect(refusal).toContain("search");
		expect(refusal).toContain("palette");
		h.state.settings = { keybinds: { chords: DEFAULT_CHORDS, refusals: [refusal] } };
		h.emit();
		expect(h.pane.hint.textContent).toBe(refusal);
	} finally {
		h.restore();
	}
});

function findByAria(node, action) {
	for (const child of node.children || []) {
		if (child.attributes?.["aria-label"] === `Keybind for ${action}`) return child;
		const hit = findByAria(child, action);
		if (hit) return hit;
	}
	return null;
}
