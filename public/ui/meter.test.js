// The meter is one control now: the summary line opens the usage dialog. These
// tests cover the line, the wiring (one stats read per open, none per render),
// and the tray bridge; the dialog's own contents have their own suite.

import { expect, test } from "bun:test";
import { format, mount } from "./meter.js";
import { find, make, textOf } from "./test-dom.js";
import { mount as mountState } from "./state.js";

const turn = {
	input: 12_000, cacheRead: 300, output: 300, prompt: 12_300,
	contextWindow: 200_000, percent: 6.15, cost: 0.0042,
};
const stats = {
	turns: 3, toolCalls: { read: 2, bash: 1 }, failedCalls: 1,
	tokensIn: 12_300, tokensOut: 900,
	firstAt: 1_700_000_000_000, lastAt: 1_700_000_060_000,
};
const flush = () => Bun.sleep(0);

function rig(usage = turn, answer = stats, failWith = null) {
	const previous = globalThis.document;
	let doc;
	const create = (tag) => {
		const node = make(tag);
		node.focus = () => { doc.activeElement = node; };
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
	const root = make("div");
	const calls = [];
	const listeners = new Set();
	const state = {
		data: { usage, activeId: "s1" },
		get(key) { return this.data[key]; },
		set(key, value) { this.data[key] = value; },
	};
	const ctx = {
		state,
		subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
		invoke: async (name, args, options) => {
			calls.push([name, args, options]);
			if (name === "session.context") return { ok: true, system: [], messages: [] };
			if (failWith) options?.onFailure?.(failWith);
			return failWith ? undefined : structuredClone(answer);
		},
	};
	const meter = mount(root, ctx);
	return {
		doc, root, ctx, calls, meter, state,
		button: find(root, "cost-meter"),
		dialog: find(doc.body, "usage-dialog"),
		emit(keys) { for (const fn of Array.from(listeners)) fn(keys); },
		restore() { globalThis.document = previous; },
	};
}

test("the summary string stays exact, including the no-price case", () => {
	expect(format(turn)).toBe("12.3K (6%) · $0.0042");
	expect(format({ ...turn, cost: undefined })).toBe("12.3K (6%)");
	expect(format({ ...turn, contextWindow: undefined, percent: undefined })).toBe("");
	expect(format(undefined)).toBe("");
});

test("the summary is the View usage control over one native dialog", () => {
	const r = rig();
	try {
		expect(r.root.children.length).toBe(1);
		expect(r.root.children[0].className).toBe("meter-host");
		expect(r.button.textContent).toBe("12.3K (6%) · $0.0042");
		expect(r.button.type).toBe("button");
		expect(r.button.attributes["aria-label"]).toBe("View usage");
		expect(r.button.attributes["aria-haspopup"]).toBe("dialog");
		expect(r.button.attributes["aria-expanded"]).toBe("false");
		expect(r.button.attributes["aria-controls"]).toBe("usage-dialog");
		expect(r.dialog.tagName).toBe("dialog");
		expect(r.dialog.open).toBe(false);
		expect(r.dialog.attributes["aria-labelledby"]).toBe("usage-dialog-title");
	} finally { r.restore(); }
});

test("one click opens the dialog and reads stats exactly once per open", async () => {
	const r = rig();
	try {
		r.button.click();
		expect(r.dialog.open).toBe(true);
		expect(r.dialog.methods).toContain("showModal");
		expect(r.button.attributes["aria-expanded"]).toBe("true");
		expect(r.calls.map(([name]) => name)).toEqual(["session.stats", "session.context"]);
		expect(r.calls[0][2].quiet).toBe(true);
		await flush();
		expect(textOf(r.dialog)).toContain("turns3");
		r.emit(["usage"]);
		r.emit(["activeId"]);
		r.emit(["usage", "activeId"]);
		expect(r.calls.length).toBe(2); // renders never fetch
		r.button.click(); // a second press on the control closes it
		expect(r.dialog.open).toBe(false);
		expect(r.button.attributes["aria-expanded"]).toBe("false");
		r.button.click();
		expect(r.calls.length).toBe(4); // one fresh read per open
		await flush();
		expect(textOf(r.dialog)).toContain("last activity");
	} finally { r.restore(); }
});

test("a native close keeps the control's state; focus return is showModal's", async () => {
	const r = rig();
	try {
		r.button.click();
		await flush();
		r.dialog.close(); // what Esc and a form method do
		expect(r.button.attributes["aria-expanded"]).toBe("false");
	} finally { r.restore(); }
});

test("a refused stats read is the dialog's line, and the next open retries", async () => {
	const r = rig(turn, stats, "session.stats refused: boom");
	try {
		r.button.click();
		await flush();
		expect(textOf(r.dialog)).toContain("session.stats refused: boom");
		r.button.click();
		r.button.click();
		expect(r.calls.length).toBe(4);
	} finally { r.restore(); }
});

test("no stated window drops the meter and closes its dialog", () => {
	const r = rig();
	try {
		r.button.click();
		r.state.data.usage = { ...turn, contextWindow: undefined, percent: undefined };
		r.emit(["usage"]);
		expect(r.root.children.length).toBe(0);
		expect(r.dialog.open).toBe(false);
	} finally { r.restore(); }
});

test("a usage event folds into state and draws through the same meter", () => {
	const previous = globalThis.document;
	const create = (tag) => {
		const node = make(tag);
		if (tag === "dialog") {
			node.open = false;
			node.showModal = () => { node.open = true; };
			node.close = () => { node.open = false; node.fire("close"); };
		}
		return node;
	};
	globalThis.document = { createElement: create, head: make("head"), body: make("body") };
	try {
		const listeners = new Set();
		const ctx = {
			state: null,
			subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
			emit(keys) { for (const fn of Array.from(listeners)) fn(keys); },
			invoke: async () => stats,
		};
		mountState({}, ctx);
		const root = make("div");
		mount(root, ctx);
		expect(root.children.length).toBe(0);
		ctx.state.apply({ seq: 1, at: 1, type: "usage", usage: turn });
		expect(root.children.length).toBe(1);
		expect(find(root, "cost-meter").textContent).toBe("12.3K (6%) · $0.0042");
		expect(ctx.state.get("usage")).toEqual(turn);
	} finally { globalThis.document = previous; }
});
