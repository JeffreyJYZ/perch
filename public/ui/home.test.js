// Home is a view of two state fields: sessions and activeId. No bridge, no
// command of its own, no focus grab. Same host seam as the other page lanes.

import { afterAll, beforeAll, expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { basename, mount, relativeTime } from "./home.js";

let savedDocument;
beforeAll(() => {
	savedDocument = globalThis.document;
	globalThis.document = { createElement: make, activeElement: null };
});
afterAll(() => {
	globalThis.document = savedDocument;
});

function harness({ sessions = [], activeId = null } = {}) {
	const root = make("div");
	const outside = make("button");
	const commands = [];
	const listeners = new Set();
	const state = {
		get(key) {
			if (key === undefined) return { sessions, activeId };
			if (key === "sessions") return sessions;
			if (key === "activeId") return activeId;
			return undefined;
		},
	};
	const ctx = {
		state,
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		command: (name, payload) => commands.push([name, payload]),
	};
	const view = mount(root, ctx);
	const emit = (keys) => {
		for (const fn of [...listeners]) fn(keys);
	};
	return {
		root,
		outside,
		commands,
		view,
		setSessions(next) {
			sessions = next;
			emit(["sessions"]);
		},
		setActive(next) {
			activeId = next;
			emit(["activeId"]);
		},
	};
}

const session = (id, title, folder, ageMs) => ({
	id,
	title,
	worktree: folder,
	updatedAt: Date.now() - ageMs,
});

test("relative time names minutes, hours and yesterday", () => {
	const now = Date.parse("2026-11-21T12:00:00Z");
	expect(relativeTime(now - 2 * 60_000, now)).toBe("2m ago");
	expect(relativeTime(now - 3 * 3_600_000, now)).toBe("3h ago");
	expect(relativeTime(now - 26 * 3_600_000, now)).toBe("yesterday");
	expect(relativeTime(undefined, now)).toBe("");
	expect(basename("/repo/branch/")).toBe("branch");
});

test("two sessions draw two rows with title, worktree basename and relative time", () => {
	globalThis.document.activeElement = null;
	const h = harness({
		sessions: [
			session("a", "Alpha", "/repo/one", 2 * 60_000),
			session("b", "Beta", "/repo/two/", 3 * 3_600_000),
		],
	});
	const nav = find(h.root, "home");
	expect(nav).not.toBeNull();
	expect(nav.tagName).toBe("nav");
	expect(nav.getAttribute("aria-label")).toBe("Recent sessions");
	expect(textOf(find(nav, "home-label"))).toBe("Recent sessions");
	const rows = all(nav, "home-row");
	expect(rows).toHaveLength(2);
	const first = textOf(rows[0]);
	expect(first).toContain("Alpha");
	expect(first).toContain("one");
	expect(first).toContain("2m ago");
	expect(textOf(rows[1])).toContain("Beta");
	expect(textOf(rows[1])).toContain("3h ago");
});

test("a row opens through the rail's session.select path, not a second opener", () => {
	globalThis.document.activeElement = null;
	const h = harness({
		sessions: [session("a", "Alpha", "/w/one", 60_000), session("b", "Beta", "/w/two", 60_000)],
	});
	all(h.root, "home-session")[1].click();
	expect(h.commands).toEqual([["session.select", { id: "b" }]]);
});

test("an active session removes home entirely", () => {
	globalThis.document.activeElement = null;
	const h = harness({ sessions: [session("a", "Alpha", "/w/one", 60_000)] });
	expect(find(h.root, "home")).not.toBeNull();
	h.setActive("a");
	// Active session: home is gone, not hidden behind the transcript.
	expect(find(h.root, "home")).toBeNull();
	expect(h.root.hidden).toBe(true);
});

test("no sessions leaves the area to onboarding", () => {
	globalThis.document.activeElement = null;
	const h = harness();
	expect(find(h.root, "home")).toBeNull();
	expect(h.root.children).toHaveLength(0);
	expect(h.root.hidden).toBe(true);
});

test("focus returns only to a row that held it before the redraw", () => {
	globalThis.document.activeElement = null;
	const a = session("a", "Alpha", "/w/one", 60_000);
	const b = session("b", "Beta", "/w/two", 60_000);
	const h = harness({ sessions: [a, b] });
	all(h.root, "home-session")[0].focus();
	globalThis.document.activeElement = all(h.root, "home-session")[0];
	h.setSessions([{ ...a, title: "Alpha two" }, b]);
	expect(all(h.root, "home-session")[0].focused).toBe(true);
	// A real browser sets activeElement on focus(); mirror that before the next redraw.
	globalThis.document.activeElement = all(h.root, "home-session")[0];
	globalThis.document.activeElement = h.outside;
	h.setSessions([{ ...a, title: "Alpha three" }, b]);
	expect(all(h.root, "home-session").some((row) => row.focused)).toBe(false);
});

test("eight rows at most; both ghost controls use the rail's new-session command", () => {
	globalThis.document.activeElement = null;
	const sessions = Array.from({ length: 10 }, (_, i) => session(`s${i}`, `S${i}`, `/w/${i}`, 60_000));
	const h = harness({ sessions });
	expect(all(h.root, "home-row")).toHaveLength(8);
	expect(all(h.root, "home-ghost").map((button) => button.textContent)).toEqual([
		"New session",
		"Open folder…",
	]);
	for (const button of all(h.root, "home-ghost")) button.click();
	expect(h.commands).toEqual([
		["session.new", undefined],
		["session.new", undefined],
	]);
});

test("the shipped page hosts home and the entry mounts it", async () => {
	const page = await Bun.file(new URL("../index.html", import.meta.url)).text();
	const entry = await Bun.file(new URL("./app.js", import.meta.url)).text();
	expect(page).toContain('id="home-host"');
	expect(page).toContain("/ui/home.css");
	expect(entry).toContain('mountHome(byId("home-host"), ctx)');
});
