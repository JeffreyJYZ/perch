// Layout contract for the browser pane: it shrinks inside the main column so the composer
// stays visible at 900x640, and the surface keeps a usable floor for setBounds.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const CSS = readFileSync(new URL("./browser-pane.css", import.meta.url), "utf8");
const rule = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};

test("the pane is a shrinking flex child of the main column", () => {
	const pane = rule(".browser-pane");
	expect(pane).toContain("display: flex");
	expect(pane).toContain("flex-direction: column");
	expect(pane).toContain("flex: 1 1 auto");
	expect(pane).toContain("margin: 0");
	expect(pane).toContain("min-block-size: 0"); // logical min-height in this horizontal layout
});

test("the surface grows into leftover space with a 120px floor", () => {
	const surface = rule(".browser-surface");
	expect(surface).toContain("flex: 1 1 auto");
	expect(surface).toContain("min-block-size: 120px");
	expect(surface).not.toContain("block-size: min("); // no fixed height to push the composer out
});
