// Wave 93c, the token layer is additive and inert. These tests pin the approved values,
// the link order that makes them consumable, and one declaration per token name.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const TOKENS = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const HTML = readFileSync(new URL("../index.html", import.meta.url), "utf8");

const VALUES = {
	"--p-color-canvas": "#0b0f16",
	"--p-color-panel": "#121821",
	"--p-color-raised": "#18212d",
	"--p-color-hairline": "#26303d",
	"--p-color-hairline-strong": "#3a4655",
	"--p-color-text": "#e8edf5",
	"--p-color-text-2": "#afbacb",
	"--p-color-text-3": "#8592a3",
	"--p-color-accent": "#2f8f6b",
	"--p-color-accent-soft": "rgba(47,143,107,.13)",
	"--p-color-on-accent": "#04120c",
	"--p-color-success": "#6fd39b",
	"--p-color-success-soft": "rgba(111,211,155,.10)",
	"--p-color-warning": "#e6b45c",
	"--p-color-warning-soft": "rgba(230,180,92,.10)",
	"--p-color-danger": "#f0736a",
	"--p-color-danger-soft": "rgba(240,115,106,.10)",
	"--p-color-syntax-keyword": "#e5a96b",
	"--p-color-syntax-function": "#79b8ff",
	"--p-color-syntax-type": "#67c7c1",
	"--p-color-syntax-string": "#9ece82",
	"--p-color-syntax-number": "#e8c27a",
	"--p-color-syntax-comment": "#6e7b8b",
	"--p-color-syntax-punctuation": "#c2cad6",
	"--p-bg-canvas": "var(--p-color-canvas)",
	"--p-fg-1": "var(--p-color-text)",
	"--p-line": "var(--p-color-hairline)",
	"--p-accent": "var(--p-color-accent)",
	"--p-font-mono": "ui-monospace, SFMono-Regular, Menlo, monospace",
	"--p-font-sans": 'ui-sans-serif, -apple-system, system-ui, "Segoe UI", sans-serif',
	"--p-type-micro-size": "11px",
	"--p-type-micro-line": "16px",
	"--p-type-xs-size": "12px",
	"--p-type-xs-line": "16px",
	"--p-type-sm-size": "13px",
	"--p-type-sm-line": "20px",
	"--p-type-md-size": "14px",
	"--p-type-md-line": "20px",
	"--p-type-lg-size": "16px",
	"--p-type-lg-line": "24px",
	"--p-type-prose-size": "13px",
	"--p-type-prose-line": "20px",
	"--p-type-prose-family": "var(--p-font-sans)",
	"--p-type-code-size": "12px",
	"--p-type-code-line": "20px",
	"--p-type-code-family": "var(--p-font-mono)",
	"--p-space-1": "4px",
	"--p-space-2": "8px",
	"--p-space-3": "12px",
	"--p-space-4": "16px",
	"--p-space-5": "20px",
	"--p-space-6": "24px",
	"--p-space-8": "32px",
	"--p-row-sm": "28px",
	"--p-row-md": "32px",
	"--p-radius": "4px",
	"--p-hairline": "1px",
	"--p-motion-fast": "120ms",
	"--p-motion-slow": "180ms",
	"--p-scrim": "rgb(0 0 0 / 70%)",
};

const stylesheetHrefs = [...HTML.matchAll(/<link\b[^>]*>/g)]
	.map((match) => match[0])
	.filter((tag) => /rel="stylesheet"/.test(tag))
	.map((tag) => tag.match(/href="([^"]+)"/)?.[1] ?? "");

// One declaration per name within a theme block; the light block intentionally
// re-declares raw colours so no dark value leaks into the semantic aliases.
const namesIn = (body) => [...body.matchAll(/(--p-[a-z0-9-]+)\s*:/g)].map((m) => m[1]);
const rootBody = TOKENS.match(/:root\s*\{([^}]*)\}/)?.[1] ?? "";
const lightBody = TOKENS.match(/\[data-theme="light"\]\s*\{([^}]*)\}/)?.[1] ?? "";
const declarations = namesIn(rootBody);
const duplicates = [...new Set(declarations.filter((name, i) => declarations.indexOf(name) !== i))];
const lightNames = namesIn(lightBody);
const lightDuplicates = [...new Set(lightNames.filter((name, i) => lightNames.indexOf(name) !== i))];

test("every approved token value is present and exact", () => {
	for (const [name, value] of Object.entries(VALUES)) {
		expect(TOKENS, `${name} must be ${value}`).toContain(`${name}: ${value};`);
	}
});

test("the HTML entry links tokens.css before every other stylesheet", () => {
	expect(stylesheetHrefs[0]).toBe("/ui/tokens.css");
	expect(stylesheetHrefs.filter((href) => href === "/ui/tokens.css")).toHaveLength(1);
	expect(stylesheetHrefs.every((href) => href.endsWith(".css"))).toBe(true);
});

test("no token is declared twice within a theme, and light overrides only existing raw colours", () => {
	expect(declarations.length).toBe(Object.keys(VALUES).length + 25);
	expect(duplicates, `duplicated: ${duplicates.join(", ")}`).toEqual([]);
	expect(lightDuplicates, `duplicated: ${lightDuplicates.join(", ")}`).toEqual([]);
	expect(lightNames.length).toBeGreaterThan(20);
	for (const name of lightNames) {
		// --p-scrim is the one non-colour override: its alpha is theme-paired (70% dark, 40% light).
		expect(name.startsWith("--p-color-") || name === "--p-scrim").toBe(true);
		expect(declarations).toContain(name);
	}
});
