// Seen/unseen tests. Every case uses an injected temp dir; no real user data.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentEvent } from "../protocol.ts";
import { getDataDir, resetDataDir, setDataDir } from "./paths.ts";
import { append, create } from "./session.ts";
import { all, count, forget, lastSeen, markSeen, markSeenTail, readAll, tail, unreadPath } from "./unread.ts";

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-unread-test-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function ev(type: AgentEvent["type"], extra: Record<string, unknown> = {}): AgentEvent {
	return { seq: 0, at: 1000, type, ...extra } as AgentEvent;
}

test("unseen → seen on open → a new event is unread again", () => {
	const s = create("/w", "chat");
	append(s.id, ev("item", { item: { kind: "user", text: "hi" } }));
	append(s.id, ev("status", { turn: "idle" }));
	expect(count(s.id)).toBe(2);
	expect(markSeenTail(s.id)).toBe(2);
	expect(lastSeen(s.id)).toBe(2);
	expect(count(s.id)).toBe(0);
	append(s.id, ev("note", { text: "turn cancelled" }));
	expect(count(s.id)).toBe(1);
});

test("the count is events after the cursor, not turns", () => {
	const s = create("/w", "one turn");
	for (const event of [
		ev("status", { turn: "running" }),
		ev("delta", { id: "d", text: "a" }),
		ev("item", { item: { kind: "assistant", text: "a" } }),
		ev("status", { turn: "idle" }),
		ev("note", { text: "done" }),
	]) {
		append(s.id, event);
	}
	expect(tail(s.id)).toBe(5);
	expect(count(s.id)).toBe(5);
	markSeen(s.id, 2);
	expect(count(s.id)).toBe(3);
});

test("a cancellation note counts once, beside its closing status line", () => {
	const s = create("/w", "cancel");
	append(s.id, ev("status", { turn: "idle" }));
	append(s.id, ev("note", { text: "turn cancelled" }));
	markSeenTail(s.id);
	append(s.id, ev("status", { turn: "idle" }));
	append(s.id, ev("note", { text: "turn cancelled" }));
	// Two events after the cursor: the note is not tallied a second time.
	expect(count(s.id)).toBe(2);
});

test("markSeen is monotonic and forget clears one session", () => {
	const s = create("/w", "chat");
	append(s.id, ev("note", { text: "x" }));
	markSeenTail(s.id);
	expect(markSeen(s.id, 1)).toBe(1);
	expect(markSeen(s.id, 0)).toBe(1);
	expect(lastSeen(s.id)).toBe(1);
	forget(s.id);
	expect(readAll()).toEqual({});
	expect(lastSeen(s.id)).toBe(0);
});

test("on-disk shape is a flat id → integer map at dataDir/unread.json", () => {
	const a = create("/w", "a");
	const b = create("/w", "b");
	append(a.id, ev("note", { text: "x" }));
	markSeenTail(a.id);
	expect(JSON.parse(readFileSync(unreadPath(), "utf8"))).toEqual({ [a.id]: 1 });
	expect(all()).toEqual({ [a.id]: 0, [b.id]: 0 });
});

test("a corrupt cursor file reads as nothing seen", () => {
	const s = create("/w", "chat");
	append(s.id, ev("note", { text: "x" }));
	writeFileSync(unreadPath(), "{ not json", "utf8");
	expect(readAll()).toEqual({});
	expect(count(s.id)).toBe(1);
});
