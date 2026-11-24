// Wave 102 — rail tabs are underlined text, not a boxed status cell. CSS and the
// three class-set sites are read as evidence; no app launch, no cursor, no network.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { has, make } from "./test-dom.js";
import { isNavKey, mountFocusClass } from "./chrome-focus.js";
import { WINDOW_MIN } from "../../src/window-size.ts";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const CHROME = read("./chrome.css");
const CHROME_TOKENS = read("./chrome-tokens.css");
const CHROME_RAIL = read("./chrome-rail.css");
const TOKENS = read("./tokens.css");
const BASE = read("../style.css");
const PAGE = read("../index.html");
const SIDEBAR = read("./sidebar-tabs.js");
const FILES = read("./file-tree.js");

function blocks(text) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@import[^;]*;/g, "");
	return [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		selector: m[1].trim().replace(/\s+/g, " "),
		body: m[2].trim(),
	}));
}

function rule(text, selector) {
	const hit = blocks(text).find((b) => b.selector === selector);
	expect(hit, `missing rule ${selector}`).toBeDefined();
	return hit.body;
}

function token(text, name) {
	const value = new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(text)?.[1]?.trim();
	expect(value, `missing token ${name}`).toBeDefined();
	return value;
}

const LABELS = ["Sessions", "Files", "Sources"].map((id) => {
	const found = new RegExp(`id="rail-${id.toLowerCase()}"[^>]*>([^<]+)<\\/button>`).exec(PAGE);
	return found?.[1];
});

test("the active tab is underlined text with no box of its own", () => {
	const tab = rule(CHROME, ".app .rail-tab");
	const active = rule(CHROME, ".app .rail-tab.is-active");
	const underline = rule(CHROME, ".app .rail-tab.is-underlined");
	expect(tab).toContain("box-shadow: none");
	expect(tab).toContain("border-bottom: var(--p-marker-width) solid var(--p-none)");
	expect(tab).not.toContain("border: var(--p-hairline)");
	expect(active).toContain("color: var(--p-fg-1)");
	expect(active).not.toMatch(/box-shadow|border/);
	expect(underline).toContain("border-bottom-color: var(--p-accent)");
	expect(SIDEBAR).toContain('"rail-tab is-active is-underlined"');
	expect(FILES.match(/"rail-tab is-active is-underlined"/g)).toHaveLength(3);
	expect(PAGE).toContain('class="rail-tab is-active is-underlined"');
	expect(token(CHROME_TOKENS, "--p-marker-width")).toBe("2px");
});

test("rail labels stay sentence case at near-zero tracking and medium weight", () => {
	const tab = rule(CHROME, ".app .rail-tab");
	expect(LABELS).toEqual(["Sessions", "Files", "Sources"]);
	for (const label of LABELS) expect(label).not.toBe(label.toUpperCase());
	expect(tab).toContain("text-transform: none");
	expect(tab).not.toContain("text-transform: uppercase");
	expect(tab).toContain("letter-spacing: var(--p-tracking-tab)");
	expect(tab).toContain("font-weight: var(--p-weight-medium)");
	expect(token(CHROME_TOKENS, "--p-tracking-tab")).toBe("0.02em");
	expect(token(CHROME_TOKENS, "--p-weight-medium")).toBe("500");
	expect(token(TOKENS, "--p-font-mono")).toContain("monospace");
});

test("idle is fg-3, hover fg-2, active fg-1, with no hardcoded hue", () => {
	const tab = rule(CHROME, ".app .rail-tab");
	const hover = rule(CHROME, ".app .rail-tab:hover:not(.is-active)");
	const active = rule(CHROME, ".app .rail-tab.is-active");
	expect(tab).toContain("color: var(--p-fg-3)");
	expect(hover).toContain("color: var(--p-fg-2)");
	expect(active).toContain("color: var(--p-fg-1)");
	for (const text of [CHROME, CHROME_TOKENS]) {
		expect(text).not.toMatch(/#[0-9a-f]{3,8}\b/i);
		expect(text).not.toMatch(/rgba?\(/i);
	}
});

test("the row is 32px and carries exactly one accent hairline", () => {
	const row = rule(CHROME, ".app .rail-tabs");
	const tab = rule(CHROME, ".app .rail-tab");
	const head = rule(CHROME, ".app .sidebar-head");
	expect(row).toContain("height: var(--p-row-md)");
	expect(tab).toContain("height: var(--p-row-md)");
	expect(row).not.toContain("border-bottom");
	expect(head).toContain("border-bottom: var(--p-hairline) solid var(--p-accent-line");
	expect(token(TOKENS, "--p-row-md")).toBe("32px");
	expect(token(TOKENS, "--p-hairline")).toBe("1px");
});

test("a ring is drawn only for :focus-visible", () => {
	const combined = CHROME + CHROME_RAIL + BASE;
	expect(combined).toContain(".app .rail-tab:focus-visible");
	expect(combined).not.toMatch(/\.app\s+\.rail-tab:focus(?!-visible)/);
	expect(BASE).toContain(":focus:not(:focus-visible) { outline: none !important; }");
	const listeners = {};
	const app = make("div");
	const doc = {
		getElementById: (id) => (id === "app" ? app : null),
		addEventListener(type, fn) { listeners[type] = fn; },
		removeEventListener(type) { delete listeners[type]; },
	};
	const stop = mountFocusClass(doc);
	expect(isNavKey("Tab")).toBe(true);
	listeners.keydown({ key: "Tab" });
	expect(has(app, "is-focus-visible")).toBe(true);
	listeners.pointerdown();
	expect(has(app, "is-focus-visible")).toBe(false);
	expect(listeners.click).toBeUndefined();
	stop();
	expect(listeners.keydown).toBeUndefined();
});

test("all three labels fit the 1024 minimum without truncation", () => {
	expect(WINDOW_MIN.width).toBe(1024);
	const railWidth = Number.parseFloat(token(CHROME_TOKENS, "--p-rail-width"));
	const pad = Number.parseFloat(token(TOKENS, "--p-space-3"));
	const hairline = Number.parseFloat(token(TOKENS, "--p-hairline"));
	const size = Number.parseFloat(token(TOKENS, "--p-type-micro-size"));
	const tracking = Number.parseFloat(token(CHROME_TOKENS, "--p-tracking-tab"));
	const gap = pad;
	const content = railWidth - 2 * pad - hairline;
	const advance = 0.6; // monospace glyph advance in em
	const widths = LABELS.map((label) => size * (advance + tracking) * label.length);
	const total = widths.reduce((sum, width) => sum + width, 0) + (LABELS.length - 1) * gap;
	expect(Math.round(total)).toBeLessThan(Math.round(content));
	expect(rule(CHROME, ".app .rail-tabs")).toContain(`gap: var(--p-space-3)`);
});
