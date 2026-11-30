// One chrome rulebook for every dialog: a sentence-case title, one 28px top-right
// Close, one head row height and one body inset. These are the rules, not per-dialog taste.

import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const CSS = read("./dialog-chrome.css");
const MODULES = {
	sessionSearch: read("./session-search.js"),
	quickOpen: read("./file-quick-open.js"),
	digest: read("./digest-dialog.js"),
	snippets: read("./snippets.js"),
	notes: read("./notes.js"),
	palette: read("./palette.js"),
	projectPicker: read("./project-picker.js"),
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

test("every sheet inherits the shared title tracking, none overrides it", () => {
	const title = block(CSS, ".p-dialog-title {");
	expect(title.match(/letter-spacing:\s*([^;]+);/)?.[1].trim()).toBe("0.1em");
	const dir = new URL("./", import.meta.url);
	for (const file of readdirSync(dir)) {
		if (!file.endsWith(".css") || file === "dialog-chrome.css") continue;
		expect(read(file)).not.toContain(".p-dialog-title");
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
	expect(head).toContain("height: var(--p-row-md)");
	expect(head).toContain("padding-inline: var(--p-space-4)");
	expect(head).not.toContain("padding-block");
});

test("one body inset and no dialog carries its own bottom padding", () => {
	const body = block(CSS, ".p-dialog-body {");
	expect(body).toContain("padding: var(--p-space-4)");
	expect(block(CSS, ".p-dialog-body > :last-child {")).toContain("margin-block-end: 0");
	for (const css of SHEETS) expect(css).toContain("padding: var(--p-space-3) 0 0");
});

test("no panel label is written with three ASCII dots", () => {
	for (const source of Object.values(MODULES)) {
		expect(source).not.toMatch(/["'][^"'\n]*\.\.\.["']/);
	}
});

test("every dialog starts its first content at the same offset", () => {
	// 12px dialog top + 32px head + 16px body top = the same 60px band in every panel.
	const head = block(CSS, ".p-dialog-head {");
	expect(head).toContain("height: var(--p-row-md)");
	expect(head).toContain("padding-inline: var(--p-space-4)");
	const palette = read("./palette.css");
	expect(block(palette, ".pick-dialog {")).toContain("padding: var(--p-space-3) 0 var(--p-space-4)");
	const picker = read("./overlay-palette.css");
	expect(block(picker, ".pick-dialog .pick-input {")).toContain("margin-top: var(--p-space-4)");
	const pick = read("./project-picker.css");
	expect(pick).toContain("padding-top: var(--p-space-3)");
	expect(block(pick, ".p-panel.project-panel .p-panel-body {")).toContain("padding: var(--p-space-4)");
	for (const css of SHEETS) expect(css).toContain("padding: var(--p-space-3) 0 0");
});

test("the palette carries the shared close, not just the shared head", () => {
	const palette = read("./palette.js");
	expect(palette).toContain('dialogHead(globalThis.document, "Commands"');
	expect(palette).toContain('aria-labelledby", "palette-title"');
});

test("the snippets shell adds no padding outside the shared head and body", () => {
	const home = read("./home-wave93.css");
	expect(block(home, "body dialog.snippets-dialog {")).not.toContain("padding");
	const shell = block(read("./snippets.css"), "dialog.snippets-dialog {");
	expect(shell).toContain("padding: var(--p-space-3) 0 0");
});

test("the notes close keeps the shared close font inside the menu row", () => {
	const shared = block(CSS, ".p-dialog-close {");
	const type = /font:\s*([^/\s]+)\/([^\s]+)\s/.exec(shared);
	expect(type).not.toBeNull();
	const notesClose = block(read("./notes.css"), ".notes-dialog .p-dialog-close {");
	expect(notesClose).toContain(`font-size: ${type[1]}`);
	expect(notesClose).toContain(`line-height: ${type[2]}`);
});

