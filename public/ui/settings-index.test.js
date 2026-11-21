import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { make } from "./test-dom.js";
import { mountIndex, sectionsOf } from "./settings-index.js";

const CSS = new URL("./settings-index.css", import.meta.url);

function section(id, title, headingClass = "label") {
	const node = make("section");
	node.id = `section-${id}`;
	node.className = "field settings-section";
	const heading = make("h3");
	heading.className = headingClass;
	heading.textContent = title;
	heading.focusCalls = [];
	heading.focus = (options) => heading.focusCalls.push(options);
	node.heading = heading;
	node.append(heading);
	node.scrolls = [];
	node.scrollIntoView = (options) => node.scrolls.push(options);
	return node;
}

function harness(reduce = false) {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const scroller = make("div");
	scroller.className = "settings-root";
	scroller.removeEventListener = () => {};
	const form = make("form");
	form.className = "settings";
	scroller.append(form);
	globalThis.document = { createElement: (tag) => make(tag) };
	globalThis.window = { matchMedia: () => ({ matches: reduce }) };
	return {
		form,
		scroller,
		restore() {
			globalThis.document = savedDocument;
			globalThis.window = savedWindow;
		},
	};
}

function buttonsOf(form) {
	const nav = form.children.find((child) => child.id === "settings-index");
	return nav.children[0].children.map((item) => item.children[0]);
}

test("index entries equal the real section headings in DOM order", () => {
	const h = harness();
	try {
		h.form.append(
			section("provider", "Provider"),
			section("models", "Enabled models", "field-label"),
			section("appearance", "Appearance"),
		);
		const stray = make("h3");
		stray.className = "label";
		stray.textContent = "Not inside a section";
		h.form.append(stray);
		const bare = make("section");
		bare.id = "section-no-heading";
		h.form.append(bare);
		const entries = sectionsOf(h.form);
		expect(entries.map((entry) => entry.heading.textContent)).toEqual([
			"Provider",
			"Enabled models",
			"Appearance",
		]);
		const controller = mountIndex(h.form);
		expect(buttonsOf(h.form).map((button) => button.textContent)).toEqual(
			entries.map((entry) => entry.heading.textContent),
		);
		expect(controller.entries).toHaveLength(3);
	} finally {
		h.restore();
	}
});

test("a click scrolls the section then focuses its heading without a second scroll", () => {
	const h = harness();
	try {
		const provider = section("provider", "Provider");
		const models = section("models", "Model");
		h.form.append(provider, models);
		const controller = mountIndex(h.form);
		const buttons = buttonsOf(h.form);
		buttons[1].fire("click");
		expect(models.scrolls).toEqual([{ block: "start", behavior: "smooth" }]);
		expect(models.heading.focusCalls).toEqual([{ preventScroll: true }]);
		expect(models.heading.tabIndex).toBe(-1);
		expect(buttons[1].getAttribute("aria-current")).toBe("true");
		expect(buttons[0].getAttribute("aria-current")).toBeUndefined();
		expect(provider.scrolls).toEqual([]);
		expect(controller.entries[1].heading).toBe(models.heading);
	} finally {
		h.restore();
	}
});

test("reduced motion omits smooth behaviour from the scroll call", () => {
	const h = harness(true);
	try {
		const provider = section("provider", "Provider");
		h.form.append(provider, section("models", "Model"));
		mountIndex(h.form);
		buttonsOf(h.form)[0].fire("click");
		expect(provider.scrolls).toEqual([{ block: "start" }]);
		expect(provider.scrolls[0].behavior).not.toBe("smooth");
	} finally {
		h.restore();
	}
});

test("reopening settings leaves exactly one index", () => {
	const h = harness();
	try {
		h.form.append(section("provider", "Provider"), section("models", "Model"));
		mountIndex(h.form);
		mountIndex(h.form);
		expect(h.form.children.filter((child) => child.id === "settings-index")).toHaveLength(1);
		expect(buttonsOf(h.form)).toHaveLength(2);
	} finally {
		h.restore();
	}
});

test("scroll tracking marks the heading nearest the top under the header", () => {
	const h = harness();
	try {
		const first = section("provider", "Provider");
		const second = section("models", "Model");
		first.heading.getBoundingClientRect = () => ({ top: 10 });
		second.heading.getBoundingClientRect = () => ({ top: -40 });
		h.form.append(first, second);
		mountIndex(h.form);
		h.scroller.fire("scroll");
		const buttons = buttonsOf(h.form);
		expect(buttons[1].getAttribute("aria-current")).toBe("true");
		expect(buttons[0].getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("CSS declares the 180px rail, the chip breakpoint and the active bar", () => {
	const css = readFileSync(CSS, "utf8");
	expect(css).toContain("grid-template-columns: 180px minmax(0, 1fr)");
	expect(css).toContain("@media (max-width: 719px)");
	expect(css).toContain('.settings-index-link[aria-current="true"]');
	expect(css).toContain("border-inline-start: 2px solid var(--accent)");
	expect(css).toContain("@media (prefers-reduced-motion: reduce)");
});
