// Empty recents: the launch folder comes from about.get, unless one was injected.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { flush, harness } from "./onboarding-harness.js";

let savedDocument;
beforeAll(() => {
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make };
});
afterAll(() => {
	globalThis.document = savedDocument;
});

test("empty recents use the about.get cwd as the launch folder", async () => {
	const h = harness({ keyStored: true, entries: [], aboutCwd: "/app/start" });
	await flush();
	expect(h.invokes.map(([name]) => name)).toEqual(["worktree.recent", "about.get"]);
	find(h.root, "onboarding-draft").click();
	await flush();
	expect(h.commands).toEqual([["session.new", { worktree: "/app/start" }]]);
});

test("an injected launch folder wins and no about.get is sent", async () => {
	const h = harness({
		keyStored: true,
		entries: [],
		launchFolder: "/injected",
		aboutCwd: "/app/start",
	});
	await flush();
	expect(h.invokes.map(([name]) => name)).toEqual(["worktree.recent"]);
	find(h.root, "onboarding-draft").click();
	await flush();
	expect(h.commands).toEqual([["session.new", { worktree: "/injected" }]]);
});

test("a refused about.get draws the panel line and posts nothing", async () => {
	const h = harness({ keyStored: true, entries: [], aboutRefusal: true });
	await flush();
	const lines = all(h.root, "onboarding-line");
	expect(lines).toHaveLength(1);
	expect(lines[0].hidden).toBe(false);
	expect(textOf(lines[0])).toBe("The launch project could not be loaded.");
	find(h.root, "onboarding-draft").click();
	await flush();
	expect(h.commands).toEqual([]);
	expect(h.notes).toEqual([]);
});
