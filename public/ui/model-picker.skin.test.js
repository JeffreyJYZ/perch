// The model picker's frame contract: a panel that ends at its content, a text Retry,
// a segmented control with one resting segment, and the notice's symmetric inset.

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const CSS = readFileSync(new URL("./model-picker.css", import.meta.url), "utf8");
const SHELL = readFileSync(new URL("./overlay-palette.css", import.meta.url), "utf8");
const TOKENS = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

function block(css, selector) {
	const at = css.indexOf(selector);
	expect(at).toBeGreaterThanOrEqual(0);
	const open = css.indexOf("{", at);
	const close = css.indexOf("}", open);
	return css.slice(open + 1, close);
}

test("the panel and the notice declare no height, so an empty list leaves none", () => {
	for (const [css, selector] of [
		[SHELL, ".pick-dialog {"],
		[SHELL, ".pick-list {"],
		[CSS, ".pick-notice {"],
	]) {
		const body = block(css, selector);
		expect(body).not.toContain("min-height");
		expect(body).not.toMatch(/(^|\n)\s*height:/);
	}
});

test("Retry is a text action, never the danger colour", () => {
	const retry = block(CSS, ".pick-retry {");
	expect(retry).toContain("color: var(--p-fg-2)");
	expect(retry).not.toContain("--p-danger");
});

// Sheet-rule assertions only: the harness DOM has no computed style, so
// text-decoration-line and the hit-box floor are read from this rule, not
// from a rendered element. The rendered control is asserted in
// model-picker.test.js.
test("Retry carries no underline and a 28px floor in both axes, per the sheet rule", () => {
	const retry = block(CSS, ".pick-retry {");
	expect(retry).toContain("text-decoration: none");
	expect(retry).not.toMatch(/text-decoration(?:-line)?:[^;]*underline/);
	expect(retry).toContain("min-width: var(--p-row-sm)");
	expect(retry).toContain("min-height: var(--p-row-sm)");
	const floor = Number(/--p-row-sm:\s*(\d+)px/.exec(TOKENS)?.[1] ?? 0);
	expect(floor).toBeGreaterThanOrEqual(28);
});

test("the notice keeps the same inset above and below its content", () => {
	expect(block(CSS, ".pick-notice {")).toContain(
		"padding: var(--p-space-3) var(--p-space-3) var(--p-space-2)",
	);
});

test("the segment label and the control share one baseline and sit together", () => {
	const row = block(CSS, ".pick-variant {");
	expect(row).toContain("align-items: baseline");
	const caption = block(CSS, ".pick-variant-caption {");
	expect(caption).toContain("flex: none");
	expect(caption).not.toContain("flex: 1");
	expect(caption).not.toContain("margin-right: auto");
	const selected = block(CSS, '.pick-variant-btn[aria-pressed="true"] {');
	expect(selected).not.toContain("background: var(--p-bg-raised)");
	expect(selected).toContain("border: var(--p-hairline) solid var(--p-accent)");
	expect(selected).toContain("color: var(--p-fg-1)");
});
