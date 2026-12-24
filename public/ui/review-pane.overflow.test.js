// The sideways diff carries the palette's edge mark: on only while characters
// remain past the right edge, off at the end of the run and on a line that fits.
import { expect, test } from "bun:test";
import { find, has, make } from "./test-dom.js";
import { trackOverflow } from "./palette-rows.js";
import { harness } from "./review-pane.harness.js";

const LONG = "export function meter(total: number) { return total + 1; }";

test("the diff mark is present while it can scroll right, absent at the end and on a short line", async () => {
	const h = harness({ ok: true, files: [{ path: "meter.ts", diff: LONG }] });
	try {
		await h.pane.open();
		const block = find(find(h.doc.body, "review-pane"), "tr-diff");
		expect(has(block, "rp-diff-scrolls")).toBe(false); // no layout yet in the stub

		block.scrollWidth = 277; // 22 px past a 255 px viewport
		block.clientWidth = 255;
		block.scrollLeft = 0;
		block.fire("scroll");
		expect(has(block, "rp-diff-scrolls")).toBe(true);

		block.scrollLeft = 22;
		block.fire("scroll");
		expect(has(block, "rp-diff-scrolls")).toBe(false);

		block.scrollWidth = 255; // fits: never a mark
		block.scrollLeft = 0;
		block.fire("scroll");
		expect(has(block, "rp-diff-scrolls")).toBe(false);
	} finally {
		h.restore();
	}
});

test("opening a collapsed file re-measures its long line", async () => {
	const h = harness({
		ok: true,
		files: [
			{ path: "a.ts", diff: "+short" },
			{ path: "b.ts", diff: LONG },
		],
	});
	try {
		await h.pane.open();
		const rows = h.rows();
		const block = find(rows[1], "tr-diff");
		block.scrollWidth = 277;
		block.clientWidth = 255;
		expect(has(block, "rp-diff-scrolls")).toBe(false);
		rows[1].fire("toggle");
		expect(has(block, "rp-diff-scrolls")).toBe(true);
	} finally {
		h.restore();
	}
});

test("the palette's vertical mark keeps its old meaning", () => {
	const list = make("div");
	list.scrollHeight = 900;
	list.clientHeight = 400;
	list.scrollTop = 0;
	trackOverflow(list);
	expect(has(list, "pick-scrolls")).toBe(true);
	list.scrollHeight = 300;
	trackOverflow(list);
	expect(has(list, "pick-scrolls")).toBe(false);
});
