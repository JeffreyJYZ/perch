// Session archive. Fake DOM + fake localStorage + fake bridge; no network, no app.
import { expect, test } from "bun:test";
import { mount } from "./sidebar.js";
import { ARCHIVE_CAP, ARCHIVE_OPEN_NOTE, readArchive } from "./sidebar-archive.js";
import { all, find, make, textOf } from "./test-dom.js";

const KEY = "perch.archive.v1";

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
	return {
		ui, state, storage, root,
		titles: () => all(root, "session-title").map(textOf),
		rows: () => all(root, "session-row"),
		row: (id) => all(root, "session-row").find((r) => r.getAttribute("data-session-id") === id),
		chip: () => find(root, "session-archive-chip"),
		actionFor: (id) => {
			const row = all(root, "session-row").find((r) => r.getAttribute("data-session-id") === id);
			return row ? find(row, "session-archive") : null;
		},
		note: () => textOf(find(root, "control-note")),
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

test("archive hides a row from All, the Archived chip shows only it, unarchive restores position", async () => {
	const h = harness(three);
	try {
		await h.ui.refresh();
		expect(h.titles()).toEqual(["Alpha", "Beta", "Gamma"]);
		h.actionFor("b").click();
		expect(readArchive()).toEqual(["b"]);
		// hidden-from-All assertion
		expect(h.titles()).toEqual(["Alpha", "Gamma"]); // Beta is gone from All
		const chip = h.chip();
		expect(chip.getAttribute("aria-pressed")).toBe("false");
		chip.click();
		expect(chip.getAttribute("aria-pressed")).toBe("true");
		expect(h.titles()).toEqual(["Beta"]); // Archived lists only it
		h.actionFor("b").click(); // Unarchive while the row is visible
		expect(readArchive()).toEqual([]);
		chip.click(); // back to All
		// restore assertion
		expect(h.titles()).toEqual(["Alpha", "Beta", "Gamma"]); // Beta back in its slot
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("opening an archived row unarchives it once and states why", async () => {
	const h = harness(three);
	try {
		await h.ui.refresh();
		h.actionFor("b").click();
		expect(h.titles()).toEqual(["Alpha", "Gamma"]);
		h.chip().click(); // Archived view, the only place the row is visible
		find(h.row("b"), "session-title").click();
		expect(readArchive()).toEqual([]);
		expect(h.note()).toBe(ARCHIVE_OPEN_NOTE);
		h.chip().click(); // back to All
		expect(h.titles()).toEqual(["Alpha", "Beta", "Gamma"]);
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("a deleted session loses its archive id on the next list refresh", async () => {
	const h = harness(three);
	try {
		await h.ui.refresh();
		h.actionFor("b").click();
		expect(readArchive()).toEqual(["b"]);
		h.state.sessions = three.filter((s) => s.id !== "b");
		h.emit();
		expect(readArchive()).toEqual([]);
		expect(h.storage.data[KEY]).toBe("[]");
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("the Pinned chip does not prune the archive of non-pinned sessions", async () => {
	const h = harness(three);
	try {
		await h.ui.refresh();
		h.actionFor("b").click();
		expect(readArchive()).toEqual(["b"]);
		const pinChip = find(h.root, "session-pin-chip");
		pinChip.click(); // Pinned-only, but b is not pinned
		expect(readArchive()).toEqual(["b"]); // archive untouched by the chip filter
		pinChip.click();
		expect(h.titles()).toEqual(["Alpha", "Gamma"]);
	} finally {
		h.ui.stop();
		h.restore();
	}
});

test("malformed storage yields no archive, non-array yields none, and the set is capped", () => {
	const prev = globalThis.localStorage;
	try {
		globalThis.localStorage = fakeStorage({ [KEY]: "{not json" });
		expect(readArchive()).toEqual([]);
		globalThis.localStorage = fakeStorage({ [KEY]: '{"b":true}' });
		expect(readArchive()).toEqual([]);
		const many = Array.from({ length: ARCHIVE_CAP + 5 }, (_, i) => "s" + i);
		globalThis.localStorage = fakeStorage({ [KEY]: JSON.stringify(many) });
		expect(readArchive()).toEqual(many.slice(0, ARCHIVE_CAP));
	} finally {
		globalThis.localStorage = prev;
	}
});

test("the row action toggles its label between Archive and Unarchive", async () => {
	const h = harness(three);
	try {
		await h.ui.refresh();
		const action = () => h.actionFor("b");
		expect(action().textContent).toBe("Archive");
		expect(action().getAttribute("aria-label")).toBe("Archive Beta");
		action().click();
		h.chip().click(); // Archived view keeps the row visible
		expect(h.actionFor("b").textContent).toBe("Unarchive");
		h.actionFor("b").click(); // Unarchive
		expect(h.actionFor("b")).toBe(null);
		h.chip().click(); // back to All
		expect(h.actionFor("b").textContent).toBe("Archive");
	} finally {
		h.ui.stop();
		h.restore();
	}
});
