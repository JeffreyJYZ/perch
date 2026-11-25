// Role labels must clear AA on both turn surfaces without out-shouting the body.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const TOKENS = read("tokens.css");
const SHEET = read("transcript.css");

const hex = (raw) => {
	const hit = /^#([0-9a-f]{6})$/i.exec(raw.trim());
	expect(hit, raw).not.toBeNull();
	const n = Number.parseInt(hit[1], 16);
	return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
};
const token = (name) => new RegExp(`--${name}:\\s*([^;]+);`).exec(TOKENS)[1].trim();
const over = (fg, bg, alpha) => ({
	r: fg.r * alpha + bg.r * (1 - alpha),
	g: fg.g * alpha + bg.g * (1 - alpha),
	b: fg.b * alpha + bg.b * (1 - alpha),
});
const channel = (value) => {
	const c = value / 255;
	return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (c) => 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
const ratio = (a, b) => {
	const x = luminance(a);
	const y = luminance(b);
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

test("the role label uses the fg-3 step, not the faintest step", () => {
	const rule = /\.tr-label\s*\{([^}]*)\}/.exec(SHEET)[1];
	expect(rule).toContain("color: var(--p-fg-3)");
});

test("tool status and target share the same AA-safe step", () => {
	const tools = read("transcript-tools.css");
	const rule = /\.tr-tool-status,\s*\.tr-tool-target\s*\{([^}]*)\}/.exec(tools)[1];
	expect(rule).toContain("color: var(--p-fg-3)");
});

test("fg-3 clears 4.5:1 on the assistant bubble and the tinted user bubble", () => {
	const fg = hex(token("p-color-text-3"));
	const extra = read("tokens-extra.css");
	const baseLayer = hex(/--p-base-layer:\s*([^;]+);/.exec(extra)[1].trim());
	const canvas = hex(token("p-color-canvas"));
	const tint = /rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/.exec(token("p-color-accent-soft"));
	expect(tint).not.toBeNull();
	const tinted = over({ r: +tint[1], g: +tint[2], b: +tint[3] }, canvas, +tint[4]);
	expect(ratio(fg, baseLayer), "assistant bubble").toBeGreaterThanOrEqual(4.5);
	expect(ratio(fg, tinted), "user bubble tint").toBeGreaterThanOrEqual(4.5);
	expect(ratio(hex(token("p-color-text")), baseLayer), "body stays brighter").toBeGreaterThan(ratio(fg, baseLayer));
});
