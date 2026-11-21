import { expect, test } from "bun:test";
import { make } from "./test-dom.js";

globalThis.document = { createElement: make };
const { mountShell, TOOL_SHELL_CHOICES } = await import("./settings-shell.js");

function selectOf(field) {
	return field.element.children[2];
}

test("the Tool shell row offers sh, bash and zsh with an associated label and hint", () => {
	const field = mountShell();
	const [label, hint, select] = field.element.children;
	expect(label.textContent).toBe("Tool shell");
	expect(label.getAttribute("for")).toBe(select.getAttribute("id"));
	expect(select.getAttribute("aria-describedby")).toBe(hint.id);
	expect(TOOL_SHELL_CHOICES.map(([value]) => value)).toEqual(["sh", "bash", "zsh"]);
	expect(select.children.map((option) => option.value)).toEqual(["sh", "bash", "zsh"]);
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
