// Project grouping on the rail. Fake DOM and fake bridge; no network, no app.
import { expect, test } from "bun:test";
import { mount } from "./sidebar.js";
import { all, find, has, make, textOf } from "./test-dom.js";

const twoWorktrees = [
	{ id: "a1", title: "Alpha old", worktree: "/repo/alpha", updatedAt: 100 },
	{ id: "b1", title: "Beta new", worktree: "/repo/beta", updatedAt: 300 },
	{ id: "a2", title: "Alpha new", worktree: "/repo/alpha", updatedAt: 200 },
];

function harness(sessions = twoWorktrees, unread = {}, active = null) {
	const previous = globalThis.document;
	globalThis.document = { createElement: (tag) => make(tag) };
	const subs = new Set();
	const state = {
		sessions,
		activeId: active,
		get(key) {
			return this[key];
		},
		set(key, value) {
			this[key] = value;
			for (const fn of Array.from(subs)) fn([key]);
		},
	};
	const ctx = {
		state,
		subscribe(fn) {
			subs.add(fn);
			return () => subs.delete(fn);
		},
		invoke: async (name) => (name === "unread.list" ? { ...unread } : true),
		command: async () => {},
	};
	const root = make("div");
	const ui = mount(root, ctx);
	const list = find(root, "session-list");
	const filter = find(root, "session-filter");
	return {
		ui,
		list,
		state,
		groups: () => all(list, "worktree-group"),
		summaries: () => all(list, "worktree-summary"),
		rows: () => all(list, "session-row"),
		reRender: () => {
			for (const fn of Array.from(subs)) fn(["sessions"]);
		},
		type(text) {
			filter.value = text;
			filter.fire("input");
		},
		restore: () => {
			globalThis.document = previous;
		},
	};
}

test("two worktrees draw two counted headers, newest group first", async () => {
	const h = harness();
	try {
		await h.ui.refresh();
		const summaries = h.summaries();
		expect(summaries.length).toBe(2);
		expect(textOf(find(summaries[0], "worktree-name"))).toBe("BETA");
		expect(textOf(find(summaries[0], "worktree-count"))).toBe("1");
		expect(textOf(find(summaries[1], "worktree-name"))).toBe("ALPHA");
		expect(textOf(find(summaries[1], "worktree-count"))).toBe("2");
		expect(h.groups().length).toBe(2);
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("one worktree renders no group header — today's flat list is unchanged", async () => {
	const h = harness([
		{ id: "a", title: "One", worktree: "/repo/alpha" },
		{ id: "b", title: "Two", worktree: "/repo/alpha" },
	]);
	try {
		await h.ui.refresh();
		expect(find(h.list, "worktree-summary")).toBe(null);
		expect(find(h.list, "worktree-group")).toBe(null);
		expect(h.rows().length).toBe(2);
		expect(h.list.children.length).toBe(2);
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("collapsing one group hides its rows while the other stays open", async () => {
	const h = harness();
	try {
		await h.ui.refresh();
		const groups = h.groups();
		expect(groups.every((g) => g.open === true)).toBe(true);
		const collapsed = groups[1]; // alpha, two rows
		collapsed.open = false;
		collapsed.fire("toggle");
		h.reRender(); // an unread refresh redraws; the closed state is remembered
		const after = h.groups();
		expect(after[1].open).toBe(false);
		expect(after[0].open).toBe(true);
		// Native <details> hides a closed group's rows; they stay in the DOM.
		expect(find(after[1], "worktree-rows").children.length).toBe(2);
		expect(find(after[0], "worktree-rows").children.length).toBe(1);
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("the filter crosses groups and hides a group with no match", async () => {
	const h = harness();
	try {
		await h.ui.refresh();
		h.type("beta");
		expect(h.summaries().length).toBe(1);
		expect(textOf(find(h.summaries()[0], "worktree-name"))).toBe("BETA");
		expect(h.rows().length).toBe(1);
		h.type("alpha");
		expect(h.summaries().length).toBe(1);
		expect(textOf(find(h.summaries()[0], "worktree-name"))).toBe("ALPHA");
		expect(h.rows().length).toBe(2);
		h.type("");
		expect(h.summaries().length).toBe(2);
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("a grouped row keeps title, unread count, actions and active state", async () => {
	const h = harness(twoWorktrees, { a2: 3 }, "b1");
	try {
		await h.ui.refresh();
		const rows = h.rows();
		expect(textOf(find(rows[0], "session-title"))).toBe("Beta new");
		expect(has(rows[0], "is-active")).toBe(true);
		expect(all(rows[0], "session-action").length).toBe(2);
		expect(textOf(find(rows[2], "unread-count"))).toBe("3");
	} finally {
		h.ui.stop();
		h.restore();
	}
});
