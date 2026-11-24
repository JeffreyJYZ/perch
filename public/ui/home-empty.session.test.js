// The welcome belongs to an empty journal, not to an empty session list: the
// first item gets the pane, and the transcript follows it without a manual jump.

import { afterEach, expect, test } from "bun:test";
import { mount as mountOnboarding } from "./onboarding.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";
import { find, make, textOf } from "./test-dom.js";

class FakeResize {
	static instances = [];
	constructor(callback) {
		this.callback = callback;
		FakeResize.instances.push(this);
	}
	observe() {}
	disconnect() {}
	fire() {
		this.callback([]);
	}
}

let restore = null;
afterEach(() => {
	restore?.();
	restore = null;
});

function harness({ activeId = null, items = [] } = {}) {
	const previousDocument = globalThis.document;
	const previousResize = globalThis.ResizeObserver;
	globalThis.document = {
		createElement: make,
		activeElement: null,
		createTextNode(value) {
			const node = make("text");
			node.textContent = value;
			return node;
		},
	};
	globalThis.ResizeObserver = FakeResize;
	FakeResize.instances = [];
	restore = () => {
		globalThis.document = previousDocument;
		globalThis.ResizeObserver = previousResize;
	};
	const root = make("div");
	root.clientHeight = 0;
	root.scrollHeight = 0;
	const host = make("div");
	const listeners = new Set();
	const ctx = {
		state: null,
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		emit(keys) {
			for (const fn of [...listeners]) fn(keys);
		},
		command() {},
	};
	const state = mountState(make("div"), ctx);
	mountTranscript(root, ctx);
	mountOnboarding(host, ctx);
	state.patch({
		activeId,
		items,
		sessions: [],
		settings: { keyStored: true },
	});
	let seq = 0;
	return {
		root,
		host,
		state,
		resize: () => FakeResize.instances[0]?.fire?.(),
		item(item) {
			state.apply({ seq: ++seq, type: "item", item });
		},
		open(id, opened = []) {
			state.reset(opened, 0);
			state.set("activeId", id);
		},
		welcome: () => find(host, "home-empty"),
	};
}

test("an empty session shows the welcome", () => {
	const h = harness({ activeId: "s1" });
	expect(h.welcome()).not.toBeNull();
	expect(textOf(find(h.host, "onboarding-title"))).toBe("Welcome to perch.");
});

test("the first item hides the welcome and the transcript opens at its first row", () => {
	const h = harness({ activeId: "s1" });
	h.item({ kind: "user", text: "hello" });
	// The welcome is gone the moment the journal has one item.
	expect(h.welcome()).toBeNull();
	h.item({ kind: "assistant", text: "the answer" });
	expect(textOf(find(h.root, "tr-assistant"))).toContain("the answer");
	// A session opens at its first row. The pane appearing from under the welcome
	// is not a bottom-pin: that is earned only by an explicit jump to the tail.
	h.root.clientHeight = 500;
	h.root.scrollHeight = 3000;
	h.resize();
	expect(h.root.scrollTop).toBe(0);
});

test("a session with items never shows the welcome", () => {
	const h = harness({ activeId: "s1" });
	h.open("s2", [{ kind: "user", text: "already here" }]);
	expect(h.welcome()).toBeNull();
});

test("opening another empty session restores the welcome", () => {
	const h = harness({ activeId: "s1" });
	h.item({ kind: "user", text: "hello" });
	expect(h.welcome()).toBeNull();
	h.open("s2");
	expect(h.welcome()).not.toBeNull();
});

test("Home with no sessions still shows the welcome", () => {
	const h = harness({ activeId: null });
	expect(h.welcome()).not.toBeNull();
});

test("Home with sessions present still defers to the home lane", () => {
	const h = harness({ activeId: null });
	h.state.patch({
		sessions: [{ id: "s1", title: "One" }],
		settings: { keyStored: true },
	});
	expect(h.welcome()).toBeNull();
});
