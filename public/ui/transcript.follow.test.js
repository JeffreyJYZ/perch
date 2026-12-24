// Follow lane: the control must not yank an up-scrolled reader back to the tail.
import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";

function harness() {
	const previous = globalThis.document;
	globalThis.document = {
		createElement: make,
		createTextNode(value) {
			const node = make("text");
			node.textContent = value;
			return node;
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
	const streaming = { kind: "assistant", text: "half a turn" };
	state.patch({ turn: "running", items: [streaming], openItem: streaming });
	const root = make("div");
	root.clientHeight = 500;
	root.scrollHeight = 3000; // 2500px of scrollable range
	root.scrollTop = 2500; // start at the tail
	const view = mountTranscript(root, ctx);
	return {
		root,
		view,
		state,
		streaming,
		button: find(root, "tr-follow"),
		anchor: find(root, "tr-follow-anchor"),
		emit() {
			streaming.text += " plus a delta";
			state.set("items", state.get("items").slice());
		},
		restore: () => { globalThis.document = previous; },
	};
}

test("an up-scroll during a stream shows a labelled button and keeps scroll position", () => {
	const h = harness();
	try {
		expect(h.button.hidden).toBe(true);
		expect(h.button.tagName).toBe("button");
		expect(h.button.getAttribute("aria-label")).toBe("Jump to latest");
		expect(h.button.parent).toBe(h.anchor); // out of the item flow
		const before = h.root.children.length;
		h.root.scrollTop = 0; // two viewports up: gap 3000 - 500 - 0 > 500
		h.root.fire("scroll");
		expect(h.button.hidden).toBe(false);
		expect(h.root.children.length).toBe(before); // appearance moves no node
		const kept = h.root.scrollTop;
		h.emit();
		expect(h.root.scrollTop).toBe(kept); // up-scroll keeps position while streaming
		expect(textOf(find(h.root, "tr-assistant"))).toContain("plus a delta");
	} finally {
		h.restore();
	}
});

test("clicking jumps to the tail, resumes follow and hides the control", () => {
	const h = harness();
	try {
		h.root.scrollTop = 0;
		h.root.fire("scroll");
		expect(h.button.hidden).toBe(false);
		h.button.fire("keydown", { key: "Escape" }); // Escape does not dismiss it
		expect(h.button.hidden).toBe(false);
		h.button.click();
		expect(h.root.scrollTop).toBe(h.root.scrollHeight);
		expect(h.button.hidden).toBe(true);
		h.emit();
		expect(h.root.scrollTop).toBe(h.root.scrollHeight); // follow resumed
	} finally {
		h.restore();
	}
});

test("a manual scroll back to the end resumes follow and hides the control", () => {
	const h = harness();
	try {
		h.root.scrollTop = 0;
		h.root.fire("scroll");
		expect(h.button.hidden).toBe(false);
		h.root.scrollTop = h.root.scrollHeight - h.root.clientHeight;
		h.root.fire("scroll");
		expect(h.button.hidden).toBe(true);
		h.emit();
		expect(h.root.scrollTop).toBe(h.root.scrollHeight);
	} finally {
		h.restore();
	}
});
