// Accent picker. Fake DOM and fake bridge; the only writes are one JSON key and one
// root attribute. No app, no network, no literal colours.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { make } from "./test-dom.js";
import { ACCENT_CHOICES, applyAccent, mountAccentPicker } from "./settings-appearance-accent.js";

const CSS = readFileSync(new URL("./settings-appearance.css", import.meta.url), "utf8");
function block(selector) {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at) + 1);
}

function harness(stored = "system") {
	const previous = globalThis.document;
	const root = make("html");
	const head = make("head");
	globalThis.document = {
		documentElement: root,
		head,
		createElement: (tag) => make(tag),
	};
	const state = { settings: { accent: stored } };
	const calls = [];
	const ctx = {
		state,
		subscribe() {},
		get: (key) => state[key],
		command: (name, args) => { calls.push([name, args]); },
	};
	return { root, head, ctx, calls, previous, view: mountAccentPicker(ctx) };
}

const swatch = (node, value) => {
	if (node.attributes?.["data-accent"] === value) return node;
	for (const kid of node.children || []) {
		const hit = swatch(kid, value);
		if (hit) return hit;
	}
	return null;
};
const accentPatch = (calls) => calls.filter(([name]) => name === "settings.save").at(-1)?.[1]?.accent;

test("five swatches plus system default are labelled radios", () => {
	const h = harness();
	try {
		expect(ACCENT_CHOICES.map((choice) => choice.value)).toEqual([
			"system", "indigo", "teal", "amber", "green", "violet",
		]);
		for (const choice of ACCENT_CHOICES) {
			const button = swatch(h.view.element, choice.value);
			expect(button).not.toBeNull();
			expect(button.attributes.role).toBe("radio");
			expect(button.attributes["aria-label"]).toBe(choice.label);
		}
		expect(h.head.children.some((node) => node.href === "/ui/settings-appearance.css")).toBe(true);
	} finally {
		globalThis.document = h.previous;
	}
});

test("a live HTMLCollection head children list mounts without a throw", () => {
	const previous = globalThis.document;
	// What the real document gives us: array-like, iterable, no `some` method.
	const head = make("head");
	const meta = make("meta");
	head.append(meta);
	head.children.some = undefined;
	globalThis.document = {
		documentElement: make("html"),
		head,
		createElement: (tag) => make(tag),
	};
	const ctx = { state: { settings: {} }, subscribe() {}, get() {}, command() {} };
	try {
		expect(() => mountAccentPicker(ctx)).not.toThrow();
		expect(head.children.length).toBe(2);
	} finally {
		globalThis.document = previous;
	}
});

test("picking a swatch persists one key and paints the root attribute", () => {
	const h = harness();
	try {
		swatch(h.view.element, "teal").fire("click");
		expect(accentPatch(h.calls)).toBe("teal");
		expect(h.root.dataset.accent).toBe("teal");
		expect(swatch(h.view.element, "teal").attributes["aria-checked"]).toBe("true");
		expect(swatch(h.view.element, "green").attributes["aria-checked"]).toBe("false");
		expect(h.view.read()).toEqual({ accent: "teal" });
	} finally {
		globalThis.document = h.previous;
	}
});

test("system default removes the attribute so the green CSS default shows", () => {
	const h = harness("indigo");
	try {
		expect(h.root.dataset.accent).toBe("indigo");
		swatch(h.view.element, "system").fire("click");
		expect(accentPatch(h.calls)).toBe("system");
		expect(h.root.dataset.accent).toBeUndefined();
	} finally {
		globalThis.document = h.previous;
	}
});

test("a render after reload re-applies the stored choice; unknown values fall back", () => {
	const h = harness();
	try {
		h.root.dataset.accent = "amber"; // what the old frame painted
		h.view.render({ accent: "violet" });
		expect(h.root.dataset.accent).toBe("violet");
		expect(swatch(h.view.element, "violet").attributes["aria-checked"]).toBe("true");
		h.view.render({ accent: "sepia" });
		expect(h.root.dataset.accent).toBeUndefined();
		expect(swatch(h.view.element, "system").attributes["aria-checked"]).toBe("true");
	} finally {
		globalThis.document = h.previous;
	}
});

test("applyAccent is inert without a document and never writes a hue from a bad value", () => {
	const previous = globalThis.document;
	try {
		globalThis.document = undefined;
		expect(() => applyAccent("green")).not.toThrow();
		globalThis.document = { documentElement: make("html") };
		applyAccent("blue");
		expect(globalThis.document.documentElement.dataset.accent).toBeUndefined();
	} finally {
		globalThis.document = previous;
	}
});

const findClass = (node, cls) => {
	if ((node.className || "").split(/\s+/).includes(cls)) return node;
	for (const kid of node.children || []) {
		const hit = findClass(kid, cls);
		if (hit) return hit;
	}
	return null;
};

test("the selected colour's name is a label like its heading, not a sentence", () => {
	const h = harness();
	try {
		const caption = findClass(h.view.element, "appearance-accent-label");
		expect(caption.textContent).toBe("System default");
		// Sharing `.label` is what makes the heading and the name resolve the same
		// text-transform and letter-spacing; the accent rule must not override either.
		expect(String(caption.className).split(/\s+/)).toContain("label");
		const own = block("#settings .settings .appearance-accent-label");
		expect(own).not.toContain("text-transform");
		expect(own).not.toContain("letter-spacing");
		expect(own).not.toContain("font-size");
	} finally {
		globalThis.document = h.previous;
	}
});

test("the near-black system swatch carries a ring its fill cannot hide", () => {
	const rule = block('#settings .settings .appearance-accent-swatch[data-accent="system"]');
	expect(rule).toContain("background: var(--p-line)");
	expect(rule).toContain("border-color: var(--p-fg-3)");
	expect(rule).not.toContain("border-color: var(--p-line)");
});
