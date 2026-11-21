// Reduce motion: one attribute on <html>, written from the saved setting, removed when absent.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { MOTION_ATTRIBUTE, REDUCE_VALUE, applyMotion, mountMotion, reduceMotionOf } from "./motion.js";

function rig() {
	const previous = globalThis.document;
	const root = make("html");
	globalThis.document = { documentElement: root, createElement: make };
	return { root, restore: () => { globalThis.document = previous; } };
}

test("enabling sets data-motion=reduce on the root", () => {
	const h = rig();
	try {
		applyMotion(true);
		expect(h.root.getAttribute(MOTION_ATTRIBUTE)).toBe(REDUCE_VALUE);
	} finally {
		h.restore();
	}
});

test("disabling removes the attribute entirely", () => {
	const h = rig();
	try {
		applyMotion(true);
		applyMotion(false);
		expect(h.root.getAttribute(MOTION_ATTRIBUTE)).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("a settings file without the key renders the attribute absent", () => {
	const h = rig();
	try {
		applyMotion(reduceMotionOf({ theme: "dark", fontSize: 14 }));
		expect(h.root.getAttribute(MOTION_ATTRIBUTE)).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("only the literal true opts out; other values are absent", () => {
	expect(reduceMotionOf({ reduceMotion: "true" })).toBe(false);
	expect(reduceMotionOf({ reduceMotion: 1 })).toBe(false);
	expect(reduceMotionOf({ reduceMotion: true })).toBe(true);
});

test("mountMotion applies on boot and follows later settings changes", () => {
	const h = rig();
	let notify = () => {};
	const ctx = {
		state: { settings: { reduceMotion: true } },
		subscribe(fn) { notify = fn; return () => {}; },
	};
	try {
		mountMotion(ctx);
		expect(h.root.getAttribute(MOTION_ATTRIBUTE)).toBe(REDUCE_VALUE);
		ctx.state.settings = {};
		notify();
		expect(h.root.getAttribute(MOTION_ATTRIBUTE)).toBeUndefined();
		ctx.state.settings = { reduceMotion: true };
		notify();
		expect(h.root.getAttribute(MOTION_ATTRIBUTE)).toBe(REDUCE_VALUE);
	} finally {
		h.restore();
	}
});
