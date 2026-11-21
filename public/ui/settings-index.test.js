import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { make } from "./test-dom.js";
import { mount } from "./settings.js";
import { mountIndex, sectionsOf } from "./settings-index.js";

const CSS = new URL("./settings-index.css", import.meta.url);
const TITLES = [
	"Provider", "Model", "Enabled models", "Worktrees", "Language", "Tool shell",
	"Notifications", "Timeline", "Appearance", "Font", "Web search",
	"Keyboard shortcuts", "MCP servers", "Extensions", "About",
];

/** Mount the real settings page into a DOM that exposes layout edges. */
function harness() {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const tops = new Map();
	const container = make("div");
	container.className = "settings-root";
	container.scrollTop = 0;
	container.getBoundingClientRect = () => ({ top: container.scrollTop });
	container.removeEventListener = () => {};
	const create = (tag) => {
		const node = make(tag);
		Object.defineProperty(node, "parentElement", { get: () => node.parent });
		node.getBoundingClientRect = () => ({ top: tops.get(node) ?? 1000 });
		node.scrollIntoView = () => {};
		node.focus = () => {};
		return node;
	};
	globalThis.document = {
		documentElement: create("html"),
		activeElement: null,
		createElement: create,
		getElementById: () => null,
	};
	globalThis.window = {
		matchMedia: () => ({ matches: false }),
		addEventListener() {},
		removeEventListener() {},
	};
	const state = {
		settings: {
			baseUrl: "https://x.test/v1", model: "m", theme: "dark",
			keyStored: false, mcpServers: [], keybinds: { chords: {}, refusals: [] },
		},
		settingsSection: "",
		get(key) { return this[key]; },
		set(key, value) { this[key] = value; },
	};
	mount(container, { state, subscribe() {}, command() {}, invoke() {} });
	const form = container.children[0];
	return {
		container,
		form,
		entries: sectionsOf(form),
		nav: () => form.children.find((child) => child.id === "settings-index"),
		buttons: () => form.children.find((child) => child.id === "settings-index")
			.children[0].children.map((item) => item.children[0]),
		setTop: (heading, top) => tops.set(heading, top),
		restore() {
			globalThis.document = savedDocument;
			globalThis.window = savedWindow;
		},
	};
}

test("the real mounted page yields every section heading in DOM order", () => {
	const h = harness();
	try {
		expect(h.entries.map((entry) => entry.heading.textContent)).toEqual(TITLES);
		expect(h.buttons().map((button) => button.textContent)).toEqual(TITLES);
		for (const title of ["Provider", "Model", "Enabled models", "About"]) {
			expect(h.entries.some((entry) => entry.heading.textContent === title)).toBe(true);
		}
	} finally {
		h.restore();
	}
});

test("Provider is active at scrollTop zero, not About", () => {
	const h = harness();
	try {
		const buttons = h.buttons();
		expect(buttons[0].textContent).toBe("Provider");
		expect(buttons[0].getAttribute("aria-current")).toBe("true");
		expect(buttons.at(-1).getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("scrolling to the About heading makes About active", () => {
	const h = harness();
	try {
		h.setTop(h.entries.at(-1).heading, 4);
		h.container.fire("scroll");
		const buttons = h.buttons();
		expect(buttons.at(-1).getAttribute("aria-current")).toBe("true");
		expect(buttons[0].getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("click focuses the entry heading with preventScroll and smooth scrolling", () => {
	const h = harness();
	try {
		const provider = h.entries[0];
		const scrolls = [];
		const focuses = [];
		provider.section.scrollIntoView = (options) => scrolls.push(options);
		provider.heading.focus = (options) => focuses.push(options);
		h.buttons()[0].fire("click");
		expect(scrolls).toEqual([{ block: "start", behavior: "smooth" }]);
		expect(focuses).toEqual([{ preventScroll: true }]);
		expect(provider.heading.tabIndex).toBe(-1);
	} finally {
		h.restore();
	}
});

test("rebuilding the pane still leaves exactly one index", () => {
	const h = harness();
	try {
		mountIndex(h.form);
		mountIndex(h.form);
		expect(h.form.children.filter((child) => child.id === "settings-index")).toHaveLength(1);
		expect(h.buttons()).toHaveLength(h.entries.length);
	} finally {
		h.restore();
	}
});

test("CSS keeps a fitting rail scrollbar-free and declares the active bar", () => {
	const css = readFileSync(CSS, "utf8");
	expect(css).toContain("grid-template-columns: 180px minmax(0, 1fr)");
	expect(css).toContain("@media (max-width: 719px)");
	expect(css).toContain(".settings-index.is-overflowing");
	expect(css).toContain("overflow-y: auto");
	expect(css).toContain('[aria-current="true"]');
	expect(css).toContain("border-inline-start: 2px solid var(--accent)");
	expect(css).toContain("@media (prefers-reduced-motion: reduce)");
});
