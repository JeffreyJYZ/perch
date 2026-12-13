// Wave 104, the bar shows three things. Everything else lives in one menu.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount as mountComposer } from "./composer.js";
import { NO_MODEL_PLACEHOLDER } from "./composer-dom.js";
import { shortModelName, MODEL_LABEL_MAX } from "./header-facts.js";

const css = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const CHROME = css("./chrome-composer.css");
const BAR_CSS = css("./composer-bar.css");
const MENU_CSS = css("./composer-menu.css");
const TOKENS = css("./chrome-tokens.css");
const PAGE = readFileSync(new URL("../index.html", import.meta.url), "utf8");

function rule(text, selector) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
	const hit = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map((m) => ({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2].trim() }))
		.find((entry) => entry.selector === selector);
	expect(hit, `missing rule ${selector}`).toBeDefined();
	return hit.body;
}

/** Buttons that actually render: hidden nodes and the hidden menu are skipped. */
function visibleButtons(node, out = []) {
	if (!node || node.hidden) return out;
	if (node.tagName === "button") out.push(node);
	for (const kid of node.children ?? []) visibleButtons(kid, out);
	return out;
}

function harness({ activeId = "s1", settings = {} } = {}) {
	const saved = globalThis.document;
	globalThis.document = { createElement: make, createTextNode: (t) => ({ textContent: String(t) }) };
	const root = make("div");
	const ctx = {
		state: {
			turn: "idle",
			approval: null,
			activeId,
			get(key) {
				return { activeId, settings, sessions: [{ id: "s1" }], models: [] }[key];
			},
			set() {},
		},
		subscribe() {},
		command() {},
		invoke() { return Promise.resolve({ ok: true, snippets: [] }); },
	};
	const ui = mountComposer(root, ctx);
	return { root, ui, restore() { globalThis.document = saved; } };
}

test("at rest the bar renders exactly model, overflow and send", () => {
	const h = harness();
	try {
		const buttons = visibleButtons(h.ui.foot);
		expect(buttons.length).toBe(4);
		expect(buttons[0].className).toContain("composer-model");
		expect(buttons[1].className).toContain("composer-dock-toggle");
		expect(buttons[2].className).toContain("composer-overflow");
		expect(buttons[3].className).toContain("composer-send");
		expect(h.ui.stop.hidden).toBe(true);
		expect(h.ui.menu.hidden).toBe(true);
		expect(h.ui.reason.className).toContain("composer-reason");
		expect(h.ui.reason.parent ?? h.ui.reason.parentNode).toBe(h.ui.form);
	} finally { h.restore(); }
});

test("the overflow is the shared SVG icon, not three text dots", () => {
	const h = harness();
	try {
		const button = h.ui.overflow;
		expect(button.tagName).toBe("button");
		expect(button.children.length).toBe(1);
		expect(button.children[0].tagName).toBe("svg");
		expect(button.children[0].children).toHaveLength(3);
		expect(button.textContent ?? "").toBe("");
		expect(button.getAttribute("aria-label")).toBe("More composer actions");
		expect(rule(BAR_CSS, ".app .composer-overflow")).toContain("width: var(--p-row-sm)");
		expect(rule(BAR_CSS, ".app .composer-overflow svg")).toContain("fill: currentColor");
	} finally { h.restore(); }
});

test("the caret stays a theme-tokened aria-hidden glyph", () => {
	// No shared chevron SVG exists in the repo; the glyph inherits --p-fg-3 in both themes.
	expect(PAGE).toContain('<span class="composer-caret" aria-hidden="true">▾</span>');
	expect(rule(BAR_CSS, ".app .composer-caret")).toContain("color: var(--p-fg-3)");
});

test("the overflow holds mode, attach and snippets, each with a chord", () => {
	const h = harness();
	try {
		expect(h.ui.menuController.specs.map((spec) => spec.id)).toEqual([
			"mode-build", "mode-plan", "attach", "snippets",
		]);
		for (const spec of h.ui.menuController.specs) {
			expect(spec.chord, spec.id).toMatch(/⌘/);
			expect(spec.label, spec.id).toBeTruthy();
		}
		const rows = h.ui.menuController.nodes();
		expect(rows.every((row) => row.getAttribute("role") === "menuitem")).toBe(true);
		expect(rows[1].getAttribute("aria-pressed")).toBe("false");
	} finally { h.restore(); }
});

test("the overflow traps focus and Escape closes it back to the opener", () => {
	const h = harness();
	try {
		h.ui.menuController.show();
		expect(h.ui.menu.hidden).toBe(false);
		expect(h.ui.overflow.getAttribute("aria-expanded")).toBe("true");
		const rows = h.ui.menuController.nodes();
		expect(rows[0].focused).toBe(true);
		h.ui.menu.fire("keydown", { key: "Tab", target: rows[rows.length - 1] });
		expect(rows[0].focused).toBe(true); // wrapped to the first row
		h.ui.menu.fire("keydown", { key: "Tab", shiftKey: true, target: rows[0] });
		expect(rows[rows.length - 1].focused).toBe(true); // wrapped to the last
		h.ui.menu.fire("keydown", { key: "Escape", target: rows[0] });
		expect(h.ui.menu.hidden).toBe(true);
		expect(h.ui.overflow.getAttribute("aria-expanded")).toBe("false");
		expect(h.ui.overflow.focused).toBe(true);
	} finally { h.restore(); }
});

test("a non-default mode is a muted prefix inside the input line, not a filled chip", () => {
	const h = harness({ settings: { mode: "plan" } });
	try {
		expect(h.ui.prefix.textContent).toBe("plan");
		expect(h.ui.prefix.hidden).toBe(false);
		expect(h.ui.inputWrap.className).toContain("has-prefix");
		expect(h.ui.menuController.specs[1].pressed()).toBe(true);
	} finally { h.restore(); }
	const defaultBar = harness();
	try {
		expect(defaultBar.ui.prefix.hidden).toBe(true);
		expect(defaultBar.ui.inputWrap.className).not.toContain("has-prefix");
	} finally { defaultBar.restore(); }
});

test("a blocking reason is the placeholder, described by aria-describedby", () => {
	const h = harness({ activeId: "s1" });
	try {
		expect(h.ui.ta.placeholder).toBe(NO_MODEL_PLACEHOLDER);
		expect(h.ui.reason.textContent).toBeTruthy();
		expect(h.ui.ta.getAttribute("aria-describedby")).toBe("composer-reason");
		expect(h.ui.send.getAttribute("aria-describedby")).toBe("composer-reason");
		expect(PAGE).not.toContain('id="hint"');
	} finally { h.restore(); }
});

test("the model label is short and never clips mid-word at the minimum width", () => {
	expect(shortModelName("baidu/ernie-5.5-flash-preview:free")).toBe("ernie 5.5 flash");
	expect(shortModelName("baidu/ernie-5.5-flash-preview:free").length).toBeLessThanOrEqual(MODEL_LABEL_MAX);
	const max = Number(/--p-model-chip-max:\s*(\d+)ch/.exec(TOKENS)[1]);
	expect(max).toBe(MODEL_LABEL_MAX);
	expect(rule(BAR_CSS, ".app .composer-model")).toContain("max-inline-size: var(--p-model-chip-max)");
	expect(rule(BAR_CSS, ".app .composer-model-label")).toContain("text-overflow: ellipsis");
	for (const sheet of [BAR_CSS, MENU_CSS]) {
		expect(sheet).not.toMatch(/word-break:\s*break-all|overflow-wrap:\s*anywhere/);
	}
	// Visual proof at 1024 belongs to the coordinator's frame: needs frame.
});

test("Send is the only accent fill in the row", () => {
	expect(rule(CHROME, ".app button.composer-send.primary")).toContain("background: var(--p-accent)");
	for (const [sheet, selector] of [
		[BAR_CSS, ".app .composer-model"],
		[BAR_CSS, ".app .composer-overflow"],
		[MENU_CSS, ".app .composer-menu-row"],
	]) {
		expect(rule(sheet, selector), selector).not.toContain("background: var(--p-accent)");
	}
});

test("the shortcut hint is a once-only node outside the bar", () => {
	const h = harness();
	try {
		expect(h.ui.tip.parent ?? h.ui.tip.parentNode).toBe(h.ui.form);
		expect(h.ui.tip.hidden).toBe(true);
		h.ui.tipController.once();
		expect(h.ui.tip.hidden).toBe(false);
		expect(h.ui.tip.textContent).toMatch(/⌘K/);
	} finally { h.restore(); }
});

