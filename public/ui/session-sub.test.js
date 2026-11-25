// Rail rows distinguish same-named sessions with a project/time secondary line.
import { expect, test } from "bun:test";
import { find, make, textOf } from "./test-dom.js";
import { sessionLabel, sessionSub } from "./session-sub.js";

const NOW = 1_700_000_000_000;

test("two sessions with different ids render different secondary lines", () => {
	const a = { id: "20261120-091500-1", title: "Capture", worktree: "/w/alpha", updatedAt: NOW - 120_000 };
	const b = { id: "20261120-091501-2", title: "Capture", worktree: "/w/beta", updatedAt: NOW - 7 * 3_600_000 };
	expect(sessionSub(a, NOW)).not.toBe(sessionSub(b, NOW));
	expect(sessionSub(a, NOW)).toContain("alpha");
	expect(sessionSub(b, NOW)).toContain("7h ago");
	expect(sessionSub(a, NOW)).toContain("2m ago");
});

test("sessionLabel adds one sub line without changing the title button", () => {
	const saved = globalThis.document;
	globalThis.document = { createElement: make };
	const select = make("button");
	select.textContent = "Capture";
	try {
		const label = sessionLabel(select, { title: "Capture", worktree: "/w/alpha", updatedAt: NOW });
		expect(label.children).toEqual([select, find(label, "session-sub")]);
		expect(textOf(select)).toBe("Capture");
		expect(textOf(find(label, "session-sub"))).toContain("alpha");
	} finally {
		globalThis.document = saved;
	}
});
