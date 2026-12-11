// Wave 93l — one header owner, wrap-before-overflow, one window-size source.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { WINDOW_DEFAULT, WINDOW_MIN } from "../../src/window-size.ts";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const LAYOUT = read("./chrome-layout.css");
const MENU = read("./sidebar-menu.css");
const TOKENS = read("./chrome-tokens.css");
const BASE_TOKENS = read("./tokens.css");
const CONFIG = read("../../crust.base.config.ts");
const MAIN = read("../../main.ts");

function rule(text, selector) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
	const hit = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map((m) => ({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2].trim() }))
		.find((b) => b.selector === selector);
	expect(hit, `missing rule ${selector}`).toBeDefined();
	return hit.body;
}

test("one header owner: neither the tab strip nor the action row claims a sticky top", () => {
	const stack = rule(LAYOUT, ".app .main-head, .app .tab-strip, .app .session-menu-row");
	expect(stack).toContain("position: static");
	expect(stack).not.toContain("position: sticky");
	expect(stack).not.toMatch(/^\s*(top|inset-block-start):/m);
	const head = rule(LAYOUT, ".app .main-head");
	expect(head).toContain("height: auto");
	expect(head).toContain("min-height: var(--p-head-height)");
	const tab = rule(LAYOUT, ".app .tab-strip");
	expect(tab).toContain("overflow-x: auto");
	expect(tab).toContain("max-inline-size: 100%");
	expect(rule(LAYOUT, ".app .tab-strip.has-menu")).toContain("overflow-x: auto");
});

test("composer meta row wraps and truncates by token before it can overflow", () => {
	const foot = rule(LAYOUT, ".app .composer-foot");
	expect(foot).toContain("flex-wrap: wrap");
	expect(foot).toContain("height: auto");
	expect(foot).toContain("overflow: visible");
	expect(rule(LAYOUT, ".app .composer-foot > *")).toContain("max-inline-size: 100%");
	const model = rule(LAYOUT, ".app .composer-model");
	expect(model).toContain("text-overflow: ellipsis");
	expect(rule(LAYOUT, ".app .composer-model")).toContain(
		"max-inline-size: var(--p-model-chip-max)",
	);
	expect(TOKENS).toContain("--p-model-chip-max: 24ch;");
});

test("every session toolbar button keeps a 28px hit box at any label length", () => {
	const row = rule(LAYOUT, ".app .main-head .session-menu-row button");
	const base = rule(MENU, ".session-menu-row button");
	expect(row).toContain("min-inline-size: var(--p-row-sm)");
	expect(BASE_TOKENS).toContain("--p-row-sm: 28px;");
	expect(row).not.toContain("min-width: 0");
	expect(base).toContain("min-height: calc(28px * var(--scale))");
	expect(base).toContain("padding: 0 8px");
	expect(rule(LAYOUT, ".app .main-head .session-menu-row")).toContain("gap: var(--p-space-1)");
	expect(LAYOUT).not.toMatch(/\.session-branch\s*\{[^}]*min-inline-size/);
});

test("window default and minimum constants drive both the config and the boot log", () => {
	expect(WINDOW_DEFAULT).toEqual({ width: 1440, height: 900 });
	expect(WINDOW_MIN).toEqual({ width: 1024, height: 720 });
	expect(CONFIG).toContain('import { WINDOW_DEFAULT, WINDOW_MIN } from "./src/window-size.ts"');
	expect(CONFIG).toContain("width: WINDOW_DEFAULT.width");
	expect(CONFIG).toContain("height: WINDOW_DEFAULT.height");
	expect(CONFIG).toContain("minWidth: WINDOW_MIN.width");
	expect(CONFIG).toContain("minHeight: WINDOW_MIN.height");
	expect(MAIN).toContain('import { WINDOW_DEFAULT, WINDOW_MIN } from "./src/window-size.ts"');
	expect(MAIN).toContain('log.info("window options"');
});
