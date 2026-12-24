// Home search: fake DOM and fake bridge, no app launch and no network. The
// filter reuses the rail's visible()/noMatch() rule; these tests pin that the
// draw is pure (no backend call) and that `/` yields to the composer.

import { expect, test } from "bun:test";
import { mount } from "./home.js";
import { all, find, make, textOf } from "./test-dom.js";

const SESSIONS = [
	{ id: "s1", title: "Poll worker latency", worktree: "/repo/main" },
	{ id: "s2", title: "Two", worktree: "/repo/dev" },
	{ id: "s3", title: "Three", worktree: "/repo/release" },
];

function harness({ sessions = SESSIONS, activeId = null } = {}) {
	const previous = globalThis.document;
	const docListeners = {};
	globalThis.document = {
		createElement: make,
		activeElement: null,
		addEventListener: (type, fn) => (docListeners[type] ||= []).push(fn),
	};
	const subs = new Set();
	const calls = { command: [], invoke: [] };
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
			subs.add(fn);
			return () => subs.delete(fn);
		},
		command: (name, payload) => calls.command.push([name, payload]),
		invoke: async (name) => {
			calls.invoke.push(name);
			return true;
		},
	};
	const root = make("div");
	const view = mount(root, ctx);
	const filter = find(root, "home-search");
	const list = find(root, "home-list");
	const type = (text) => {
		filter.value = text;
		filter.fire("input");
	};
	const emit = (keys) => {
		for (const fn of [...subs]) fn(keys);
	};
	return {
		view,
		root,
		filter,
		list,
		type,
		calls,
		rows: () => all(list, "home-row"),
		titles: () => all(list, "home-title").map(textOf),
		fireDoc(typeName, ev = {}) {
			let prevented = false;
			const event = { preventDefault: () => (prevented = true), target: null, ...ev };
			for (const fn of docListeners[typeName] || []) fn(event);
			return prevented;
		},
		setActive(next) {
			activeId = next;
			emit(["activeId"]);
		},
		restore: () => {
			globalThis.document = previous;
		},
	};
}

test("typing narrows the list to the matching title, with no backend call", () => {
	const h = harness();
	try {
		expect(h.filter).not.toBeNull();
		expect(h.rows()).toHaveLength(3);
		h.type("poll");
		expect(h.titles()).toEqual(["Poll worker latency"]);
		expect(h.calls.command).toEqual([]);
		expect(h.calls.invoke).toEqual([]);
	} finally {
		h.restore();
	}
});

test("the rail rule matches worktree and id, not just title", () => {
	const h = harness();
	try {
		h.type("dev");
		expect(h.titles()).toEqual(["Two"]);
		h.type("s3");
		expect(h.titles()).toEqual(["Three"]);
	} finally {
		h.restore();
	}
});

test("a query with no match draws one line naming the query", () => {
	const h = harness();
	try {
		h.type("zzz");
		expect(h.rows()).toHaveLength(0);
		expect(textOf(find(h.list, "home-empty"))).toBe('No session matches "zzz".');
	} finally {
		h.restore();
	}
});

test("Escape clears the field, restores the list and keeps focus, no backend call", () => {
	const h = harness();
	try {
		h.type("zzz");
		expect(textOf(find(h.list, "home-empty"))).toBe('No session matches "zzz".');
		h.filter.fire("keydown", { key: "Escape" });
		expect(h.filter.value).toBe("");
		expect(h.rows()).toHaveLength(3);
		expect(find(h.list, "home-empty")).toBeNull();
		expect(h.filter.focused).toBe(true);
		expect(h.calls.command).toEqual([]);
		expect(h.calls.invoke).toEqual([]);
	} finally {
		h.restore();
	}
});

test("clearing the field restores the exact original rows without another call", () => {
	const h = harness();
	try {
		const before = h.titles();
		h.type("Two");
		expect(h.titles()).toEqual(["Two"]);
		h.type("");
		expect(h.titles()).toEqual(before);
		expect(h.calls.command).toEqual([]);
		expect(h.calls.invoke).toEqual([]);
	} finally {
		h.restore();
	}
});

test("the field appears only when sessions exist", () => {
	const h = harness({ sessions: [] });
	try {
		expect(find(h.root, "home-search")).toBeNull();
		expect(h.root.hidden).toBe(true);
	} finally {
		h.restore();
	}
});

test("`/` focuses the field only while home is showing", () => {
	const h = harness();
	try {
		expect(h.fireDoc("keydown", { key: "/", target: { tagName: "BODY" } })).toBe(true);
		expect(h.filter.focused).toBe(true);
		// A key already inside a text field is left alone.
		h.filter.focused = false;
		expect(h.fireDoc("keydown", { key: "/", target: h.filter })).toBe(false);
		expect(h.filter.focused).toBe(false);
	} finally {
		h.restore();
	}
});

test("`/` does not steal the composer slash once a session is active", () => {
	const h = harness();
	try {
		expect(h.fireDoc("keydown", { key: "/", target: { tagName: "BODY" } })).toBe(true);
		h.setActive("s1");
		expect(find(h.root, "home-search")).toBeNull();
		expect(h.fireDoc("keydown", { key: "/", target: { tagName: "BODY" } })).toBe(false);
	} finally {
		h.restore();
	}
});
