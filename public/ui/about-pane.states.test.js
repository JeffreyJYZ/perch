// Refetch, failure and row-label rules: when the pane refreshes, what it draws when
// the backend refuses, and the labels and notes it must never show.
import { expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { flush, harness } from "./about-pane.harness.js";

test("opening the about section refreshes once per open", async () => {
	const h = harness();
	try {
		await flush();
		h.state.set("settingsSection", "about");
		await flush();
		expect(h.calls).toEqual(["about.get", "about.get"]);
		h.state.set("settingsSection", "about");
		await flush();
		expect(h.calls).toHaveLength(2);
	} finally {
		h.restore();
	}
});

test("a failed about.get draws the backend sentence on the pane line", async () => {
	const h = harness({ fail: true });
	try {
		await flush();
		expect(textOf(find(h.root, "about-line"))).toBe(
			"about.get refused: about service is offline",
		);
	} finally {
		h.restore();
	}
});

test("no licence note: the repository declares no licence row", async () => {
	const h = harness();
	try {
		await flush();
		expect(find(h.root, "about-licence")).toBeNull();
	} finally {
		h.restore();
	}
});

test("no row label starts lowercase; the crust version label is capitalised", async () => {
	const h = harness();
	try {
		await flush();
		const labels = all(h.root, "about-label").map((node) => textOf(node));
		expect(labels.length).toBeGreaterThan(0);
		expect(labels.filter((text) => /^[a-z]/.test(text))).toEqual([]);
		expect(labels).toContain("Crust version");
	} finally {
		h.restore();
	}
});
