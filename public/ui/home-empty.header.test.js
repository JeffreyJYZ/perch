// Home is a real state: no active session hides the empty "No session / IDLE"
// strip so the welcome starts on the 24px content gutter. Opening a session
// brings the header back.

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { mount as mountState } from "./state.js";
import { mountStatus } from "./status.js";
import { make } from "./test-dom.js";

function harness() {
	const savedDocument = globalThis.document;
	const ids = ["app", "session-title", "session-meta", "turn-state", "banner", "stream-line"];
	const nodes = Object.fromEntries(ids.map((id) => [id, make("div")]));
	const listeners = new Set();
	globalThis.document = {
		createElement: make,
		getElementById: (id) => nodes[id] ?? null,
	};
	const ctx = {
		state: null,
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		emit(keys) {
			for (const fn of [...listeners]) fn(keys);
		},
	};
	const state = mountState(make("div"), ctx);
	mountStatus(ctx);
	return {
		nodes,
		state,
		restore: () => { globalThis.document = savedDocument; },
	};
}

test("with no active session the app carries the Home flag", () => {
	const h = harness();
	try {
		expect(h.nodes.app.dataset.home).toBe("true");
	} finally {
		h.restore();
	}
});

test("opening a session clears the flag and restores the header text", () => {
	const h = harness();
	try {
		h.state.patch({
			sessions: [{ id: "s1", title: "Real session", model: "acme/model" }],
			activeId: "s1",
		});
		expect(h.nodes.app.dataset.home).toBe("false");
		expect(h.nodes["session-title"].textContent).toBe("Real session");
	} finally {
		h.restore();
	}
});

test("returning Home restores the flag", () => {
	const h = harness();
	try {
		h.state.set("activeId", "s1");
		expect(h.nodes.app.dataset.home).toBe("false");
		h.state.set("activeId", null);
		expect(h.nodes.app.dataset.home).toBe("true");
	} finally {
		h.restore();
	}
});

test("the layout stylesheet hides the header only on Home", () => {
	const css = readFileSync(new URL("../style-layout.css", import.meta.url), "utf8");
	expect(css).toContain('.app[data-home="true"] .main-head { display: none; }');
});
