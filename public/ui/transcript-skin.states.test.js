import { expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { renderTranscript } from "./transcript-skin.js";
import { skinHarness } from "./transcript-skin.harness.js";

test("thinking row is pending with dots, and done without them", () => {
	const h = skinHarness();
	try {
		renderTranscript(h.root, [{ kind: "thinking", text: "Rechecking…", streaming: true }]);
		let row = find(h.root, "trs-thinking");
		expect(row.dataset.state).toBe("pending");
		expect(all(row, "trs-thinking-dots").length).toBe(1);
		renderTranscript(h.root, [{ kind: "thinking", text: "Rechecked.", streaming: false }]);
		row = find(h.root, "trs-thinking");
		expect(row.dataset.state).toBe("done");
		expect(all(row, "trs-thinking-dots").length).toBe(0);
		expect(textOf(find(row, "trs-thinking-text"))).toBe("Rechecked.");
	} finally {
		h.restore();
	}
});

test("error block carries its exit code and tool-result heading", () => {
	const h = skinHarness();
	try {
		renderTranscript(h.root, [{ kind: "error", exit: 1, message: "bun test exited 1 at context-meter.test.ts:57" }]);
		const error = find(h.root, "trs-error");
		expect(error).not.toBeNull();
		expect(find(error, "trs-exit").dataset.exit).toBe("1");
		expect(textOf(find(error, "trs-exit"))).toBe("exit 1");
		expect(all(error, "trs-label").map(textOf)).toEqual(["Error", "Tool result"]);
		expect(textOf(find(error, "trs-error-body"))).toContain("context-meter.test.ts:57");
	} finally {
		h.restore();
	}
});

test("streaming caret is present while partial and gone when final", () => {
	const h = skinHarness();
	try {
		renderTranscript(h.root, [{ kind: "assistant", text: "partial", streaming: true }]);
		expect(all(h.root, "trs-caret").length).toBe(1);
		expect(find(h.root, "trs-row").className.split(/\s+/)).toContain("is-streaming");
		renderTranscript(h.root, [{ kind: "assistant", text: "final" }]);
		expect(all(h.root, "trs-caret").length).toBe(0);
		expect(find(h.root, "trs-row").className.split(/\s+/)).not.toContain("is-streaming");
	} finally {
		h.restore();
	}
});

test("empty and loading states are designed, not blank", () => {
	const h = skinHarness();
	try {
		renderTranscript(h.root, []);
		expect(textOf(find(h.root, "trs-empty-line"))).toBe("No messages yet.");
		// The pane explains itself; it never repeats the welcome's step 03.
		expect(textOf(find(h.root, "trs-empty-hint"))).toBe("Replies appear here once you send a message.");
		expect(textOf(h.root)).not.toContain("Send a prompt");
		renderTranscript(h.root, [], { loading: true });
		const loading = find(h.root, "trs-loading");
		expect(loading.getAttribute("role")).toBe("status");
		expect(textOf(find(loading, "trs-loading-text"))).toContain("Loading transcript");
	} finally {
		h.restore();
	}
});
