// The palette must be scannable: every row states what it does and its chord, each
// section opens with one head, the selected row carries the accent bar, and an
// unmatched query says so instead of leaving the panel blank.

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, has, make, textOf } from "./test-dom.js";
import { mount as mountPalette } from "./palette.js";
import { drawRows, EMPTY_HINT } from "./palette-rows.js";
import { PALETTE_LINK, ensurePaletteStyles } from "./palette-sheet.js";

function harness({ settings, sessions = [] } = {}) {
	const savedDocument = globalThis.document;
	const node = (tag) => {
		const n = make(tag);
		n.focus = () => {
			globalThis.document.activeElement = n;
		};
		return n;
	};
	const prompt = node("textarea");
	const head = node("head");
	globalThis.document = {
		head,
		documentElement: node("html"),
		activeElement: null,
		createElement: node,
		getElementById: (id) => (id === "prompt" ? prompt : null),
	};
	const values = { activeId: "s1", turn: "idle", sessions, settings };
	const ctx = {
		state: {
			get: (key) => values[key],
			set: (key, value) => {
				values[key] = value;
			},
		},
		command: () => Promise.resolve(),
		invoke: async () => undefined,
	};
	const host = node("div");
	const palette = mountPalette(host, ctx);
	palette.open();
	return {
		host,
		palette,
		doc: globalThis.document,
		type(query) {
			palette.input.value = query;
			palette.input.fire("input");
		},
		restore() {
			// Cancel the 120ms search debounce before the stub document leaves: a timer that
			// outlives this file fires its draw against the next file's document and throws.
			palette.close();
			globalThis.document = savedDocument;
		},
	};
}

test("a row states its label, its sentence, and the chord in force", () => {
	const h = harness();
	try {
		const row = h.palette.rows()[0];
		const panel = find(h.host, "pick-dialog");
		expect(find(panel, "p-dialog-head")).toBeTruthy();
		expect(find(panel, "p-dialog-title").textContent).toBe("Commands");
		expect(find(panel, "p-dialog-close")).toBeTruthy();
		expect(textOf(find(row, "pick-label"))).toBe("New session");
		expect(textOf(find(row, "pick-desc"))).toBe("Start a session in this project");
		expect(textOf(find(row, "pick-key"))).toBe("⌘T");
		expect(textOf(find(row, "pick-key"))).not.toContain("+");
		const settings = h.palette.rows().find((node) => node.getAttribute("aria-label") === "Settings");
		expect(textOf(find(settings, "pick-key"))).toBe("⌘,");
	} finally {
		h.restore();
	}
});

test("a saved rebind keeps its letters and takes the keycap presentation", () => {
	const h = harness({ settings: { keybinds: { chords: { newSession: "mod+y" } } } });
	try {
		expect(textOf(find(h.palette.rows()[0], "pick-key"))).toBe("⌘Y");
	} finally {
		h.restore();
	}
});

test("each section opens with exactly one head, in first-seen order", () => {
	const h = harness({ sessions: [{ id: "s2", title: "Two", worktree: "w" }] });
	try {
		const list = find(h.host, "pick-list");
		expect(all(list, "pick-section").map(textOf)).toEqual(["Actions", "Sessions"]);
	} finally {
		h.restore();
	}
	const entries = [
		{ section: "Actions", label: "a" },
		{ section: "Sessions", label: "b" },
		{ section: "Actions", label: "c" },
	];
	const list = make("div");
	const saved = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const rows = drawRows(list, entries, "", () => {});
		expect(rows).toHaveLength(3);
		expect(all(list, "pick-section").map(textOf)).toEqual(["Actions", "Sessions"]);
	} finally {
		globalThis.document = saved;
	}
});

test("the list fades only while it overflows", () => {
	const h = harness();
	try {
		const list = find(h.host, "pick-list");
		list.scrollHeight = 900;
		list.clientHeight = 400;
		h.palette.input.fire("input");
		expect(has(list, "pick-scrolls")).toBe(true);
		list.scrollHeight = 300;
		h.palette.input.fire("input");
		expect(has(list, "pick-scrolls")).toBe(false);
	} finally {
		h.restore();
	}
});

test("End selects the last row and Home selects the first", () => {
	const h = harness();
	try {
		const last = h.palette.rows().length - 1;
		h.palette.input.fire("keydown", { key: "End" });
		expect(h.palette.rows()[last].getAttribute("aria-selected")).toBe("true");
		expect(h.palette.rows()[0].getAttribute("aria-selected")).toBe("false");
		expect(h.palette.input.getAttribute("aria-activedescendant")).toBe(`palette-row-${last}`);
		h.palette.input.fire("keydown", { key: "Home" });
		expect(h.palette.rows()[0].getAttribute("aria-selected")).toBe("true");
		expect(h.palette.input.getAttribute("aria-activedescendant")).toBe("palette-row-0");
	} finally {
		h.restore();
	}
});

test("the selected row carries the accent bar and the one before it does not", () => {
	const h = harness();
	try {
		expect(has(h.palette.rows()[0], "pick-accent-bar")).toBe(true);
		h.palette.input.fire("keydown", { key: "ArrowDown" });
		expect(has(h.palette.rows()[0], "pick-accent-bar")).toBe(false);
		expect(has(h.palette.rows()[1], "pick-accent-bar")).toBe(true);
	} finally {
		h.restore();
	}
});

test('an unmatched query draws the copy with the query and one hint', () => {
	const h = harness();
	try {
		h.type("zzzz");
		expect(h.palette.rows()).toHaveLength(0);
		const copy = find(h.host, "pick-none-copy");
		expect(textOf(copy)).toBe('No commands match "zzzz".');
		expect(textOf(find(h.host, "pick-none-hint"))).toBe(EMPTY_HINT);
	} finally {
		h.restore();
	}
});

test("two mounts leave one palette sheet link even when children has no .some", () => {
	const saved = globalThis.document;
	const head = make("head");
	// The page's head.children is an HTMLCollection: array-like, no .some method.
	head.children.some = undefined;
	globalThis.document = { head, createElement: make };
	try {
		ensurePaletteStyles(globalThis.document);
		ensurePaletteStyles(globalThis.document);
		const links = head.children.filter((node) => node.id === PALETTE_LINK);
		expect(links).toHaveLength(1);
		expect(links[0].getAttribute("href")).toBe("/ui/overlay-palette.css");
	} finally {
		globalThis.document = saved;
	}
});

test("the sheet spends tokens, never literals or a shadow", () => {
	const css = readFileSync(new URL("./overlay-palette.css", import.meta.url), "utf8");
	expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
	expect(css).not.toMatch(/box-shadow|backdrop-filter|blur\(/);
	expect(css).toContain("var(--p-bg-panel)");
	expect(css).toContain("var(--p-line)");
});
