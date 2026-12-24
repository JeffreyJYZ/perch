// Rail secondary text must clear AA on the surface it sits on, both themes.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { contrast, over, parseColor } from "../../scripts/geometry-audit/color.ts";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const RAIL = read("./chrome-rail.css");
const BASE = read("../style.css");
const SUB = read("./session-sub.css");
const TOKENS = read("./tokens.css");
const EXTRA = read("./tokens-extra.css");

function table(text, selector) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
	const at = clean.indexOf(selector);
	expect(at).toBeGreaterThanOrEqual(0);
	const body = clean.slice(at, clean.indexOf("}", at));
	const out = {};
	for (const [, name, value] of body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) out[name] = value.trim();
	return out;
}

const root = { ...table(TOKENS, ":root"), ...table(EXTRA, ":root") };
const light = {
	...root,
	...table(TOKENS, '[data-theme="light"]'),
	...table(EXTRA, '[data-theme="light"]'),
};

function measured(tokens) {
	const panel = parseColor(tokens["p-color-panel"]);
	const soft = over(parseColor(tokens["p-color-accent-soft"]), panel);
	return {
		sub: contrast(parseColor(tokens["p-color-text-3"]), panel),
		action: contrast(parseColor(tokens["p-color-text-3"]), panel),
		selected: contrast(parseColor(tokens["p-accent-line"]), soft),
	};
}

test("rail text uses ramp steps, not the faint legacy colour", () => {
	expect(SUB).toContain("color: var(--p-fg-3);");
	expect(RAIL).toContain("color: var(--p-fg-3); }");
	expect(RAIL).toContain("color: var(--p-accent-line);");
});

test("disabled controls keep a non-colour cue", () => {
	expect(BASE).toContain("button:disabled { color: var(--text-faint); cursor: default; opacity: var(--p-disabled-opacity); }");
});

test("dark rail secondary, action and selected text all clear 4.5:1", () => {
	const ratios = measured(root);
	expect(ratios.sub).toBeGreaterThan(4.5);
	expect(ratios.action).toBeGreaterThan(4.5);
	expect(ratios.selected).toBeGreaterThan(4.5);
});

test("light rail secondary, action and selected text all clear 4.5:1", () => {
	const ratios = measured(light);
	expect(ratios.sub).toBeGreaterThan(4.5);
	expect(ratios.action).toBeGreaterThan(4.5);
	expect(ratios.selected).toBeGreaterThan(4.5);
});
