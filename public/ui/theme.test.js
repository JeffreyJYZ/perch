// theme.js is plain DOM code: a fake documentElement is enough to prove the table.
import { expect, test } from "bun:test";

const props = new Map();
const root = {
	style: { setProperty: (name, value) => props.set(name, value) },
	dataset: {},
};
globalThis.document = { documentElement: root };
globalThis.window = {};
globalThis.MutationObserver = class {
	observe() {}
};

const { THEMES, DEFAULT_FONT, FONT_MIN, FONT_MAX, scaleOf, apply } = await import("./theme.js");

test("apply writes the theme table onto the root", () => {
	props.clear();
	apply("dark");
	for (const [name, value] of Object.entries(THEMES.dark)) expect(props.get(name)).toBe(value);
	expect(root.dataset.theme).toBe("dark");
});

test("light has its own line weights and contrast steps", () => {
	expect(THEMES.light["--line-strong"]).not.toBe(THEMES.light["--line"]);
	expect(
		new Set([THEMES.light["--text"], THEMES.light["--muted"], THEMES.light["--faint"]]).size,
	).toBe(3);
	expect(THEMES.light["--canvas"]).not.toBe(THEMES.dark["--canvas"]);
	expect(THEMES.light["color-scheme"]).toBe("light");
});

test("apply sets one --scale and follows the theme", () => {
	props.clear();
	apply("light", DEFAULT_FONT);
	expect(props.get("--scale")).toBe(String(DEFAULT_FONT / DEFAULT_FONT));
	for (const [name, value] of Object.entries(THEMES.light)) expect(props.get(name)).toBe(value);
	expect(root.dataset.theme).toBe("light");
});

test("scaleOf clamps out-of-range sizes and defaults when empty", () => {
	expect(scaleOf(FONT_MIN - 3)).toBe(String(FONT_MIN / DEFAULT_FONT));
	expect(scaleOf(FONT_MAX + 3)).toBe(String(FONT_MAX / DEFAULT_FONT));
	expect(scaleOf(undefined)).toBe("1");
});

test("an unknown theme falls back to dark", () => {
	props.clear();
	apply("sepia");
	expect(props.get("--canvas")).toBe(THEMES.dark["--canvas"]);
	expect(root.dataset.theme).toBe("dark");
});
