// Placeholder text in settings inputs must clear AA on the input surface.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const EXTRA = read("./tokens-extra.css");
const BASE = read("../style.css");

function table(text, selector) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
	const at = clean.indexOf(selector);
	expect(at).toBeGreaterThanOrEqual(0);
	const body = clean.slice(at, clean.indexOf("}", at));
	const out = {};
	for (const [, name, value] of body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) out[name] = value.trim();
	return out;
}

const root = { ...table(EXTRA, ":root"), ...table(BASE, ":root") };
const light = {
	...root,
	...table(EXTRA, '[data-theme="light"]'),
	...table(BASE, '[data-theme="light"]'),
};

function hex(raw) {
	const hit = /^#([0-9a-f]{6})$/i.exec(raw.trim());
	expect(hit, raw).not.toBeNull();
	const n = Number.parseInt(hit[1], 16);
	return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function channel(v) {
	const c = v / 255;
	return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function luminance(c) {
	return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}
function ratio(a, b) {
	const x = luminance(a);
	const y = luminance(b);
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const DARK_PLACEHOLDER = "#a9a9a9";
const INPUT_BG_LIGHT = "#f4f6f9";
const INPUT_BG_DARK = "#171717";

test("light placeholder token clears 4.5:1 on the input surface", () => {
	const fg = hex(root["p-base-text-placeholder"] ? root["p-base-text-placeholder"] : "#a9a9a9");
	// light overrides the dark value
	const lightFg = hex(light["p-base-text-placeholder"]);
	expect(ratio(lightFg, hex(INPUT_BG_LIGHT))).toBeGreaterThanOrEqual(4.5);
});

test("dark placeholder token is unchanged", () => {
	expect(root["p-base-text-placeholder"]).toBe(DARK_PLACEHOLDER);
});