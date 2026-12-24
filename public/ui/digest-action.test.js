// The "Show N earlier days" control reads and behaves like a secondary action.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const CSS = readFileSync(new URL("./digest-dialog.css", import.meta.url), "utf8");
const JS = readFileSync(new URL("./digest-dialog.js", import.meta.url), "utf8");
const rule = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};

test("digest-more is an fg-2 action with a 28px target", () => {
	const action = rule(".digest-more");
	expect(action).toContain("color: var(--p-fg-2)");
	expect(action).toContain("min-block-size: var(--p-row-sm)");
	expect(action).toContain("min-inline-size: var(--p-row-sm)");
	expect(action).toContain("cursor: pointer");
});

test("hover underlines and keyboard focus shows a ring", () => {
	expect(CSS).toMatch(/\.digest-more:hover\s*\{[^}]*text-decoration: underline/);
	expect(CSS).toMatch(/\.digest-more:focus-visible\s*\{[^}]*outline: thick solid var\(--p-accent\)/);
});

test("the control is a real button with the promised copy", () => {
	expect(JS).toContain('part(doc, "button", "digest-more")');
	expect(JS).toContain('moreDays.type = "button"');
	expect(JS).toContain("Show ${hidden} earlier");
});
