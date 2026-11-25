// Both themes read the same settings rule: selected nav is fg-1 plus an accent
// bar, and cards are hairline panels with no dead paint step.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const WAVE103 = read("./settings-wave103.css");
const INDEX = read("./settings-index.css");
const JS = read("./settings-index.js");

function block(css, selector) {
	const at = css.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

test("selected nav rule is theme-neutral: fg-1 text plus an accent bar", () => {
	const rule = block(WAVE103, '#settings .settings .settings-index-link[aria-current="true"]');
	expect(rule).toContain("color: var(--p-fg-1)");
	expect(rule).toContain("border-inline-start: calc(var(--p-hairline) * 2) solid var(--p-accent)");
	expect(rule).not.toContain("background");
	expect(rule).not.toContain("data-theme");

	const legacy = block(INDEX, '.settings-index-link[aria-current="true"]');
	expect(legacy).toContain("border-inline-start: 2px solid var(--accent)");
	expect(legacy).not.toContain("data-theme");
});

test("first section is marked current at mount, not only inside a frame", () => {
	expect(JS).toContain("mark(0);");
});

test("card decision is a hairline panel with no fill in either theme", () => {
	const section = block(WAVE103, "#settings .settings > :not(.settings-index):not(.control-note):not(button)");
	expect(section).toContain("border: var(--p-hairline) solid var(--p-line)");
	expect(section).not.toContain("background");
	const field = block(WAVE103, "#settings .settings .field");
	expect(field).not.toContain("background");
});
