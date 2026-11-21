import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mountModels } from "./settings-models.js";

const ALL = ["a/model", "b/model", "c/model"];

function harness(settings = { model: "a/model" }, models = ALL) {
	const savedDocument = globalThis.document;
	globalThis.document = { createElement: make, activeElement: null };
	const state = {
		settings,
		models,
		get: (key) => (key === "models" ? models : undefined),
	};
	const commands = [];
	const ctx = { state, command: (...args) => commands.push(args) };
	const m = mountModels(ctx);
	const byAria = (label) => {
		const walk = (node) => {
			if (node.getAttribute?.("aria-label") === label) return node;
			for (const kid of node.children ?? []) {
				const hit = walk(kid);
				if (hit) return hit;
			}
			return null;
		};
		return walk(m.element);
	};
	const rows = () =>
		m.element.children.find((n) => n.className === "model-enabled-list").children;
	return {
		m, state, commands, byAria, rows,
		render: () => m.render(state.settings),
		restore: () => { globalThis.document = savedDocument; },
	};
}

test("a legacy settings file without enabledModels shows every model", () => {
	const h = harness({ model: "a/model" });
	try {
		h.render();
		expect(h.m.readEnabled()).toBeNull(); // null means every model is enabled
		expect(h.rows()).toHaveLength(3);
		for (const id of ALL) expect(h.byAria(`Enable ${id}`).checked).toBe(true);
	} finally {
		h.restore();
	}
});

test("a disabled model leaves the pickers but a typed id brings it back", () => {
	const h = harness({ model: "a/model", enabledModels: ["a/model", "b/model"] });
	try {
		h.render();
		const select = h.byAria("Model");
		expect(select.children.map((option) => option.value)).toEqual(["a/model", "b/model"]);
		expect(h.byAria("Enable c/model").checked).toBe(false);
		const filter = h.byAria("Filter models");
		filter.value = "c/model";
		filter.fire("input");
		const box = h.byAria("Enable c/model");
		expect(box).not.toBeNull();
		expect(box.checked).toBe(false);
		box.checked = true;
		box.fire("change");
		expect(h.m.readEnabled()).toContain("c/model");
	} finally {
		h.restore();
	}
});

test("the model dropdown lists only enabled ids and an empty filter shows all rows", () => {
	const h = harness({ model: "a/model", enabledModels: ["a/model"] });
	try {
		h.render();
		const select = h.byAria("Model");
		expect(select.children.map((option) => option.value)).toEqual(["a/model"]);
		expect(h.rows()).toHaveLength(3);
		const filter = h.byAria("Filter models");
		filter.value = "b/";
		filter.fire("input");
		expect(h.rows()).toHaveLength(1);
		filter.value = "";
		filter.fire("input");
		expect(h.rows()).toHaveLength(3);
	} finally {
		h.restore();
	}
});

test("a missing model list is a refusal, not a silent save", () => {
	const h = harness({ model: "a/model" }, null);
	try {
		h.render();
		expect(h.m.refusal()).toBe(true);
		expect(h.rows()).toHaveLength(0);
	} finally {
		h.restore();
	}
});
