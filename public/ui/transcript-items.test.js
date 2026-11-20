// Tool heads: name and status are separate nodes, so they can never read "readok".
import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import { buildItem, updateItem } from "./transcript-items.js";

function harness() {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	return {
		restore: () => {
			globalThis.document = previous;
		},
	};
}

test("a tool head renders the name and a lowercase status in separate nodes", () => {
	const h = harness();
	try {
		const rec = buildItem({ kind: "tool", name: "read", status: "OK", target: "" });
		const head = find(rec.node, "tr-tool-head");
		const name = find(head, "tr-tool-name");
		const status = find(head, "tr-tool-status");
		expect(textOf(name)).toBe("read");
		expect(textOf(status)).toBe("ok");
		expect(name).not.toBe(status);
		// Flex space-between puts name left, status right; the nodes stay distinct.
		expect(head.children).toEqual([name, find(head, "tr-tool-meta")]);
		expect(find(head, "tr-tool-meta").children[1]).toBe(status);
	} finally {
		h.restore();
	}
});

test("an updated status stays lowercase in its own span", () => {
	const h = harness();
	try {
		const rec = buildItem({ kind: "tool", name: "bash", status: "ok" });
		updateItem(rec, { kind: "tool", name: "bash", status: "FAILED", output: "x" });
		expect(textOf(find(rec.node, "tr-tool-status"))).toBe("failed");
		expect(textOf(find(rec.node, "tr-tool-name"))).toBe("bash");
	} finally {
		h.restore();
	}
});
