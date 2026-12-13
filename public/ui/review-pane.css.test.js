// Both empty states are quiet hints: 13px muted, never red. A real refusal
// keeps its own danger colour. Page-only, no app.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const CSS = readFileSync(new URL("./review-pane.css", import.meta.url), "utf8");
const rule = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};

test("both empty-state copies are 13px muted, not red diagnostics", () => {
	const hint = rule(".rp-nosession, .rp-empty");
	expect(hint).toContain("calc(var(--p-type-sm-size) * var(--scale))");
	expect(hint).toContain("color: var(--text-muted)");
	expect(hint).not.toContain("var(--danger)");
	expect(hint).not.toContain("font: calc(11px"); // distinct from the loading/refusal rows
	expect(rule(".rp-loading,\n.rp-refusal")).not.toContain("rp-empty");
});

test("a real refusal still carries the danger colour", () => {
	expect(CSS).toContain(".rp-refusal { color: var(--danger); }");
});
