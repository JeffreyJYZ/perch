// The approval card writes its state as a 10px label, not a colour cue.
import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";

globalThis.document = { createElement: make, addEventListener() {} };
const { mount } = await import("./approval.js");

test("the approval card carries a written NEEDS YOU label", () => {
	const root = make("div");
	mount(root, { state: { approval: null }, subscribe() {}, command: async () => undefined });
	const head = find(root, "approval-needs-you");
	expect(head).not.toBeNull();
	expect(head.textContent).toBe("NEEDS YOU");
	expect(head.className.split(/\s+/)).toContain("label"); // the 10px style in panels.css
	expect(textOf(head)).toBe("NEEDS YOU");
});
