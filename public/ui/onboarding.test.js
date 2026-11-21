// Onboarding is a view of real state: stored key and session list. No flag, no storage.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { draftWorktree } from "./onboarding.js";
import { flush, harness } from "./onboarding-harness.js";

let savedDocument;
beforeAll(() => {
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
});
afterAll(() => {
	globalThis.document = savedDocument;
});

test("no key: three steps and a button that opens settings", () => {
	const h = harness();
	const panel = find(h.root, "onboarding");
	expect(panel).not.toBeNull();
	expect(textOf(find(panel, "onboarding-title"))).toBe("Welcome to perch.");
	expect(all(panel, "onboarding-step").map(textOf)).toEqual([
		"01Add a provider key in settings.",
		"02Choose a folder for a new session.",
		"03Send a prompt to begin.",
	]);
	const button = find(panel, "onboarding-action");
	expect(button.textContent).toBe("Open settings");
	button.click();
	expect(h.commands).toEqual(["settings.open"]);
});

test("a key but no sessions: one row and the button starts a session", () => {
	const h = harness({ keyStored: true });
	const panel = find(h.root, "onboarding");
	expect(all(panel, "onboarding-step").map(textOf)).toEqual([
		"01Choose New session and pick a folder to begin.",
	]);
	const button = find(panel, "onboarding-action");
	expect(button.textContent).toBe("New session");
	button.click();
	expect(h.commands).toEqual(["session.new"]);
});

test("sessions present: no panel, and it does not come back later", () => {
	const h = harness({ sessions: [{ id: "s1" }] });
	expect(find(h.root, "onboarding")).toBeNull();
	h.setSessions([]);
	expect(find(h.root, "onboarding")).not.toBeNull();
	h.setSessions([{ id: "s1" }]);
	expect(find(h.root, "onboarding")).toBeNull();
	h.view.render();
	expect(find(h.root, "onboarding")).toBeNull();
});

test("saving a key replaces the three steps without a dismiss flag", () => {
	const h = harness();
	expect(all(h.root, "onboarding-step")).toHaveLength(3);
	h.setKey(true);
	expect(all(h.root, "onboarding-step")).toHaveLength(1);
	expect(find(h.root, "onboarding-action").textContent).toBe("New session");
	h.setKey(false);
	expect(all(h.root, "onboarding-step")).toHaveLength(3);
});

test("draft button asks recent once and posts session.new with the first recent path", async () => {
	const h = harness({
		keyStored: true,
		entries: [{ worktree: "/repo/first" }, { worktree: "/repo/second" }],
	});
	expect(textOf(find(h.root, "onboarding-draft"))).toBe("Start a draft session");
	await flush();
	expect(h.invokes.map(([name]) => name)).toEqual(["worktree.recent"]);
	find(h.root, "onboarding-draft").click();
	await flush();
	// One opener, one payload: no second session.new implementation in the panel.
	expect(h.commands).toEqual([["session.new", { worktree: "/repo/first" }]]);
	expect(h.invokes.map(([name]) => name)).toEqual(["worktree.recent"]);
});

test("an empty recent list falls back to the launch folder", async () => {
	const h = harness({ keyStored: true, entries: [], launchFolder: "/launch/folder" });
	await flush();
	find(h.root, "onboarding-draft").click();
	await flush();
	expect(h.commands).toEqual([["session.new", { worktree: "/launch/folder" }]]);
});

test("choosing a project row posts the same command with that path", async () => {
	const h = harness({
		keyStored: true,
		entries: [
			{ worktree: "/repo/a" },
			{ worktree: "/repo/b" },
			{ worktree: "/repo/c" },
			{ worktree: "/repo/fourth" },
		],
	});
	await flush();
	const rows = all(h.root, "onboarding-project");
	expect(rows).toHaveLength(3);
	expect(all(h.root, "onboarding-project-path").map(textOf)).toEqual([
		"/repo/a",
		"/repo/b",
		"/repo/c",
	]);
	rows[1].click();
	await flush();
	expect(h.commands).toEqual([["session.new", { worktree: "/repo/b" }]]);
});

test("a refusal is one panel line, never a transcript note", async () => {
	const h = harness({ keyStored: true, recentRefusal: true });
	await flush();
	const lines = all(h.root, "onboarding-line");
	expect(lines).toHaveLength(1);
	expect(lines[0].hidden).toBe(false);
	expect(textOf(lines[0])).toBe("Recent projects could not be loaded.");
	expect(lines[0].getAttribute("role")).toBe("status");
	// No note() call: the transcript item list is untouched.
	expect(h.notes).toEqual([]);
});

test("draftWorktree skips malformed entries before preferring the first path", () => {
	expect(draftWorktree([null, { worktree: "" }, { worktree: "/good" }], "/launch")).toBe("/good");
	expect(draftWorktree([], "/launch")).toBe("/launch");
});
