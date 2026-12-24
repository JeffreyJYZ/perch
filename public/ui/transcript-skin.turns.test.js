import { expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { renderTranscript } from "./transcript-skin.js";
import { skinHarness } from "./transcript-skin.harness.js";

test("user and assistant items render as two labelled turn rows", () => {
	const h = skinHarness();
	try {
		renderTranscript(h.root, [
			{ kind: "user", text: "Can you trace the meter?", time: "14:28" },
			{ kind: "assistant", text: "Traced it.", time: "14:29" },
		]);
		const rows = all(h.root, "trs-turn");
		expect(rows.length).toBe(2);
		expect(all(h.root, "trs-turn-user").length).toBe(1);
		expect(all(h.root, "trs-turn-assistant").length).toBe(1);
		expect(textOf(find(rows[0], "trs-label"))).toBe("You");
		expect(textOf(find(rows[1], "trs-label"))).toBe("Perch");
		expect(textOf(find(rows[0], "trs-time"))).toBe("14:28");
		expect(textOf(find(rows[1], "trs-prose"))).toBe("Traced it.");
	} finally {
		h.restore();
	}
});

test("the root carries the skin class and each row carries hairline-card classes", () => {
	const h = skinHarness();
	try {
		renderTranscript(h.root, [{ kind: "user", text: "hi" }]);
		expect(h.root.className.split(/\s+/)).toContain("trs-root");
		expect(find(h.root, "trs-row").className.split(/\s+/)).toContain("trs-turn-user");
	} finally {
		h.restore();
	}
});
