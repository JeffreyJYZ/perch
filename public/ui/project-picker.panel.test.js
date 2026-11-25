// Panel sizing: no trailing void, one token between hint and action.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const CSS = readFileSync(new URL("./project-picker.css", import.meta.url), "utf8");
const rule = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};

test("an empty project list contributes no height", () => {
	expect(rule(".project-list:empty")).toContain("display: none");
	expect(rule(".p-panel.project-panel .project-empty")).toContain("padding-block: 0");
});

test("one token gap before the action and one body inset below it", () => {
	expect(rule(".project-folder")).toContain("margin: var(--p-space-3) 0 0");
	expect(rule(".p-panel.project-panel .p-panel-body")).toContain("padding: var(--p-space-3) var(--p-space-4)");
	expect(rule(".project-folder")).toContain("inline-size: auto");
});
