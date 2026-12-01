/** The capture seam: exact action mapping, unknown names, and the built-bundle refusal. */
import { expect, mock, test } from "bun:test";
import { GEOMETRY_ACTION, parkGeometry } from "./geometry-seam.ts";
import { SECTIONS } from "./screen-sections.ts";
import {
	BUNDLE_PATH,
	builtBundleMarker,
	parkCaptureOnIdle,
	screenActions,
	seamActions,
} from "./screens.ts";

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

test("home parks the chord's toggle and refuses in a built bundle", () => {
	expect(screenActions("home", WORKTREE)).toEqual([{ action: "home.toggle" }]);
	expect(seamActions("home", WORKTREE, BUNDLE_PATH)).toEqual([]);
});

test("the all-session overlay maps to its front-end case and refuses in a bundle", () => {
	expect(screenActions("search-all", WORKTREE)).toEqual([{ action: "sessionSearch.open" }]);
	expect(seamActions("search-all", WORKTREE, BUNDLE_PATH)).toEqual([]);
});

test("shortcuts and digest open their dialogs without a session and refuse in a bundle", () => {
	expect(screenActions("shortcuts", WORKTREE)).toEqual([{ action: "shortcuts.open" }]);
	expect(screenActions("digest", WORKTREE)).toEqual([{ action: "digest.open" }]);
	expect(seamActions("shortcuts", WORKTREE, BUNDLE_PATH)).toEqual([]);
	expect(seamActions("digest", WORKTREE, BUNDLE_PATH)).toEqual([]);
});

test("snippets creates a session in the parked worktree before opening the picker", () => {
	expect(screenActions("snippets", WORKTREE)).toEqual([
		{ action: "session.new", args: { worktree: WORKTREE, title: "Capture walkthrough" } },
		{ action: "snippets.open" },
	]);
	expect(seamActions("snippets", WORKTREE, BUNDLE_PATH)).toEqual([]);
});

test("notes and quick-open create a session, then open their dialog, refused in a bundle", () => {
	expect(screenActions("notes", WORKTREE)).toEqual([
		{ action: "session.new", args: { worktree: WORKTREE, title: "Capture walkthrough" } },
		{ action: "notes.open" },
	]);
	expect(screenActions("quick-open", WORKTREE)).toEqual([
		{ action: "session.new", args: { worktree: WORKTREE, title: "Capture walkthrough" } },
		{ action: "quickOpen.open" },
	]);
	expect(seamActions("notes", WORKTREE, BUNDLE_PATH)).toEqual([]);
	expect(seamActions("quick-open", WORKTREE, BUNDLE_PATH)).toEqual([]);
});

test("review stays refused in a built bundle and maps to the View menu's pane", () => {
	expect(screenActions("review", WORKTREE)).toEqual([{ action: "review.toggle" }]);
	expect(seamActions("review", WORKTREE, BUNDLE_PATH)).toEqual([]);
});

test("tabs parks two session.new actions with the worktree, refused in a built bundle", () => {
	expect(screenActions("tabs", WORKTREE)).toEqual([
		{ action: "session.new", args: { worktree: WORKTREE, title: "Capture walkthrough" } },
		{ action: "session.new", args: { worktree: WORKTREE, title: "Second captured session" } },
	]);
	expect(seamActions("tabs", WORKTREE, BUNDLE_PATH)).toEqual([]);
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

test("pick maps to the folder-bridge action and refuses in a bundle", () => {
	expect(screenActions("pick", WORKTREE)).toEqual([{ action: "pick.folder" }]);
	expect(seamActions("pick", WORKTREE)).toEqual([{ action: "pick.folder" }]);
	expect(seamActions("pick", WORKTREE, BUNDLE_PATH)).toEqual([]);
});

test("queue is skipped and an unknown name parks nothing", () => {
	expect(screenActions("queue", WORKTREE)).toEqual([]);
	expect(screenActions("nope", WORKTREE)).toEqual([]);
	expect(screenActions("", WORKTREE)).toEqual([]);
});

test("builtBundleMarker detects a bundle path, not a dev bun path", () => {
	expect(builtBundleMarker(`/Applications/perch-crust.app/Contents/MacOS/crust-app`)).toBe(BUNDLE_PATH);
	expect(builtBundleMarker(`/work/dist/perch-crust.app/Contents/MacOS/crust-app`)).toBe(BUNDLE_PATH);
	expect(builtBundleMarker("/Users/jyz/.bun/bin/bun")).toBeUndefined();
	expect(builtBundleMarker("/usr/bin/node")).toBeUndefined();
});

test("the dev-only guard refuses when a bundle marker is present", () => {
	expect(seamActions("settings", WORKTREE, BUNDLE_PATH)).toEqual([]);
	expect(seamActions("palette", WORKTREE, "built")).toEqual([]);
	// No screen set at all parks nothing either.
	expect(seamActions(undefined, WORKTREE)).toEqual([]);
});

test("capture-on-idle parks one path-bearing action only in dev", () => {
	const enqueue = mock((_action: string, _args?: Record<string, unknown>) => {});
	parkCaptureOnIdle("/tmp/idle.png", enqueue, "/Users/jyz/.bun/bin/bun");
	expect(enqueue.mock.calls).toEqual([["capture.on.idle", { path: "/tmp/idle.png", probe: true }]]);
	enqueue.mockClear();
	parkCaptureOnIdle("/tmp/idle.png", enqueue, `${BUNDLE_PATH}crust-app`);
	parkCaptureOnIdle(undefined, enqueue, "/Users/jyz/.bun/bin/bun");
	parkCaptureOnIdle("", enqueue, "/Users/jyz/.bun/bin/bun");
	expect(enqueue.mock.calls).toEqual([]);
});

test("geometry dump arms once in dev and refuses in a bundle or without the literal flag", () => {
	const enqueue = mock((_action: string, _args?: Record<string, unknown>) => {});
	const timers = { setTimeout: (fn: () => void) => { fn(); return 0 as unknown as ReturnType<typeof setTimeout>; } };
	parkGeometry("1", enqueue, 0, timers, "/Users/jyz/.bun/bin/bun");
	expect(enqueue.mock.calls).toEqual([[GEOMETRY_ACTION]]);
	enqueue.mockClear();
	parkGeometry("1", enqueue, 0, timers, `${BUNDLE_PATH}crust-app`);
	parkGeometry("true", enqueue, 0, timers, "/Users/jyz/.bun/bin/bun");
	parkGeometry(undefined, enqueue, 0, timers, "/Users/jyz/.bun/bin/bun");
	expect(enqueue.mock.calls).toEqual([]);
});

test("in dev the guard parks the same action the pure mapping returns", () => {
	for (const name of [
		"session",
		"home",
		"settings",
		"palette",
		"search-all",
		"snippets",
		"shortcuts",
		"digest",
		"notes",
		"quick-open",
		"model",
		"pick",
		"terminal",
		"browser",
		"light",
		"dark",
	]) {
		expect(seamActions(name, WORKTREE, undefined)).toEqual(screenActions(name, WORKTREE));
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

