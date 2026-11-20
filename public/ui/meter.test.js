import { expect, test } from "bun:test";
import { format, mount } from "./meter.js";
import { mount as mountState } from "./state.js";

// One real turn: 12,000 fresh + 300 cached prompt tokens, 300 output tokens, a 200K window, and
// the provider's own prices. 12,300 / 200,000 = 6.15% -> 6%; cost = 0.00369 + 0.00051.
const turn = {
	input: 12_000,
	cacheRead: 300,
	output: 300,
	prompt: 12_300,
	contextWindow: 200_000,
	percent: 6.15,
	cost: 0.0042,
};

test("format draws the exact line for one real turn", () => {
	expect(format(turn)).toBe("12.3K (6%) · $0.0042");
});

test("no stated window draws nothing; no stated price draws no money", () => {
	expect(format({ ...turn, contextWindow: undefined, percent: undefined })).toBe("");
	expect(format(undefined)).toBe("");
	expect(format({ ...turn, cost: undefined })).toBe("12.3K (6%)");
});

test("mount appends the meter beside the model line and drops it when the window is unstated", () => {
	const previous = globalThis.document;
	const make = () => ({
		children: [],
		textContent: "",
		style: {},
		parentNode: null,
		setAttribute(key, value) { this[key] = value; },
		appendChild(child) {
			child.parentNode = this;
			this.children.push(child);
		},
		remove() {
			if (!this.parentNode) return;
			this.parentNode.children = this.parentNode.children.filter((child) => child !== this);
			this.parentNode = null;
		},
	});
	globalThis.document = { createElement: make };
	try {
		const root = make();
		let usage = turn;
		let listener;
		const ctx = {
			state: { get: (key) => (key === "usage" ? usage : undefined) },
			subscribe(fn) { listener = fn; },
		};
		const meter = mount(root, ctx);
		expect(root.children.length).toBe(1);
		expect(root.children[0].textContent).toBe("12.3K (6%) · $0.0042");
		expect(root.children[0].className).toBe("cost-meter");
		usage = { ...turn, contextWindow: undefined, percent: undefined };
		listener(["usage"]);
		expect(root.children.length).toBe(0);
		usage = turn;
		listener(["activeId"]);
		expect(meter.format(usage)).toBe("12.3K (6%) · $0.0042");
		expect(root.children[0].textContent).toBe("12.3K (6%) · $0.0042");
	} finally {
		globalThis.document = previous;
	}
});

test("the usage event folds into state and the meter draws it without a re-render of the transcript", () => {
	const previous = globalThis.document;
	const make = () => ({
		children: [], textContent: "", style: {}, parentNode: null,
		setAttribute(key, value) { this[key] = value; },
		appendChild(child) { child.parentNode = this; this.children.push(child); },
		remove() {
			if (!this.parentNode) return;
			this.parentNode.children = this.parentNode.children.filter((child) => child !== this);
			this.parentNode = null;
		},
	});
	globalThis.document = { createElement: make };
	try {
		const listeners = new Set();
		const ctx = {
			state: null,
			subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
			emit(keys) { for (const fn of Array.from(listeners)) fn(keys); },
		};
		mountState({}, ctx);
		const root = make();
		mount(root, ctx);
		expect(root.children.length).toBe(0);
		ctx.state.apply({ seq: 1, at: 1, type: "usage", usage: turn });
		expect(root.children.length).toBe(1);
		expect(root.children[0].textContent).toBe("12.3K (6%) · $0.0042");
		expect(ctx.state.get("usage")).toEqual(turn);
	} finally {
		globalThis.document = previous;
	}
});
