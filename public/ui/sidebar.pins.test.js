// Session pins. Fake DOM + fake localStorage + fake bridge; no network, no app.
import { expect, test } from "bun:test";
import { mount } from "./sidebar.js";
import { PINS_CAP, readPins } from "./sidebar-pins.js";
import { all, find, make, textOf } from "./test-dom.js";

const KEY = "perch.pins.v1";

function fakeStorage(initial = {}) {
	const data = { ...initial };
	return {
		data,
		getItem: (k) => (k in data ? data[k] : null),
		setItem: (k, v) => { data[k] = String(v); },
		removeItem: (k) => { delete data[k]; },
	};
}

function harness(sessions, stored) {
	const prevDoc = globalThis.document;
	const prevLS = globalThis.localStorage;
	globalThis.document = { createElement: (tag) => make(tag) };
	const storage = fakeStorage(stored);
	globalThis.localStorage = storage;
	const subs = new Set();
	const state = {
		sessions: sessions.slice(),
		activeId: null,
		get(key) { return this[key]; },
		set(key, value) {
			this[key] = value;
			for (const fn of Array.from(subs)) fn([key]);
		},
	};
	const ctx = {
		state,
		subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
		invoke: async (name) => (name === "unread.list" ? {} : true),
		command: async () => {},
	};
	const root = make("div");
	const ui = mount(root, ctx);
	const rows = () => all(root, "session-row");
	return {
		ui, state, storage, root, rows,
		titles: () => all(root, "session-title").map(textOf),
		chip: () => find(root, "session-pin-chip"),
		starFor: (id) => {
			const row = rows().find((r) => r.getAttribute("data-session-id") === id);
			return row ? find(row, "session-pin") : null;
		},
		emit: () => { for (const fn of Array.from(subs)) fn(["sessions"]); },
		restore() {
			globalThis.document = prevDoc;
			globalThis.localStorage = prevLS;
		},
	};
}

const three = [
	{ id: "a", title: "Alpha" },
	{ id: "b", title: "Beta" },
	{ id: "c", title: "Gamma" },
];

test("a star toggles aria-pressed, persists to storage, and reorders the row first", async () => {
	const h = harness(three);
	try {
		await h.ui.refresh();
		expect(h.titles()).toEqual(["Alpha", "Beta", "Gamma"]);
		const star = h.starFor("b");
		expect(star).not.toBe(null);
		expect(star.getAttribute("aria-pressed")).toBe("false");
		star.click();
		// persist-and-reorder assertion
		expect(readPins()).toEqual(["b"]);
		expect(h.titles()).toEqual(["Beta", "Alpha", "Gamma"]);
		expect(h.starFor("b").getAttribute("aria-pressed")).toBe("true");
		h.emit();
		expect(h.titles()).toEqual(["Beta", "Alpha", "Gamma"]);
		expect(h.starFor("b").getAttribute("aria-pressed")).toBe("true");
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("the Pinned chip shows only pinned rows and toggles back off", async () => {
	const h = harness(three);
	try {
		await h.ui.refresh();
		h.starFor("b").click();
		const chip = h.chip();
		expect(chip.getAttribute("aria-pressed")).toBe("false");
		chip.click();
		expect(chip.getAttribute("aria-pressed")).toBe("true");
		expect(h.titles()).toEqual(["Beta"]);
		chip.click();
		expect(chip.getAttribute("aria-pressed")).toBe("false");
		expect(h.titles()).toEqual(["Beta", "Alpha", "Gamma"]);
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("a deleted session loses its pin on the next list refresh", async () => {
	const h = harness(three);
	try {
		await h.ui.refresh();
		h.starFor("b").click();
		expect(readPins()).toEqual(["b"]);
		h.state.sessions = three.filter((s) => s.id !== "b");
		h.emit();
		// prune assertion
		expect(readPins()).toEqual([]);
		expect(h.storage.data[KEY]).toBe("[]");
		expect(h.starFor("b")).toBe(null);
		expect(h.titles()).toEqual(["Alpha", "Gamma"]);
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("malformed stored pins yield no stars and no phantom rows", async () => {
	const h = harness(three, { [KEY]: "{not json" });
	try {
		await h.ui.refresh();
		expect(readPins()).toEqual([]);
		expect(all(h.root, "session-pin").every((b) => b.getAttribute("aria-pressed") === "false")).toBe(true);
		expect(h.titles()).toEqual(["Alpha", "Beta", "Gamma"]);
		h.starFor("a").click();
		expect(h.titles()[0]).toBe("Alpha");
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("a pinned row leads its own group without reordering the groups", async () => {
	const h = harness([
		{ id: "a2", title: "Alpha two", worktree: "/r/a", updatedAt: 200 },
		{ id: "a1", title: "Alpha one", worktree: "/r/a", updatedAt: 100 },
		{ id: "b1", title: "Beta one", worktree: "/r/b", updatedAt: 300 },
	]);
	try {
		await h.ui.refresh();
		const alphaRows = () => {
			const group = all(h.root, "worktree-group")[1]; // beta is newer, so alpha is second
			return find(group, "worktree-rows").children.map((r) => textOf(find(r, "session-title")));
		};
		expect(alphaRows()).toEqual(["Alpha two", "Alpha one"]);
		h.starFor("a1").click();
		expect(alphaRows()).toEqual(["Alpha one", "Alpha two"]);
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("readPins ignores non-array values and caps at the named constant", () => {
	const prev = globalThis.localStorage;
	try {
		globalThis.localStorage = fakeStorage({ [KEY]: '{"a":true}' });
		expect(readPins()).toEqual([]);
		const many = Array.from({ length: PINS_CAP + 5 }, (_, i) => "s" + i);
		globalThis.localStorage = fakeStorage({ [KEY]: JSON.stringify(many) });
		expect(readPins()).toEqual(many.slice(0, PINS_CAP));
	} finally {
		globalThis.localStorage = prev;
	}
});
