// Wave 110: the scroll box starts at its first row in both themes. No centring
// chain from the welcome surface, no in-scroll copy of the session title.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, find, make, textOf } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";
import { scrollTranscriptBottom } from "./transcript-bottom.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const SHEET = read("transcript.css");
const TOKENS = read("tokens.css");
const ROOT_TOP = 120;
// The gutter is a token reference now; read its live number from the token sheet.
const PAD = Number(/--p-space-6:\s*(\d+)px/.exec(TOKENS)[1]);

function harness(theme = "dark") {
	const previous = globalThis.document;
	const doc = {
		createElement: make,
		createTextNode(value) { const node = make("text"); node.textContent = value; return node; },
		documentElement: { dataset: { theme } },
	};
	globalThis.document = doc;
	const ctx = { subs: new Set(), subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); } };
	const state = mountState({}, ctx);
	const items = [{ kind: "user", text: "first row" }, { kind: "assistant", text: "second row" }];
	state.patch({ activeId: "s1", items, sessions: [{ id: "s1", title: "Transcript row tour" }] });
	const root = make("div");
	root.clientHeight = 500;
	root.scrollHeight = 1400;
	root.scrollTop = 0;
	const view = mountTranscript(root, ctx);
	return { root, view, state, doc: { ...doc, getElementById: () => root }, restore() { globalThis.document = previous; } };
}

/** The `.transcript` rule with comments stripped, so prose cannot fake a declaration. */
function block() {
	const raw = /\.transcript\s*\{([^}]*)\}/.exec(SHEET)?.[1] ?? "";
	return raw.replace(/\/\*[\s\S]*?\*\//g, "");
}

// A centring declaration on the scroll box contributes the void the frame showed.
function centred() {
	return /align-content:\s*center|justify-content:\s*center|place-content:\s*center/.test(block());
}

function layout(root, items) {
	const voidTop = centred() ? 340 : 0;
	root.getBoundingClientRect = () => ({ top: ROOT_TOP, bottom: ROOT_TOP + root.clientHeight });
	let cursor = ROOT_TOP + PAD + voidTop;
	for (const node of items) {
		const top = cursor;
		node.getBoundingClientRect = () => ({ top, bottom: top + 100 });
		cursor += 116;
	}
}

test("the first row sits at scroll-top plus padding in both themes", () => {
	for (const theme of ["dark", "light"]) {
		const h = harness(theme);
		try {
			const rows = all(h.root, "tr-item");
			layout(h.root, rows);
			const scrollTop = h.root.getBoundingClientRect().top;
			const firstTop = rows[0].getBoundingClientRect().top;
			expect(Math.abs(firstTop - (scrollTop + PAD)), `${theme} first row offset`).toBeLessThanOrEqual(1);
		} finally {
			h.restore();
		}
	}
});

test("the scroll box does not own a welcome centring chain", () => {
	const rule = block();
	expect(rule).not.toMatch(/align-content:\s*center|justify-content:\s*center|place-content:\s*center/);
	expect(rule).toContain("display: block");
	expect(rule).toContain("align-content: normal");
});

test("no session title is duplicated inside the scroll area", () => {
	expect(SHEET).toContain(".transcript > .tr-session-title");
	expect(SHEET).toContain(".transcript > h1");
	const h = harness();
	try {
		const headings = all(h.root, "tr-session-title").concat(all(h.root, "onboarding-title"));
		expect(headings).toEqual([]);
		for (const node of all(h.root, "tr-item")) {
			expect(textOf(node)).not.toContain("Transcript row tour");
		}
	} finally {
		h.restore();
	}
});

test("scrolling, bottom-pinning and the transcript-bottom seam still work", () => {
	const h = harness();
	try {
		h.root.scrollTop = h.root.scrollHeight - h.root.clientHeight;
		h.root.fire("scroll");
		expect(h.view.following()).toBe(true);
		h.state.set("items", [...h.state.get("items"), { kind: "note", text: "new" }]);
		expect(h.root.scrollTop).toBe(h.root.scrollHeight);
		h.root.scrollTop = 0;
		h.root.fire("scroll");
		expect(scrollTranscriptBottom(h.doc)).toBe(true);
		h.root.fire("scroll");
		expect(h.root.scrollTop).toBe(h.root.scrollHeight);
	} finally {
		h.restore();
	}
});
