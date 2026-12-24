// Session search on the rail. Fake DOM and fake bridge; no network, no real app.
import { expect, test } from "bun:test";
import { mount } from "./sidebar.js";
import { all, find, make, textOf } from "./test-dom.js";

function harness() {
	const previous = globalThis.document;
	globalThis.document = { createElement: (tag) => make(tag) };
	const subs = new Set();
	const state = {
		sessions: [
			{ id: "s1", title: "Poll worker latency", worktree: "/repo/main" },
			{ id: "s2", title: "Two", worktree: "/repo/dev" },
			{ id: "s3", title: "Three", worktree: "/repo/release" },
		],
		activeId: "s1",
		get(key) {
			return this[key];
		},
		set(key, value) {
			this[key] = value;
			for (const fn of Array.from(subs)) fn([key]);
		},
	};
	const calls = { invoke: [], command: [] };
	const ctx = {
		state,
		subscribe(fn) {
			subs.add(fn);
			return () => subs.delete(fn);
		},
		invoke: async (name) => {
			calls.invoke.push(name);
			if (name === "unread.list") return {};
			return true;
		},
		command: async (name) => {
			calls.command.push(name);
		},
	};
	const root = make("div");
	const ui = mount(root, ctx);
	const filter = find(root, "session-filter");
	const list = find(root, "session-list");
	const type = (text) => {
		filter.value = text;
		filter.fire("input");
	};
	return {
		ui,
		filter,
		list,
		type,
		calls,
		// Rows can live inside <details> wrappers; find them at any depth.
		rows: () => all(list, "session-row"),
		restore: () => {
			globalThis.document = previous;
		},
	};
}

test("the filter is a labelled search field and never issues a command", async () => {
	const h = harness();
	try {
		await h.ui.refresh();
		expect(h.filter.type).toBe("search");
		expect(h.filter.placeholder).toBe("Search sessions");
		expect(h.filter.getAttribute("aria-label")).toBe("Search sessions");
		h.type("poll");
		expect(h.calls.command.length).toBe(0);
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test('typing "poll" leaves the one matching row, case-insensitively', async () => {
	const h = harness();
	try {
		await h.ui.refresh();
		expect(h.rows().length).toBe(3);
		h.type("poll");
		expect(h.rows().length).toBe(1);
		expect(textOf(find(h.rows()[0], "session-title"))).toBe("Poll worker latency");
		h.type("POLL");
		expect(h.rows().length).toBe(1);
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("the filter matches worktree and id, not just title", async () => {
	const h = harness();
	try {
		await h.ui.refresh();
		h.type("dev");
		expect(h.rows().length).toBe(1);
		expect(textOf(find(h.rows()[0], "session-title"))).toBe("Two");
		h.type("s3");
		expect(h.rows().length).toBe(1);
		expect(textOf(find(h.rows()[0], "session-title"))).toBe("Three");
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test('a query with no match draws the single muted sentence', async () => {
	const h = harness();
	try {
		await h.ui.refresh();
		h.type("zzz");
		expect(h.rows().length).toBe(0);
		const line = find(h.list, "session-empty");
		expect(textOf(line)).toBe('No session matches "zzz".');
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("Escape clears the filter, restores the list and returns focus", async () => {
	const h = harness();
	try {
		await h.ui.refresh();
		h.type("zzz");
		expect(textOf(find(h.list, "session-empty"))).toBe('No session matches "zzz".');
		h.filter.fire("keydown", { key: "Escape" });
		expect(h.filter.value).toBe("");
		expect(h.rows().length).toBe(3);
		expect(find(h.list, "session-empty")).toBe(null);
		expect(h.list.focused).toBe(true);
		expect(h.calls.command.length).toBe(0);
	} finally {
		h.ui.stop();
		h.restore();
	}
});
