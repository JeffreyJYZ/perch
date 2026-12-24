// Hover peek, part one: the read, the card and the one-call-per-hover rule.
import { expect, test } from "bun:test";
import { PEEK_ID, mountPeek } from "./session-peek.js";
import { flush, peekHarness } from "./session-peek.harness.js";
import { find, make, textOf } from "./test-dom.js";

const h = (...args) => peekHarness(mountPeek, ...args);

test("after 500ms a hover draws title, folder, relative time and last, and describes the row", async () => {
	const t = h();
	try {
		t.emit("mouseover", t.row);
		t.advance(499);
		expect(t.peekCalls().length).toBe(0);
		t.advance(1);
		await flush();
		expect(t.peekCalls()).toEqual([["session.peek", { id: "s1" }, { quiet: true }]]);
		expect(t.pop().hidden).toBe(false);
		expect(textOf(find(t.pop(), "session-peek-title"))).toBe("Peek title");
		expect(textOf(find(t.pop(), "session-peek-meta"))).toContain("myproj");
		expect(textOf(find(t.pop(), "session-peek-meta"))).toContain("2m ago");
		expect(textOf(find(t.pop(), "session-peek-last"))).toBe("The last answer text");
		expect(t.row.getAttribute("aria-describedby")).toBe(PEEK_ID);
		expect(t.pop().focused).toBeUndefined(); // the popover never takes focus
	} finally {
		t.peek.stop();
		t.restore();
	}
});

test("leaving the row hides the card and drops the description", async () => {
	const t = h();
	try {
		t.emit("mouseover", t.row);
		t.advance(500);
		await flush();
		expect(t.pop().hidden).toBe(false);
		t.emit("mouseout", t.row, { relatedTarget: make("div") });
		expect(t.pop().hidden).toBe(true);
		expect(t.row.getAttribute("aria-describedby")).toBeUndefined();
		expect(t.peekCalls().length).toBe(1);
	} finally {
		t.peek.stop();
		t.restore();
	}
});

test("a fast second hover cancels the first timer and produces one peek call", async () => {
	const same = h();
	try {
		same.emit("mouseover", same.row);
		same.advance(200);
		same.emit("mouseover", same.row);
		same.advance(500);
		await flush();
		// The assertion: one request after two hovers inside the 500ms window.
		expect(same.peekCalls().length).toBe(1);
	} finally {
		same.peek.stop();
		same.restore();
	}
	const moved = h();
	try {
		moved.emit("mouseover", moved.row);
		moved.advance(200);
		moved.emit("mouseout", moved.row, { relatedTarget: moved.other });
		moved.emit("mouseover", moved.other);
		moved.advance(500);
		await flush();
		expect(moved.peekCalls().length).toBe(1);
		expect(moved.peekCalls()[0][1]).toEqual({ id: "s2" });
	} finally {
		moved.peek.stop();
		moved.restore();
	}
});

test("a refusal draws nothing and the row keeps its title", async () => {
	const t = h(null, new Error("session.peek needs a session id"));
	try {
		t.emit("mouseover", t.row);
		t.advance(500);
		await flush();
		expect(t.peekCalls().length).toBe(1);
		expect(t.peekCalls()[0][2]).toEqual({ quiet: true }); // no refusal note in the transcript
		expect(t.pop().hidden).toBe(true);
		expect(t.row.getAttribute("title")).toBe("myproj\nmodel");
		expect(t.row.getAttribute("aria-describedby")).toBeUndefined();
	} finally {
		t.peek.stop();
		t.restore();
	}
});
