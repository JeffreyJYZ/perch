// The dock keeps its written label and settled-state cue visible at app scale.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const CSS = readFileSync(new URL("./question-dock.css", import.meta.url), "utf8");
const rule = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};

test("the dock is a hidden-by-default column that fits the composer scale", () => {
	const dock = rule(".question-dock");
	expect(dock).toContain("flex-direction: column");
	expect(rule(".question-dock[hidden]")).toContain("display: none");
});

test("chosen options show a non-colour disabled state", () => {
	expect(CSS).toContain(".question-dock-option:disabled,");
	expect(CSS).toContain(".question-dock-input:disabled,");
	expect(CSS).toContain(".question-dock-send:disabled {");
	expect(CSS).toContain("opacity: 0.5");
});
