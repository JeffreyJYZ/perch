// The Font help sentence sits after the control it describes, the same DOM order
// every other field in the pane uses. Sibling order, not CSS.
import { expect, test, afterEach, beforeEach } from "bun:test";
import { make } from "./test-dom.js";
import { mountSettingsType } from "./settings-type.js";

let previous;
beforeEach(() => {
	previous = globalThis.document;
	globalThis.document = { createElement: make };
});
afterEach(() => {
	globalThis.document = previous;
});

function fontSelect(section) {
	return section.element.children.find(
		(node) => node.getAttribute?.("aria-label") === "Font",
	);
}

test("the Font hint follows the control in document order", () => {
	const section = mountSettingsType();
	const kids = section.element.children;
	const select = fontSelect(section);
	const selectIndex = kids.indexOf(select);
	const hintIndex = kids.findIndex((node) => node.className === "field-hint");
	expect(selectIndex).toBeGreaterThanOrEqual(0);
	expect(hintIndex).toBe(selectIndex + 1);
	expect(kids[hintIndex].textContent).toBe(
		"System changes prose and controls; code stays mono.",
	);
	expect(kids[hintIndex].getAttribute?.("id")).toBe(`${select.getAttribute("id")}-hint`);
});

test("the Font select keeps its accessible name and description tie", () => {
	const select = fontSelect(mountSettingsType());
	expect(select.getAttribute("aria-label")).toBe("Font");
	expect(select.getAttribute("aria-describedby")).toBe(`${select.getAttribute("id")}-hint`);
});
