// Copy lane: message copy, quote into the real composer draft, code-block copy,
// and truncated tool output. Clipboard is stubbed; no network, no app launch.
import { expect, test } from "bun:test";
import { all, find, make } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";

const ITEMS = [
	{ kind: "user", text: "first\nsecond" },
	{ kind: "assistant", text: "```js\nconst a = 1;\nconsole.log(a);\n```" },
	{ kind: "tool", name: "bash", status: "ok", output: "one\ntwo\nthree\nfour\nfive" },
];

function harness() {
	const savedDocument = globalThis.document;
	const savedNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	const writes = [];
	const composer = make("textarea");
	composer.id = "prompt";
	globalThis.document = {
		createElement: make,
		createTextNode(value) {
			const node = make("text");
			node.textContent = value;
			return node;
		},
		getElementById(id) {
			return id === "prompt" ? composer : null;
		},
		execCommand() { return true; },
		body: make("body"),
	};
	Object.defineProperty(globalThis, "navigator", {
		value: { clipboard: { writeText: (text) => { writes.push(text); return Promise.resolve(); } } },
		configurable: true,
		writable: true,
	});
	const ctx = {
		subs: new Set(),
		subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); },
		emit(keys) { for (const fn of Array.from(this.subs)) fn(keys); },
	};
	const state = mountState({}, ctx);
	state.patch({ items: ITEMS });
	const root = make("div");
	mountTranscript(root, ctx);
	return {
		root,
		composer,
		writes,
		userNode: find(root, "tr-user"),
		assistantNode: find(root, "tr-assistant"),
		toolNode: find(root, "tr-tool"),
		restore() {
			globalThis.document = savedDocument;
			if (savedNavigator) Object.defineProperty(globalThis, "navigator", savedNavigator);
			else delete globalThis.navigator;
		},
	};
}

test("Copy writes the message text to the clipboard and flashes Copied", () => {
	const h = harness();
	try {
		const copy = all(h.userNode, "tr-action")[0];
		expect(copy.tagName).toBe("button");
		expect(copy.getAttribute("aria-label")).toBe("Copy user message");
		copy.click();
		expect(h.writes).toEqual(["first\nsecond"]);
		expect(copy.textContent).toBe("Copied");
	} finally {
		h.restore();
	}
});

test("Quote prefixes each line with '> ', appends after a blank line, and focuses the composer", () => {
	const h = harness();
	try {
		const quote = all(h.userNode, "tr-action")[1];
		expect(quote.getAttribute("aria-label")).toBe("Quote user message into prompt");
		quote.click();
		expect(h.composer.value).toBe("> first\n> second");
		expect(h.composer.focused).toBe(true);
		h.composer.value = "draft";
		h.composer.focused = false;
		quote.click();
		expect(h.composer.value).toBe("draft\n\n> first\n> second");
		expect(h.composer.focused).toBe(true);
	} finally {
		h.restore();
	}
});

test("a fenced code block copies its raw text, not the fences", () => {
	const h = harness();
	try {
		const copy = all(h.assistantNode, "tr-code-copy")[0];
		expect(copy.getAttribute("aria-label")).toBe("Copy code block");
		copy.click();
		expect(h.writes).toEqual(["const a = 1;\nconsole.log(a);"]);
		expect(copy.textContent).toBe("Copied");
	} finally {
		h.restore();
	}
});

test("a collapsed tool copy copies the shown lines and labels Copied (truncated)", () => {
	const h = harness();
	try {
		const copy = all(h.toolNode, "tr-tool-copy")[0];
		expect(copy.getAttribute("aria-label")).toBe("Copy output from bash");
		copy.click();
		expect(h.writes).toEqual(["one\ntwo\nthree"]);
		expect(copy.textContent).toBe("Copied (truncated)");
		// Expanding reveals the whole output, so the suffix and cut disappear.
		find(h.toolNode, "tr-tool-head").click();
		copy.click();
		expect(h.writes[1]).toBe("one\ntwo\nthree\nfour\nfive");
		expect(copy.textContent).toBe("Copied");
	} finally {
		h.restore();
	}
});
