import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount } from "./settings.js";

// No models yet: that is the state of a fresh provider before its first key is
// stored. Saving the key must not wait for a model id.
function harness() {
	const savedDocument = globalThis.document;
	const root = make("div");
	globalThis.document = {
		documentElement: make("html"),
		activeElement: null,
		createElement: make,
	};
	const state = {
		models: [],
		settings: {
			baseUrl: "https://provider.test/v1",
			model: "",
			theme: "dark",
			keyStored: false,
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
		if (label !== undefined && node.getAttribute?.("aria-label") === label) return node;
		if (label === undefined && node.tagName === "input" && node.type === "text" && node.placeholder === "provider/model") return node;
		for (const kid of node.children ?? []) {
			const hit = walk(kid, label);
			if (hit) return hit;
		}
		return null;
	};
	return {
		root, commands,
		byAria: (label) => walk(root, label),
		modelInput: () => walk(root),
		form: () => root.children[0],
		restore: () => { globalThis.document = savedDocument; },
	};
}

test("saving with an empty model stores the key and leaves model absent from the patch", () => {
	const h = harness();
	try {
		const modelId = h.modelInput();
		expect(modelId).not.toBeNull();
		modelId.value = "";
		const key = h.byAria("API key (write only)");
		key.value = "sk-fresh";
		h.form().fire("submit");
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save).toBeTruthy();
		expect(save[1].apiKey).toBe("sk-fresh");
		expect(save[1].baseUrl).toBe("https://provider.test/v1");
		expect("model" in save[1]).toBe(false);
		const note = h.form().children.find((node) => node.className === "control-note");
		expect(note.textContent).toBe("Settings: saved.");
	} finally {
		h.restore();
	}
});

test("a typed model still rides the save unchanged", () => {
	const h = harness();
	try {
		h.modelInput().value = "acme/new";
		h.form().fire("submit");
		const save = h.commands.find(([name]) => name === "settings.save");
		expect(save?.[1].model).toBe("acme/new");
	} finally {
		h.restore();
	}
});
