// Transcript header overflow: a real icon button, not stray punctuation.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, make } from "./test-dom.js";
import { harness } from "./tabs-harness.js";

const css = readFileSync(new URL("tabs.css", import.meta.url), "utf8");
const key = (name, mods = {}) => ({
	key: name, shiftKey: false, preventDefault() {}, ...mods,
});

function rig() {
	const previous = globalThis.document;
	const h = harness();
	return {
		...h,
		overflow: () => all(h.host, "tab-overflow")[0],
		items: () => all(h.host, "tab-menu-item"),
		restore() { globalThis.document = previous; },
	};
}

test("overflow is a ≥28px icon button with an accessible name", () => {
	const h = rig();
	try {
		const button = h.overflow();
		expect(button.tagName).toBe("button");
		expect(find(button, "tab-overflow-icon")).not.toBeNull();
		expect(button.textContent ?? "").not.toContain("⋯");
		expect(button.getAttribute("aria-label")).toBe("Close tabs");
		expect(button.title).toBe("Close tabs");
		const rule = /\.tab-overflow\s*\{([^}]*)\}/.exec(css)[1];
		expect(rule).toContain("min-width: var(--p-row-sm)");
		expect(rule).toContain("min-height: var(--p-row-sm)");
		expect(rule).toContain("color: var(--p-fg-3)");
		expect(/\.tab-overflow:focus-visible\s*\{[^}]*outline:/.test(css)).toBe(true);
	} finally {
		h.restore();
	}
});

test("an empty tab strip renders no orphan overflow over the content column", () => {
	const previous = globalThis.document;
	const h = harness({ ids: [], activeId: null });
	try {
		expect(all(h.host, "tab-overflow")).toEqual([]);
		expect(all(h.host, "tab-menu")).toEqual([]);
		// The transcript scroll container never owns a tab-strip control.
		const transcript = make("div");
		transcript.append(...h.host.children.slice());
		expect(find(transcript, "tab-overflow")).toBeNull();
	} finally {
		globalThis.document = previous;
	}
});

test("the menu opens with focus inside and Escape returns focus to the button", () => {
	const h = rig();
	try {
		const button = h.overflow();
		button.click();
		const items = h.items();
		expect(items.length).toBeGreaterThan(0);
		expect(items[0].focused).toBe(true);
		const menu = find(h.host, "tab-menu");
		menu.fire("keydown", key("Escape"));
		expect(h.items()).toEqual([]);
		expect(h.overflow().focused).toBe(true);
	} finally {
		h.restore();
	}
});

test("Tab cycles inside the menu like the composer overflow", () => {
	const h = rig();
	try {
		const button = h.overflow();
		button.click();
		const items = h.items();
		const first = items[0];
		const last = items[items.length - 1];
		const menu = find(h.host, "tab-menu");
		menu.fire("keydown", key("Tab", { target: last }));
		expect(first.focused).toBe(true);
		menu.fire("keydown", key("Tab", { target: first, shiftKey: true }));
		expect(last.focused).toBe(true);
		last.click(); // choosing a row also closes and returns focus
		expect(h.overflow().focused).toBe(true);
	} finally {
		h.restore();
	}
});
