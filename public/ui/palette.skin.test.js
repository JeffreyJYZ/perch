// The composition the palette frames pin: a flat selected row (raised fill + bar, no
// box), a plain group head, a quiet filter underline, and one surface step for the panel.

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const CSS = readFileSync(new URL("./overlay-palette.css", import.meta.url), "utf8");

/** The declarations between the first `{` after `selector` and its closing `}`. */
function block(selector) {
	const at = CSS.indexOf(selector);
	expect(at).toBeGreaterThanOrEqual(0);
	const open = CSS.indexOf("{", at);
	const close = CSS.indexOf("}", open);
	return CSS.slice(open + 1, close);
}

test("the selected row is the raised step plus the accent bar, with no box", () => {
	const selected = block('.pick-row[aria-selected="true"] {');
	expect(selected).toContain("background: var(--p-bg-raised)");
	expect(selected).not.toContain("outline");
	expect(selected).not.toContain("border");
	expect(selected).not.toContain("accent-soft");
	const bar = block(".pick-accent-bar::before {");
	expect(bar).toContain("inset-block: 0");
	expect(bar).toContain("inline-size: calc(var(--p-hairline) * 2)");
	expect(bar).toContain("background: var(--p-accent)");
	expect(bar).not.toContain("border-radius");
});

test("hover is the raised fill and nothing else", () => {
	expect(block(".pick-row:hover {").trim()).toBe("background: var(--p-bg-raised);");
});

test("a group head is a plain micro label with no fill and no rule", () => {
	const head = block(".pick-section,");
	expect(head).toContain("background: var(--p-none)");
	expect(head).toContain("margin: var(--p-space-3) 0 0");
	expect(head).not.toContain("border");
	expect(head).toContain("var(--p-type-micro-size)");
	expect(CSS).not.toContain(":first-child.pick-section");
});

test("the filter underline rests at reduced accent and goes full only on focus", () => {
	const input = block(".pick-input {");
	expect(input).toContain("color-mix(in srgb, var(--p-accent) 45%, var(--p-none))");
	expect(input).not.toContain("solid var(--p-line)");
	expect(block(".pick-input:focus,")).toContain("border-bottom-color: var(--p-accent)");
});

test("the list keeps one row of scroll padding and fades an overflowing edge", () => {
	const list = block(".pick-list {");
	expect(list).toContain("padding-block: 0 var(--p-space-1)");
	expect(list).toContain("scroll-padding-block: calc(var(--p-space-6) * 2)");
	const fade = block(".pick-list.pick-scrolls {");
	expect(fade).toContain("mask-image: linear-gradient");
	expect(fade).toContain("calc(100% - var(--p-space-6))");
	expect(fade).toContain("color-mix(in srgb, var(--p-fg-1) 40%, var(--p-none))");
});

test("the bounded list ends one body inset above the panel edge", () => {
	const palette = readFileSync(new URL("./palette.css", import.meta.url), "utf8");
	const dialog = palette.slice(palette.indexOf(".pick-dialog {"));
	const bottom = /padding:\s*var\(--p-space-3\)\s+0\s+([^;]+);/.exec(dialog)?.[1].trim();
	expect(bottom).toBe("var(--p-space-4)");
	expect(palette).toContain(".pick-list { overflow-y: auto; }");
	expect(block(".pick-list {")).toContain("max-height: min(560px, 64vh)");
	const chrome = readFileSync(new URL("./dialog-chrome.css", import.meta.url), "utf8");
	expect(chrome).toContain("padding: var(--p-space-4);");
});

test("the panel is one surface step plus the hairline, never a shadow", () => {
	const panel = block(".pick-dialog {");
	expect(panel).toContain("background: var(--p-bg-panel)");
	expect(panel).toContain("border: var(--p-hairline) solid var(--p-line)");
	expect(panel).not.toContain("box-shadow");
});
