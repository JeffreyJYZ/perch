import { expect, test } from "bun:test";
import { SURFACE_LABEL } from "./browser-pane.js";
import { harness, RECT_B } from "./browser-pane.harness.js";

const settle = () => Bun.sleep(30);
const boundsCalls = (calls) => calls.filter((call) => call.command === "setBounds");
const RECT_SMALL = { x: 12, y: 34, width: 692, height: 120 };

test("a resize sends setBounds with the new rect, debounced", async () => {
	const h = harness();
	try {
		await h.pane.open();
		h.setRect(RECT_B);
		h.resize();
		h.resize(); // two rapid observations collapse into one send of the last rectangle
		await settle();
		expect(boundsCalls(h.calls)).toEqual([
			{
				namespace: "browser",
				command: "setBounds",
				args: { label: SURFACE_LABEL, bounds: RECT_B },
			},
		]);
	} finally {
		h.restore();
	}
});

test("a resize after the pane shrinks sends the smaller rect", async () => {
	const h = harness();
	try {
		await h.pane.open();
		const opened = h.calls.find((call) => call.command === "open").args.bounds;
		h.setRect(RECT_SMALL); // the surface's own rect after the pane gave height back
		h.resize();
		await settle();
		const sent = boundsCalls(h.calls);
		expect(sent).toHaveLength(1);
		expect(sent[0].args.bounds).toEqual(RECT_SMALL);
		expect(sent[0].args.bounds.height).toBeLessThan(opened.height);
	} finally {
		h.restore();
	}
});

test("a window resize re-sends the same current rect", async () => {
	const h = harness();
	try {
		await h.pane.open();
		h.setRect(RECT_B);
		h.windowResize();
		await settle();
		expect(boundsCalls(h.calls)).toEqual([
			{
				namespace: "browser",
				command: "setBounds",
				args: { label: SURFACE_LABEL, bounds: RECT_B },
			},
		]);
	} finally {
		h.restore();
	}
});

test("the observer and window listener are installed on open and dropped on close", async () => {
	const h = harness();
	try {
		expect(h.observed()).toBe(null);
		await h.pane.open();
		expect(h.observed()).toBeTruthy();
		expect(h.listeners.has("resize")).toBe(true);
		await h.pane.close();
		expect(h.observed()).toBe(null);
		expect(h.listeners.has("resize")).toBe(false);
	} finally {
		h.restore();
	}
});

test("a closed pane ignores late resizes", async () => {
	const h = harness();
	try {
		await h.pane.open();
		await h.pane.close();
		h.setRect(RECT_B);
		h.resize();
		h.windowResize();
		await settle();
		expect(boundsCalls(h.calls)).toEqual([]);
	} finally {
		h.restore();
	}
});
