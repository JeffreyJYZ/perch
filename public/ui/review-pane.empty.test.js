// Review pane empty states: no session is a quiet hint with no request, an empty
// diff is its own sentence, and a backend refusal still shows the reason. No app.
import { expect, test } from "bun:test";
import { find, textOf } from "./test-dom.js";
import { EMPTY_LINE, NO_FILES_REASON } from "./review-pane-core.js";
import { harness, settle } from "./review-pane.harness.js";

const FILES = [
	{ path: "a.ts", diff: "-old\n+new\n context" },
	{ path: "b.ts", diff: "+add" },
];

test("an empty diff draws the exact line", async () => {
	const h = harness({ ok: true, files: [] });
	try {
		await h.pane.open();
		expect(textOf(find(h.doc.body, "rp-empty"))).toBe("No changes in this session yet. Run a turn to see changes here.");
		expect(h.rows()).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("no active session shows the quiet copy with zero requests and no red text", async () => {
	const h = harness(undefined, null);
	try {
		await h.pane.open();
		expect(textOf(find(h.doc.body, "rp-nosession"))).toBe("Open a session to review its changes.");
		expect(h.calls).toHaveLength(0);
		expect(h.calls.filter((call) => call.name === "diff")).toEqual([]);
		expect(find(h.doc.body, "rp-refusal")).toBe(null);
		expect(find(h.doc.body, "rp-empty")).toBe(null);
		expect(find(h.doc.body, "rp-loading")).toBe(null);
		expect(h.rows()).toHaveLength(0);
		// the split still mounts, so the Home welcome above it is untouched
		expect(find(h.doc.body, "review-row")).not.toBe(null);
		expect(h.transcript.parent).toBe(find(h.doc.body, "review-row"));
	} finally {
		h.restore();
	}
});

test("switching to no session clears the diff and asks nothing more", async () => {
	const h = harness({ ok: true, files: FILES }, "s1");
	try {
		await h.pane.open();
		h.switchTo(null);
		await settle();
		expect(textOf(find(h.doc.body, "rp-nosession"))).toBe("Open a session to review its changes.");
		expect(h.rows()).toHaveLength(0);
		expect(h.calls.filter((call) => call.name === "diff").map((call) => call.args.id)).toEqual([
			"s1",
		]);
		h.switchTo("s2");
		await settle();
		expect(h.calls.filter((call) => call.name === "diff").map((call) => call.args.id)).toEqual([
			"s1",
			"s2",
		]);
		expect(find(h.doc.body, "rp-nosession")).toBe(null);
		expect(h.rows()).toHaveLength(2);
	} finally {
		h.restore();
	}
});

test("the no-files refusal is the muted empty sentence, with no danger class", async () => {
	const h = harness({ ok: false, reason: NO_FILES_REASON });
	try {
		await h.pane.open();
		expect(textOf(find(h.doc.body, "rp-empty"))).toBe(EMPTY_LINE);
		expect(find(h.doc.body, "rp-refusal")).toBe(null);
		expect(find(h.doc.body, "rp-empty").className).not.toContain("rp-refusal");
		expect(h.rows()).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("any other refusal keeps its verbatim reason and the danger class", async () => {
	const other = "diff forbidden for this window";
	for (const answer of [{ ok: false, reason: other }, new Error(other)]) {
		const h = harness(answer);
		try {
			await h.pane.open();
			expect(textOf(find(h.doc.body, "rp-refusal"))).toBe(other);
			expect(find(h.doc.body, "rp-refusal").className).toContain("rp-refusal");
			expect(find(h.doc.body, "rp-empty")).toBe(null);
			expect(h.rows()).toHaveLength(0);
		} finally {
			h.restore();
		}
	}
});

test("an undefined answer is a refusal, never an empty diff", async () => {
	const h = harness(undefined);
	try {
		await h.pane.open();
		expect(textOf(find(h.doc.body, "rp-refusal"))).toBe("diff refused");
		expect(find(h.doc.body, "rp-empty")).toBe(null);
	} finally {
		h.restore();
	}
});
