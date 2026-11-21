// Review pane lane: one diff ask per open and per session switch, a row per file,
// and the same diff text the transcript review row renders. No bridge, no app.
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { buildReviewRow, drawReview } from "./transcript-diff.js";
import { counts } from "./review-pane-core.js";
import { createReviewPane } from "./review-pane.js";

const FILES = [
	{ path: "a.ts", diff: "-old\n+new\n context" },
	{ path: "b.ts", diff: "+add" },
];

function harness(answer, activeId = "s1", extra = {}) {
	const previous = globalThis.document;
	const doc = { createElement: make, head: make("head"), body: make("body") };
	const main = make("main");
	const transcript = make("div");
	transcript.id = "transcript";
	transcript.className = "transcript";
	const composer = make("div");
	composer.id = "composer";
	main.append(transcript, composer);
	transcript.parentNode = main;
	composer.parentNode = main;
	doc.body.append(main);
	doc.getElementById = (id) => (id === "transcript" ? transcript : id === "composer" ? composer : null);
	globalThis.document = doc;

	const calls = [];
	const subs = new Set();
	let id = activeId;
	const ctx = {
		state: {
			get(key) {
				return key === "activeId" ? id : undefined;
			},
		},
		subscribe(fn) {
			subs.add(fn);
			return () => subs.delete(fn);
		},
		invoke: async (name, args) => {
			calls.push({ name, args });
			if (name === "diff") {
				if (answer instanceof Error) throw answer;
				return answer;
			}
			if (name === "git.status") return { ok: true, repo: extra.repo ?? false };
			if (name === "review.comments") return { ok: true, comments: extra.comments ?? [] };
			if (name === "git.init") return extra.init ?? { ok: true };
			return undefined;
		},
	};
	const pane = createReviewPane({ ctx, doc });
	return {
		doc, pane, calls, main, transcript,
		rows: () => all(find(doc.body, "review-pane"), "rp-file"),
		switchTo(next) {
			id = next;
			for (const fn of Array.from(subs)) fn(["activeId"]);
		},
		restore() {
			globalThis.document = previous;
		},
	};
}

const settle = () => Bun.sleep(0);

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

test("an empty diff draws the exact line", async () => {
	const h = harness({ ok: true, files: [] });
	try {
		await h.pane.open();
		expect(textOf(find(h.doc.body, "rp-empty"))).toBe("No changes in this session");
		expect(h.rows()).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("a refusal is drawn verbatim in the pane's own line, typed or thrown", async () => {
	for (const answer of [
		{ ok: false, reason: "the last finished turn wrote no files" },
		new Error("diff forbidden for this window"),
	]) {
		const h = harness(answer);
		try {
			await h.pane.open();
			const expected = answer instanceof Error ? answer.message : answer.reason;
			expect(textOf(find(h.doc.body, "rp-refusal"))).toBe(expected);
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
