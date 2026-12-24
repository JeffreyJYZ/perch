import { expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { renderTranscript } from "./transcript-skin.js";
import { skinHarness } from "./transcript-skin.harness.js";

const CODE = `// note
export function ContextMeter(opts: Options) {
  const url = "https://x";
  const n = 42;
}`;

const DIFF = `@@ -18,7 +18,7 @@ export function ContextMeter()
-  const total = last.tokens.input;
+  const total = turn.tokens.input;
   return <Meter value={total} />;`;

test("tool row exposes status, metric and a collapsed body that toggles", () => {
	const h = skinHarness();
	try {
		renderTranscript(h.root, [{
			kind: "tool", status: "done", command: "rg -n cacheRead src/ui/ContextMeter.tsx",
			metric: "12ms", preview: "match",
		}]);
		const tool = find(h.root, "trs-tool");
		expect(tool.dataset.status).toBe("done");
		expect(textOf(find(tool, "trs-tool-status"))).toBe("done");
		expect(textOf(find(tool, "trs-tool-metric"))).toBe("12ms");
		const head = find(tool, "trs-tool-head");
		const body = find(tool, "trs-tool-body");
		expect(head.getAttribute("aria-expanded")).toBe("false");
		expect(body.hidden).toBe(true);
		head.click();
		expect(head.getAttribute("aria-expanded")).toBe("true");
		expect(body.hidden).toBe(false);
	} finally {
		h.restore();
	}
});

test("code block paints the full syntax ramp with token classes", () => {
	const h = skinHarness();
	try {
		renderTranscript(h.root, [{ kind: "read", path: "src/ui/ContextMeter.tsx:18", code: CODE }]);
		expect(textOf(find(h.root, "trs-code-path"))).toBe("src/ui/ContextMeter.tsx:18");
		expect(textOf(find(h.root, "trs-block-kind"))).toBe("Read");
		expect(find(h.root, "trs-code-body")).not.toBeNull();
		for (const cls of ["keyword", "function", "type", "string", "number", "comment"]) {
			expect(all(h.root, `trs-syn-${cls}`).length, cls).toBeGreaterThan(0);
		}
	} finally {
		h.restore();
	}
});

test("diff block separates hunk, add, delete and context with glyphs and counts", () => {
	const h = skinHarness();
	try {
		renderTranscript(h.root, [{ kind: "diff", path: "src/ui/ContextMeter.tsx", added: 1, removed: 1, diff: DIFF }]);
		expect(all(h.root, "trs-diff-hunk").length).toBe(1);
		expect(all(h.root, "trs-diff-add").length).toBe(1);
		expect(all(h.root, "trs-diff-del").length).toBe(1);
		expect(all(h.root, "trs-diff-ctx").length).toBe(1);
		expect(textOf(find(all(h.root, "trs-diff-add")[0], "trs-diff-glyph"))).toBe("+");
		expect(textOf(find(all(h.root, "trs-diff-del")[0], "trs-diff-glyph"))).toBe("−");
		expect(textOf(find(h.root, "trs-add-count"))).toBe("+1");
		expect(textOf(find(h.root, "trs-del-count"))).toBe("−1");
	} finally {
		h.restore();
	}
});
