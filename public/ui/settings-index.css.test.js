// Source-shaped assertions for the index: the spy's edge token and the rail CSS that
// must fit every label without truncation and stay square.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { TITLES } from "./settings-index.harness.js";

const CSS = new URL("./settings-index.css", import.meta.url);
const TOKENS = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

test("the spy's edge is the sticky band's own height token", () => {
	const tokens = readFileSync(new URL("./chrome-tokens.css", import.meta.url), "utf8");
	const head = Number(tokens.match(/--p-head-height:\s*(\d+)px/)?.[1]);
	const js = readFileSync(new URL("./settings-index.js", import.meta.url), "utf8");
	const edge = Number(js.match(/const EDGE = (\d+)/)?.[1]);
	expect(head).toBeGreaterThan(0);
	expect(edge).toBe(head);
});

test("CSS fits every nav label in the rail without truncation", () => {
	const css = readFileSync(CSS, "utf8");
	const width = Number(css.match(/--index-width:\s*(\d+)px/)?.[1]);
	expect(width).toBeGreaterThan(0);
	expect(css).toContain("grid-template-columns: var(--index-width) minmax(0, 1fr)");
	const link = css.slice(css.indexOf(".settings-index-link {"), css.indexOf("@media (max-width: 719px)"));
	expect(link).not.toContain("text-overflow: ellipsis");
	expect(link).not.toContain("white-space: nowrap");
	const token = css.match(/\.settings-index-link\s*\{[^}]*font-size:\s*calc\(var\((--p-type-[a-z]+-size)\)/)?.[1];
	expect(token).toBeDefined();
	const size = Number(new RegExp(`${token}:\\s*([\\d.]+)px`).exec(TOKENS)?.[1]);
	const tracking = Number(css.match(/\.settings-index-link\s*\{[^}]*letter-spacing:\s*0\.(\d+)em/)?.[1]) / 100;
	const paddingAndBorder = 8 + 8 + 2;
	const longest = Math.max(...TITLES.map((title) => title.length));
	const needed = Math.ceil(longest * (size * 0.7 + size * tracking) + paddingAndBorder);
	expect(width, `rail ${width}px must fit the longest label (${needed}px)`).toBeGreaterThanOrEqual(needed);
	expect(css).toContain("@media (max-width: 719px)");
	expect(css).toContain(".settings-index.is-overflowing");
	expect(css).toContain('[aria-current="true"]');
	expect(css).toContain("border-inline-start: 2px solid var(--accent)");
});

test("nav rows stay square, so no rounded corner paints into the gutter", () => {
	const css = readFileSync(CSS, "utf8");
	const link = css.slice(css.indexOf(".settings-index-link {"), css.indexOf("@media (max-width: 719px)"));
	expect(link).toContain("border-radius: 0");
});
