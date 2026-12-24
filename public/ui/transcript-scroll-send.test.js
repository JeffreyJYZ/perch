// Wave 93p: a session opens at its first row, bottom-pinning is earned, the
// Send button fits its meta row. No app launch, no network.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { make } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";
import { scrollTranscriptBottom } from "./transcript-bottom.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");

function harness({ height = 1000, viewHeight = 200 } = {}) {
	const previous = globalThis.document;
	const text = (value) => {
		const node = make("text");
		node.textContent = value;
		return node;
	};
	const doc = { createElement: make, createTextNode: text };
	globalThis.document = doc;
	const ctx = {
		subs: new Set(),
		subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); },
		emit(keys) { for (const fn of Array.from(this.subs)) fn(keys); },
	};
	const state = mountState({}, ctx);
	const items = [{ kind: "user", text: "first row" }, { kind: "assistant", text: "second row" }];
	state.patch({ activeId: "20261124-024000-1", items, turn: "idle" });
	const root = make("div");
	root.clientHeight = viewHeight;
	root.scrollHeight = height;
	root.scrollTop = height ? 800 : 0;
	const view = mountTranscript(root, ctx);
	return {
		root,
		view,
		state,
		items,
		doc: { ...doc, getElementById: () => root },
		append() {
			root.scrollHeight += 200; // grow the scroll range before the render reads it
			state.set("items", [...state.get("items"), { kind: "note", text: "new row" }]);
		},
		restore() { globalThis.document = previous; },
	};
}

test("opening a session scrolls to the first row, not the tail", () => {
	const h = harness();
	try {
		expect(h.root.scrollTop).toBe(0);
		expect(h.view.following()).toBe(false);
	} finally {
		h.restore();
	}
});

test("rows arriving after the session switch do not pull the view to the tail", () => {
	const h = harness({ height: 0, viewHeight: 0 });
	try {
		expect(h.root.scrollTop).toBe(0);
		// The real boot measures the viewport only once rows have been inserted.
		h.root.scrollHeight = 930;
		h.root.clientHeight = 530;
		h.view.render();
		expect(h.root.scrollTop).toBe(0);
		expect(h.view.following()).toBe(false);
	} finally {
		h.restore();
	}
});

test("the transcript-bottom action still reaches the last row", () => {
	const h = harness();
	try {
		expect(scrollTranscriptBottom(h.doc)).toBe(true);
		h.root.fire("scroll");
		expect(h.root.scrollTop).toBe(h.root.scrollHeight);
		expect(h.view.following()).toBe(true);
	} finally {
		h.restore();
	}
});

test("a pinned view follows new content; a scrolled-away view holds position", () => {
	const h = harness();
	try {
		h.root.scrollTop = h.root.scrollHeight - h.root.clientHeight;
		h.root.fire("scroll");
		expect(h.view.following()).toBe(true);
		h.append();
		expect(h.root.scrollTop).toBe(h.root.scrollHeight);

		h.root.scrollTop = 0;
		h.root.fire("scroll");
		expect(h.view.following()).toBe(false);
		h.append();
		expect(h.root.scrollTop).toBe(0);
	} finally {
		h.restore();
	}
});

test("the Send control's height fits its meta row at every width", () => {
	const composer = read("composer.css");
	const fit = read("composer-send-fit.css");
	const tokens = read("../../public/ui/tokens.css");
	const chrome = read("chrome-tokens.css");
	expect(composer).toContain('@import url("./composer-send-fit.css")');
	expect(fit).toContain(".app .composer-root .composer .composer-foot");
	expect(fit).toContain("min-height: var(--p-composer-meta-height)");
	expect(fit).not.toContain("overflow: hidden");
	const row = Number(/--p-row-sm:\s*(\d+)px/.exec(tokens)[1]);
	const meta = Number(/--p-composer-meta-height:\s*(\d+)px/.exec(chrome)[1]);
	expect(meta, "meta row covers the Send height token").toBeGreaterThanOrEqual(row);
});
