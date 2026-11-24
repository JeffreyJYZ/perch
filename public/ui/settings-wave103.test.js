// Wave 103 — one rhythm, one control height, real insets, no empty boxes.
// Every assertion reads the new sheet or the mounted section tree; no app launch.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, make } from "./test-dom.js";
import { mount } from "./settings.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const NEW = read("./settings-wave103.css");
const PANE = read("./settings-pane.css");

function block(selector) {
	const at = NEW.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return NEW.slice(at, NEW.indexOf("}", at) + 1);
}

let savedDoc;
let savedWindow;
const hooks = () => {
	savedDoc = globalThis.document;
	savedWindow = globalThis.window;
	globalThis.document = { documentElement: make("html"), activeElement: null, createElement: make };
	globalThis.window = { matchMedia: () => ({ matches: false }), addEventListener() {}, removeEventListener() {} };
};
const restore = () => {
	globalThis.document = savedDoc;
	globalThis.window = savedWindow;
};

function form() {
	const root = make("div");
	const state = { settings: { baseUrl: "https://x.test/v1", model: "m", theme: "dark", keyStored: false, mcpServers: [], keybinds: { chords: {}, refusals: [] } } };
	mount(root, { state, subscribe() {}, command() {}, invoke: () => Promise.resolve() });
	return root.children[0];
}

test("one import of the new sheet; existing sheet rules stay put", () => {
	const imports = PANE.match(/@import url\("\.\/settings-wave103\.css"\);/g) ?? [];
	expect(imports).toHaveLength(1);
	expect(PANE).toContain('@import url("./settings-wave93.css");');
	expect(PANE).toContain("max-width: 720px");
	expect(PANE).toContain(".settings-head");
});

test("tokens only: no hex, px literal, shadow or extra radius", () => {
	expect(NEW).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(NEW).not.toMatch(/\d+px\b/);
	expect(NEW).not.toMatch(/box-shadow|text-shadow/);
	for (const rule of NEW.match(/border-radius:\s*[^;]+;/g) ?? []) {
		expect(rule).toContain("var(--p-radius)");
	}
});

test("one height token is used by every control class; no literal heights", () => {
	const root = block("#settings .settings");
	expect(root).toContain("--sw103-control-height: calc(var(--p-row-md) + var(--p-space-1))");
	expect(NEW.match(/--sw103-control-height:/g)).toHaveLength(1);
	expect(NEW).not.toMatch(/min-height:\s*\d/);
	const at = NEW.indexOf("#settings .settings button:not(.settings-index-link)");
	expect(at).toBeGreaterThanOrEqual(0);
	const controls = NEW.slice(at, NEW.indexOf("}", at) + 1);
	expect(controls).toContain("min-height: var(--sw103-control-height)");
	for (const cls of ["select", "input:not([type=", ".field-input", ".field-pick", ".preset-chip", ".provider-select", ".field-check", ".keybind-record", ".appearance-rail-move"]) {
		expect(NEW, `control class ${cls}`).toContain(cls);
	}
});

test("one rhythm: field, group and section gaps all come from space tokens", () => {
	const root = block("#settings .settings");
	for (const token of ["--sw103-label-gap", "--sw103-field-gap", "--sw103-group-gap", "--sw103-section-gap"]) {
		expect(root).toContain(token);
	}
	expect(block("#settings .settings .field")).toContain("margin: 0 0 var(--sw103-field-gap)");
	expect(block("#settings .settings .field-label,\n#settings .settings .label")).toContain(
		"margin: 0 0 var(--sw103-label-gap)",
	);
	const section = block("#settings .settings > :not(.settings-index):not(.control-note):not(button)");
	expect(section).toContain("margin: var(--sw103-section-gap) 0 0");
	expect(section).toContain("padding: var(--sw103-inset)");
});

test("section heads are not adjacent to controls", () => {
	const head = block("#settings .settings > :not(.settings-index) > .field-label,\n#settings .settings > :not(.settings-index) > .label,\n#settings .settings > :not(.settings-index) > h3.field-label");
	expect(head).toContain("margin: 0 0 var(--sw103-group-gap)");
	expect(head).toContain("border-bottom: var(--p-hairline) solid var(--p-line)");
	expect(NEW).toContain("#settings .settings > :not(.settings-index) > .field:first-of-type");
});

test("no control sits at zero padding from its group edge", () => {
	const section = block("#settings .settings > :not(.settings-index):not(.control-note):not(button)");
	expect(section).toContain("padding: var(--sw103-inset)");
	const field = block("#settings .settings .field");
	expect(field).toContain("padding: var(--p-space-3)");
	expect(block("#settings .settings")).toContain("padding: var(--sw103-inset)");
});

test("empty wrappers and blank lines render nothing", () => {
	const empty = block("#settings .settings .model-enabled-list:empty,\n#settings .settings .worktree-list:empty,\n#settings .settings .mcp-list:empty,\n#settings .settings .skills-note:empty,\n#settings .settings .about-line:empty,\n#settings .settings .connect-line:empty,\n#settings .settings .check-line:empty,\n#settings .settings .control-note:empty");
	expect(empty).toContain("display: none");
	expect(block("#settings .settings .mcp-list > .field-hint:only-child")).toContain("display: none");
});

test("golden structure: every section is wrapper → head → rows", () => {
	hooks();
	try {
		const f = form();
		const skip = new Set(["settings-index", "control-note"]);
		const sections = f.children.filter((node) => {
			const cls = String(node.className || "");
			return !skip.has(cls) && node.tagName !== "button";
		});
		expect(sections.length).toBeGreaterThanOrEqual(15);
		for (const section of sections) {
			const head = [...all(section, "field-label"), ...all(section, "label")].find((node) =>
				/^(label|h[1-6])$/i.test(node.tagName),
			);
			expect(head, `${section.className || section.id}: section head`).toBeDefined();
			const rows = (section.children || []).filter((node) =>
				/field|row|list|pane|accounts/.test(String(node.className || "")),
			);
			expect(rows.length, `${section.className || section.id}: rows`).toBeGreaterThan(0);
		}
	} finally {
		restore();
	}
});
