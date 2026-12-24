// Review pane lane: one diff ask per open and per session switch, a row per file,
// and the same diff text the transcript review row renders. No bridge, no app.
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { buildReviewRow, drawReview } from "./transcript-diff.js";
import { counts } from "./review-pane-core.js";
import { harness, settle } from "./review-pane.harness.js";

const FILES = [
	{ path: "a.ts", diff: "-old\n+new\n context" },
	{ path: "b.ts", diff: "+add" },
];

test("counts ignore the +++/--- headers and report a +n −n pair", () => {
	expect(counts("--- a.ts\n+++ b.ts\n-old\n+new\n+more")).toEqual({ add: 2, del: 1 });
});

test("opening asks diff once and draws one row per file with path and counts", async () => {
	const h = harness({ ok: true, files: FILES });
	try {
		await h.pane.open();
		expect(h.calls.filter((call) => call.name === "diff")).toEqual([
			{ name: "diff", args: { id: "s1" } },
		]);
		expect(h.rows()).toHaveLength(2);
		expect(all(h.doc.body, "rp-file-path").map(textOf)).toEqual(["a.ts", "b.ts"]);
		expect(all(h.doc.body, "rp-file-count").map(textOf)).toEqual(["+1 −1", "+1 −0"]);
		expect(find(h.doc.body, "review-row")).not.toBe(null);
		expect(h.transcript.parent).toBe(find(h.doc.body, "review-row"));
		expect(h.main.children.indexOf(find(h.doc.body, "review-row"))).toBe(0);
		expect(h.doc.getElementById("composer").parent).toBe(h.main);
	} finally {
		h.restore();
	}
});

test("an expanded row shows the same diff text the transcript review row renders", async () => {
	const file = { path: "a.ts", diff: "-old\n+new" };
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	const rec = buildReviewRow(1, () => {});
	drawReview(rec, { status: "done", files: [file] });
	const transcriptText = textOf(find(rec.node, "tr-diff"));
	globalThis.document = previous;

	const h = harness({ ok: true, files: [file] });
	try {
		await h.pane.open();
		expect(textOf(find(h.rows()[0], "tr-diff"))).toBe(transcriptText);
		expect(transcriptText).toBe("-old\n+new");
		expect(all(h.rows()[0], "tr-diff-add")).toHaveLength(1);
		expect(all(h.rows()[0], "tr-diff-del")).toHaveLength(1);
	} finally {
		h.restore();
	}
});

test("switching sessions re-asks once and draws the new session's files", async () => {
	const h = harness({ ok: true, files: FILES }, "s1");
	try {
		await h.pane.open();
		h.switchTo("s2");
		await settle();
		expect(h.calls.filter((call) => call.name === "diff").map((call) => call.args.id)).toEqual([
			"s1",
			"s2",
		]);
		expect(all(h.doc.body, "rp-file-path").map(textOf)).toEqual(["a.ts", "b.ts"]);
	} finally {
		h.restore();
	}
});

test("closing from the header restores the transcript and a reopen asks once", async () => {
	const h = harness({ ok: true, files: FILES });
	try {
		await h.pane.open();
		find(h.doc.body, "rp-close").click();
		expect(h.pane.isOpen()).toBe(false);
		expect(find(h.doc.body, "review-pane")).toBe(null);
		expect(h.transcript.parent).toBe(h.main);
		await h.pane.open();
		expect(h.calls.filter((call) => call.name === "diff").map((call) => call.args.id)).toEqual([
			"s1",
			"s1",
		]);
	} finally {
		h.restore();
	}
});
