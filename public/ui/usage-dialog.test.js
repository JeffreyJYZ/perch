// The dialog owns what a click shows: the last turn, the session block and the
// context pane. These tests use a fixture stats object and a fake <dialog> that
// behaves the way the platform does: showModal sets open, close() fires `close`.

import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { mountUsage, sessionTotal } from "./usage-dialog.js";

const turn = {
	input: 12_000, cacheRead: 300, output: 300, prompt: 12_300,
	contextWindow: 200_000, percent: 6.15, cost: 0.0042,
};
const stats = {
	turns: 3, toolCalls: { read: 2, bash: 1 }, failedCalls: 1,
	tokensIn: 12_300, tokensOut: 900,
	firstAt: 1_700_000_000_000, lastAt: 1_700_000_060_000,
};

function rig({ lastTurn = turn, answer = stats, failWith = null } = {}) {
	const previous = globalThis.document;
	let doc;
	const create = (tag) => {
		const node = make(tag);
		node.focus = (options) => {
			doc.activeElement = node;
			node.focusedWith = options;
		};
		if (tag === "dialog") {
			node.open = false;
			node.methods = [];
			node.showModal = () => { node.methods.push("showModal"); node.open = true; };
			node.close = () => { node.methods.push("close"); node.open = false; node.fire("close"); };
		}
		return node;
	};
	doc = { head: make("head"), body: make("body"), activeElement: null, createElement: create };
	globalThis.document = doc;
	const calls = [];
	const state = { data: { usage: lastTurn, activeId: "s1" }, get(k) { return this.data[k]; } };
	const ctx = {
		state,
		invoke: async (name, args, options) => {
			calls.push([name, args]);
			if (name === "session.context") return { ok: true, system: [], messages: [] };
			if (failWith) {
				options?.onFailure?.(failWith);
				return undefined;
			}
			return structuredClone(answer);
		},
	};
	const usage = mountUsage(ctx);
	doc.body.appendChild(usage.dialog);
	return { doc, ctx, calls, usage, restore() { globalThis.document = previous; } };
}

const labels = (r) => all(r.usage.body, "meter-row").map((line) => textOf(line));
const flush = () => Bun.sleep(0);

test("five-plus labelled metrics come from the fixture stats object", async () => {
	const r = rig();
	try {
		r.usage.open();
		await flush();
		expect(labels(r)).toEqual([
			"prompt12300", "cache read300", "output300", "context6%",
			"turns3", "bash1", "read2", "failed calls1",
			"tokens in12300", "tokens out900",
			"started2023-11-14T22:13:20.000Z", "last activity2023-11-14T22:14:20.000Z",
			"session total13200",
		]);
		expect(r.calls.map(([name]) => name)).toEqual(["session.stats", "session.context"]);
	} finally { r.restore(); }
});

test("a missing field omits its row instead of drawing a placeholder", async () => {
	const r = rig({ lastTurn: null, answer: { turns: 4, tokensIn: 12_000 } });
	try {
		r.usage.open();
		await flush();
		expect(labels(r)).toEqual(["turns4", "tokens in12000"]);
		const absent = ["tokens out", "session total", "started", "last activity", "failed calls"];
		for (const one of absent) expect(textOf(r.usage.body)).not.toContain(one);
	} finally { r.restore(); }
});

test("no invented money: the dialog never renders $, quota or allowance text", async () => {
	const r = rig();
	try {
		r.usage.open();
		await flush();
		expect(textOf(r.usage.body)).not.toContain("$");
		expect(textOf(r.usage.body)).not.toMatch(/quota|allowance/i);
		expect(textOf(r.usage.dialog)).not.toContain("$");
	} finally { r.restore(); }
});

test("sessionTotal is the sum of both halves, and absent when either is", () => {
	expect(sessionTotal({ tokensIn: 12_300, tokensOut: 900 })).toBe(13_200);
	expect(sessionTotal({ tokensIn: 12_300 })).toBeUndefined();
	expect(sessionTotal({ tokensIn: undefined, tokensOut: 900 })).toBeUndefined();
	expect(sessionTotal({})).toBeUndefined();
});

test("opening is showModal, then the heading takes focus without scrolling", async () => {
	const r = rig();
	try {
		const heading = find(r.usage.dialog, "eyebrow");
		r.usage.dialog.scrollTop = 89; // the measured off-screen start
		r.usage.open();
		await flush();
		expect(r.usage.dialog.tagName).toBe("dialog");
		expect(r.usage.dialog.open).toBe(true);
		expect(r.usage.dialog.methods).toContain("showModal");
		expect(heading.tabIndex).toBe(-1);
		expect(heading.focusedWith).toEqual({ preventScroll: true });
		expect(r.doc.activeElement).toBe(heading);
		expect(r.usage.dialog.scrollTop).toBe(0);
		expect(r.usage.dialog.listeners.keydown).toBeUndefined(); // Esc is the platform's
		r.usage.dialog.close();
		expect(r.usage.dialog.open).toBe(false);
	} finally { r.restore(); }
});

test("a stats refusal is the dialog's own line, verbatim, and a reopen retries", async () => {
	const r = rig({ failWith: "session.stats refused: boom" });
	try {
		r.usage.open();
		await flush();
		expect(r.usage.error.textContent).toBe("session.stats refused: boom");
		r.usage.close();
		expect(r.usage.error.textContent).toBe("");
		r.usage.open();
		await flush();
		expect(r.calls.filter(([name]) => name === "session.stats")).toHaveLength(2);
	} finally { r.restore(); }
});

test("the last turn is token-only here, so the summary keeps the cost", async () => {
	const r = rig();
	try {
		r.usage.open();
		await flush();
		expect(find(r.usage.turnBody, "meter-row")).not.toBeNull();
		expect(textOf(r.usage.turnBody)).not.toContain("$");
		expect(textOf(r.usage.turnBody)).not.toContain("cost");
	} finally { r.restore(); }
});
