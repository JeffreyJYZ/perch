import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import { mount } from "./meter.js";

const limit = {
	type: "limit",
	source: "headers",
	remainingRequests: 120,
	limitRequests: 200,
	remainingTokens: 40200,
	limitTokens: 1000000,
};

function rig() {
	const previous = globalThis.document;
	globalThis.document = { head: make("head"), createElement: make };
	const root = make("div");
	const listeners = new Set();
	const applied = [];
	const data = { usage: null, activeId: "s1" };
	const state = {
		get(key) { return data[key]; },
		set(key, value) { data[key] = value; },
		applyEvents(events) { applied.push(...events); },
		apply(event) { applied.push(event); },
	};
	const ctx = {
		state,
		subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
		invoke: async () => ({}),
	};
	const meter = mount(root, ctx);
	return {
		root, meter, state, applied,
		emit(keys) { for (const fn of Array.from(listeners)) fn(keys); },
		restore() { globalThis.document = previous; },
	};
}

test("meter mounts no tray on its own and draws one only from a limit event", () => {
	const r = rig();
	try {
		expect(find(r.root, "limit-tray")).toBeNull();
		r.state.applyEvents([{ type: "status", turn: "running", seq: 1 }]);
		expect(find(r.root, "limit-tray")).toBeNull();
		r.state.applyEvents([
			{ type: "limit", ...limit, seq: 2 },
			{ type: "status", turn: "idle", seq: 3 },
		]);
		expect(r.applied).toHaveLength(3);
		const tray = find(r.root, "limit-tray");
		expect(textOf(find(tray, "limit-tray-values"))).toBe("requests 120/200 · tokens 40.2K/1M");
		r.state.applyEvents([]);
		expect(find(r.root, "limit-tray")).not.toBeNull();
	} finally {
		r.restore();
	}
});

test("state.apply is wrapped too, and a fresh session clears the tray", () => {
	const r = rig();
	try {
		r.state.apply({ type: "limit", ...limit, seq: 1 });
		expect(find(r.root, "limit-tray")).not.toBeNull();
		r.emit(["activeId"]);
		expect(find(r.root, "limit-tray")).toBeNull();
	} finally {
		r.restore();
	}
});
