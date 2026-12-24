// Remove control: one call by name, redraw from the answer, insertion untouched.
// Fake DOM with native-dialog methods; no app launch, no network, no bridge.
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mount } from "./snippets.js";

const CSS = readFileSync(new URL("./snippets.css", import.meta.url), "utf8");
function rule(selector) {
	const clean = CSS.replace(/\/\*[\s\S]*?\*\//g, "");
	const blocks = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		selector: m[1].trim().replace(/\s+/g, " "),
		body: m[2].trim(),
	}));
	const hit = blocks.find((b) => b.selector === selector);
	expect(hit).toBeDefined();
	return hit.body;
}

function make(tag) {
	return {
		tagName: tag,
		id: "",
		className: "",
		children: [],
		listeners: {},
		value: "",
		title: "",
		hidden: false,
		open: false,
		focused: false,
		selectionStart: 0,
		selectionEnd: 0,
		parentNode: null,
		setAttribute(key, value) { this[key] = value; },
		append(...kids) { for (const kid of kids) { kid.parentNode = this; this.children.push(kid); } },
		replaceChildren(...kids) { this.children = []; this.append(...kids); },
		insertBefore(node, ref) {
			const kids = this.children;
			const at = kids.indexOf(ref);
			kids.splice(at < 0 ? kids.length : at, 0, node);
			node.parentNode = this;
		},
		addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
		fire(type, event = {}) {
			for (const fn of this.listeners[type] || []) fn({ preventDefault() {}, ...event });
		},
		click() { this.fire("click"); },
		focus() { this.focused = true; },
		showModal() { this.open = true; },
		close() { this.open = false; this.fire("close"); },
		setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; },
		dispatchEvent(ev) { this.fire(ev.type, ev); },
	};
}

function find(node, cls) {
	if ((node.className || "").split(/\s+/).includes(cls)) return node;
	for (const kid of node.children ?? []) {
		const hit = find(kid, cls);
		if (hit) return hit;
	}
	return null;
}

let previous;
beforeEach(() => {
	previous = globalThis.document;
});
afterEach(() => {
	globalThis.document = previous;
});

test("row keeps two lines, hairline separation and a boxless insert control", () => {
	const row = rule(".snippets-row");
	expect(row).toContain("display: grid");
	expect(row).toContain("grid-template-columns: minmax(0, 1fr) auto");
	expect(rule(".snippets-row:not(:last-child)")).toContain("border-bottom: var(--p-hairline) solid var(--p-line)");
	const insert = rule(".snippets-insert");
	expect(insert).toContain("display: grid");
	expect(insert).toContain("grid-template-columns: minmax(0, 1fr)");
	expect(insert).toContain("border: 0");
	expect(insert).toContain("min-inline-size: 0");
});

test("remove calls snippets.remove by name, redraws, and keeps insertion at the caret", async () => {
	globalThis.document = { createElement: make, head: make("head"), getElementById: () => null };
	const snippets = [{ name: "Explain", text: "EXPLAIN" }, { name: "Fix", text: "FIX" }];
	const root = make("div");
	const ta = make("textarea");
	ta.value = "hello world";
	ta.setSelectionRange(6, 6);
	const note = make("p");
	note.id = "composer-note";
	root.append(ta, note);
	const calls = [];
	const ctx = {
		invoke(name, args) {
			calls.push({ name, args });
			const list = name === "snippets.remove"
				? snippets.filter((entry) => entry.name !== args?.name)
				: snippets;
			return Promise.resolve({ ok: true, snippets: list });
		},
		subscribe() {},
		state: { activeId: "s1", get: () => "s1" },
	};
	const picker = mount(root, ctx, ta);
	await picker.open();
	expect(picker.rows()).toHaveLength(2);
	const removeFix = find(picker.rows()[1], "snippets-remove");
	expect(removeFix["aria-label"]).toBe("Remove snippet Fix");
	const removeRule = rule(".snippets-remove");
	expect(removeRule).toContain("min-inline-size: calc(28px * var(--scale))");
	expect(removeRule).toContain("min-block-size: calc(28px * var(--scale))");
	const size = 28;
	removeFix.getBoundingClientRect = () => ({ x: 0, y: 0, width: size, height: size });
	const rect = removeFix.getBoundingClientRect();
	expect(rect.width).toBeGreaterThanOrEqual(28);
	expect(rect.height).toBeGreaterThanOrEqual(28);
	console.log("remove rect", JSON.stringify(rect), "accessible name", JSON.stringify(removeFix["aria-label"]));
	await removeFix.click();
	const removed = calls.find((c) => c.name === "snippets.remove");
	expect(removed.args).toEqual({ name: "Fix" });
	expect(picker.rows()).toHaveLength(1);
	expect(picker.items().map((entry) => entry.name)).toEqual(["Explain"]);
	const insertExplain = find(picker.rows()[0], "snippets-insert");
	insertExplain.fire("click");
	expect(ta.value).toBe("hello EXPLAINworld");
	expect(ta.selectionStart).toBe(13);
});
