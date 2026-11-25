// Global overlay tests on the small DOM: no app launch, no cursor, no network.
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { mount } from "./session-search.js";
import { ACTIONS } from "./palette.js";

function hit(id, title, line, start) {
	return { id, title, worktree: `/w/${id}`, source: "assistant", line, at: 2, start };
}

function harness(answer, { pending = false } = {}) {
	const savedDocument = globalThis.document;
	let doc;
	const node = (tag) => {
		const n = make(tag);
		n.focus = () => {
			doc.activeElement = n;
		};
		return n;
	};
	const invoker = node("button");
	doc = {
		documentElement: node("html"),
		body: node("body"),
		head: node("head"),
		activeElement: null,
		createElement: node,
		getElementById: () => null,
	};
	globalThis.document = doc;
	doc.activeElement = invoker;
	const calls = [];
	const issued = [];
	const found = [];
	const ctx = {
		searchDelay: 0,
		invoke: async (name, args) => {
			calls.push([name, args]);
			if (pending) return await new Promise(() => {});
			return answer;
		},
		command: async (name, payload) => {
			issued.push([name, payload]);
		},
	};
	const controls = { search: { find: (text) => found.push(text) } };
	ctx.searchBar = controls.search; // search.js publishes this seam at mount
	const overlay = mount(ctx, controls);
	return {
		doc,
		invoker,
		overlay,
		calls,
		issued,
		found,
		async query(text) {
			overlay.open();
			overlay.input.value = text;
			overlay.input.fire("input");
			await Bun.sleep(5);
		},
		restore() {
			globalThis.document = savedDocument;
		},
	};
}

const two = {
	ok: true,
	total: 2,
	more: 0,
	hits: [hit("s1", "First", "needle in first", 0), hit("s2", "Second", "the needle answer", 4)],
};

test("two sessions draw two groups and a highlighted match, with no invented rows", async () => {
	const h = harness(two);
	try {
		await h.query("needle");
		expect(h.calls).toEqual([["sessions.search", { query: "needle" }]]);
		expect(all(h.overlay.results, "session-search-group")).toHaveLength(2);
		expect(h.overlay.rows()).toHaveLength(2);
		expect(textOf(h.overlay.results)).toContain("/w/s1");
		expect(textOf(h.overlay.results)).toContain("/w/s2");
		expect(textOf(find(h.overlay.results, "session-search-hit"))).toBe("needle");
	} finally {
		h.restore();
	}
});

test("the cap reports the remainder as N more without adding a fake row", async () => {
	const h = harness({ ...two, more: 5, total: 7 });
	try {
		await h.query("needle");
		expect(textOf(h.overlay.more)).toBe("5 more");
		expect(h.overlay.rows()).toHaveLength(2);
	} finally {
		h.restore();
	}
});

test("Enter issues session.open for the selected hit and lands on the matched line", async () => {
	const h = harness(two);
	try {
		await h.query("needle");
		h.overlay.input.fire("keydown", { key: "ArrowDown" });
		h.overlay.input.fire("keydown", { key: "Enter" });
		await Bun.sleep(0);
		expect(h.issued).toContainEqual(["session.open", { id: "s2" }]);
		expect(h.found).toContain("the needle answer");
	} finally {
		h.restore();
	}
});

test("no matches is an explicit state with no rows", async () => {
	const h = harness({ ok: true, hits: [], total: 0, more: 0 });
	try {
		await h.query("zzzz");
		expect(textOf(h.overlay.status)).toBe("No matches. Try a different search term.");
		expect(h.overlay.rows()).toHaveLength(0);
		expect(textOf(h.overlay.more)).toBe("");
	} finally {
		h.restore();
	}
});

test("an empty query asks nothing and a pending query shows Searching", async () => {
	const empty = harness(two);
	try {
		empty.overlay.open();
		empty.overlay.input.fire("input");
		await Bun.sleep(5);
		expect(textOf(empty.overlay.status)).toBe("Enter text to search every session.");
		expect(empty.calls).toHaveLength(0);
		expect(empty.overlay.rows()).toHaveLength(0);
	} finally {
		empty.restore();
	}
	const pending = harness(two, { pending: true });
	try {
		pending.overlay.open();
		pending.overlay.input.value = "needle";
		pending.overlay.input.fire("input");
		await Bun.sleep(5);
		expect(textOf(pending.overlay.status)).toBe("Searching…");
		expect(pending.overlay.rows()).toHaveLength(0);
	} finally {
		pending.restore();
	}
});

test("the palette's Search all sessions row opens this overlay", () => {
	const row = ACTIONS.find((action) => action.label === "Search all sessions");
	expect(row).toBeDefined();
	let opened = 0;
	row.action({ sessionSearch: { open: () => { opened += 1; } } });
	expect(opened).toBe(1);
});

test("Escape closes the stub dialog and returns focus to the invoker", async () => {
	const h = harness(two);
	try {
		h.overlay.open();
		expect(h.overlay.isOpen()).toBe(true);
		h.overlay.input.fire("keydown", { key: "Escape" });
		expect(h.overlay.isOpen()).toBe(false);
		expect(h.doc.activeElement).toBe(h.invoker);
	} finally {
		h.restore();
	}
});
