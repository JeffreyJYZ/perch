/** The capture seam's mapping: exact action per screen, section ids and labels, and
 * the human titles a seeded session carries. */
import { expect, test } from "bun:test";
import { SECTIONS } from "./screen-sections.ts";
import { screenActions } from "./screens.ts";

const WORKTREE = "/work/perch";

test("each screen maps to exactly one parked action", () => {
	expect(screenActions("session", WORKTREE)).toEqual([
		{ action: "session.new", args: { worktree: WORKTREE, title: "Capture walkthrough" } },
	]);
	expect(screenActions("settings", WORKTREE)).toEqual([{ action: "settings.open" }]);
	expect(screenActions("palette", WORKTREE)).toEqual([{ action: "palette.open" }]);
	expect(screenActions("model", WORKTREE)).toEqual([{ action: "model.pick" }]);
	expect(screenActions("terminal", WORKTREE)).toEqual([{ action: "terminal.toggle" }]);
	expect(screenActions("browser", WORKTREE)).toEqual([{ action: "browser.toggle" }]);
	expect(screenActions("light", WORKTREE)).toEqual([
		{ action: "settings.save", args: { theme: "light" } },
	]);
	expect(screenActions("dark", WORKTREE)).toEqual([
		{ action: "settings.save", args: { theme: "dark" } },
	]);
	expect(screenActions("appearance", WORKTREE)).toEqual([
		{ action: "settings.open", args: { section: "appearance" } },
	]);
	expect(screenActions("timeline", WORKTREE)).toEqual([
		{ action: "settings.open", args: { section: "timeline" } },
	]);
	expect(screenActions("extensions", WORKTREE)).toEqual([
		{ action: "settings.open", args: { section: "skills" } },
	]);
	expect(screenActions("about", WORKTREE)).toEqual([
		{ action: "settings.open", args: { section: "about" } },
	]);
});

test("every settings section names the id or label its own nav resolves", () => {
	// A section that parks a guessed id would scroll nowhere and frame the first
	// section: the mapping is asserted against the pane's real ids and labels.
	const expected: Record<string, string> = {
		provider: "provider",
		models: "models",
		worktrees: "worktrees",
		language: "locale",
		"tool-shell": "shell",
		notifications: "notifications",
		font: "font",
		"web-search": "Web search",
		"keyboard-shortcuts": "keybinds",
		"mcp-servers": "MCP servers",
	};
	for (const [name, section] of Object.entries(expected)) {
		expect(screenActions(name, WORKTREE)).toEqual([
			{ action: "settings.open", args: { section } },
		]);
	}
	// Every table entry is reachable through the switch, never a dead name.
	for (const name of Object.keys(SECTIONS)) {
		expect(screenActions(name, WORKTREE)).toHaveLength(1);
	}
});

test("seeded session titles are human, never a capture run id", () => {
	const actions = screenActions("tabs", WORKTREE);
	expect(actions.length).toBe(2);
	for (const action of actions) {
		const title = String(action.args?.title ?? "");
		expect(title).not.toContain("capture-");
		expect(title).not.toMatch(/\d{10,}/);
	}
});

test("no seeded session title is a harness run id", () => {
	const names = [
		"session", "snippets", "notes", "quick-open", "tabs",
		"home", "settings", "palette", "search-all", "shortcuts", "digest",
		"model", "pick", "terminal", "browser", "review", "transcript-bottom",
		"appearance", "extensions", "about", "light", "dark", "keyboard", "queue",
		...Object.keys(SECTIONS),
	];
	const seeded = names
		.flatMap((name) => screenActions(name, WORKTREE))
		.filter((item) => item.action === "session.new")
		.map((item) => String(item.args?.title ?? ""));
	expect(seeded.length).toBeGreaterThan(0);
	for (const title of seeded) {
		expect(title).not.toMatch(/capture-\d|^[0-9]{10}-/);
	}
});
