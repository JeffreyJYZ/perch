// Capture seam: the review screen's second action opens the first file disclosure
// after the async diff lands. A plain open leaves every row collapsed. No app, no bridge.
import { expect, test } from "bun:test";
import { createMenuNav } from "./menu-nav.js";
import { harness, settle } from "./review-pane.harness.js";
import { all, find, make } from "./test-dom.js";

const FILES = [
	{ path: "a.ts", diff: "-old\n+new" },
	{ path: "b.ts", diff: "+add" },
];

const opened = (rows) => rows.map((row) => row.open ?? false);

test("a plain open leaves every file row collapsed", async () => {
	const h = harness({ ok: true, files: FILES });
	try {
		await h.pane.open();
		expect(opened(h.rows())).toEqual([false, false]);
	} finally {
		h.restore();
	}
});

test("expandFirst before the diff lands is held until the rows are drawn", async () => {
	const h = harness({ ok: true, files: FILES });
	try {
		expect(h.pane.expandFirst()).toBe(false);
		await h.pane.open();
		expect(opened(h.rows())).toEqual([true, false]);
	} finally {
		h.restore();
	}
});

test("expandFirst after an open opens only the first row", async () => {
	const h = harness({ ok: true, files: FILES });
	try {
		await h.pane.open();
		expect(h.pane.expandFirst()).toBe(true);
		expect(opened(h.rows())).toEqual([true, false]);
	} finally {
		h.restore();
	}
});

test("reopening redraws collapsed rows", async () => {
	const h = harness({ ok: true, files: FILES });
	try {
		await h.pane.open();
		expect(h.pane.expandFirst()).toBe(true);
		h.pane.close();
		expect(h.pane.isOpen()).toBe(false);
		await h.pane.open();
		expect(opened(h.rows())).toEqual([false, false]);
	} finally {
		h.restore();
	}
});

test("the parked review.expand reaches the same pane as review.toggle", async () => {
	const previous = globalThis.document;
	const doc = { createElement: make, head: make("head"), body: make("body") };
	const main = make("main");
	const transcript = make("div");
	transcript.id = "transcript";
	transcript.className = "transcript";
	main.append(transcript);
	transcript.parentNode = main;
	doc.body.append(main);
	doc.getElementById = (id) => (id === "transcript" ? transcript : null);
	globalThis.document = doc;
	const ctx = {
		state: { get: (key) => (key === "activeId" ? "s1" : undefined) },
		subscribe() {
			return () => {};
		},
		invoke: async (name) => {
			if (name === "diff") return { ok: true, files: FILES };
			if (name === "git.status") return { ok: true, repo: true };
			if (name === "review.comments") return { ok: true, comments: [] };
			return undefined;
		},
	};
	const nav = createMenuNav({ ctx, controls: {}, openSession: () => {} });
	try {
		expect(nav("review.toggle")).toBe(true);
		expect(nav("review.expand")).toBe(true);
		await settle();
		expect(opened(all(find(doc.body, "review-pane"), "rp-file"))).toEqual([true, false]);
	} finally {
		globalThis.document = previous;
	}
});
