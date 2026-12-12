// Wave 93n — one title, no orphan divider, inspector at default, token radius.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { inspectorData } from "./panes-mount.js";
import { NO_BRANCH } from "./header-facts.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const LAYOUT = read("./chrome-layout.css");
const PAGE = read("../index.html");
const APP = read("./app.js");
const PANES = read("./panes.js");
const TOKENS = read("./chrome-tokens.css");

function rule(text, selector) {
	const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
	const hit = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map((m) => ({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2].trim() }))
		.find((b) => b.selector === selector);
	expect(hit, `missing rule ${selector}`).toBeDefined();
	return hit.body;
}

test("single title: the tab strip owns it and it does not truncate", () => {
	expect(rule(LAYOUT, ".app .main-head h1")).toContain("display: none");
	expect(rule(LAYOUT, ".app .tab-strip .tab")).toContain("max-inline-size: none");
	const label = rule(LAYOUT, ".app .tab-strip .tab-label");
	expect(label).toContain("max-inline-size: none");
	expect(label).toContain("overflow: visible");
	expect(PAGE).toContain('<h1 id="session-title">No session</h1>');
});

test("pane visible at default, hidden only below the minimum width", () => {
	expect(rule(LAYOUT, ".app")).toContain(
		"grid-template-columns: var(--p-rail-width) minmax(0, 1fr) var(--p-pane-width)",
	);
	expect(rule(LAYOUT, ".app .pane-host")).toContain("display: block");
	expect(TOKENS).toContain("--p-pane-width: 288px;");
	expect(LAYOUT).toContain("@media (max-width: 1023px)");
	const media = LAYOUT.slice(LAYOUT.indexOf("@media (max-width: 1023px)"));
	expect(media).toMatch(/\.app \.pane-host\s*\{\s*display: none;\s*\}/);
	expect(PAGE).toContain('<div id="pane-host" class="pane-host"');
	expect(APP).toContain('mountInspector(byId("pane-host"), ctx)');
});

test("radius token wins over the legacy card radius", () => {
	const cards = rule(
		LAYOUT,
		".app .tr-user, .app .tr-assistant, .app .tr-reasoning, .app .tr-note, .app .tr-tool-head",
	);
	expect(cards).toContain("border-radius: var(--p-radius)");
	expect(cards).not.toMatch(/border-radius:\s*\d+px/);
	expect(rule(LAYOUT, ".app .tab-strip")).toContain("border-block-end: 0");
	expect(rule(LAYOUT, ".app .tab-strip")).toContain("border-bottom: 0");
});

test("inspector data is derived from state, not invented", () => {
	const ctx = {
		state: {
			get(key) {
				if (key === "sessions") return [{ id: "a", worktree: "/w/demo" }];
				if (key === "activeId") return "a";
				if (key === "usage") {
					return { prompt: 60, contextWindow: 100, cost: 0.0042 };
				}
				return undefined;
			},
		},
		subscribe() {},
	};
	const data = inspectorData(ctx);
	expect(data.meter.percent).toBe(60);
	expect(data.branch.name).toBe(NO_BRANCH);
	expect(data.session).toEqual({ current: 1, total: 1 });
	expect(data.files).toEqual([]);
	expect(data.todo).toEqual([]);
});

test("the pane mounts in a real DOM where head.children is an HTMLCollection", () => {
	expect(PANES).toContain("Array.from(head.children || []).some(");
	expect(PANES).not.toContain("const found = (head.children || []).some(");
});
