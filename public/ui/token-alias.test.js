// The legacy colour layer is delegation, not a second palette. These tests resolve the
// three sheets per theme and assert every legacy name paints the value of the design
// primary it duplicates, so one role can never carry two different colours again.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const SHEETS = [read("./tokens-extra.css"), read("./tokens.css"), read("../style.css")];

/** Pull one theme block's custom properties out of a sheet. */
function block(text, selector) {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const match = text.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
	expect(match, `${selector} missing`).not.toBeNull();
	return [...match[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [
		name,
		value.trim(),
	]);
}

const DARK = new Map();
for (const sheet of SHEETS) for (const [key, value] of block(sheet, ":root")) DARK.set(key, value);
// In the live cascade <html> matches both :root and [data-theme="light"]; the light
// block overrides what it re-declares and inherits the rest, so overlay it on dark.
const LIGHT = new Map(DARK);
for (const sheet of SHEETS) {
	for (const [key, value] of block(sheet, '[data-theme="light"]')) LIGHT.set(key, value);
}
const THEMES = [
	{ name: "dark", table: DARK },
	{ name: "light", table: LIGHT },
];

/** Follow var(--x) chains to the painted literal; a cycle or missing name is a failure. */
function resolve(theme, name, seen = new Set()) {
	expect(seen.has(name), `${theme.name} cycle at ${name}`).toBe(false);
	expect(theme.table.has(name), `${theme.name} has no ${name}`).toBe(true);
	const raw = theme.table.get(name).trim();
	const step = /^var\((--[\w-]+)\)$/.exec(raw);
	return step ? resolve(theme, step[1], new Set([...seen, name])) : raw;
}

// Every legacy name that exists only to duplicate a design primary.
const ALIASES = {
	"--p-base-canvas": "--p-bg-canvas",
	"--p-base-deep": "--p-bg-panel",
	"--p-base-layer": "--p-bg-raised",
	"--p-base-hover": "--p-bg-hover",
	"--p-base-active": "--p-bg-active",
	"--p-base-text": "--p-fg-1",
	"--p-base-text-muted": "--p-fg-2",
	"--p-base-text-faint": "--p-fg-3",
	"--p-base-text-placeholder": "--p-fg-placeholder",
	"--p-base-line": "--p-line",
	"--p-base-line-strong": "--p-line-strong",
	"--p-base-accent": "--p-accent",
	"--p-base-accent-text": "--p-accent-line",
	"--p-base-danger": "--p-danger-soft-text",
	"--p-base-user-fill": "--p-accent-soft",
	"--p-base-code-fill": "--p-code-fill",
};

// Names that must agree because they denote one role, including the style.css dialect.
const ROLES = {
	canvas: ["--p-bg-canvas", "--p-base-canvas", "--bg-base", "--canvas"],
	panel: ["--p-bg-panel", "--p-base-deep", "--bg-deep", "--surface"],
	raised: ["--p-bg-raised", "--p-base-layer", "--bg-layer"],
	"fg-1": ["--p-fg-1", "--p-base-text", "--text-base", "--text"],
	"fg-2": ["--p-fg-2", "--p-base-text-muted", "--text-muted", "--muted"],
	"fg-3": ["--p-fg-3", "--p-base-text-faint", "--text-faint", "--faint"],
	line: ["--p-line", "--p-base-line", "--line"],
	"line-strong": ["--p-line-strong", "--p-base-line-strong", "--line-strong"],
	accent: ["--p-accent", "--p-base-accent", "--accent"],
	"accent-text": ["--p-accent-line", "--p-base-accent-text", "--accent-text", "--link"],
	"user-fill": ["--p-accent-soft", "--p-base-user-fill", "--user-fill"],
	hover: ["--p-bg-hover", "--p-base-hover", "--bg-hover"],
	active: ["--p-bg-active", "--p-base-active", "--bg-active"],
	placeholder: ["--p-fg-placeholder", "--p-base-text-placeholder", "--text-placeholder"],
	"danger-soft-text": ["--p-danger-soft-text", "--p-base-danger", "--danger", "--error"],
	"code-fill": ["--p-code-fill", "--p-base-code-fill", "--code-fill"],
};

test("every legacy alias resolves to the design primary it duplicates", () => {
	for (const theme of THEMES) {
		for (const [alias, primary] of Object.entries(ALIASES)) {
			expect(resolve(theme, alias), `${theme.name} ${alias} vs ${primary}`).toBe(
				resolve(theme, primary),
			);
		}
	}
});

test("no two names for one role carry a different value", () => {
	for (const theme of THEMES) {
		for (const [role, names] of Object.entries(ROLES)) {
			const painted = names.map((name) => resolve(theme, name));
			const unique = [...new Set(painted)];
			expect(unique.length, `${theme.name} ${role}: ${painted.join(" / ")}`).toBe(1);
		}
	}
});

test("the line role paints the intended hairline once, in both themes", () => {
	const [dark, light] = THEMES;
	expect(resolve(dark, "--p-line")).toBe("#26303d");
	expect(resolve(light, "--p-line")).toBe("#c6cedb");
	for (const name of ["--p-line", "--p-base-line", "--line"]) {
		expect(resolve(dark, name), `dark ${name}`).toBe("#26303d");
		expect(resolve(light, name), `light ${name}`).toBe("#c6cedb");
	}
	// The old second hairline value must be gone from every line name.
	expect(resolve(dark, "--p-base-line")).not.toBe("#404040");
});

test("the alias layer carries no literal colour, every name delegates", () => {
	for (const theme of THEMES) {
		for (const name of theme.table.keys()) {
			if (!name.startsWith("--p-base-")) continue;
			expect(theme.table.get(name).startsWith("var("), `${theme.name} ${name} is a literal`).toBe(
				true,
			);
		}
	}
});

test("each promoted primary paints its documented value in both themes", () => {
	const [dark, light] = THEMES;
	const PAINT = {
		"--p-bg-hover": ["#303030", "#e1e6ef"],
		"--p-bg-active": ["#3a3a3a", "#d5dce8"],
		"--p-fg-placeholder": ["#a9a9a9", "#495463"],
		"--p-danger-soft-text": ["#fca5a5", "#b3261e"],
		"--p-code-fill": ["rgba(255, 255, 255, 0.08)", "rgba(16, 21, 33, .06)"],
	};
	for (const [name, [darkValue, lightValue]] of Object.entries(PAINT)) {
		expect(resolve(dark, name), `dark ${name}`).toBe(darkValue);
		expect(resolve(light, name), `light ${name}`).toBe(lightValue);
	}
});
