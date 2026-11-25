// Light-theme ramp pass: every text step against every surface in both themes, printed
// as a table, plus the soft accent tints. Dark values are pinned so this pass is local.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const TOKENS = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const EXTRA = readFileSync(new URL("./tokens-extra.css", import.meta.url), "utf8");

function block(selector, text) {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const match = text.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
	expect(match, `${selector} missing`).not.toBeNull();
	return new Map(
		[...match[1].matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((entry) => [entry[1], entry[2].trim()]),
	);
}

const luminance = (hex) => {
	const raw = hex.replace("#", "");
	const rgb = [0, 2, 4].map((at) => Number.parseInt(raw.slice(at, at + 2), 16) / 255);
	const [r, g, b] = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
	const x = luminance(a);
	const y = luminance(b);
	return Number(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2));
};
const channels = (hex) => {
	const raw = hex.replace("#", "");
	return [0, 2, 4].map((at) => Number.parseInt(raw.slice(at, at + 2), 16));
};
/** CSS rgba over a hex surface, flattened so tint contrast is measured, not guessed. */
const over = (rgba, surface) => {
	const match = rgba.match(/rgba?\(([^)]+)\)/);
	expect(match, `${rgba} is not rgba`).not.toBeNull();
	const [r, g, b, a = "1"] = match[1].split(",").map((part) => Number(part.trim()));
	const back = channels(surface);
	return [r, g, b].map((value, index) => Math.round(value * Number(a) + back[index] * (1 - Number(a))));
};
const hex = (rgb) => `#${rgb.map((value) => value.toString(16).padStart(2, "0")).join("")}`;

const THEMES = [
	{ name: "dark", table: block(":root", TOKENS) },
	{ name: "light", table: block('[data-theme="light"]', TOKENS) },
];
const FG = [
	["fg-1", "--p-color-text"],
	["fg-2", "--p-color-text-2"],
	["fg-3", "--p-color-text-3"],
];
const SURFACES = [
	["canvas", "--p-color-canvas"],
	["panel", "--p-color-panel"],
	["raised", "--p-color-raised"],
];
const value = (theme, key) => theme.table.get(key);

const lines = THEMES.flatMap((theme) =>
	FG.flatMap(([label, key]) =>
		SURFACES.map(([surface, surfaceKey]) => {
			const fg = value(theme, key);
			const bg = value(theme, surfaceKey);
			const measured = ratio(fg, bg);
			return `${theme.name.padEnd(5)} ${label.padEnd(5)} on ${surface.padEnd(6)} ${fg} / ${bg} = ${measured}:1`;
		}),
	),
);
console.log(`\nramp contrast\n${lines.join("\n")}`);

test("every ramp value meets AA on canvas, panel and raised in both themes", () => {
	for (const line of lines) {
		const measured = Number(line.match(/= ([\d.]+):1/)?.[1]);
		expect(measured, line).toBeGreaterThanOrEqual(4.5);
	}
	for (const theme of THEMES) {
		for (const [, key] of FG) {
			for (const [, surfaceKey] of SURFACES) {
				expect(ratio(value(theme, key), value(theme, surfaceKey))).toBeGreaterThanOrEqual(4.5);
			}
		}
	}
});

test("the dark ramp is unchanged by the light pass", () => {
	const dark = THEMES[0].table;
	expect(dark.get("--p-color-text")).toBe("#e8edf5");
	expect(dark.get("--p-color-text-2")).toBe("#afbacb");
	expect(dark.get("--p-color-text-3")).toBe("#8592a3");
	for (const [, surfaceKey] of SURFACES) expect(dark.has(surfaceKey)).toBe(true);
});

test("fg-2 stays a clear step darker than fg-3 on every surface", () => {
	for (const theme of THEMES) {
		for (const [, surfaceKey] of SURFACES) {
			const bg = value(theme, surfaceKey);
			const step = ratio(value(theme, "--p-color-text-2"), bg) - ratio(value(theme, "--p-color-text-3"), bg);
			expect(step, `${theme.name} ${surfaceKey} step`).toBeGreaterThanOrEqual(1.5);
		}
	}
});

test("legacy light text aliases and syntax comments follow the ramp", () => {
	const extra = block('[data-theme="light"]', EXTRA);
	const light = THEMES[1].table;
	expect(extra.get("--p-base-text-muted")).toBe(light.get("--p-color-text-2"));
	expect(extra.get("--p-base-text-faint")).toBe(light.get("--p-color-text-3"));
	expect(light.get("--p-color-syntax-comment")).toBe(light.get("--p-color-text-3"));
});

test("every light soft tint keeps both muted steps at AA over every surface", () => {
	const light = THEMES[1].table;
	const names = ["indigo", "teal", "amber", "green", "violet"];
	for (const name of names) {
		const blockName = `html[data-theme="light"][data-accent="${name}"]`;
		const preset = block(blockName, EXTRA);
		const soft = preset.get("--p-color-accent-soft");
		for (const [, surfaceKey] of SURFACES) {
			const background = hex(over(soft, light.get(surfaceKey)));
			for (const [, key] of FG.slice(1)) {
				expect(ratio(light.get(key), background), `${name} ${surfaceKey} ${key}`).toBeGreaterThanOrEqual(4.5);
			}
		}
	}
});
