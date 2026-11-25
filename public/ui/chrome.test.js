// Wave 93d — chrome contract: header chip semantics, rail states, token-only styling.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { make, has } from "./test-dom.js";
import { archivedOnly, visibleArchive } from "./sidebar-archive.js";
import { emptyMessage } from "./sidebar-view.js";
import { mountStatus } from "./status.js";

const css = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const CHROME = css("./chrome.css");
const RAIL = css("./chrome-rail.css");
const LAYOUT = css("./chrome-layout.css");
const PAGE = readFileSync(new URL("../index.html", import.meta.url), "utf8");

function rule(text, selector) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
	const hit = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map((m) => ({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2].trim() }))
		.find((b) => b.selector === selector);
	expect(hit, `missing rule ${selector}`).toBeDefined();
	return hit.body;
}

test("header strip is a tokenized bar and the turn chip carries semantic classes", () => {
	const head = rule(CHROME, ".app .main-head");
	expect(head).toContain("height: var(--p-head-height)");
	expect(head).toContain("background: var(--p-bg-panel)");
	expect(head).toContain("border-bottom: var(--p-hairline) solid var(--p-line)");
	expect(rule(CHROME, ".app .turn.is-idle")).toContain("color: var(--p-success)");
	expect(rule(CHROME, ".app .turn.is-running")).toContain("color: var(--p-warning)");
	expect(PAGE).toContain('<span id="turn-state" class="turn" data-running="false">Idle</span>');
});

test("rail draws selected, archived, empty and searching states with tokens", () => {
	expect(rule(RAIL, ".app .session-list li.session-row.is-active")).toContain(
		"background: var(--p-accent-soft)",
	);
	expect(rule(RAIL, ".app .session-list li.session-row.is-active::before")).toContain(
		"background: var(--p-accent)",
	);
	expect(
		rule(RAIL, ".app:has(.session-archive-chip.is-selected) .session-list .session-title"),
	).toContain("text-decoration: line-through");
	expect(rule(RAIL, ".app .session-empty")).toContain("color: var(--p-fg-3)");
	expect(
		rule(CHROME, ".app .session-filter:focus, .app .session-filter:not(:placeholder-shown)"),
	).toContain("border-color: var(--p-accent)");
	expect(
		rule(
			RAIL,
			".app .session-view-segment.is-selected, .app .session-archive-chip.is-selected, .app .session-pin-chip.is-selected",
		),
	).toContain("color: var(--p-accent)");
});

test("rail state helpers produce one selected list, an archived list and an empty line", () => {
	const sessions = [{ id: "a", title: "Alpha" }, { id: "b", title: "Beta" }];
	expect(visibleArchive(sessions, ["b"]).map((s) => s.id)).toEqual(["a"]);
	expect(archivedOnly(sessions, ["b"]).map((s) => s.id)).toEqual(["b"]);
	expect(emptyMessage("unread")).toBe("No unread sessions. Open a session to catch up.");
	expect(emptyMessage("all")).toBe("No sessions yet. Start one to begin.");
	const row = make("li");
	row.className = "session-row is-active";
	expect(has(row, "is-active")).toBe(true);
	expect(has(row, "is-archived")).toBe(false);
});

test("the turn chip toggles its semantic class on keyboard-visible state changes", () => {
	const saved = globalThis.document;
	const nodes = {
		app: make("div"),
		"turn-state": make("span"),
		"session-title": make("h1"),
		"session-meta": make("p"),
		"stream-line": make("p"),
		banner: make("p"),
	};
	globalThis.document = {
		getElementById: (id) => nodes[id] ?? null,
		addEventListener() {},
		removeEventListener() {},
	};
	let listener;
	const state = { turn: "running", get(key) { return key === "turn" ? state.turn : undefined; } };
	const ctx = { state, subscribe(fn) { listener = fn; } };
	try {
		mountStatus(ctx);
		listener(["turn"]);
		expect(has(nodes["turn-state"], "is-running")).toBe(true);
		expect(has(nodes["turn-state"], "is-idle")).toBe(false);
		expect(nodes["turn-state"].dataset.running).toBe("true");
		state.turn = "idle";
		listener(["turn"]);
		expect(has(nodes["turn-state"], "is-idle")).toBe(true);
		expect(has(nodes["turn-state"], "is-running")).toBe(false);
	} finally {
		globalThis.document = saved;
	}
});

test("rail ancestors are flat token surfaces, never gradients", () => {
	const head = rule(CHROME, ".app .sidebar, .app .sidebar-head, .app .rail-tabs, .app .rail-pane");
	expect(head).toContain("background-color: var(--p-bg-panel)");
	expect(head).toContain("background-image: none");
	expect(rule(CHROME, ".app .rail-tab")).toContain("height: var(--p-row-md)");
});

test("session and file rows use token geometry only", () => {
	for (const selector of [
		".app .session-action",
		".app .session-move-path",
		".app .file-list",
		".app .file-row",
		".app .file-caret",
		".app .file-empty, .app .file-note",
	]) {
		const body = rule(RAIL, selector);
		expect(body, `${selector} has a literal size`).not.toMatch(/\d+px/);
	}
	expect(rule(RAIL, ".app .file-row")).toContain("padding: var(--p-space-1) var(--p-space-2)");
	expect(rule(RAIL, ".app .file-row")).toContain("gap: var(--p-space-2)");
});

test("rail chips, tab overflow and pane children meet geometry rhythm", () => {
	const chips = rule(
		RAIL,
		".app .session-view-segment, .app .session-archive-chip, .app .session-pin-chip",
	);
	expect(chips).toContain("min-height: var(--p-row-sm)");
	expect(rule(CHROME, ".app .session-filter")).toContain("margin: 0 0 var(--p-space-2)");
	expect(rule(CHROME, ".app .session-filter")).toContain("width: 100%");
	expect(rule(RAIL, ".app .session-view")).toContain("margin: 0 0 var(--p-space-2)");
	const overflow = rule(LAYOUT, ".app .tab-overflow");
	expect(overflow).toContain("min-width: var(--p-row-sm)");
	expect(overflow).toContain("min-height: var(--p-row-sm)");
	expect(overflow).toContain("margin: 0");
	expect(rule(LAYOUT, ".app .p-session-count")).toContain("margin-block-start: 0");
});

test("last audit rows: one gap, token meter margin, button-sized targets", () => {
	expect(rule(CHROME, ".app #session-pane")).toContain("gap: var(--p-space-2)");
	expect(rule(CHROME, ".app #session-pane > .sidebar-tools, .app #session-pane > .session-filter, .app #session-pane > .session-view, .app #session-pane > .session-list")).toContain("margin: 0");
	expect(rule(CHROME, ".app .sidebar-tools > *")).toContain("margin: 0");
	expect(rule(LAYOUT, ".app .meter-host")).toContain("margin: 0 var(--p-space-2)");
	expect(rule(LAYOUT, ".app .cost-meter")).toContain("min-height: var(--p-row-sm)");
	expect(rule(LAYOUT, ".app .tab-strip .tab")).toContain("min-height: var(--p-row-sm)");
	expect(rule(RAIL, ".app .session-title")).toContain("min-height: var(--p-row-sm)");
});

test("chrome styles use only --p- tokens for colour, size and radius", () => {
	expect(css("./chrome-tokens.css")).toContain("--p-tracking-chip-tight: -0.04em;");
	for (const name of [
		"./chrome.css",
		"./chrome-rail.css",
		"./chrome-composer.css",
		"./chrome-layout.css",
		"./chrome-empty.css",
	]) {
		const text = css(name);
		const declarations = text
			.replace(/\/\*[\s\S]*?\*\//g, "")
			.replace(/^.*@media.*$/gm, "");
		expect(declarations, `${name} has a colour literal`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(declarations, `${name} has a rgb literal`).not.toMatch(/rgba?\(/);
		expect(declarations, `${name} has a size literal`).not.toMatch(/[:\s]\d+px\b/);
	}
});
