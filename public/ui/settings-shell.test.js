import { afterEach, beforeEach, expect, test } from "bun:test";
import { make } from "./test-dom.js";

const { mountShell, TOOL_SHELL_CHOICES } = await import("./settings-shell.js");

let previous;
beforeEach(() => {
	previous = globalThis.document;
	globalThis.document = { createElement: make };
});
afterEach(() => {
	globalThis.document = previous;
});

function selectOf(field) {
	return field.element.children[1];
}

test("the Tool shell row offers sh, bash and zsh with an associated label and hint", () => {
	const field = mountShell();
	const [label, select, hint] = field.element.children;
	expect(label.textContent).toBe("Tool shell");
	expect(label.getAttribute("for")).toBe(select.getAttribute("id"));
	expect(select.getAttribute("aria-describedby")).toBe(hint.id);
	expect(TOOL_SHELL_CHOICES.map(([value]) => value)).toEqual(["sh", "bash", "zsh"]);
	expect(select.children.map((option) => option.value)).toEqual(["sh", "bash", "zsh"]);
});

test("the Tool shell hint follows the control in document order", () => {
	const field = mountShell();
	const kids = field.element.children;
	const select = kids.indexOf(selectOf(field));
	const hint = kids.findIndex((node) => node.className === "field-hint");
	expect(hint).toBeGreaterThan(select);
	expect(hint).toBe(select + 1);
	expect(kids[hint].textContent).toBe("Shell for the agent's bash tool. Applies to the next tool call.");
});

test("the Tool shell select takes its accessible name from the visible label", () => {
	const field = mountShell();
	const select = selectOf(field);
	const label = field.element.children.find(
		(node) => node.tagName === "label" && node.getAttribute("for") === select.getAttribute("id"),
	);
	expect(label.textContent.trim()).toBe("Tool shell");
});

test("an absent key renders sh, and bash and zsh render their own choice", () => {
	const field = mountShell();
	field.render({});
	expect(field.read()).toBe("sh");
	field.render({ toolShell: "bash" });
	expect(selectOf(field).value).toBe("bash");
	expect(field.read()).toBe("bash");
	field.render({ toolShell: "zsh" });
	expect(selectOf(field).value).toBe("zsh");
	expect(field.read()).toBe("zsh");
});

test("an unknown saved value renders sh", () => {
	const field = mountShell();
	field.render({ toolShell: "fish" });
	expect(selectOf(field).value).toBe("sh");
	expect(field.read()).toBe("sh");
});
