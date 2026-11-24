// Wave 101 — five presets in both themes, every recorded ratio re-measured from the tokens.
// Decoration is demoted in the token layer; selection, focus and primary action keep the hue.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const EXTRA = readFileSync(new URL("./tokens-extra.css", import.meta.url), "utf8");
const TOKENS = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

function block(selector, text = EXTRA) {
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
const canvas = { dark: "#0b0f16", light: "#ffffff" };
const themeSelector = (theme) => (theme === "light" ? 'html[data-theme="light"]' : "html");

/** accent, on-accent, and the ratios recorded in the token comments. */
const PRESETS = {
	indigo: {
		dark: ["#8595ff", "#07101c", 7.07, 7.04],
		light: ["#3d4fc2", "#ffffff", 6.78, 6.78],
	},
	teal: {
		dark: ["#3fb5a8", "#04120f", 7.66, 7.63],
		light: ["#0a736c", "#ffffff", 5.7, 5.7],
	},
	amber: {
		dark: ["#d2a04a", "#140d02", 8.1, 8.15],
		light: ["#835500", "#ffffff", 6.43, 6.43],
	},
	green: {
		dark: ["#2f8f6b", "#04120c", 4.81, 4.8],
		light: ["#0f7a58", "#ffffff", 5.32, 5.32],
	},
	violet: {
		dark: ["#ac82ee", "#0d0717", 6.56, 6.78],
		light: ["#6b3fb5", "#ffffff", 6.99, 6.99],
	},
};
const NAMES = Object.keys(PRESETS);
const base = block(":root");
const lightBase = block('[data-theme="light"]');
const tokenBase = block(":root", TOKENS);
const tokenLight = block('[data-theme="light"]', TOKENS);

const presetBlock = (theme, name) =>
	block(`${themeSelector(theme)}[data-accent="${name}"]`);
const REQUIRED = ["--p-color-accent", "--p-color-accent-soft", "--p-color-on-accent", "--p-accent-line"];

test("all five presets define all four accent tokens in both themes", () => {
	for (const name of NAMES) {
		for (const theme of ["dark", "light"]) {
			const table = presetBlock(theme, name);
			for (const token of REQUIRED) expect(table.get(token), `${theme} ${name} ${token}`).toBeTruthy();
			expect(table.get("--p-accent-tint"), `${theme} ${name} tint`).toBeTruthy();
		}
	}
});

test("every recorded contrast pair meets AA in both themes", () => {
	const rows = [];
	for (const name of NAMES) {
		for (const theme of ["dark", "light"]) {
			const [accent, onAccent, expectedCanvas, expectedOn] = PRESETS[name][theme];
			const table = presetBlock(theme, name);
			expect(table.get("--p-color-accent")).toBe(accent);
			expect(table.get("--p-color-on-accent")).toBe(onAccent);
			const onCanvas = ratio(accent, canvas[theme]);
			const onAccentRatio = ratio(onAccent, accent);
			expect(onCanvas, `${theme} ${name} accent on canvas`).toBe(expectedCanvas);
			expect(onAccentRatio, `${theme} ${name} on-accent on accent`).toBe(expectedOn);
			expect(onCanvas).toBeGreaterThanOrEqual(4.5);
			expect(onAccentRatio).toBeGreaterThanOrEqual(4.5);
			rows.push(`${theme.padEnd(5)} ${name.padEnd(6)} ${accent} canvas ${onCanvas} on ${onAccentRatio}`);
		}
	}
	console.log(`\naccent contrast\n${rows.join("\n")}`);
});

test("the unpainted default is green in both themes", () => {
	expect(tokenBase.get("--p-color-accent")).toBe(PRESETS.green.dark[0]);
	expect(tokenLight.get("--p-color-accent")).toBe(PRESETS.green.light[0]);
	expect(tokenBase.get("--p-color-on-accent")).toBe(PRESETS.green.dark[1]);
	expect(tokenLight.get("--p-color-on-accent")).toBe(PRESETS.green.light[1]);
	expect(base.get("--p-accent-line")).toBe(presetBlock("dark", "green").get("--p-accent-line"));
	expect(lightBase.get("--p-accent-line")).toBe(presetBlock("light", "green").get("--p-accent-line"));
});

test("each swatch token shows that preset's own hue in its theme", () => {
	for (const name of NAMES) {
		const key = `--p-swatch-${name}`;
		expect(base.get(key)).toBe(PRESETS[name].dark[0]);
		expect(lightBase.get(key)).toBe(PRESETS[name].light[0]);
	}
});

test("selection stays accent-tinted; decoration is demoted to neutral tokens", () => {
	for (const name of NAMES) {
		for (const theme of ["dark", "light"]) {
			const table = presetBlock(theme, name);
			const rgb = PRESETS[name][theme][0]
				.slice(1)
				.match(/../g)
				.map((part) => Number.parseInt(part, 16))
				.join(", ");
			expect(table.get("--p-accent-tint")).toContain(rgb);
		}
	}
	for (const table of [base, lightBase]) {
		expect(table.get("--p-accent-alt")).toBe("var(--p-line-strong)");
		expect(table.get("--p-dialog-on-accent")).toBe("var(--p-dialog-fg-strong)");
		expect(table.get("--p-dialog-accent-text")).toBe("var(--p-dialog-fg)");
		expect(table.get("--p-base-accent")).toBe("var(--p-color-accent)");
	}
});

test("focus, selection and primary action still consume the accent token", () => {
	const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
	for (const file of ["./chrome.css", "./chrome-composer.css", "./overlay-palette.css"]) {
		expect(read(file), `${file} lost its accent use`).toContain("var(--p-accent)");
	}
});
