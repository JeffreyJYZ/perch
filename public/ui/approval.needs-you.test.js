// The approval card writes its state as a 10px label, not a colour cue.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";

const { mount } = await import("./approval.js");

let previous;
beforeEach(() => {
	previous = globalThis.document;
	globalThis.document = { createElement: make, addEventListener() {} };
});
afterEach(() => {
	globalThis.document = previous;
});

test("the approval card carries a written Needs you label", () => {
	const root = make("div");
	mount(root, { state: { approval: null }, subscribe() {}, command: async () => undefined });
	const head = find(root, "approval-needs-you");
	expect(head).not.toBeNull();
	expect(head.textContent).toBe("Needs you");
	expect(head.className.split(/\s+/)).toContain("label"); // the 10px style in panels.css
	expect(textOf(head)).toBe("Needs you");
});
