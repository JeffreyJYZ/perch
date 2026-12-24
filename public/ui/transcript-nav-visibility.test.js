// Message arrows paint only inside the tab strip, and only with something to
// step through: a session open holding at least one message. No session, or
// an empty transcript, leaves no toolbar anywhere, transcript root included.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { find, make } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";

const css = readFileSync(new URL("transcript-nav.css", import.meta.url), "utf8");

function harness() {
	const previous = globalThis.document;
	const strip = make("div");
	strip.id = "tab-strip";
	globalThis.document = {
		createElement: make,
		createTextNode(value) {
			const node = make("text");
			node.textContent = value;
			return node;
		},
		querySelector(selector) {
			return selector === "#tab-strip" ? strip : null;
		},
	};
	const ctx = {
		subscribe(fn) {
			this.subs.add(fn);
			return () => this.subs.delete(fn);
		},
		subs: new Set(),
		emit(keys) {
			for (const fn of Array.from(this.subs)) fn(keys);
		},
	};
	const state = mountState({}, ctx);
	const root = make("div");
	root.clientHeight = 500;
	root.scrollHeight = 3000;
	const view = mountTranscript(root, ctx);
	return {
		root,
		strip,
		view,
		state,
		restore: () => { globalThis.document = previous; },
	};
}

function show(h, activeId, items) {
	h.state.patch({ activeId, items, turn: "idle" });
	h.view.render();
	const toolbar = find(h.strip, "transcript-toolbar") ?? find(h.root, "transcript-toolbar");
	return { toolbar, prev: toolbar?.children?.[0], next: toolbar?.children?.[1] };
}

test("no session open: arrows absent everywhere, chords still callable", () => {
	const h = harness();
	try {
		const { toolbar } = show(h, null, [{ kind: "assistant", text: "orphan" }]);
		expect(toolbar).toBeNull();
		expect(find(h.strip, "transcript-prev")).toBeNull();
		expect(find(h.root, "transcript-nav")).toBeNull();
		expect(() => h.view.previousMessage()).not.toThrow();
		expect(() => h.view.nextMessage()).not.toThrow();
	} finally {
		h.restore();
	}
});

test("session open with zero messages: arrows absent everywhere", () => {
	const h = harness();
	try {
		const { toolbar } = show(h, "s1", []);
		expect(toolbar).toBeNull();
		expect(find(h.strip, "transcript-nav")).toBeNull();
		expect(find(h.root, "transcript-nav")).toBeNull();
	} finally {
		h.restore();
	}
});

test("session open with messages: arrows inside #tab-strip, visible, at least 28px by CSS", () => {
	const h = harness();
	try {
		const { toolbar, prev, next } = show(h, "s1", [{ kind: "assistant", text: "hello" }]);
		expect(toolbar).not.toBeNull();
		expect(h.strip.children).toContain(toolbar);
		expect(toolbar.parent).toBe(h.strip);
		expect(find(h.root, "transcript-toolbar")).toBeNull();
		expect(prev.hidden).toBe(false);
		expect(next.hidden).toBe(false);
		expect(toolbar.hidden).toBe(false);
		// The strip rule carries the hit box; the small DOM has no layout.
		const rule = /\.tab-strip \.transcript-nav\s*\{([^}]*)\}/.exec(css)[1];
		expect(rule).toContain("min-inline-size: var(--p-row-sm)");
		expect(rule).toContain("min-block-size: var(--p-row-sm)");
	} finally {
		h.restore();
	}
});

test("losing the last message removes the arrows, gaining one brings them back in the strip", () => {
	const h = harness();
	try {
		show(h, "s1", [{ kind: "assistant", text: "hello" }]);
		expect(find(h.strip, "transcript-toolbar")).not.toBeNull();
		show(h, "s1", []);
		expect(find(h.strip, "transcript-toolbar")).toBeNull();
		expect(find(h.root, "transcript-toolbar")).toBeNull();
		show(h, "s1", [{ kind: "assistant", text: "again" }]);
		const back = find(h.strip, "transcript-toolbar");
		expect(back).not.toBeNull();
		expect(back.parent).toBe(h.strip);
		show(h, null, [{ kind: "assistant", text: "again" }]);
		expect(find(h.strip, "transcript-toolbar")).toBeNull();
	} finally {
		h.restore();
	}
});

test("CSS never paints a stranded or hidden toolbar", () => {
	// Content space never hosts the arrows, even if one lands there.
	expect(/\.transcript \.transcript-toolbar\s*\{[^}]*display:\s*none/.test(css)).toBe(true);
	// The hidden attribute beats the strip's inline-flex display.
	expect(/\.tab-strip \.transcript-toolbar\[hidden\][^{]*\{[^}]*display:\s*none/.test(css)).toBe(true);
});
