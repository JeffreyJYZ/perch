import { expect, test } from "bun:test";
import { normalizeTable } from "./keymap-catalog.js";
import { BINDABLE, DEFAULT_CHORDS, actionLabel, resolve, resolveTable } from "./keymap.js";
import { mount } from "./keybinds-pane.js";
import { make } from "./test-dom.js";

const press = (key, mods = {}) => ({
	key,
	metaKey: false,
	ctrlKey: false,
	altKey: false,
	shiftKey: false,
	...mods,
});
const cmd = (key, mods = {}) => press(key, { metaKey: true, ...mods });

function harness() {
	const previous = globalThis.document;
	globalThis.document = { activeElement: null, createElement: make };
	const listeners = new Set();
	const calls = [];
	const ctx = {
		state: { settings: null },
		command(name, patch) {
			calls.push([name, patch]);
		},
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
	};
	const pane = mount(ctx);
	return {
		pane,
		calls,
		state: ctx.state,
		emit() {
			for (const fn of [...listeners]) fn();
		},
		restore() {
			globalThis.document = previous;
		},
	};
}

test("the pane has one field per bindable action and reads back only overrides", () => {
	const h = harness();
	try {
		const inputs = [];
		for (const action of BINDABLE) {
			const input = findByAria(h.pane.element, actionLabel(action));
			expect(input, `no chord field for ${action}`).not.toBeNull();
			inputs.push([action, input]);
		}
		expect(BINDABLE).toContain("search");
		for (const [action, input] of inputs) {
			expect(input.placeholder).toBe(DEFAULT_CHORDS[action] || "unbound");
		}
		const [, search] = inputs.find(([action]) => action === "search");
		search.value = "mod+j";
		expect(h.pane.read()).toEqual({ search: "mod+j" });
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
		h.state.settings = {
			keybinds: { chords: DEFAULT_CHORDS, refusals: [refusal] },
		};
		h.emit();
		expect(h.pane.hint.textContent).toBe(refusal);
	} finally {
		h.restore();
	}
});

test("recording mod+y saves it, shows the capture first, and kills the old chord", () => {
	const h = harness();
	try {
		const search = findByAria(h.pane.element, "Search");
		const record = findByAria(h.pane.element, "Record Search");
		record.click();
		record.fire("keydown", cmd("y"));
		expect(h.pane.capture.textContent).toBe("Captured mod+y for Search");
		expect(search.value).toBe("mod+y");
		expect(h.calls).toEqual([["settings.save", { keybinds: { search: "mod+y" } }]]);
		const chords = resolveTable(h.pane.read()).chords;
		expect(resolve(cmd("y"), chords)).toBe("search");
		expect(resolve(cmd("f"), chords)).toBe(null); // the chord it replaced is dead
	} finally {
		h.restore();
	}
});

test("Esc during record changes nothing", () => {
	const h = harness();
	try {
		const search = findByAria(h.pane.element, "Search");
		const record = findByAria(h.pane.element, "Record Search");
		search.value = "mod+j";
		record.click();
		record.fire("keydown", press("Escape"));
		expect(h.calls).toEqual([]);
		expect(search.value).toBe("mod+j");
		expect(h.pane.read()).toEqual({ search: "mod+j" });
		expect(h.pane.capture.textContent).toBe("");
		expect(record.textContent).toBe("Record");
	} finally {
		h.restore();
	}
});

test("a recorded conflict names both actions in the store's refusal and saves nothing", () => {
	const h = harness();
	try {
		const search = findByAria(h.pane.element, "Search");
		const record = findByAria(h.pane.element, "Record Search");
		record.click();
		record.fire("keydown", cmd("k"));
		expect(h.pane.capture.textContent).toBe("Captured mod+k for Search");
		const refusal = resolveTable({ ...DEFAULT_CHORDS, search: "mod+k" }).refusals[0];
		expect(h.pane.hint.textContent).toBe(refusal);
		expect(refusal).toContain("search");
		expect(refusal).toContain("palette");
		expect(search.value).toBe(DEFAULT_CHORDS.search);
		expect(h.calls).toEqual([]);
	} finally {
		h.restore();
	}
});

test("Unbind writes an explicit null and leaves the action answerless", () => {
	const h = harness();
	try {
		const search = findByAria(h.pane.element, "Search");
		search.value = "mod+y";
		findByAria(h.pane.element, "Unbind Search").click();
		expect(h.calls.at(-1)).toEqual(["settings.save", { keybinds: { search: null } }]);
		expect(search.value).toBe("");
		const chords = resolveTable(normalizeTable(h.pane.read())).chords;
		expect(chords.search).toBe("");
		expect(resolve(cmd("y"), chords)).toBe(null);
		expect(resolve(cmd("f"), chords)).toBe(null); // even its default is dead
	} finally {
		h.restore();
	}
});

test("the keybinds list carries the composer cycle chord", () => {
	const h = harness();
	try {
		expect(BINDABLE).toContain("cycleMode");
		const field = findByAria(h.pane.element, "Cycle mode");
		expect(field).not.toBeNull();
		expect(field.placeholder).toBe("mod+.");
		expect(resolve(cmd("."))).toBe("cycleMode");
	} finally {
		h.restore();
	}
});

test("Reset all clears the saved table and restores every default", () => {
	const h = harness();
	try {
		findByAria(h.pane.element, "Search").value = "mod+y";
		findByAria(h.pane.element, "Palette").value = "mod+g";
		h.pane.reset.click();
		expect(h.calls.at(-1)).toEqual(["settings.save", { keybinds: {} }]);
		expect(h.pane.read()).toEqual({});
		expect(resolveTable(h.pane.read()).chords).toEqual(DEFAULT_CHORDS);
		expect(findByAria(h.pane.element, "Search").value).toBe(DEFAULT_CHORDS.search);
	} finally {
		h.restore();
	}
});

function findByAria(node, label) {
	for (const child of node.children || []) {
		const name = child.attributes?.["aria-label"];
		if (name === label || name === `Keybind for ${label}`) return child;
		const hit = findByAria(child, label);
		if (hit) return hit;
	}
	return null;
}
