import { expect, test } from "bun:test";
import { harness, RECT_A } from "./browser-pane.harness.js";

const ZERO_RECT = { x: 12, y: 34, width: 692, height: 0 };
const settle = () => Bun.sleep(30);
const opens = (calls) => calls.filter((call) => call.command === "open");
const bounds = (calls) => calls.filter((call) => call.command === "setBounds");

test("the first browser.open carries a non-zero width and height", async () => {
	const h = harness();
	try {
		await h.pane.open();
		const open = opens(h.calls)[0];
		expect(open.args.bounds.width).toBeGreaterThan(0);
		expect(open.args.bounds.height).toBeGreaterThan(0);
	} finally {
		h.restore();
	}
});

test("a host that reports 0 once is opened after the next frame with the measured rect", async () => {
	const h = harness({ rects: [ZERO_RECT, RECT_A] });
	try {
		await h.pane.open();
		expect(opens(h.calls)).toHaveLength(1);
		expect(opens(h.calls)[0].args.bounds).toEqual(RECT_A);
		expect(h.calls.map((call) => call.command)).toEqual(["open", "state"]);
	} finally {
		h.restore();
	}
});

test("a resize during the pre-open frame wait never queues a second open", async () => {
	const h = harness({ manualFrames: true, rects: [ZERO_RECT, RECT_A] });
	try {
		const opening = h.pane.open();
		expect(h.host()).toBeTruthy();
		expect(h.calls).toEqual([]); // mounted, but nothing opened in the insertion task
		h.frame(); // first frame still measures 0 height
		await settle();
		h.resize();
		h.windowResize();
		expect(opens(h.calls)).toHaveLength(0);
		expect(h.observed()).toBe(null);
		expect(h.listeners.has("resize")).toBe(false);
		h.frame(); // next frame measures the real rect
		await opening;
		await settle();
		expect(opens(h.calls)).toHaveLength(1);
		expect(opens(h.calls)[0].args.bounds).toEqual(RECT_A);
		expect(bounds(h.calls)).toEqual([]);
	} finally {
		h.restore();
	}
});

test("a second open while the first is waiting does not send another open", async () => {
	const h = harness();
	try {
		await Promise.all([h.pane.open(), h.pane.open()]);
		expect(opens(h.calls)).toHaveLength(1);
	} finally {
		h.restore();
	}
});

test("closing during the frame wait cancels the pending open", async () => {
	const h = harness({ manualFrames: true });
	try {
		const opening = h.pane.open();
		await h.pane.close();
		h.frame();
		await opening;
		expect(h.calls).toEqual([]);
		expect(h.host()).toBe(null);
	} finally {
		h.restore();
	}
});
