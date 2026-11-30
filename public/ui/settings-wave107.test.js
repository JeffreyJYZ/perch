// Wave 107 — one separator between a section head and the first group under it.
// A head draws its own hairline; the group after it must not repeat that edge.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const W107 = read("./settings-wave107.css");
const W103 = read("./settings-wave103.css");

function block(css, selector) {
	const at = css.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

test("the head owns the section separator", () => {
	const head = block(W103, "#settings .settings > :not(.settings-index) > .field-label,\n#settings .settings > :not(.settings-index) > .label,\n#settings .settings > :not(.settings-index) > h3.field-label");
	expect(head).toContain("border-bottom: var(--p-hairline) solid var(--p-line)");
});

test("the group after a head does not repeat that edge", () => {
	const rule =
		"#settings .settings > :not(.settings-index) > .field-label + :not(input):not(select):not(button):not(textarea),\n" +
		"#settings .settings > :not(.settings-index) > .label + :not(input):not(select):not(button):not(textarea),\n" +
		"#settings .settings > :not(.settings-index) > h3.field-label + :not(input):not(select):not(button):not(textarea)";
	expect(block(W107, rule)).toContain("border-top: 0");
	// A control's own box is not a separator, so a head followed by one keeps its look.
	for (const control of ["input", "select", "button", "textarea"]) {
		expect(W107).toContain(`:not(${control})`);
	}
});

test("the divider still exists for every later group", () => {
	const divider = block(W107, "#settings .settings > :not(.settings-index) > :not(:first-child)");
	expect(divider).toContain("border-top: var(--p-hairline) solid var(--p-line)");
	expect(divider).toContain("padding-top: var(--sw103-field-gap)");
});

test("the fix adds no colour and no literal measure", () => {
	const at = W107.indexOf("/* One hairline per section head");
	expect(at).toBeGreaterThanOrEqual(0);
	const added = W107.slice(at);
	expect(added).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(added).not.toMatch(/\d+px\b/);
});
