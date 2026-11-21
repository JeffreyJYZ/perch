import { expect, test } from "bun:test";
import { format, mount } from "./meter.js";
import { all, find, make, textOf } from "./test-dom.js";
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
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
function rig(usage = turn, answer = stats, failWith = null, context = { ok: true, system: [], messages: [] }) {
	const previous = globalThis.document;
	const doc = {
		head: make("head"), listeners: {}, createElement: make,
		addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
		removeEventListener(type, fn) {
			this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn);
		},
		fire(type, event = {}) {
			for (const fn of this.listeners[type] || []) fn({ preventDefault() {}, ...event });
		},
	};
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
			if (name === "session.context") return structuredClone(context);
			if (failWith) options?.onFailure?.(failWith);
			return failWith ? undefined : structuredClone(answer);
		},
	};
	const meter = mount(root, ctx);
	return {
		doc, root, ctx, calls, meter,
		button: find(root, "cost-meter"), popover: find(root, "cost-popover"), state,
		emit(keys) { for (const fn of Array.from(listeners)) fn(keys); },
		restore() { globalThis.document = previous; },
	};
}
const labels = (r) => all(r.popover, "meter-row").map((line) => textOf(line));

test("the summary string stays exact, including the no-price case", () => {
	expect(format(turn)).toBe("12.3K (6%) · $0.0042");
	expect(format({ ...turn, cost: undefined })).toBe("12.3K (6%)");
	expect(format({ ...turn, contextWindow: undefined, percent: undefined })).toBe("");
	expect(format(undefined)).toBe("");
});
test("the summary is unchanged in place as a dialog disclosure button", () => {
	const r = rig();
	try {
		expect(r.root.children.length).toBe(1);
		expect(r.root.children[0].className).toBe("meter-host");
		expect(r.button.textContent).toBe("12.3K (6%) · $0.0042");
		expect(r.button.type).toBe("button");
		expect(r.button.attributes["aria-haspopup"]).toBe("dialog");
		expect(r.button.attributes["aria-expanded"]).toBe("false");
		expect(r.button.attributes["aria-controls"]).toBe("cost-meter-details");
		expect(r.popover.hidden).toBe(true);
		expect(r.popover.attributes.role).toBe("dialog");
	} finally { r.restore(); }
});
test("opening calls session.stats exactly once; closing and reopening calls again", async () => {
	const r = rig();
	try {
		r.button.click();
		expect(r.calls).toEqual([
			["session.stats", { id: "s1" }, expect.any(Object)],
			["session.context", { id: "s1" }, expect.any(Object)],
		]);
		expect(r.calls[0][2].quiet).toBe(true);
		expect(r.button.attributes["aria-expanded"]).toBe("true");
		expect(r.popover.hidden).toBe(false);
		await flush();
		expect(textOf(r.popover)).toContain("bash1");
		r.emit(["usage"]);
		r.emit(["activeId"]);
		r.emit(["usage", "activeId"]);
		expect(r.calls.length).toBe(2); // renders never fetch
		r.button.click();
		expect(r.popover.hidden).toBe(true);
		expect(r.button.attributes["aria-expanded"]).toBe("false");
		r.button.click();
		expect(r.calls.length).toBe(4);
		await flush();
		expect(textOf(r.popover)).toContain("started");
	} finally { r.restore(); }
});
test("last turn then session rows, with missing values omitted", async () => {
	const r = rig({ ...turn, cost: undefined, cacheRead: undefined, output: undefined });
	try {
		r.button.click();
		await flush();
		expect(labels(r)).toEqual([
			"prompt12300", "context6%",
			"turns3", "bash1", "read2", "failed calls1",
			"tokens in12300", "tokens out900",
			"started2023-11-14T22:13:20.000Z", "last activity2023-11-14T22:14:20.000Z",
		]);
		for (const absent of ["cost", "NaN", "undefined", "free"]) {
			expect(textOf(r.popover)).not.toContain(absent);
		}
	} finally { r.restore(); }
});
test("a refusal is the popover's own line, verbatim, and a second open retries", async () => {
	const r = rig(turn, stats, "session.stats refused: boom");
	try {
		r.button.click();
		await flush();
		expect(textOf(r.popover)).toContain("session.stats refused: boom");
		r.button.click();
		r.button.click();
		expect(r.calls.length).toBe(4);
	} finally { r.restore(); }
});
test("Escape closes and returns focus; outside pointerdown closes", async () => {
	const r = rig();
	try {
		r.button.click();
		await flush();
		r.popover.fire("keydown", { key: "Escape" });
		expect(r.popover.hidden).toBe(true);
		expect(r.button.focused).toBe(true);
		expect(r.button.attributes["aria-expanded"]).toBe("false");
		expect((r.doc.listeners.pointerdown || []).length).toBe(0);
		r.button.click();
		await flush();
		r.doc.fire("pointerdown", { target: make("div") });
		expect(r.popover.hidden).toBe(true);
		r.button.click();
		await flush();
		r.doc.fire("pointerdown", { target: r.popover });
		expect(r.popover.hidden).toBe(false);
	} finally { r.restore(); }
});
test("focus moves to the popover's Copy JSON control on open", async () => {
	const r = rig();
	try {
		r.button.focused = false;
		r.button.click();
		await flush();
		expect(r.button.focused).toBeFalsy();
		expect(find(r.popover, "context-copy").focused).toBe(true);
	} finally { r.restore(); }
});
test("no stated window drops the meter and its open popover", () => {
	const r = rig();
	try {
		r.button.click();
		r.state.data.usage = { ...turn, contextWindow: undefined, percent: undefined };
		r.emit(["usage"]);
		expect(r.root.children.length).toBe(0);
		expect(r.popover.hidden).toBe(true);
		expect((r.doc.listeners.pointerdown || []).length).toBe(0);
	} finally { r.restore(); }
});
test("a usage event folds into state and draws through the same meter", () => {
	const previous = globalThis.document;
	globalThis.document = { createElement: make, head: make("head") };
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
