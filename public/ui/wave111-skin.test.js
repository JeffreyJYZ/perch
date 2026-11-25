// Wave 111 — the details that are never designed by accident: scrollbars, selection,
// zoom layout and the 80 ms pressed state. Styling only; no page logic is asserted here.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const SKIN = read("wave111-skin.css");
const TOKENS = read("chrome-tokens.css");
const HTML = readFileSync(new URL("../index.html", import.meta.url), "utf8");

const SCROLL_CONTAINERS = [
	"#transcript", ".pick-list", ".shortcuts-dialog-body", ".settings-root",
	".settings-index.is-overflowing", ".session-list", ".file-list", ".source-list",
	".project-list", ".home-host", ".onboarding-host", ".pane-right", ".terminal-log",
	".tm-output", ".approval pre", ".p-panel-body", ".debug-rows", ".file-quick-open",
	".file-viewer-code", ".review-row > .transcript", ".rp-list", ".digest-dialog-body",
	".snippets-list", ".trs-root", ".todo-popover", ".session-details-dialog",
	".session-search-dialog", ".mcp-dialog", ".usage-dialog",
];

const INTERACTIVE = [
	"button", "[role=\"button\"]", ".rail-tab", ".tab", ".tab-overflow",
	".session-row", ".file-row", ".source-row", ".project-row", ".pick-row",
	".p-row", ".shortcuts-row", ".settings-index-link", ".session-view-segment",
	".session-archive-chip", ".session-pin-chip", ".activity-chip", ".attach-chip",
	".composer-model", ".composer-overflow", ".composer-send", ".composer-attach",
	".field-pick", ".cost-meter", ".meter-host button",
];

const rules = (css) =>
	css
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.split("}")
		.flatMap((part) => {
			const head = part.slice(0, part.indexOf("{")).trim().replace(/\s+/g, " ");
			return head ? head.split(/\s*,\s*/) : [];
		});

test("the skin loads last, after every other sheet", () => {
	const at = HTML.indexOf('href="/ui/wave111-skin.css"');
	expect(at).toBeGreaterThan(-1);
	expect(at).toBeGreaterThan(HTML.indexOf('href="/ui/chrome-refusal.css"'));
});

test("every named scroll container carries the thin treatment and WebKit rules", () => {
	const selectors = rules(SKIN);
	for (const selector of SCROLL_CONTAINERS) {
		expect(selectors, `${selector} missing`).toContain(selector);
		expect(selectors, `${selector} has no WebKit scrollbar`).toContain(`${selector}::-webkit-scrollbar`);
		expect(selectors, `${selector} has no thumb`).toContain(`${selector}::-webkit-scrollbar-thumb`);
	}
	expect(SKIN).toContain("scrollbar-width: thin");
	expect(SKIN).toContain("scrollbar-color: var(--p-scroll-track) var(--p-scroll-track)");
	expect(SKIN).toContain(":hover::-webkit-scrollbar-thumb");
	expect(SKIN).toContain(":focus-within::-webkit-scrollbar-thumb");
	expect(SKIN).toContain("width: var(--p-scroll-size)");
	expect(SKIN).toContain("border-radius: var(--p-radius)");
});

test("selection uses accent tokens in both themes and keeps code syntax colour", () => {
	const selectors = rules(SKIN);
	expect(selectors).toContain(":root[data-theme=\"dark\"] ::selection");
	expect(selectors).toContain(":root[data-theme=\"light\"] ::selection");
	expect(selectors).toContain("::selection");
	const selection = SKIN.slice(SKIN.indexOf("::selection"), SKIN.indexOf("/* ── Pressed"));
	expect(selection).toContain("background: var(--p-accent-soft)");
	expect(selection).toContain("color: var(--p-fg-1)");
	for (const selector of ["pre::selection", "code::selection", ".tr-tool-output::selection", ".trs-diff-body::selection"]) {
		expect(selectors, `${selector} missing`).toContain(selector);
	}
	expect(selection).toContain("color: inherit");
	expect(SKIN.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull();
	expect(SKIN.match(/\brgba?\(/g)).toBeNull();
});

test("every interactive class has one shared pressed treatment", () => {
	const pressed = rules(SKIN).filter((rule) => rule.includes(":active"));
	expect(pressed.length).toBeGreaterThan(0);
	for (const name of INTERACTIVE) {
		expect(pressed.join(" "), `${name} has no :active rule`).toContain(`:active`);
		expect(pressed.join(" "), `${name} missing from pressed sheet`).toContain(name);
	}
	for (const rule of pressed) {
		expect(rule).not.toContain(":hover");
	}
	expect(SKIN).toContain("transform: translateY(var(--p-pressed-shift))");
	expect(SKIN).toContain("box-shadow: inset 0 var(--p-pressed-shift)");
});

test("the new tokens carry no colour literal and both sheets stay under 200 lines", () => {
	for (const name of ["--p-scroll-size", "--p-scroll-thumb", "--p-scroll-thumb-hover", "--p-scroll-track", "--p-pressed-shift", "--p-pressed-shade"]) {
		expect(TOKENS, name).toContain(name);
	}
	expect(TOKENS.match(/#[0-9a-fA-F]{3,8}\b/g)).toBeNull();
	for (const name of ["wave111-skin.css", "wave111-skin.test.js", "chrome-tokens.css"]) {
		expect(read(name).split("\n").length, name).toBeLessThanOrEqual(200);
	}
});
