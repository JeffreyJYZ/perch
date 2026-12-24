// Both themes read the same settings rule: selected nav is fg-1 plus an accent
// bar, and cards are hairline panels with no dead paint step.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, make } from "./test-dom.js";
import { mount } from "./settings.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const WAVE103 = read("./settings-wave103.css");
const WAVE107 = read("./settings-wave107.css");
const WAVE93 = read("./settings-wave93.css");
const PANE = read("./settings-pane.css");
const INDEX = read("./settings-index.css");
const JS = read("./settings-index.js");

let savedDocument;
let savedWindow;
function withForm(fn) {
	savedDocument = globalThis.document;
	savedWindow = globalThis.window;
	globalThis.document = { documentElement: make("html"), activeElement: null, createElement: make };
	globalThis.window = { matchMedia: () => ({ matches: false }), addEventListener() {}, removeEventListener() {} };
	try {
		const root = make("div");
		const state = { settings: { baseUrl: "https://x.test/v1", model: "m", theme: "dark", keyStored: false, mcpServers: [], keybinds: { chords: {}, refusals: [] } } };
		mount(root, { state, subscribe() {}, command() {}, invoke: () => Promise.resolve() });
		fn(root.children[0]);
	} finally {
		globalThis.document = savedDocument;
		globalThis.window = savedWindow;
	}
}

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

test("settings rows are transparent, divided by hairlines, not filled pills", () => {
	const W107 = read("./settings-wave107.css");
	expect(W107).toContain("border-bottom: var(--p-hairline) solid var(--p-line)");
	for (const name of [".about-row", ".skills-row", ".model-enabled-row", ".worktree-row", ".mcp-row"])
		expect(W107, name).toContain(`#settings .settings ${name}`);
	for (const sheet of [
		"./about-pane.css",
		"./settings-rows.css",
		"./settings-rows-fields.css",
		"./settings-rows-models.css",
		"./settings-rows-worktrees.css",
		"./settings-skills.js",
	])
		expect(read(sheet)).not.toContain("background: var(--bg-layer)");
});

test("Extensions card sizes to its copy, with no empty list box", () => {
	const W107 = read("./settings-wave107.css");
	const list = block(W107, "#settings .settings .skills-list");
	expect(list).toContain("display: block");
	expect(list).toContain("padding: var(--p-none)");
	expect(list).toContain("margin: var(--p-none)");
	expect(block(W107, "#settings .settings .skills-rows:empty")).toContain("display: none");
});

test("nav is sentence case; its accent bar and row height stay", () => {
	const nav = block(WAVE107, "#settings .settings .settings-index-link");
	expect(nav).toContain("text-transform: none");
	const selected = block(WAVE103, '#settings .settings .settings-index-link[aria-current="true"]');
	expect(selected).toContain("border-inline-start: calc(var(--p-hairline) * 2) solid var(--p-accent)");
	expect(INDEX).toContain("min-height: 30px");

	withForm((form) => {
		const links = all(form, "settings-index-link");
		expect(links.length).toBeGreaterThan(0);
		// A three-letter acronym keeps its capitalisation; no shouted word remains.
		const shouted = links
			.flatMap((link) => String(link.textContent ?? "").split(/\s+/))
			.filter((word) => /^[A-Z]{4,}$/.test(word));
		expect(shouted).toEqual([]);
	});
});

test("one 40px band: the scrollport reserves it once, the targets add nothing", () => {
	const PANE_CSS = read("./settings-pane.css");
	expect(block(PANE_CSS, ".settings-root")).toContain("scroll-padding-top: var(--p-head-height)");
	expect(block(PANE_CSS, ".settings-head")).toContain("background: var(--bg-base)");
	// A scroll-margin on the targets would stack with the scrollport's padding and
	// land the card 40px lower, leaving the previous card's tail under the band.
	expect(PANE_CSS).not.toContain("scroll-margin-top");
	expect(PANE_CSS).not.toContain(".settings > section {");
});

test("the covered band equals the reserved band: no extra shadow paint", () => {
	const PANE_CSS = read("./settings-pane.css");
	const head = block(PANE_CSS, ".settings-head");
	expect(head).not.toContain("box-shadow");
	expect(PANE_CSS).not.toContain(".settings-head::after");
});

test("field micro-labels keep their uppercase token", () => {
	const field = block(PANE, ".settings .field-label,\n.settings .label");
	expect(field).toContain("text-transform: uppercase");
	const head = block(WAVE93, ".settings-root .settings > section > .field-label,\n.settings-root .settings > .field > .field-label");
	expect(head).toContain("font-size: var(--p-type-micro-size)");
	expect(head).toContain("text-transform: uppercase");
});
