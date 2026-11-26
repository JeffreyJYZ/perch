import { expect, test } from "bun:test";
import { all, make } from "./test-dom.js";

const activeNav = (root) =>
	all(root, "settings-index-link").find((node) => node.getAttribute("aria-current") === "true")?.textContent;
import { mount } from "./settings.js";

function harness() {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	let root;
	const scrolled = [];
	const node = (tag) => {
		const n = make(tag);
		n.scrollIntoView = (opts) => scrolled.push([n.id, opts?.block]);
		return n;
	};
	globalThis.document = {
		createElement: node,
		activeElement: null,
		getElementById: (id) => {
			const walk = (n) => {
				if (n.id === id) return n;
				for (const kid of n.children ?? []) {
					const hit = walk(kid);
					if (hit) return hit;
				}
				return null;
			};
			return root ? walk(root) : null;
		},
	};
	globalThis.window = {};
	const listeners = new Set();
	const state = {
		settings: {
			baseUrl: "https://x.test/v1",
			model: "vendor/model",
			theme: "dark",
			keyStored: false,
		},
		settingsSection: "",
		get(key) {
			return this[key];
		},
		set(key, value) {
			this[key] = value;
			for (const fn of Array.from(listeners)) fn([key]);
		},
	};
	const ctx = {
		state,
		subscribe(fn) { listeners.add(fn); },
		async command() {},
		async invoke() {},
	};
	root = node("div");
	mount(root, ctx);
	return {
		root,
		state,
		scrolled,
		restore() {
			globalThis.document = savedDocument;
			globalThis.window = savedWindow;
		},
	};
}

test("Settings ends with About and provider/keybind divs carry scroll ids", () => {
	const h = harness();
	try {
		const form = h.root.children[0];
		const classes = form.children.map((n) => n.className);
		expect(classes.at(-1)).toContain("about");
		expect(classes.some((c) => c.includes("keybinds"))).toBe(true);
		expect(form.children.map((n) => n.id)).toContain("section-provider");
	} finally {
		h.restore();
	}
});

test("programmatic opens mark the matching nav item for each section", () => {
	for (const [section, label] of [
		["appearance", "Appearance"],
		["skills", "Extensions"],
		["about", "About"],
	]) {
		const h = harness();
		try {
			h.state.set("settingsSection", section);
			expect(activeNav(h.root)).toBe(label);
			expect(h.state.settingsSection).toBe("");
		} finally {
			h.restore();
		}
	}
});

test("a parked section scrolls its target once and clears the signal", () => {
	const h = harness();
	try {
		h.state.set("settingsSection", "keybinds");
		expect(h.scrolled).toEqual([["section-keybinds", "start"]]);
		expect(h.state.settingsSection).toBe("");
	} finally {
		h.restore();
	}
});
