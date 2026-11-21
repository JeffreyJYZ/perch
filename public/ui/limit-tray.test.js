import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { format, mount } from "./limit-tray.js";

const both = {
	type: "limit",
	source: "headers",
	remainingRequests: 120,
	limitRequests: 200,
	remainingTokens: 40200,
	limitTokens: 1000000,
};

function rig() {
	const previous = globalThis.document;
	globalThis.document = {
		head: make("head"),
		createElement: make,
	};
	const root = make("div");
	const listeners = new Set();
	const ctx = {
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
	};
	return {
		root,
		tray: mount(root, ctx),
		emit(keys) { for (const fn of Array.from(listeners)) fn(keys); },
		restore() { globalThis.document = previous; },
	};
}

test("format abbreviates thousands and millions without a trailing .0", () => {
	expect(format(both)).toEqual({
		text: "requests 120/200 · tokens 40.2K/1M",
		warning: "",
	});
	expect(format({ ...both, remainingTokens: 40200, limitTokens: 1000000 })).toEqual({
		text: "requests 120/200 · tokens 40.2K/1M",
		warning: "",
	});
});

test("no event, no pairs, or a wrong marker formats to null", () => {
	expect(format(undefined)).toBeNull();
	expect(format({ ...both, type: "usage" })).toBeNull();
	expect(format({ ...both, source: "body" })).toBeNull();
	expect(format({ type: "limit", source: "headers" })).toBeNull();
	expect(format({ type: "limit", source: "headers", remainingRequests: 120 })).toBeNull();
	expect(format({ ...both, limitRequests: "200" })).toEqual({
		text: "tokens 40.2K/1M",
		warning: "",
	});
});

test("the low line appears at 10% and a zero limit never divides by zero", () => {
	expect(format({ ...both, remainingRequests: 20, limitRequests: 200 }).warning).toBe(
		"Low requests: 20 left",
	);
	expect(format({ ...both, remainingRequests: 21, limitRequests: 200 }).warning).toBe("");
	expect(format({ ...both, remainingTokens: 1, limitTokens: 100000 }).warning).toBe("");
	const zero = format({
		type: "limit", source: "headers", remainingRequests: 0, limitRequests: 0,
	});
	expect(zero).toEqual({ text: "requests 0/0", warning: "" });
});

test("the tray is absent until an event arrives, is text, and clears on session change", () => {
	const r = rig();
	try {
		expect(r.root.children).toHaveLength(0);
		r.tray.update(undefined);
		r.tray.update({ type: "limit", source: "headers" });
		expect(r.root.children).toHaveLength(0);
		r.tray.update(both);
		const tray = find(r.root, "limit-tray");
		expect(tray).not.toBeNull();
		expect(all(tray, "limit-tray-values")).toHaveLength(1);
		expect(textOf(find(tray, "limit-tray-values"))).toBe("requests 120/200 · tokens 40.2K/1M");
		expect(textOf(find(tray, "limit-tray-label"))).toBe("LIMITS");
		expect(textOf(tray)).toBe("LIMITSrequests 120/200 · tokens 40.2K/1M");
		expect(all(tray, "limit-tray-warning")[0].hidden).toBe(true);
		r.tray.update({ ...both, remainingRequests: 12, limitRequests: 120 });
		expect(textOf(all(tray, "limit-tray-warning")[0])).toBe("Low requests: 12 left");
		r.emit(["activeId"]);
		expect(r.root.children).toHaveLength(0);
	} finally {
		r.restore();
	}
});
