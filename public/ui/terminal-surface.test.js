// One panel surface in both themes: no per-row fills, prompt reads as content.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const CSS = readFileSync(new URL("./terminal-frame.css", import.meta.url), "utf8");
const TOKENS = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const rules = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};

test("the dock and its log share the canvas; head and input rows stay unfilled", () => {
	expect(rules("#terminal-dock")).toContain("background: var(--p-bg-canvas)");
	expect(rules("#terminal-dock .terminal-log")).toContain("background: var(--p-bg-canvas)");
	expect(rules("#terminal-dock .terminal-bar")).toContain("background: none");
	expect(rules("#terminal-dock .terminal-input-line")).toContain("background: none");
	expect(rules("#terminal-dock .terminal-bar")).toContain("border-bottom: var(--p-hairline)");
	expect(rules("#terminal-dock .terminal-input-line")).toContain("border-top: var(--p-hairline)");
});

test("prompt and command text use fg-2; only the placeholder is faint", () => {
	expect(rules("#terminal-dock .terminal-prompt")).toContain("color: var(--p-fg-2)");
	expect(rules("#terminal-dock .terminal-input")).toContain("color: var(--p-fg-2)");
	expect(rules("#terminal-dock .terminal-input::placeholder")).toContain("color: var(--p-fg-3)");
	expect(rules("#terminal-dock .terminal-input")).toContain("caret-color: var(--p-accent)");
});

test("the canvas token exists in both themes", () => {
	expect(TOKENS).toContain("--p-bg-canvas: var(--p-color-canvas)");
	expect(TOKENS).toContain('[data-theme="light"]');
	expect(CSS).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
});
