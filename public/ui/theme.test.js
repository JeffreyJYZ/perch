// theme.js now writes only data-theme and --scale; the palette lives in style.css.
import { readFileSync } from "node:fs";
import { expect, test, afterEach, beforeEach } from "bun:test";

const props = new Map();
const root = {
	style: { setProperty: (name, value) => props.set(name, value) },
	dataset: {},
};
const stub = { documentElement: root };
const previous = globalThis.document;
globalThis.document = stub;
globalThis.window = {};
globalThis.MutationObserver = class {
	observe() {}
};

const { DEFAULT_FONT, FONT_MIN, FONT_MAX, scaleOf, apply } = await import("./theme.js");
globalThis.document = previous;

let saved;
beforeEach(() => {
	saved = globalThis.document;
	globalThis.document = stub;
});
afterEach(() => {
	globalThis.document = saved;
});

function reset() {
	props.clear();
	delete root.dataset.theme;
}

test("apply light sets data-theme and writes only --scale inline", () => {
	reset();
	apply("light", DEFAULT_FONT);
	expect(root.dataset.theme).toBe("light");
	expect([...props.keys()]).toEqual(["--scale"]);
	expect(props.get("--scale")).toBe("1");
});

test("apply dark and an unknown theme both select dark", () => {
	reset();
	apply("dark", DEFAULT_FONT);
	expect(root.dataset.theme).toBe("dark");
	expect([...props.keys()]).toEqual(["--scale"]);
	reset();
	apply("sepia", DEFAULT_FONT);
	expect(root.dataset.theme).toBe("dark");
	expect([...props.keys()]).toEqual(["--scale"]);
});

test("scale is fontSize over 14, clamped to 10 and 20", () => {
	reset();
	apply("dark", 17);
	expect(props.get("--scale")).toBe(String(17 / DEFAULT_FONT));
	reset();
	apply("dark", FONT_MIN - 3);
	expect(props.get("--scale")).toBe(String(FONT_MIN / DEFAULT_FONT));
	reset();
	apply("dark", FONT_MAX + 3);
	expect(props.get("--scale")).toBe(String(FONT_MAX / DEFAULT_FONT));
	reset();
	apply("dark", undefined);
	expect(props.get("--scale")).toBe("1");
	expect(scaleOf(DEFAULT_FONT)).toBe("1");
});

test("style.css holds both palettes and the legacy alias block", () => {
	const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
	const block = (selector) => {
		const match = css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`));
		expect(match).not.toBeNull();
		return match[1];
	};
	const dark = block(":root");
	const light = block('\\[data-theme="light"\\]');
	expect(dark).toContain("--bg-base: var(--p-base-canvas)");
	expect(light).toContain("--bg-base: var(--p-base-canvas)");
	const palette = readFileSync(new URL("./tokens-extra.css", import.meta.url), "utf8");
	expect(palette).toContain("--p-base-canvas: var(--p-bg-canvas);");
	expect(dark).toContain("--ui: var(--mono)");
	expect(dark).toContain("--radius: 4px");
	expect(dark).toMatch(/--canvas:\s*var\(--bg-base\)/);
	expect(dark).not.toMatch(/--canvas:[^;]*!important/);
});
