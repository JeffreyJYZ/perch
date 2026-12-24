// The shell stylesheet split keeps tokens/base in style.css and the app grid/header in
// style-layout.css. Both files are linked in order, and no selector lives in both.

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const css = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const base = () => css("style.css");
const layout = () => css("style-layout.css");

const selectors = (source) =>
	source
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.split("}")
		.map((part) => part.slice(0, part.indexOf("{")).trim().replace(/\s+/g, " "))
		.filter((part) => part.length > 0 && !part.includes("@media"));

test("index.html links both stylesheets, base before layout", () => {
	const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
	const baseAt = html.indexOf('href="/style.css"');
	const layoutAt = html.indexOf('href="/style-layout.css"');
	expect(baseAt).toBeGreaterThan(-1);
	expect(layoutAt).toBeGreaterThan(baseAt);
});

test("base file still owns tokens and base elements", () => {
	for (const rule of [":root", '[data-theme="light"]', "body", "button", "a", ".sr-only", ".eyebrow", '[data-motion="reduce"] *, [data-motion="reduce"] *::before, [data-motion="reduce"] *::after']) {
		expect(selectors(base())).toContain(rule);
	}
	expect(base()).toMatch(/--ui:\s*var\(--mono\)/);
	expect(base()).toMatch(/--sans:\s*system-ui,/);
	expect(base()).toMatch(/\[data-font="system"\]\s*\{\s*--ui:\s*var\(--sans\);\s*\}/);
});

test("layout file owns every moved shell selector", () => {
	for (const rule of [".app", ".main", ".main-head", ".head-text", ".main-head h1", ".main-head p", ".turn", '.turn[data-running="true"]', ".banner", ".banner:empty"]) {
		expect(selectors(layout())).toContain(rule);
	}
	expect(layout()).toMatch(/grid-template-columns:\s*220px minmax\(0, 1fr\)/);
	expect(layout()).toMatch(/max-width:\s*980px/);
	expect(layout()).toMatch(/max-width:\s*780px/);
});

test("no selector is declared in both files", () => {
	const overlap = selectors(base()).filter((rule) => selectors(layout()).includes(rule));
	expect(overlap).toEqual([]);
});

test("both files stay under the 200-line cap", () => {
	expect(base().split("\n").length - 1).toBeLessThan(200);
	expect(layout().split("\n").length - 1).toBeLessThan(200);
});
