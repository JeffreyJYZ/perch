// Wave 93j settings skin: one import at the top, token-only sheet, nav fit kept,
// empty states visible and danger carried by the danger token.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, make } from "./test-dom.js";
import { mount } from "./settings.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const PANE = read("./settings-pane.css");
const INDEX = read("./settings-index.css");
const NEW = read("./settings-wave93.css");
const TOKENS = read("./tokens.css");
const TITLES = [
	"Provider", "Model", "Enabled models", "Worktrees", "Language", "Tool shell",
	"Notifications", "Timeline", "Appearance", "Font", "Web search",
	"Keyboard shortcuts", "MCP servers", "Extensions", "About",
];

function blockOf(css, selector) {
	const at = css.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

function withSettings(fn) {
	const savedDoc = globalThis.document;
	const savedWin = globalThis.window;
	globalThis.document = { documentElement: make("html"), activeElement: null, createElement: make };
	globalThis.window = {
		matchMedia: () => ({ matches: false }),
		addEventListener() {},
		removeEventListener() {},
	};
	const root = make("div");
	const state = { settings: { baseUrl: "https://x.test/v1", model: "m", theme: "dark", keyStored: false, mcpServers: [] } };
	const ctx = { state, subscribe() {}, command() {}, invoke: () => Promise.resolve() };
	try {
		mount(root, ctx);
		return fn(root.children[0]);
	} finally {
		globalThis.document = savedDoc;
		globalThis.window = savedWin;
	}
}

test("settings-pane.css imports the new sheet exactly once at the top and keeps its old rules", () => {
	const imports = PANE.match(/@import url\("\.\/settings-wave93\.css"\);/g) ?? [];
	expect(imports).toHaveLength(1);
	expect(PANE.indexOf(imports[0])).toBe(0);
	expect(PANE).toContain('@import "./settings-index.css";');
	expect(PANE).toContain("max-width: 720px");
});

test("the new sheet is token-only: no hex, px, shadow or extra radius", () => {
	expect(NEW).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(NEW).not.toMatch(/\d+px\b/);
	expect(NEW).not.toMatch(/box-shadow|text-shadow/);
	for (const rule of NEW.match(/border-radius:\s*[^;]+;/g) ?? []) {
		expect(rule).toContain("var(--p-radius)");
	}
});

test("nav fit: every label still fits the rail and the new sheet adds no truncation", () => {
	const width = Number(INDEX.match(/--index-width:\s*(\d+)px/)?.[1]);
	expect(width).toBeGreaterThan(0);
	expect(INDEX).toContain("grid-template-columns: var(--index-width) minmax(0, 1fr)");
	const link = INDEX.slice(INDEX.indexOf(".settings-index-link {"), INDEX.indexOf("@media (max-width: 719px)"));
	expect(link).not.toContain("text-overflow: ellipsis");
	expect(link).not.toContain("white-space: nowrap");
	const token = INDEX.match(/\.settings-index-link\s*\{[^}]*font-size:\s*calc\(var\((--p-type-[a-z]+-size)\)/)?.[1];
	expect(token).toBeDefined();
	const size = Number(new RegExp(`${token}:\\s*([\\d.]+)px`).exec(TOKENS)?.[1]);
	const tracking = Number(INDEX.match(/\.settings-index-link\s*\{[^}]*letter-spacing:\s*0\.(\d+)em/)?.[1]) / 100;
	const needed = Math.ceil(Math.max(...TITLES.map((t) => t.length)) * (size * 0.7 + size * tracking) + 8 + 8 + 2);
	expect(width, `rail ${width}px must fit the longest label (${needed}px)`).toBeGreaterThanOrEqual(needed);
	expect(INDEX).toContain(".settings-index.is-overflowing");
	expect(NEW).not.toMatch(/\.settings-index-link\s*\{[^}]*(text-overflow|white-space:\s*nowrap)/);
	expect(NEW).not.toContain("--index-width:");
});

test("a danger row uses the danger token, never a literal colour", () => {
	const danger = blockOf(NEW, ".sw93-danger");
	expect(danger).toContain("var(--p-danger-soft)");
	expect(danger).toContain("var(--p-danger)");
	expect(danger).not.toMatch(/#[0-9a-fA-F]{3,8}/);
	const clearAt = NEW.indexOf(".settings-root .field-clear-key,");
	expect(clearAt).toBeGreaterThanOrEqual(0);
	const clear = NEW.slice(clearAt, NEW.indexOf("}", clearAt) + 1);
	expect(clear).toContain("var(--p-danger)");
	const confirm = blockOf(NEW, ".sw93-confirm");
	expect(confirm).toContain("border-inline-start: var(--p-space-1) solid var(--p-danger)");
	expect(confirm).not.toContain("background: var(--p-danger)");
	withSettings((form) => {
		expect(all(form, "field-clear-key").length).toBeGreaterThan(0);
	});
});

test("each section renders its empty state and the sheet draws a designed floor", () => withSettings((form) => {
	for (const cls of ["model-enabled-list", "worktree-list", "mcp-list"]) {
		const lists = all(form, cls);
		expect(lists.length).toBeGreaterThan(0);
		for (const list of lists) {
			// An empty section is either an empty list or one quiet empty-state line.
			expect(list.children.length).toBeLessThan(2);
			if (list.children.length) expect(list.children[0].hidden).toBe(false);
		}
		expect(NEW).toContain(`.${cls}:empty`);
	}
	for (const cls of ["skills-note", "about-line", "connect-status"]) {
		const note = find(form, cls);
		expect(note).not.toBeNull();
		expect(note.hidden).toBe(false);
	}
	expect(blockOf(NEW, ".sw93-row")).toContain("min-height: calc(var(--p-row-md) + var(--p-space-1))");
}));
