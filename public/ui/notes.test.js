import { expect, test } from "bun:test";
import { NOTES_KEY, NOTE_SAVE_MS, countWords, mountNotes, readNotes } from "./notes.js";
import { find, make, textOf } from "./test-dom.js";

function storage(initial = {}) {
	const data = new Map(Object.entries(initial));
	return {
		getItem: (k) => (data.has(k) ? data.get(k) : null),
		setItem: (k, v) => data.set(k, String(v)),
	};
}

function harness(initial = {}, firstKey = "/work/a") {
	const prevDoc = globalThis.document;
	const prevLS = globalThis.localStorage;
	let key = firstKey;
	const ls = storage(initial);
	globalThis.document = { createElement: make };
	globalThis.localStorage = ls;
	const root = make("div");
	const notes = mountNotes(root, {}, () => key);
	const dialog = find(root, "notes-dialog");
	dialog.showModal = () => {
		dialog.open = true;
	};
	dialog.close = () => {
		dialog.open = false;
		dialog.fire("close");
	};
	return {
		ls,
		notes,
		dialog,
		textarea: find(root, "notes-input"),
		count: find(root, "notes-count"),
		setKey(next) {
			key = next;
		},
		restore() {
			globalThis.document = prevDoc;
			globalThis.localStorage = prevLS;
		},
	};
}

test("notes round-trip per worktree with a live word count and Escape flush", () => {
	const h = harness();
	try {
		expect(h.notes.button.title).toContain("worktree");
		h.notes.open();
		expect(h.dialog.open).toBe(true);
		h.textarea.value = "one two  three";
		h.textarea.fire("input");
		expect(textOf(h.count)).toBe("3 words");
		expect(countWords("one two  three")).toBe(3);
		h.dialog.fire("cancel");
		expect(h.dialog.open).toBe(false);
		expect(JSON.parse(h.ls.getItem(NOTES_KEY))["/work/a"]).toBe("one two  three");
		h.setKey("/work/b");
		h.notes.open();
		expect(h.textarea.value).toBe("");
		h.setKey("/work/a");
		h.notes.open();
		expect(h.textarea.value).toBe("one two  three");
		expect(textOf(h.count)).toBe("3 words");
	} finally {
		h.restore();
	}
});

test("notes save debounced, not on every keystroke", async () => {
	const h = harness();
	try {
		h.notes.open();
		h.textarea.value = "debounced";
		h.textarea.fire("input");
		expect(h.ls.getItem(NOTES_KEY)).toBeNull();
		await new Promise((resolve) => setTimeout(resolve, NOTE_SAVE_MS + 40));
		expect(JSON.parse(h.ls.getItem(NOTES_KEY))["/work/a"]).toBe("debounced");
	} finally {
		h.restore();
	}
});

test("corrupt notes storage yields no notes", () => {
	const h = harness({ [NOTES_KEY]: "{not json" });
	try {
		expect(readNotes()).toEqual({});
		expect(h.ls.getItem(NOTES_KEY)).toBe("{not json");
	} finally {
		h.restore();
	}
});
