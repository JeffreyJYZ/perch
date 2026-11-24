// Wave 93m: the fixture's item kinds must carry their real content in the
// renderer the app actually mounts (transcript-items.js), not only in tests.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { all, make, textOf } from "./test-dom.js";
import { buildItem } from "./transcript-items.js";

const SOURCE = new URL("../../src/fixtures/transcript.jsonl", import.meta.url);
const EVENTS = readFileSync(SOURCE, "utf8").trim().split("\n").map((line) => JSON.parse(line));
const ITEMS = EVENTS.filter((event) => event.type === "item").map((event) => event.item);

function harness() {
	const previous = globalThis.document;
	globalThis.document = {
		createElement: make,
		createTextNode(value) {
			const node = make("text");
			node.textContent = value;
			return node;
		},
	};
	return { restore: () => { globalThis.document = previous; } };
}

function nodeOf(kind) {
	return buildItem(ITEMS.find((item) => item.kind === kind)).node;
}

test("no fixture row is a bare empty container", () => {
	const h = harness();
	try {
		for (const item of ITEMS) {
			const node = buildItem(item).node;
			expect(textOf(node).trim().length, item.kind).toBeGreaterThan(0);
			expect(node.children.length, item.kind).toBeGreaterThan(0);
		}
	} finally {
		h.restore();
	}
});

test("read, diff, thinking and error rows carry their fixture substrings", () => {
	const h = harness();
	try {
		expect(textOf(nodeOf("read"))).toContain("ContextMeter");
		expect(textOf(nodeOf("diff"))).toContain("const total");
		expect(textOf(nodeOf("thinking"))).toContain("Rechecked the meter totals");
		expect(textOf(nodeOf("error"))).toContain("bun test exited 1");
		expect(textOf(nodeOf("tool"))).toContain("1 match in");
	} finally {
		h.restore();
	}
});

test("the code block paints keyword and string syntax spans", () => {
	const h = harness();
	try {
		const read = nodeOf("read");
		expect(all(read, "trs-syn-keyword").length).toBeGreaterThan(0);
		expect(all(read, "trs-syn-string").length).toBeGreaterThan(0);
	} finally {
		h.restore();
	}
});

test("the diff draws one hunk, two adds, two deletes and their glyphs", () => {
	const h = harness();
	try {
		const diff = nodeOf("diff");
		expect(all(diff, "trs-diff-hunk")).toHaveLength(1);
		expect(all(diff, "trs-diff-add")).toHaveLength(2);
		expect(all(diff, "trs-diff-del")).toHaveLength(2);
		const glyphs = all(diff, "trs-diff-glyph").map(textOf);
		expect(glyphs.filter((glyph) => glyph === "+")).toHaveLength(2);
		expect(glyphs.filter((glyph) => glyph === "−")).toHaveLength(2);
	} finally {
		h.restore();
	}
});

test("rg command output is syntax-painted too", () => {
	const h = harness();
	try {
		const tool = nodeOf("tool");
		expect(all(tool, "trs-syn-keyword").length).toBeGreaterThan(0);
		expect(textOf(tool)).toContain("const total = turn.tokens.input");
	} finally {
		h.restore();
	}
});
