// The hover box came from the global button fill, not from a rail ancestor.
// These rules keep the tab's own surface transparent in every state.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const CHROME = read("./chrome.css");
const STYLE = read("../style.css");
const PAGE = read("../index.html");

function rule(text, selector) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
	const hit = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map((m) => ({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2].trim() }))
		.find((item) => item.selector === selector);
	expect(hit, `missing rule ${selector}`).toBeDefined();
	return hit.body;
}

test("a rail tab never takes the global button hover or press fill", () => {
	expect(rule(STYLE, "button:hover:not(:disabled)")).toContain("background: var(--bg-hover)");
	expect(rule(STYLE, "button:active:not(:disabled)")).toContain("background: var(--bg-active)");
	const rail = rule(CHROME, ".app .rail-tab:hover, .app .rail-tab:active");
	expect(rail).toContain("background: var(--p-none)");
	expect(rail).not.toContain("var(--bg-hover)");
	expect(rule(CHROME, ".app .rail-tab")).toContain("background: var(--p-none)");
});

test("the filled ancestor is the tablist wrapper, a box of its own", () => {
	const surface = rule(
		CHROME,
		".app .sidebar, .app .sidebar-head, .app .rail-tabs, .app .rail-pane",
	);
	expect(surface).toContain("background-color: var(--p-bg-panel)");
	expect(PAGE).toContain('<div id="rail-tabs" class="rail-tabs" role="tablist"');
	expect(PAGE).toContain('id="rail-sources" class="rail-tab"');
});

test("the active tab keeps its green underline", () => {
	expect(rule(CHROME, ".app .rail-tab.is-underlined")).toContain(
		"border-bottom-color: var(--p-accent)",
	);
});
