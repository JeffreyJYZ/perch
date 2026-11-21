// The Reference session row inserts a token at the composer caret and focuses it.

import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount as mountPalette } from "./palette.js";

function harness() {
	const savedDocument = globalThis.document;
	const node = (tag) => {
		const n = make(tag);
		n.focus = () => {
			globalThis.document.activeElement = n;
		};
		return n;
	};
	const prompt = node("textarea");
	globalThis.document = {
		documentElement: node("html"),
		activeElement: null,
		createElement: node,
		getElementById: (id) => (id === "prompt" ? prompt : null),
	};
	const values = { activeId: "s1", turn: "idle", sessions: [] };
	const issued = [];
	const ctx = {
		state: {
			get: (key) => values[key],
			set: (key, value) => {
				values[key] = value;
			},
		},
		command: (name, payload) => {
			issued.push([name, payload]);
		},
	};
	const host = node("div");
	const palette = mountPalette(host, ctx);
	palette.open();
	return {
		palette,
		prompt,
		issued,
		select(label) {
			palette.input.value = label;
			palette.input.fire("input");
			return palette.rows()[0];
		},
		restore() {
			globalThis.document = savedDocument;
		},
	};
}

const token = "@session:s1";

test("the Reference session row inserts the token at the caret, focuses the composer, sends nothing", () => {
	const h = harness();
	try {
		const row = h.select("Reference session");
		expect(row).toBeDefined();
		h.prompt.value = "before after";
		h.prompt.selectionStart = 7;
		h.prompt.selectionEnd = 7;
		row.fire("click");
		expect(h.prompt.value).toBe(`before ${token}after`);
		expect(h.prompt.selectionStart).toBe(7 + token.length);
		expect(h.prompt.selectionEnd).toBe(7 + token.length);
		expect(globalThis.document.activeElement).toBe(h.prompt);
		expect(h.issued).toEqual([]);
	} finally {
		h.restore();
	}
});

test("with an empty composer the row inserts a bare token", () => {
	const h = harness();
	try {
		h.select("Reference session").fire("click");
		expect(h.prompt.value).toBe(token);
		expect(globalThis.document.activeElement).toBe(h.prompt);
	} finally {
		h.restore();
	}
});
