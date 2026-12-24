// The loopback toggle: a label tied to its checkbox, and a state line that is the
// checkbox's description rather than a bare word floating under the help text.
import { expect, test } from "bun:test";
import { serverField } from "./server-field.js";
import { make } from "./test-dom.js";

function rig() {
	const saved = globalThis.document;
	globalThis.document = { createElement: make };
	return () => {
		if (saved === undefined) delete globalThis.document;
		else globalThis.document = saved;
	};
}

test("the label is tied to the checkbox and the state line describes it", () => {
	const restore = rig();
	try {
		const field = serverField();
		const row = field.wrap.children.find((n) => n.className === "settings-server-row");
		const label = row.children.find((n) => n.tagName === "label");
		expect(label.getAttribute("for")).toBe(field.input.getAttribute("id"));
		expect(label.textContent).toBe("Accept local requests");

		const described = (
			field.input.getAttribute("aria-describedby") ?? ""
		).split(/\s+/);
		expect(described).toContain(field.state.id);
		expect(field.state.textContent.startsWith("Server: ")).toBe(true);
	} finally {
		restore();
	}
});

test("each mount gets unique ids so two panes never share a description", () => {
	const restore = rig();
	try {
		const first = serverField();
		const second = serverField();
		expect(first.state.id).not.toBe(second.state.id);
		expect(first.input.getAttribute("aria-describedby")).not.toBe(
			second.input.getAttribute("aria-describedby"),
		);
	} finally {
		restore();
	}
});
