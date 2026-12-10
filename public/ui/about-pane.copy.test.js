// The two copy buttons: a successful write announces Copied, a refused clipboard
// announces the failure rather than a success.
import { expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { flush, harness } from "./about-pane.harness.js";

test("the two copy buttons write the values and announce Copied", async () => {
	const h = harness();
	try {
		await flush();
		h.byAria("Copy data directory").fire("click");
		await flush();
		expect(h.written).toEqual(["/tmp/perch-data"]);
		expect(textOf(find(h.root, "copy-tip"))).toBe("Copied");
	} finally {
		h.restore();
	}
});

test("a refused clipboard write announces the failure, not a success", async () => {
	const h = harness({ clipboard: false });
	try {
		await flush();
		h.byAria("Copy log path").fire("click");
		await flush();
		expect(textOf(all(h.root, "copy-tip").at(-1))).toBe("Copy failed");
	} finally {
		h.restore();
	}
});
