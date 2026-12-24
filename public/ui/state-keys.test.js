// Full-redraw regression: `ctx.emit()` passes no key list. Every subscriber must
// survive that call, and the three "missing list means refresh" lanes must keep
// refreshing (their own tests cover the visible effect).
import { expect, test } from "bun:test";
import { isFullRedraw, keysInclude } from "./state-keys.js";
import { make } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mountStatus } from "./status.js";
import { mount as mountLimitTray } from "./limit-tray.js";
import { mount as mountMeter } from "./meter.js";
import { mount as mountSessionMenu } from "./session-menu.js";

test("keysInclude is false for a missing or empty key list", () => {
	expect(keysInclude(undefined, "x")).toBe(false);
	expect(keysInclude([], "x")).toBe(false);
	expect(keysInclude(["x"], "x")).toBe(true);
});

test("isFullRedraw is true only for a non-array key list", () => {
	expect(isFullRedraw(undefined)).toBe(true);
	expect(isFullRedraw([])).toBe(false);
	expect(isFullRedraw(["x"])).toBe(false);
});

test("a keyless emit is safe across several mounted subscribers", () => {
	const previous = globalThis.document;
	globalThis.document = {
		head: make("head"),
		createElement: make,
		getElementById: () => null,
		addEventListener() {},
		removeEventListener() {},
	};
	const listeners = new Set();
	const ctx = {
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		emit(keys) {
			for (const fn of Array.from(listeners)) fn(keys);
		},
		invoke: async () => ({ ok: true }),
		command() {},
		state: null,
	};
	try {
		mountState(make("div"), ctx);
		mountStatus(ctx);
		mountLimitTray(make("div"), ctx);
		mountMeter(make("div"), ctx);
		mountSessionMenu(make("div"), ctx);
		expect(listeners.size).toBeGreaterThan(3);
		expect(() => ctx.emit()).not.toThrow();
		expect(() => ctx.emit([])).not.toThrow();
	} finally {
		globalThis.document = previous;
	}
});
