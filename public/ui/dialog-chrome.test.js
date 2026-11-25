// One chrome rulebook for every dialog: a sentence-case title, one 28px top-right
// Close, one head row height and one body inset. These are the rules, not per-dialog taste.

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const CSS = read("./dialog-chrome.css");
const MODULES = {
	sessionSearch: read("./session-search.js"),
	quickOpen: read("./file-quick-open.js"),
	digest: read("./digest-dialog.js"),
	snippets: read("./snippets.js"),
	notes: read("./notes.js"),
};
const SHEETS = [
	read("./session-search.css"),
	read("./file-quick-open.css"),
	read("./digest-dialog.css"),
	read("./snippets.css"),
	read("./notes.css"),
];

function block(css, selector) {
	const at = css.indexOf(selector);
	expect(at).toBeGreaterThanOrEqual(0);
	const open = css.indexOf("{", at);
	const close = css.indexOf("}", open);
	return css.slice(open + 1, close);
}

test("a dialog title is the settings-header sentence, never shouted", () => {
	const title = block(CSS, ".p-dialog-title {");
	expect(title).toContain("var(--p-type-sm-size)");
	expect(title).toContain("text-transform: none");
	expect(title).not.toContain("text-transform: uppercase");
	expect(title).not.toContain("font-weight");
	for (const css of SHEETS) {
		expect(css).not.toMatch(/\.eyebrow[^{]*\{[^}]*text-transform:\s*uppercase/);
	}
});

test("every dialog builds the shared head and names itself in a sentence", () => {
	for (const source of Object.values(MODULES)) expect(source).toContain("dialogHead(");
	for (const source of Object.values(MODULES)) expect(source).not.toContain('"Close"');
	const titles = Object.values(MODULES).map((source) => {
		const match = /dialogHead\([^,]+,\s*"([^"]+)"/.exec(source);
		return match?.[1] ?? "";
	});
	for (const title of titles) {
		expect(title.length).toBeGreaterThan(0);
		expect(title).not.toMatch(/\b[A-Z]{2,}\b/);
		expect(title[0]).toBe(title[0].toUpperCase());
	}
});

test("one 28px Close at the top right and one head row height", () => {
	const close = block(CSS, ".p-dialog-close {");
	expect(close).toContain("inline-size: var(--p-row-sm)");
	expect(close).toContain("block-size: var(--p-row-sm)");
	expect(close).toContain("min-height: var(--p-row-sm)");
	expect(block(CSS, ".p-dialog-close:focus {")).toContain("outline: none");
	expect(block(CSS, ".p-dialog-close:focus-visible {")).toContain("outline: var(--p-hairline) solid var(--p-accent)");
	const head = block(CSS, ".p-dialog-head {");
	expect(head).toContain("justify-content: space-between");
	expect(head).toContain("min-height: var(--p-row-md)");
});

test("one body inset and no dialog carries its own bottom padding", () => {
	const body = block(CSS, ".p-dialog-body {");
	expect(body).toContain("padding-block: var(--p-space-4)");
	expect(block(CSS, ".p-dialog-body > :last-child {")).toContain("margin-block-end: 0");
	for (const css of SHEETS) expect(css).toContain("padding: var(--p-space-3) var(--p-space-4) 0");
});

test("no panel label is written with three ASCII dots", () => {
	for (const source of Object.values(MODULES)) {
		expect(source).not.toMatch(/["'][^"'\n]*\.\.\.["']/);
	}
});
