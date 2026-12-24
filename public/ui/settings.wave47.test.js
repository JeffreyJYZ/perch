import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount } from "./settings.js";

function harness(overrides = {}, models = [{ id: "a/model" }, { id: "off/model" }]) {
	const savedDocument = globalThis.document;
	const root = make("div");
	globalThis.document = {
		documentElement: make("html"),
		activeElement: null,
		createElement: make,
	};
	const state = {
		models,
		settings: {
			baseUrl: "https://x.test/v1",
			model: "a/model",
			theme: "dark",
			keyStored: false,
			...overrides,
		},
		get(key) {
			return this[key];
		},
	};
	const commands = [];
	const ctx = {
		state,
		subscribe() {},
		command(name, payload) {
			commands.push([name, payload]);
			return Promise.resolve();
		},
		async invoke() {},
	};
	mount(root, ctx);
	const walk = (node, label) => {
		if (node.getAttribute?.("aria-label") === label) return node;
		for (const kid of node.children ?? []) {
			const hit = walk(kid, label);
			if (hit) return hit;
		}
		return null;
	};
	return {
		root, state, commands,
		byAria: (label) => walk(root, label),
		form: () => root.children[0],
		restore: () => { globalThis.document = savedDocument; },
	};
}

test("a failed model list refuses the save with the exact sentence", () => {
	const h = harness({}, null);
	try {
		h.form().fire("submit");
		expect(h.commands).toHaveLength(0);
		const note = h.form().children.find((node) => node.className === "control-note");
		expect(note.textContent).toBe("Could not save settings. Choose a model first.");
	} finally {
		h.restore();
	}
});

test("a save carries enabledModels and locale from the new sections", () => {
	const h = harness({ locale: "ar", enabledModels: ["a/model"] });
	try {
		h.byAria("Enable off/model").checked = true;
		h.byAria("Enable off/model").fire("change");
		h.form().fire("submit");
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save?.[1].enabledModels).toEqual(["a/model", "off/model"]);
		expect(save?.[1].locale).toBe("ar");
		expect(save?.[1].model).toBe("a/model");
	} finally {
		h.restore();
	}
});

test("an untouched legacy settings file saves enabledModels as null", () => {
	const h = harness();
	try {
		h.form().fire("submit");
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save?.[1].enabledModels).toBeNull();
		expect(save?.[1].locale).toBe("auto");
	} finally {
		h.restore();
	}
});
