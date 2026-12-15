/** The settings surface rows are derived from the pane's own nav, never guessed. */
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { make } from "../../public/ui/test-dom.js";
import { mount } from "../../public/ui/settings.js";
import { sectionsOf } from "../../public/ui/settings-index.js";
import { screenActions } from "../../src/screens.ts";
import { isSectionRoot } from "../geometry-audit/separators.ts";
import { SETTINGS_SECTIONS } from "./surfaces-sections.ts";
import { READY_CAPTURE_MS } from "./capture-budget.ts";

const WORKTREE = "/work/perch";

type Entry = { label: string; id: string; tag: string; classes: string[] };

/** Mount the real settings pane into the minimal DOM and read its nav entries. */
function navEntries(): Entry[] {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const create = (tag: string) => {
		const node = make(tag) as Record<string, unknown> & {
			children: { textContent?: string }[];
		};
		let own = "";
		Object.defineProperty(node, "textContent", {
			get: () => own + node.children.map((child) => child.textContent ?? "").join(""),
			set: (value: string) => { own = String(value); },
			configurable: true,
		});
		Object.defineProperty(node, "parentElement", { get: () => node.parent });
		node.getBoundingClientRect = () => ({ top: 1000 });
		node.scrollIntoView = () => {};
		node.focus = () => {};
		return node;
	};
	globalThis.document = {
		documentElement: create("html"),
		activeElement: null,
		createElement: create,
		getElementById: () => null,
	} as unknown as Document;
	globalThis.window = {
		matchMedia: () => ({ matches: false }),
		addEventListener() {},
		removeEventListener() {},
		requestAnimationFrame() { return 1; },
		cancelAnimationFrame() {},
	} as unknown as Window & typeof globalThis;
	try {
		const container = create("div");
		container.className = "settings-root";
		container.scrollTop = 0;
		container.removeEventListener = () => {};
		const state = {
			settings: {
				baseUrl: "https://x.test/v1",
				model: "m",
				theme: "dark",
				keyStored: false,
				mcpServers: [],
				keybinds: { chords: {}, refusals: [] },
			},
			settingsSection: "",
			get(key: string) { return (this as Record<string, unknown>)[key]; },
			set(key: string, value: unknown) { (this as Record<string, unknown>)[key] = value; },
		};
		mount(container, { state, subscribe() {}, command() {}, invoke() {} });
		const form = (container.children as unknown[])[0] as never;
		return sectionsOf(form).map(
			(entry: { label: string; section: { id?: string; tagName?: string; className?: string } }) => ({
				label: entry.label,
				id: entry.section.id ?? "",
				tag: String(entry.section.tagName ?? "").toLowerCase(),
				classes: String(entry.section.className ?? "").split(/\s+/).filter(Boolean),
			}),
		);
	} finally {
		globalThis.document = savedDocument;
		globalThis.window = savedWindow;
	}
}

test("the pane's own nav is the source of truth for the section list", () => {
	const entries = navEntries();
	expect(entries.map((entry) => entry.label)).toEqual([
		"Provider", "Model", "Enabled models", "Worktrees", "Language", "Tool shell",
		"Notifications", "Timeline", "Appearance", "Font", "Web search",
		"Keyboard shortcuts", "MCP servers", "Extensions", "About",
	]);
	// Fifteen nav labels over fourteen section roots: Model contributes a sub-heading,
	// and Web search / MCP servers paint no `section-*` id so they resolve by label.
	const ids = entries.map((entry) => entry.id).filter(Boolean);
	expect(new Set(ids).size).toBe(12);
	expect(entries.filter((entry) => !entry.id).map((entry) => entry.label)).toEqual([
		"Web search",
		"MCP servers",
	]);
});

test("every settings surface resolves to a section the pane actually paints", () => {
	const entries = navEntries();
	// The index's own resolution: `section-<id>`, or a nav label matched case-insensitively.
	const resolves = (value: string): boolean =>
		entries.some(
			(entry) =>
				entry.id === `section-${value}` ||
				entry.label.toLowerCase() === value.toLowerCase(),
		);
	for (const row of SETTINGS_SECTIONS) {
		const [action] = screenActions(row.screen!, WORKTREE);
		expect(action?.action, `${row.name} must park settings.open`).toBe("settings.open");
		const section = String((action?.args as { section?: string } | undefined)?.section ?? "");
		expect(section, `${row.name} must name a section`).not.toBe("");
		expect(resolves(section), `${row.name} -> "${section}" must hit a painted section`).toBe(true);
	}
	expect(SETTINGS_SECTIONS).toHaveLength(10);
});

test("every settings surface names its frame <section>-<theme>-real.png", () => {
	const names = SETTINGS_SECTIONS.map((row) => row.name);
	for (const row of SETTINGS_SECTIONS) {
		expect(row.out).toBe(row.name);
		// A readiness selector gates the frame, so that row uses the short delay; a row
		// without one keeps the time budget that is its only guarantee.
		if (row.ready) expect(row.captureMs).toBe(READY_CAPTURE_MS);
		else expect(row.captureMs).toBeGreaterThanOrEqual(2000);
	}
	expect([...new Set(names)].sort()).toEqual([...names].sort());
});

test("worktrees uses the same transcript seed field the app surfaces use", () => {
	const rows = SETTINGS_SECTIONS.filter((row) => row.name === "worktrees");
	expect(rows).toHaveLength(1);
	expect(rows[0]!.seed).toBe("transcript");
	expect(rows[0]!.screen).toBe("worktrees");
	// No second seed key: batch.ts forwards `seed` as PERCH_SEED_SESSION for every row.
	const batch = readFileSync(new URL("./batch.ts", import.meta.url), "utf8");
	expect(batch).toContain("PERCH_SEED_SESSION: s.seed");
});

test("the audit's section-root predicate finds every section the nav lists", () => {
	// The nav and the separator rule must agree on what a section is; a rule that
	// used a narrower predicate would silently skip the section that has the defect.
	// Every nav entry carries a section root the rule accepts, and the roots dedupe
	// by id to the twelve the pane actually paints.
	const entries = navEntries();
	const roots = entries
		.map((entry) => ({ tag: entry.tag, id: entry.id, classes: entry.classes }))
		.filter(isSectionRoot);
	expect(roots).toHaveLength(entries.length);
	const ids = roots.map((root) => root.id).filter(Boolean);
	expect(new Set(ids).size).toBe(12);
});
