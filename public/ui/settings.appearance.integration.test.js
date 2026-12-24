// The rail group and Reduce motion share one Appearance section. Fake DOM, no app.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount } from "./settings.js";

function find(node, id) {
	if (node.id === id) return node;
	for (const kid of node.children || []) {
		const hit = find(kid, id);
		if (hit) return hit;
	}
	return null;
}

test("rail tabs and Reduce motion mount under one Appearance heading", () => {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const root = make("div");
	globalThis.document = {
		documentElement: make("html"),
		createElement: make,
		activeElement: null,
		getElementById: (id) => find(root, id),
	};
	globalThis.window = {};
	const state = {
		settings: { baseUrl: "https://x.test/v1", model: "vendor/model", theme: "dark", keyStored: false },
		settingsSection: "",
		get(key) { return this[key]; },
		set(key, value) { this[key] = value; },
	};
	const ctx = { state, subscribe() {}, command: async () => {}, invoke: async () => {} };
	try {
		mount(root, ctx);
		const appearance = find(root, "section-appearance");
		expect(appearance).not.toBeNull();
		expect(find(appearance, "section-appearance-motion")).not.toBeNull();
		expect(find(appearance, "section-appearance-rail")).not.toBeNull();
		expect(find(appearance, "section-appearance-accent")).not.toBeNull();
	} finally {
		globalThis.document = savedDocument;
		globalThis.window = savedWindow;
	}
});
