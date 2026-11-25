import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { NOTES_KEY, NOTE_SAVE_MS, countWords, mountNotes, readNotes } from "./notes.js";
import { find, make, textOf } from "./test-dom.js";

const CSS = readFileSync(new URL("./notes.css", import.meta.url), "utf8");
function rule(selector) {
	const clean = CSS.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@import[^;]*;/g, "");
	const blocks = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		selector: m[1].trim().replace(/\s+/g, " "),
		body: m[2].trim(),
	}));
	const hit = blocks.find((b) => b.selector === selector);
	expect(hit).toBeDefined();
	return hit.body;
}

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

test("the dialog is 560px with the shared inset and a 220px resizable textarea", () => {
	const dialog = rule("dialog.project-dialog.notes-dialog");
	expect(dialog).toContain("width: min(560px, calc(100vw - 48px))");
	expect(dialog).toContain("padding: var(--p-space-3) var(--p-space-4) 0");
	const textarea = rule(".notes-input");
	expect(textarea).toContain("min-height: calc(220px * var(--scale))");
	expect(textarea).toContain("resize: vertical");
	expect(rule(".notes-footer")).toContain("justify-content: space-between");
	expect(rule(".notes-done")).toContain("min-block-size: calc(30px * var(--scale))");
	const h = harness();
	try {
		expect(find(h.dialog, "p-dialog-title").textContent).toBe("Notes");
	} finally {
		h.restore();
	}
});

test("the textarea invites a note", () => {
	const h = harness();
	try {
		expect(h.textarea.placeholder).toBe("Write a note for this session…");
	} finally {
		h.restore();
	}
});

test("the word count and Done share one footer row", () => {
	const h = harness();
	try {
		const footer = find(h.dialog, "notes-footer");
		const done = find(h.dialog, "notes-done");
		expect(footer.children).toEqual([h.count, done]);
		expect(h.dialog.children).not.toContain(h.count);
		expect(h.dialog.children).not.toContain(done);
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
