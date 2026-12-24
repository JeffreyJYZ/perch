// Home projects, time groups and recently closed. Fake DOM, fake store and fake
// bridge; no app launch, no network. The saved map comes from projects.list.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { mount } from "./home.js";
import { RECENT_KEY } from "./tabs-store.js";
import { resetHomeProjects, setHomeProjectsInvoke } from "./home-groups.js";

const DAY = 86_400_000;
const saved = { "/repo/alpha": { name: "My Alpha", color: "green" } };
const sessions = [
	{ id: "a", title: "Alpha", worktree: "/repo/alpha", updatedAt: Date.now() },
	{
		id: "b",
		title: "Beta",
		worktree: "/repo/beta",
		updatedAt: Date.now() - 3 * DAY,
	},
];
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let savedDocument;
let savedStorage;
beforeEach(() => {
	savedDocument = globalThis.document;
	savedStorage = globalThis.sessionStorage;
	globalThis.document = {
		createElement: make,
		activeElement: null,
		addEventListener() {},
	};
	const store = new Map();
	globalThis.sessionStorage = {
		getItem: (key) => store.get(key) ?? null,
		setItem: (key, value) => store.set(key, String(value)),
	};
	resetHomeProjects();
	setHomeProjectsInvoke(async (name) =>
		name === "projects.list" ? { ok: true, projects: saved } : undefined,
	);
});
afterEach(() => {
	globalThis.document = savedDocument;
	globalThis.sessionStorage = savedStorage;
	resetHomeProjects();
});

function seated(list = sessions, recent = []) {
	const root = make("div");
	const commands = [];
	const ctx = {
		storage: globalThis.sessionStorage,
		state: {
			get(key) {
				if (key === undefined) return { sessions: list, activeId: null };
				if (key === "sessions") return list;
				if (key === "activeId") return null;
				return undefined;
			},
		},
		subscribe() {
			return () => {};
		},
		command: (name, payload) => commands.push([name, payload]),
	};
	if (recent.length)
		globalThis.sessionStorage.setItem(RECENT_KEY, JSON.stringify(recent));
	mount(root, ctx);
	return { root, commands };
}

test("a saved project name replaces the worktree basename and carries its colour dot", async () => {
	const h = seated();
	await flush();
	const project = find(h.root, "home-project");
	expect(textOf(find(project, "home-project-name"))).toBe("My Alpha");
	expect(find(project, "project-dot").getAttribute("data-color")).toBe("green");
	expect(textOf(h.root)).not.toContain("alpha");
});

test("a session with no saved project falls back to the folder basename", async () => {
	const h = seated([sessions[1]]);
	await flush();
	const project = find(h.root, "home-project");
	expect(textOf(find(project, "home-project-name"))).toBe("beta");
	expect(find(project, "project-dot")).toBeNull();
});

test("recently closed lists only live ids and opens one through session.select", () => {
	const h = seated(sessions, ["a", "gone", "b"]);
	const rows = all(h.root, "home-closed-row");
	expect(rows).toHaveLength(2);
	expect(textOf(rows[0])).toContain("Alpha");
	expect(textOf(rows[1])).toContain("Beta");
	find(rows[1], "home-session").click();
	expect(h.commands).toEqual([["session.select", { id: "b" }]]);
});

test("recently closed caps at five ids from the tab store", () => {
	const h = seated(sessions, ["a", "b", "x1", "x2", "x3", "x4", "x5"]);
	expect(all(h.root, "home-closed-row")).toHaveLength(2);
});

test("a session from today lands under Today and an older one under Earlier", async () => {
	const h = seated();
	await flush();
	expect(all(h.root, "home-time").map(textOf)).toEqual(["Today", "Earlier"]);
});
