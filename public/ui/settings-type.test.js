// Font and spellcheck settings: one --ui swap, one composer attribute, defaults write no keys
// (the store half is proven in src/store/settings.type.test.ts).
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { make, textOf } from "./test-dom.js";
import {
	FONT_ATTRIBUTE,
	SYSTEM_FONT,
	applyFont,
	applySpellcheck,
	applyType,
	fontFamilyOf,
	mountSettingsType,
	spellcheckOf,
} from "./settings-type.js";

function rig(settings) {
	const previous = globalThis.document;
	const root = make("html");
	const ta = make("textarea");
	ta.id = "prompt";
	globalThis.document = {
		documentElement: root,
		createElement: make,
		getElementById: (id) => (id === "prompt" ? ta : null),
	};
	return {
		root,
		ta,
		settings,
		restore: () => { globalThis.document = previous; },
	};
}

test("the section renders a labelled Font select and a Spellcheck checkbox", async () => {
	const h = rig();
	try {
		const section = mountSettingsType();
		expect(section.element.id).toBe("section-font");
		expect(textOf(section.element)).toContain("Font");
		expect(textOf(section.element)).toContain("Spellcheck in composer");
		const select = section.element.children.find((n) => n.getAttribute?.("aria-label") === "Font");
		const box = section.element.children.find((n) => n.getAttribute?.("aria-label") === "Spellcheck in composer");
		expect(select.tagName).toBe("select");
		expect(select.children.map((o) => [o.value, o.textContent])).toEqual([["mono", "Mono"], ["system", "System"]]);
		expect(box.type).toBe("checkbox");
	} finally {
		h.restore();
	}
});

test("defaults render Mono and off: no --ui attribute and spellcheck=false", () => {
	const h = rig();
	try {
		const section = mountSettingsType();
		section.render({});
		expect(section.read()).toEqual({ fontFamily: "mono", spellcheck: false });
		expect(h.root.getAttribute(FONT_ATTRIBUTE)).toBeUndefined();
		expect(h.ta.getAttribute("spellcheck")).toBe("false");
	} finally {
		h.restore();
	}
});

test("System sets --ui to the sans stack through one attribute and enables spellcheck", () => {
	const h = rig();
	try {
		const section = mountSettingsType();
		section.render({ fontFamily: "system", spellcheck: true });
		expect(h.root.getAttribute(FONT_ATTRIBUTE)).toBe(SYSTEM_FONT);
		expect(h.ta.getAttribute("spellcheck")).toBe("true");
		expect(section.read()).toEqual({ fontFamily: "system", spellcheck: true });
	} finally {
		h.restore();
	}
});

test("Mono restores the mono alias and spellcheck goes back off", () => {
	const h = rig();
	try {
		applyType({ fontFamily: "system", spellcheck: true });
		applyType({ fontFamily: "mono", spellcheck: false });
		expect(h.root.getAttribute(FONT_ATTRIBUTE)).toBeUndefined();
		expect(h.ta.getAttribute("spellcheck")).toBe("false");
	} finally {
		h.restore();
	}
});

test("field changes apply immediately without waiting for Save", () => {
	const h = rig();
	try {
		const section = mountSettingsType();
		section.render({});
		const select = section.element.children.find((n) => n.getAttribute?.("aria-label") === "Font");
		const box = section.element.children.find((n) => n.getAttribute?.("aria-label") === "Spellcheck in composer");
		select.value = "system";
		select.fire("change");
		box.checked = true;
		box.fire("change");
		expect(h.root.getAttribute(FONT_ATTRIBUTE)).toBe(SYSTEM_FONT);
		expect(h.ta.getAttribute("spellcheck")).toBe("true");
	} finally {
		h.restore();
	}
});

test("unknown values fall back to mono and off", () => {
	expect(fontFamilyOf("serif")).toBe("mono");
	expect(fontFamilyOf(undefined)).toBe("mono");
	expect(spellcheckOf("true")).toBe(false);
	expect(spellcheckOf(1)).toBe(false);
	applyFont("serif"); // no document: no throw
	applySpellcheck(true);
});

test("style.css keeps the mono alias and scopes the sans stack to the one attribute", () => {
	const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
	expect(css).toMatch(/--mono:\s*ui-monospace,/);
	expect(css).toMatch(/--ui:\s*var\(--mono\)/);
	expect(css).toMatch(/--sans:\s*system-ui,/);
	expect(css).toMatch(/\[data-font="system"\]\s*\{\s*--ui:\s*var\(--sans\);\s*\}/);
	// No other rule is retargeted: code keeps naming --mono directly.
	const composer = readFileSync(new URL("./composer.css", import.meta.url), "utf8");
	expect(composer).toMatch(/var\(--mono\)/);
});
