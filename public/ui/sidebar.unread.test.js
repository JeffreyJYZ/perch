// Sidebar unread dots. Fake DOM and fake bridge; no network, no real app.
import { expect, test } from "bun:test";
import { mount } from "./sidebar.js";
import { find, make, textOf } from "./test-dom.js";

function harness(counts = {}) {
	const previous = globalThis.document;
	globalThis.document = { createElement: (tag) => make(tag) };
	const subs = new Set();
	const emit = (keys) => {
		for (const fn of Array.from(subs)) fn(keys);
	};
	const state = {
		sessions: [
			{ id: "s1", title: "One" },
			{ id: "s2", title: "Two" },
		],
		activeId: "s1",
		get(key) {
			return this[key];
		},
		set(key, value) {
			this[key] = value;
			emit([key]);
		},
	};
	const calls = [];
	const ctx = {
		state,
		subscribe(fn) {
			subs.add(fn);
			return () => subs.delete(fn);
		},
		invoke: async (name, args) => {
			calls.push([name, args]);
			if (name === "unread.list") return { ...counts };
			return true;
		},
		command: async (name, args) => {
			calls.push([name, args]);
			if (name === "session.select") state.set("activeId", args.id);
		},
	};
	const root = make("div");
	const ui = mount(root, ctx);
	const rows = () => find(root, "session-list").children;
	return {
		root,
		state,
		calls,
		ui,
		rows,
		counts,
		emit,
		restore: () => {
			globalThis.document = previous;
		},
	};
}

test("a non-open session shows a dot with its event count; the open one does not", async () => {
	const h = harness({ s1: 0, s2: 5 });
	try {
		await h.ui.refresh();
		expect(find(h.rows()[0], "unread-dot")).toBe(null);
		const dot = find(h.rows()[1], "unread-dot");
		expect(textOf(dot)).toBe("5");
		expect(dot.getAttribute("aria-label")).toBe("5 new events");
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("opening a session clears its dot and marks both sessions seen", async () => {
	const h = harness({ s1: 0, s2: 3 });
	try {
		await h.ui.refresh();
		expect(textOf(find(h.rows()[1], "unread-dot"))).toBe("3");
		find(h.rows()[1], "session-title").click();
		for (let i = 0; i < 6; i++) await Promise.resolve();
		expect(h.state.activeId).toBe("s2");
		expect(find(h.rows()[1], "unread-dot")).toBe(null);
		expect(h.calls.some(([name, args]) => name === "unread.seen" && args.id === "s2")).toBe(true);
		expect(h.calls.some(([name, args]) => name === "unread.seen" && args.id === "s1")).toBe(true);
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("the open session never draws a dot; new events redraw a closed one", async () => {
	const h = harness({ s1: 4, s2: 0 });
	try {
		await h.ui.refresh();
		// The active session never draws a dot, even with events after its cursor.
		expect(find(h.rows()[0], "unread-dot")).toBe(null);
		expect(find(h.rows()[1], "unread-dot")).toBe(null);
		h.counts.s2 = 2;
		await h.ui.refresh();
		expect(textOf(find(h.rows()[1], "unread-dot"))).toBe("2");
	} finally {
		h.ui.stop();
		h.restore();
	}
});
