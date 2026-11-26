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
const CONTROL_TEXT = /Auto|English|中文|العربية/;

/** Mount the real settings page into a DOM with layout edges and a frame loop. */
function harness() {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const tops = new Map();
	const frames = [];
	const listeners = {};
	const container = make("div");
	container.className = "settings-root";
	container.scrollTop = 0;
	container.getBoundingClientRect = () => ({ top: container.scrollTop });
	container.removeEventListener = () => {};
	const create = (tag) => {
		const node = make(tag);
		let ownText = "";
		Object.defineProperty(node, "textContent", {
			get: () => ownText + (node.children || []).map((child) => child.textContent || "").join(""),
			set: (value) => { ownText = String(value); },
			configurable: true,
		});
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
		addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
		removeEventListener() {},
		requestAnimationFrame(fn) { frames.push(fn); return frames.length; },
		cancelAnimationFrame() {},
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
		buttons: () => form.children.find((child) => child.id === "settings-index")
			.children[0].children.map((item) => item.children[0]),
		setTarget: (entry, top) => {
			// The row's own anchor: a card boundary, or a sub-heading inside its card.
			tops.set(entry.target, top);
			if (entry.target === entry.section) tops.set(entry.heading, top + 60);
		},
		settle() { while (frames.length) frames.shift()(); },
		fireResize() { for (const fn of listeners.resize || []) fn(); },
		restore() {
			globalThis.document = savedDocument;
			globalThis.window = savedWindow;
		},
	};
}

test("no entry carries control text; labels are the section headings in DOM order", () => {
	const h = harness();
	try {
		expect(h.entries.map((entry) => entry.label)).toEqual(TITLES);
		expect(h.buttons().map((button) => button.textContent)).toEqual(TITLES);
		expect(h.buttons().some((button) => CONTROL_TEXT.test(button.textContent))).toBe(false);
		expect(h.entries.some((entry) => CONTROL_TEXT.test(entry.label))).toBe(false);
		expect(h.entries.find((entry) => entry.label === "Language")).toBeDefined();
	} finally {
		h.restore();
	}
});

test("Provider is active at scrollTop zero after layout, even with temporary rects", () => {
	const h = harness();
	try {
		for (const entry of h.entries) h.setTarget(entry, 0);
		h.settle();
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
		h.container.scrollTop = 1000;
		h.setTarget(h.entries.at(-1), 1004);
		h.container.fire("scroll");
		const buttons = h.buttons();
		expect(buttons.at(-1).getAttribute("aria-current")).toBe("true");
		expect(buttons[0].getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("the section under the sticky head owns the marker, not the one above it", () => {
	const h = harness();
	try {
		const at = h.entries.findIndex((entry) => entry.label === "Appearance");
		expect(at).toBeGreaterThan(0);
		h.container.scrollTop = 2000;
		h.entries.forEach((entry, i) => {
			h.setTarget(entry, i < at ? -1000 : i === at ? 2030 : 9000);
		});
		h.container.fire("scroll");
		const buttons = h.buttons();
		expect(buttons[at].getAttribute("aria-current")).toBe("true");
		expect(buttons[at - 1].getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("a card boundary on the band owns the marker, not the section above", () => {
	// The frame's shape: the parked section's top border lands exactly on the 40px
	// band and its heading paints inside the card. The spy must read the card, not the head.
	const h = harness();
	try {
		const at = h.entries.findIndex((entry) => entry.label === "Appearance");
		h.container.scrollTop = 2000;
		h.entries.forEach((entry, i) => {
			h.setTarget(entry, i < at ? -1000 : i === at ? 2040 : 9000);
		});
		h.container.fire("scroll");
		const buttons = h.buttons();
		expect(buttons[at].getAttribute("aria-current")).toBe("true");
		expect(buttons[at - 1].getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("a card's sub-row takes the mark only once it crosses the band", () => {
	const h = harness();
	try {
		const sub = h.entries.findIndex((entry) => entry.label === "Enabled models");
		const card = h.entries[sub - 1];
		expect(card.section).toBe(h.entries[sub].section);
		h.container.scrollTop = 2000;
		for (const entry of h.entries) h.setTarget(entry, 9000);
		// Card boundary above the band, sub-heading still below it: the card row owns it.
		h.setTarget(card, 1900);
		h.setTarget(h.entries[sub], 2200);
		h.container.fire("scroll");
		expect(h.buttons()[sub - 1].getAttribute("aria-current")).toBe("true");
		expect(h.buttons()[sub].getAttribute("aria-current")).toBeUndefined();
		// Sub-heading reaches the band: it is its own anchor.
		h.setTarget(h.entries[sub], 2040);
		h.container.fire("scroll");
		expect(h.buttons()[sub].getAttribute("aria-current")).toBe("true");
		expect(h.buttons()[sub - 1].getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("a half-pixel scroll landing still marks the card at the band", () => {
	const h = harness();
	try {
		const at = h.entries.findIndex((entry) => entry.label === "Timeline");
		h.container.scrollTop = 2000;
		h.entries.forEach((entry, i) => {
			h.setTarget(entry, i < at ? -1000 : i === at ? 2040.5 : 9000);
		});
		h.container.fire("scroll");
		expect(h.buttons()[at].getAttribute("aria-current")).toBe("true");
	} finally {
		h.restore();
	}
});

test("the last section stays active at the bottom of the scroll", () => {
	const h = harness();
	try {
		h.container.scrollTop = 7200;
		h.container.clientHeight = 800;
		h.container.scrollHeight = 8000;
		for (const entry of h.entries) h.setTarget(entry, -1000);
		h.container.fire("scroll");
		expect(h.buttons().at(-1).getAttribute("aria-current")).toBe("true");
	} finally {
		h.restore();
	}
});

test("resize recomputes the active entry after layout settles", () => {
	const h = harness();
	try {
		h.container.scrollTop = 1000;
		h.setTarget(h.entries[0], 0);
		h.setTarget(h.entries[1], 1004);
		for (const entry of h.entries.slice(2)) h.setTarget(entry, 2000);
		h.fireResize();
		h.settle();
		expect(h.buttons()[1].getAttribute("aria-current")).toBe("true");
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

test("a parked section scrolls and marks through the same path a click uses", () => {
	const h = harness();
	try {
		const at = h.entries.findIndex((entry) => entry.label === "Extensions");
		const calls = [];
		for (const entry of h.entries) {
			entry.section.scrollIntoView = (options) => calls.push([entry.section.id, options]);
		}
		h.form.__settingsIndex.select("skills");
		expect(calls).toEqual([["section-skills", { block: "start" }]]);
		expect(h.buttons()[at].getAttribute("aria-current")).toBe("true");
		expect(h.buttons()[at - 1].getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("a section id and a nav label both resolve to one marked entry", () => {
	const h = harness();
	try {
		for (const [name, label] of [
			["timeline", "Timeline"],
			["Extensions", "Extensions"],
			["about", "About"],
		]) {
			const at = h.entries.findIndex((entry) => entry.label === label);
			h.form.__settingsIndex.select(name);
			expect(h.buttons()[at].getAttribute("aria-current")).toBe("true");
			const marked = h.buttons().filter((b) => b.getAttribute("aria-current") === "true");
			expect(marked).toHaveLength(1);
		}
	} finally {
		h.restore();
	}
});

test("the spy's edge is the sticky band's own height token", () => {
	const tokens = readFileSync(new URL("./chrome-tokens.css", import.meta.url), "utf8");
	const head = Number(tokens.match(/--p-head-height:\s*(\d+)px/)?.[1]);
	const js = readFileSync(new URL("./settings-index.js", import.meta.url), "utf8");
	const edge = Number(js.match(/const EDGE = (\d+)/)?.[1]);
	expect(head).toBeGreaterThan(0);
	expect(edge).toBe(head);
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

test("CSS fits every nav label in the rail without truncation", () => {
	const css = readFileSync(CSS, "utf8");
	const width = Number(css.match(/--index-width:\s*(\d+)px/)?.[1]);
	expect(width).toBeGreaterThan(0);
	expect(css).toContain("grid-template-columns: var(--index-width) minmax(0, 1fr)");
	const link = css.slice(css.indexOf(".settings-index-link {"), css.indexOf("@media (max-width: 719px)"));
	expect(link).not.toContain("text-overflow: ellipsis");
	expect(link).not.toContain("white-space: nowrap");
	const size = Number(css.match(/\.settings-index-link\s*\{[^}]*font-size:\s*calc\((\d+)px/)?.[1]);
	const tracking = Number(css.match(/\.settings-index-link\s*\{[^}]*letter-spacing:\s*0\.(\d+)em/)?.[1]) / 100;
	const paddingAndBorder = 8 + 8 + 2;
	const longest = Math.max(...TITLES.map((title) => title.length));
	const needed = Math.ceil(longest * (size * 0.7 + size * tracking) + paddingAndBorder);
	expect(width, `rail ${width}px must fit the longest label (${needed}px)`).toBeGreaterThanOrEqual(needed);
	expect(css).toContain("@media (max-width: 719px)");
	expect(css).toContain(".settings-index.is-overflowing");
	expect(css).toContain('[aria-current="true"]');
	expect(css).toContain("border-inline-start: 2px solid var(--accent)");
});

test("nav rows stay square, so no rounded corner paints into the gutter", () => {
	const css = readFileSync(CSS, "utf8");
	const link = css.slice(css.indexOf(".settings-index-link {"), css.indexOf("@media (max-width: 719px)"));
	expect(link).toContain("border-radius: 0");
});
