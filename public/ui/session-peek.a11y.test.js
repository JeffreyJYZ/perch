// Hover peek, part two: keyboard parity, dismissal and focus ownership.
import { expect, test } from "bun:test";
import { mountPeek } from "./session-peek.js";
import { flush, peekHarness } from "./session-peek.harness.js";

const h = (...args) => peekHarness(mountPeek, ...args);

test("Escape hides the card and returns focus to the row", async () => {
	const t = h();
	try {
		t.emit("mouseover", t.row);
		t.advance(500);
		await flush();
		expect(t.pop().hidden).toBe(false);
		t.docEmit("keydown", { key: "Escape" });
		expect(t.pop().hidden).toBe(true);
		expect(t.row.focused).toBe(true);
		expect(t.row.getAttribute("aria-describedby")).toBeUndefined();
	} finally {
		t.peek.stop();
		t.restore();
	}
});

test("keyboard focus shows after the same delay; focus away and scroll both hide", async () => {
	const t = h();
	try {
		t.emit("focusin", t.row);
		t.advance(499);
		expect(t.peekCalls().length).toBe(0);
		t.advance(1);
		await flush();
		expect(t.pop().hidden).toBe(false);
		t.emit("focusout", t.row, { relatedTarget: t.other });
		expect(t.pop().hidden).toBe(true);
		t.emit("focusin", t.row);
		t.advance(500);
		await flush();
		expect(t.pop().hidden).toBe(false);
		t.docEmit("scroll");
		expect(t.pop().hidden).toBe(true);
	} finally {
		t.peek.stop();
		t.restore();
	}
});

test("a stale response from an old hover cannot draw over a newer one", async () => {
	let resolveFirst;
	let resolveSecond;
	const t = h((args) => {
		if (args.id === "s1") return new Promise((resolve) => (resolveFirst = resolve));
		return new Promise((resolve) => (resolveSecond = resolve));
	});
	try {
		t.emit("mouseover", t.row);
		t.advance(500);
		await flush();
		t.emit("mouseout", t.row, { relatedTarget: t.other });
		t.emit("mouseover", t.other);
		t.advance(500);
		await flush();
		resolveSecond?.({ ok: true, title: "Second", worktree: "/x/b", last: "b" });
		await flush();
		expect(t.pop().hidden).toBe(false);
		resolveFirst?.({ ok: true, title: "First", worktree: "/x/a", last: "a" });
		await flush();
		expect(t.pop().hidden).toBe(false);
		expect(t.row.getAttribute("aria-describedby")).toBeUndefined();
		expect(t.other.getAttribute("aria-describedby")).toBe("session-peek");
	} finally {
		t.peek.stop();
		t.restore();
	}
});
