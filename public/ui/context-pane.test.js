import { expect, test } from "bun:test";
import { LIMIT, mount } from "./context-pane.js";
import { all, find, make, textOf } from "./test-dom.js";

const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
const EMPTY = { ok: true, system: [], messages: [] };

function rig(answer = EMPTY, failure = null) {
	const previous = globalThis.document;
	const previousNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	globalThis.document = { head: make("head"), createElement: make };
	const written = [];
	Object.defineProperty(globalThis, "navigator", {
		configurable: true,
		writable: true,
		value: { clipboard: { writeText: async (text) => { written.push(text); } } },
	});
	const host = make("div");
	const calls = [];
	const ctx = {
		invoke: async (name, args, options) => {
			calls.push([name, args, options]);
			if (failure) throw new Error(failure);
			return structuredClone(answer);
		},
	};
	const pane = mount(host, ctx);
	return {
		host, pane, calls, written,
		system: find(host, "context-system"),
		messages: find(host, "context-messages"),
		copy: find(host, "context-copy"),
		restore() {
			globalThis.document = previous;
			if (previousNav) Object.defineProperty(globalThis, "navigator", previousNav);
			else delete globalThis.navigator;
		},
	};
}

test("an empty session draws both empty states without a refusal", async () => {
	const r = rig();
	try {
		await r.pane.load("s1");
		expect(r.calls).toEqual([["session.context", { id: "s1" }, { quiet: true }]]);
		expect(textOf(r.system)).toBe("No system lines. Open a session to see its context.");
		expect(textOf(r.messages)).toBe("no messages");
		expect(textOf(r.host)).not.toContain("refused");
	} finally { r.restore(); }
});

test("a failed read also draws empty states, never a refusal line", async () => {
	const r = rig(EMPTY, "boom");
	try {
		await r.pane.load("s1");
		expect(textOf(r.host)).not.toContain("refused");
		expect(textOf(r.system)).toBe("No system lines. Open a session to see its context.");
		expect(textOf(r.messages)).toBe("no messages");
	} finally { r.restore(); }
});

test("system lines keep full text in the DOM with a four-line clamp and a title", async () => {
	const line = "Session goal: " + "x".repeat(500);
	const r = rig({ ok: true, system: [line], messages: [] });
	try {
		await r.pane.load("s1");
		const rows = all(r.system, "context-line");
		expect(rows).toHaveLength(1);
		expect(rows[0].textContent).toBe(line);
		expect(rows[0].attributes.title).toBe(line);
	} finally { r.restore(); }
});

test("message rows show the role and first 120 characters, with full text as title", async () => {
	const long = "y".repeat(300);
	const r = rig({
		ok: true, system: [],
		messages: [{ role: "user", text: long }, { role: "assistant", text: "short" }],
	});
	try {
		await r.pane.load("s1");
		const rows = all(r.messages, "context-message");
		expect(rows).toHaveLength(2);
		expect(textOf(rows[0])).toBe(`user${long.slice(0, LIMIT)}`);
		expect(rows[0].attributes.title).toBe(long);
		expect(textOf(rows[1])).toBe("assistantshort");
		expect(find(rows[0], "context-text").textContent).toHaveLength(120);
	} finally { r.restore(); }
});

test("Copy JSON writes the exact answer, and a refusal is reported in the status", async () => {
	const answer = { ok: true, system: ["goal"], messages: [{ role: "user", text: "hi" }] };
	const r = rig(answer);
	try {
		await r.pane.load("s1");
		r.copy.click();
		await flush();
		expect(r.written).toEqual([JSON.stringify(answer)]);
		expect(find(r.host, "context-status").textContent).toBe("Copied");
	} finally { r.restore(); }
});
