// The motion half of Appearance is a plain DOM section: labelled checkbox, immediate attribute
// update, and a boolean that rides the settings.save patch.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { make, textOf } from "./test-dom.js";

function rig(settings = {}) {
	const previous = globalThis.document;
	const root = make("html");
	globalThis.document = { documentElement: root, createElement: make };
	return { root, settings, restore: () => { globalThis.document = previous; } };
}

async function mount() {
	const { mountAppearanceMotion } = await import("./settings-appearance-motion.js");
	return mountAppearanceMotion();
}

test("the group renders one labelled Reduce motion checkbox with a hint", async () => {
	const h = rig();
	try {
		const section = await mount();
		expect(section.element.id).toBe("section-appearance-motion");
		expect(textOf(section.element)).toContain("Reduce motion");
		expect(section.input.type).toBe("checkbox");
		expect(section.input.getAttribute("aria-label")).toBe("Reduce motion");
		expect(section.input.getAttribute("aria-describedby")).toBe("reduce-motion-hint");
	} finally {
		h.restore();
	}
});

test("default off: an absent key leaves the attribute absent and reads false", async () => {
	const h = rig();
	try {
		const section = await mount();
		section.render({});
		expect(section.input.checked).toBe(false);
		expect(h.root.getAttribute("data-motion")).toBeUndefined();
		expect(section.read()).toEqual({ reduceMotion: false });
	} finally {
		h.restore();
	}
});

test("a saved true renders checked, sets the attribute and persists as a boolean", async () => {
	const h = rig();
	try {
		const section = await mount();
		section.render({ reduceMotion: true });
		expect(section.input.checked).toBe(true);
		expect(h.root.getAttribute("data-motion")).toBe("reduce");
		expect(section.read()).toEqual({ reduceMotion: true });
	} finally {
		h.restore();
	}
});

test("the sheet puts label and hint in the left column and the toggle at the right edge", () => {
	const css = readFileSync(new URL("./settings-appearance-toggles.css", import.meta.url), "utf8");
	const block = (selector) =>
		css.slice(css.indexOf(selector), css.indexOf("}", css.indexOf(selector)));
	const root = block("#settings .settings .settings-appearance-motion {");
	const label = block(".settings-appearance-motion > .field-label");
	const input = block('.settings-appearance-motion > input[type="checkbox"]');
	const hint = block(".settings-appearance-motion > .field-hint");
	expect(root).toContain("display: grid;");
	expect(root).toContain("grid-template-columns: minmax(0, 1fr) auto;");
	expect(label).toContain("grid-column: 1;");
	expect(label).toContain("grid-row: 1;");
	expect(hint).toContain("grid-column: 1;");
	expect(hint).toContain("grid-row: 2;");
	expect(input).toContain("grid-column: 2;");
	expect(input).toContain("grid-row: 1 / span 2;");
	expect(input).toContain("justify-self: end;");
});

test("toggling off removes the attribute and reads false", async () => {
	const h = rig();
	try {
		const section = await mount();
		section.render({ reduceMotion: true });
		section.input.checked = false;
		section.input.fire("change");
		expect(h.root.getAttribute("data-motion")).toBeUndefined();
		expect(section.read()).toEqual({ reduceMotion: false });
	} finally {
		h.restore();
	}
});
