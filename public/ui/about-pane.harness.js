import { find, make, textNode, textOf } from "./test-dom.js";
import { mount } from "./about-pane.js";

export const INFO = {
	name: "perch-crust",
	version: "0.1.0",
	id: "app.crust.perch-crust",
	crustVersion: "0.2.6",
	model: "vendor/model",
	dataDir: "/tmp/perch-data",
	logPath: "/tmp/perch-data/logs/app.jsonl",
};

export function byAria(node, label) {
	if (node.getAttribute?.("aria-label") === label) return node;
	for (const kid of node.children ?? []) {
		const hit = byAria(kid, label);
		if (hit) return hit;
	}
	return null;
}

export function harness({ info = INFO, fail = false, clipboard = true } = {}) {
	const savedNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	const savedWindow = globalThis.window;
	const savedDocument = globalThis.document;
	const written = [];
	globalThis.navigator = {
		clipboard: {
			async writeText(text) {
				if (clipboard) written.push(text);
				else throw new Error("clipboard denied");
			},
		},
	};
	const calls = [];
	globalThis.window = {
		crust: {
			invoke: async (name) => {
				calls.push(name);
				if (fail) throw new Error("about service is offline");
				return info;
			},
		},
	};
	globalThis.document = { createElement: make, createTextNode: textNode, activeElement: null };
	const listeners = new Set();
	const state = {
		settingsSection: "",
		items: [],
		get(key) {
			return this[key];
		},
		set(key, value) {
			this[key] = value;
			for (const fn of Array.from(listeners)) fn([key]);
		},
	};
	const ctx = { state, subscribe(fn) { listeners.add(fn); } };
	const root = make("div");
	const pane = mount(ctx);
	root.append(pane.element);
	return {
		root,
		pane,
		state,
		calls,
		written,
		byAria: (label) => byAria(root, label),
		restore() {
			if (savedNav) Object.defineProperty(globalThis, "navigator", savedNav);
			else delete globalThis.navigator;
			globalThis.window = savedWindow;
			globalThis.document = savedDocument;
		},
	};
}

export const flush = () => Bun.sleep(0);
export const rowText = (h, cls) => textOf(find(h.root, cls));
