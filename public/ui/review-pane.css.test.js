// The no-session hint is a quiet empty state: larger than the diff rows, muted,
// never red. A real refusal keeps its own danger colour. Page-only, no app.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const CSS = readFileSync(new URL("./review-pane.css", import.meta.url), "utf8");
const rule = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};

test("the no-session copy is 13px and muted, not a red diagnostic", () => {
	const hint = rule(".rp-nosession");
	expect(hint).toContain("13px");
	expect(hint).toContain("calc(13px * var(--scale))");
	expect(hint).toContain("color: var(--text-muted)");
	expect(hint).not.toContain("var(--danger)");
	expect(hint).not.toContain("font: calc(11px"); // distinct from .rp-empty/.rp-refusal
});

test("a real refusal still carries the danger colour", () => {
	expect(CSS).toContain(".rp-refusal { color: var(--danger); }");
});
