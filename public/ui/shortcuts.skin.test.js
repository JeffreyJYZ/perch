// The cheat sheet's frame contract: readable labels, a faint unbound state, and the
// same overflow treatment as the palette.

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const CSS = readFileSync(new URL("./shortcuts-dialog.css", import.meta.url), "utf8");

function block(selector) {
	const at = CSS.indexOf(selector);
	expect(at).toBeGreaterThanOrEqual(0);
	const open = CSS.indexOf("{", at);
	const close = CSS.indexOf("}", open);
	return CSS.slice(open + 1, close);
}

test("row labels are the body step while the group head stays faint", () => {
	expect(block(".shortcuts-action {")).toContain("color: var(--p-fg-2)");
	const head = block(".shortcuts-group-title {");
	expect(head).toContain("var(--p-dialog-faint)");
	expect(head).not.toContain("--p-fg-2");
});

test("an unbound row is a deliberate state, not another value", () => {
	const unbound = block(".shortcuts-chord.is-unbound {");
	expect(unbound).toContain("font-style: italic");
	expect(unbound).toContain("color: var(--p-fg-3)");
});

test("the sheet declares no height and fades only while it overflows", () => {
	const body = block(".shortcuts-dialog-body {");
	expect(body).not.toContain("min-height");
	expect(body).toContain("scroll-padding-block: calc(var(--p-space-6) * 2)");
	const fade = block(".shortcuts-dialog-body.shortcuts-scrolls {");
	expect(fade).toContain("mask-image: linear-gradient");
	expect(fade).toContain("calc(100% - var(--p-space-6))");
	expect(fade).toContain("color-mix(in srgb, var(--p-fg-1) 40%, var(--p-none))");
});

test("the list ends one body inset above the modal's bottom inset", () => {
	const dialog = block(".shortcuts-dialog {");
	const body = block(".shortcuts-dialog-body {");
	const padding = dialog.match(/padding:\s*([^;]+);/)?.[1].trim().split(/\s+/);
	expect(padding).toBeDefined();
	const modalBottom = padding.at(-1);
	expect(body).toContain(`padding-bottom: ${modalBottom}`);
});
