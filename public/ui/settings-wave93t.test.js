// Wave 93t — settings reads like a form. Six defects, each pinned by a test:
// one axis, no stray empty field, one primary, one section per nav item,
// one control height, one header row. All new declarations stay in the sheet.
import { beforeAll, afterAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, make, textOf } from "./test-dom.js";
import { mount } from "./settings.js";
import { sectionsOf } from "./settings-index.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const NEW = read("./settings-wave93.css");
const PANE = read("./settings-pane.css");
const INDEX = read("./settings-index.css");

let savedDoc;
let savedWindow;
beforeAll(() => {
	savedDoc = globalThis.document;
	savedWindow = globalThis.window;
	globalThis.document = { documentElement: make("html"), activeElement: null, createElement: make };
	globalThis.window = { matchMedia: () => ({ matches: false }), addEventListener() {}, removeEventListener() {} };
});
afterAll(() => {
	globalThis.document = savedDoc;
	globalThis.window = savedWindow;
});

function block(selector) {
	const at = NEW.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return NEW.slice(at, NEW.indexOf("}", at) + 1);
}

function form() {
	const root = make("div");
	const state = { settings: { baseUrl: "https://x.test/v1", model: "m", theme: "dark", keyStored: false, mcpServers: [], keybinds: { chords: {}, refusals: [] } } };
	mount(root, { state, subscribe() {}, command() {}, invoke: () => Promise.resolve() });
	return root.children[0];
}

test("exactly one import of the wave sheet at the top; every earlier rule survives", () => {
	const imports = PANE.match(/@import url\("\.\/settings-wave93\.css"\);/g) ?? [];
	expect(imports).toHaveLength(1);
	expect(PANE.indexOf(imports[0])).toBe(0);
	expect(INDEX).toContain(".settings-index.is-overflowing");
	expect(INDEX).toContain("--index-width:");
	expect(PANE).toContain("max-width: 720px");
	expect(NEW).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(NEW).not.toMatch(/\d+px\b/);
});

test("one axis: readable measure centred beside the rail, not a half-dead page", () => {
	const measure = block(".settings-root .settings > :not(.settings-index)");
	expect(measure).toContain("max-width: 46rem");
	expect(measure).toContain("margin-inline: auto");
	// Imported first, so the override needs two class selectors to outrank the
	// later settings-index.css rule that re-caps `.settings` at 952px.
	expect(block(".settings-root .settings.settings")).toContain("max-width: none");
});

test("the empty model list is hidden, not an accent-bordered empty field", () => {
	const empty = block(".settings-root .model-enabled-list:empty");
	expect(empty).toContain("display: none");
	const f = form();
	const list = find(f, "model-enabled-list");
	expect(list.children).toHaveLength(0);
	expect(all(f, "field-input").length).toBeGreaterThan(0);
});

test("Save is the accent-filled primary; Clear is danger text with hover-only hairline", () => {
	const save = block(".settings-root .field-save-key");
	const clear = block(".settings-root .field-clear-key");
	const hover = block(".settings-root .field-clear-key:hover");
	expect(save).toContain("background: var(--p-accent)");
	expect(save).toContain("color: var(--p-on-accent)");
	expect(clear).toContain("background: var(--p-none)");
	expect(clear).toContain("color: var(--p-danger)");
	expect(hover).toContain("border-color: var(--p-danger)");
	expect(clear).not.toContain("background: var(--p-danger-soft)");
	const f = form();
	const buttons = all(f, "field-clear-key").map(textOf);
	expect(buttons).toContain("Save API key");
	expect(buttons).toContain("Clear API key");
	expect(find(f, "field-save-key")).not.toBeNull();
});

test("single section: nav labels are unique and Model/Enabled models stay one block each", () => {
	const f = form();
	const entries = sectionsOf(f).map((entry) => entry.label);
	expect(entries).toEqual([...new Set(entries)]);
	expect(entries.filter((label) => label === "Model")).toHaveLength(1);
	expect(entries.filter((label) => label === "Enabled models")).toHaveLength(1);
	const provider = find(f, "provider-pane");
	const models = find(f, "settings-models");
	expect(models.parent).toBe(f);
	expect(models.parent).not.toBe(provider);
	const heads = all(models, "field-label").map(textOf);
	expect(heads.filter((text) => text === "Model")).toHaveLength(1);
	expect(heads.filter((text) => text === "Enabled models")).toHaveLength(1);
	expect(block(".settings-root .settings-models > h3.field-label")).toContain(
		"border-top: var(--p-hairline) solid var(--p-line)",
	);
});

test("one control height and one header row", () => {
	const control = block(".settings-root .settings > :not(.settings-index) .field-input");
	expect(control).toContain("min-height: calc(var(--p-row-md) + var(--p-space-1))");
	const head = block(".settings-root .settings-head");
	expect(head).toContain("height: var(--p-head-height)");
	const label = block(".settings-root .settings-head .eyebrow");
	expect(label).toContain("font-family: var(--p-font-mono)");
});
