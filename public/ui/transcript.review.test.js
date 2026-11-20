// Review lane: a finished turn's changed files get one collapsible row. The
// row calls `diff {id}` on open only, draws refusals verbatim, and never asks
// again. /diff command notes use the same tinted renderer. No bridge, no app.
import { expect, test } from "bun:test";
import { all, find, make, textOf } from "./test-dom.js";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";
import { buildItem } from "./transcript-items.js";
import { changedPaths } from "./transcript-diff.js";

const ITEMS = [
	{ kind: "user", text: "fix the build" },
	{ kind: "assistant", text: "first turn" },
	{ kind: "tool", name: "write", status: "ok", target: "a.ts" },
	{ kind: "tool", name: "patch", status: "ok", target: "b.ts" },
	{ kind: "assistant", text: "done" },
];

function harness(answer) {
	const previous = globalThis.document;
	globalThis.document = {
		createElement: make,
		createTextNode(value) {
			const node = make("text");
			node.textContent = value;
			return node;
		},
	};
	const calls = [];
	const subs = new Set();
	const ctx = {
		subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
		emit() { for (const fn of Array.from(subs)) fn([]); },
		invoke: async (name, args) => { calls.push({ name, args }); return answer; },
		state: null,
	};
	const state = mountState({}, ctx);
	state.set("activeId", "s1");
	state.patch({ items: ITEMS });
	const root = make("div");
	mountTranscript(root, ctx);
	return {
		root, state, calls,
		row: find(root, "tr-review"),
		settle: () => new Promise((resolve) => setTimeout(resolve, 0)),
		restore() { globalThis.document = previous; },
	};
}

function open(row) {
	row.open = true;
	row.fire("toggle");
}

test("changedPaths reads the writer tools of the last finished turn only", () => {
	expect(changedPaths(ITEMS)).toEqual(["a.ts", "b.ts"]);
	expect(changedPaths([{ kind: "tool", name: "write", status: "ok", target: "x" }])).toEqual([]);
});

test("two changed files draw two path labels after exactly one diff call", async () => {
	const h = harness({ ok: true, files: [{ path: "a.ts", diff: "-old\n+new" }, { path: "b.ts", diff: "+add" }] });
	try {
		expect(textOf(find(h.row, "tr-review-head"))).toBe("Changed 2 files");
		expect(all(h.row, "tr-diff-path")).toHaveLength(0);
		expect(h.calls).toHaveLength(0);
		open(h.row);
		await h.settle();
		expect(all(h.row, "tr-diff-path").map(textOf)).toEqual(["a.ts", "b.ts"]);
		expect(h.calls).toEqual([{ name: "diff", args: { id: "s1" } }]);
		expect(h.calls).toHaveLength(1);
		expect(all(h.row, "tr-diff-add")).toHaveLength(2);
		expect(all(h.row, "tr-diff-del")).toHaveLength(1);
	} finally {
		h.restore();
	}
});

test("a refusal is the row's own line, verbatim, and the row stops asking", async () => {
	const sentence = "the last finished turn wrote no files";
	const h = harness({ ok: false, reason: sentence });
	try {
		open(h.row);
		await h.settle();
		expect(textOf(find(h.row, "tr-review-refusal"))).toBe(sentence);
		h.row.open = false;
		h.row.fire("toggle");
		open(h.row);
		h.state.set("streamLine", "other render");
		await h.settle();
		expect(h.calls).toHaveLength(1);
	} finally {
		h.restore();
	}
});

test("a thrown refusal is drawn verbatim and never retried", async () => {
	const sentence = "diff forbidden for this window";
	const h = harness(Promise.reject(new Error(sentence)));
	try {
		open(h.row);
		await h.settle();
		expect(textOf(find(h.row, "tr-review-refusal"))).toBe(sentence);
		open(h.row);
		await h.settle();
		expect(h.calls).toHaveLength(1);
	} finally {
		h.restore();
	}
});

test("a new finished turn gets a fresh row that may ask once", async () => {
	const h = harness({ ok: true, files: [{ path: "a.ts", diff: "+x" }] });
	try {
		open(h.row);
		await h.settle();
		const later = [
			...ITEMS,
			{ kind: "tool", name: "write", status: "ok", target: "c.ts" },
			{ kind: "assistant", text: "another turn" },
		];
		h.state.set("items", later);
		const next = find(h.root, "tr-review");
		expect(next).not.toBe(h.row);
		expect(textOf(find(next, "tr-review-head"))).toBe("Changed 1 file");
		expect(all(next, "tr-diff-path")).toHaveLength(0);
		open(next);
		await h.settle();
		expect(h.calls.map((c) => c.args.id)).toEqual(["s1", "s1"]);
	} finally {
		h.restore();
	}
});

test("/diff command notes use the same tinted renderer without losing text", () => {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const rec = buildItem({ kind: "command", blocks: [{ path: "a.ts", diff: "-old\n+new" }] });
		const block = find(rec.node, "tr-command-diff");
		expect(textOf(block)).toBe("-old\n+new");
		expect(textOf(find(rec.node, "tr-command-path"))).toBe("a.ts");
		expect(all(rec.node, "tr-diff-del")).toHaveLength(1);
		expect(all(rec.node, "tr-diff-add")).toHaveLength(1);
	} finally {
		globalThis.document = previous;
	}
});
