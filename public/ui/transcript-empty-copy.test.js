// The empty transcript names the pane, never the next action: the welcome
// checklist owns step 03, and Home with sessions has an empty transcript with
// no checklist mounted. One line, two states, no duplicated instruction.

import { afterEach, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { mount as mountOnboarding } from "./onboarding.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";
import { find, make, textOf } from "./test-dom.js";

const COPY = "Replies appear here once you send a message.";
const REPEATED = "No messages yet. Send a prompt to start this session.";
const STEP = "Type below and press Enter";
const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");

class FakeResize {
	static instances = [];
	constructor(callback) {
		this.callback = callback;
		FakeResize.instances.push(this);
	}
	observe() {}
	disconnect() {}
}

let restore = null;
afterEach(() => {
	restore?.();
	restore = null;
});

function harness({ activeId = null, items = [], sessions = [] } = {}) {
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
		sessions,
		settings: { keyStored: true },
	});
	return {
		root,
		host,
		state,
		welcome: () => find(host, "home-empty"),
		empty: () => find(root, "tr-empty"),
	};
}

test("an empty session shows the checklist and an empty transcript without repeating step 03", () => {
	const h = harness({ activeId: "s1" });
	const checklist = textOf(h.welcome());
	expect(checklist).toContain("Send a prompt");
	expect(checklist).toContain(STEP);
	expect(textOf(h.empty())).toBe(COPY);
	// Grep-level: the old sentence appears in neither rendered place, nor does
	// the transcript borrow the checklist's step-03 hint.
	const together = textOf(h.host) + textOf(h.root);
	expect(together).not.toContain(REPEATED);
	expect(textOf(h.root)).not.toContain("Send a prompt");
	expect(textOf(h.root)).not.toContain(STEP);
});

test("an empty transcript with no checklist mounted still explains itself", () => {
	const h = harness({ sessions: [{ id: "s1", title: "One" }] });
	// Home with sessions present: onboarding renders nothing, the transcript stays.
	expect(h.welcome()).toBeNull();
	expect(h.empty()).not.toBeNull();
	expect(h.empty().hidden).toBe(false);
	expect(textOf(h.empty())).toBe(COPY);
	expect(textOf(h.root)).not.toContain(REPEATED);
});

test("neither empty-state module carries the old instruction", () => {
	for (const name of ["transcript.js", "transcript-skin-rows.js"]) {
		expect(read(name)).not.toContain(REPEATED);
		expect(read(name)).not.toContain("Send a prompt to start this session.");
	}
});
