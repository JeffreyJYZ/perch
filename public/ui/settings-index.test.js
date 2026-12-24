import { expect, test } from "bun:test";
import { CONTROL_TEXT, TITLES, harness } from "./settings-index.harness.js";
import { mountIndex } from "./settings-index.js";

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
