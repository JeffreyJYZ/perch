// Session store tests. Every case uses an injected temp dir; no real user data.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentEvent } from "../protocol.ts";
import { resetDataDir, sessionLogPath, setDataDir } from "./paths.ts";
import { append, create, list, open, remove, rename, since } from "./session.ts";

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-session-test-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function event(type: AgentEvent["type"], extra: Record<string, unknown> = {}): AgentEvent {
	return { seq: 0, at: 1000, type, ...extra } as AgentEvent;
}

test("create writes an id of the shape YYYYMMDD-HHMMSS-n and a meta file", () => {
	const meta = create("/work", "first prompt");
	expect(meta.id).toMatch(/^\d{8}-\d{6}-\d+$/);
	expect(meta.title).toBe("first prompt");
	expect(meta.worktree).toBe("/work");
	expect(meta.model).toBe("");
	expect(meta.createdAt).toBe(meta.updatedAt);
});

test("create cuts a multiline title to one line", () => {
	const meta = create("/work", "fix the\nparsing  bug");
	expect(meta.title).toBe("fix the parsing bug");
});

test("list returns sessions newest first", () => {
	const a = create("/w", "a");
	const b = create("/w", "b");
	expect(list().map((m) => m.id)).toEqual([b.id, a.id]);
});

test("append assigns seq from 1 and open replays items in order", () => {
	const meta = create("/w", "chat");
	append(meta.id, event("item", { item: { kind: "user", text: "hello" } }));
	append(meta.id, event("item", { item: { kind: "assistant", text: "hi" } }));
	append(meta.id, event("note", { text: "done" }));
	const log = readFileSync(sessionLogPath(meta.id), "utf8");
	const seqs = log
		.trim()
		.split("\n")
		.map((line) => (JSON.parse(line) as AgentEvent).seq);
	expect(seqs).toEqual([1, 2, 3]);
	const opened = open(meta.id);
	expect(opened.items).toEqual([
		{ kind: "user", text: "hello" },
		{ kind: "assistant", text: "hi" },
		{ kind: "note", text: "done" },
	]);
});

test("a streaming delta with no final item replays as one assistant item", () => {
	const meta = create("/w", "chat");
	append(meta.id, event("delta", { id: "a", text: "hel" }));
	append(meta.id, event("delta", { id: "a", text: "lo" }));
	expect(open(meta.id).items).toEqual([{ kind: "assistant", text: "hello" }]);
});

test("a final item supersedes its deltas so text is not doubled", () => {
	const meta = create("/w", "chat");
	append(meta.id, event("delta", { id: "a", text: "hel" }));
	append(meta.id, event("delta", { id: "a", text: "lo" }));
	append(meta.id, event("item", { item: { kind: "assistant", text: "hello" } }));
	expect(open(meta.id).items).toEqual([{ kind: "assistant", text: "hello" }]);
});

test("since returns only events after the cursor and the end cursor", () => {
	const meta = create("/w", "chat");
	for (const text of ["a", "b", "c"]) {
		append(meta.id, event("item", { item: { kind: "user", text } }));
	}
	const first = since(meta.id, 0);
	expect(first.events.map((e) => e.seq)).toEqual([1, 2, 3]);
	expect(first.cursor).toBe(3);
	const next = since(meta.id, 1);
	expect(next.events.map((e) => e.seq)).toEqual([2, 3]);
	const tail = since(meta.id, 3);
	expect(tail.events).toEqual([]);
	expect(tail.cursor).toBe(3);
});

test("a torn last line is skipped and counted as a note on open", () => {
	const meta = create("/w", "chat");
	append(meta.id, event("item", { item: { kind: "user", text: "ok" } }));
	appendFileSync(sessionLogPath(meta.id), '{"seq":2,"at":1000,"type":"item","item":{');
	const opened = open(meta.id);
	expect(opened.items[0]).toEqual({ kind: "user", text: "ok" });
	expect(opened.items[1]).toEqual({
		kind: "note",
		text: "1 incomplete line skipped while reading the session log",
	});
	const poll = since(meta.id, 0);
	expect(poll.events).toHaveLength(1);
	expect(poll.cursor).toBe(1);
});

test("a new append after a torn line reuses the last valid seq + 1", () => {
	const meta = create("/w", "chat");
	append(meta.id, event("item", { item: { kind: "user", text: "ok" } }));
	appendFileSync(sessionLogPath(meta.id), '{"seq":2,"at":1000,"type":"item"');
	append(meta.id, event("note", { text: "later" }));
	expect(since(meta.id, 0).events.map((e) => e.seq)).toEqual([1, 2]);
});

test("rename changes only the title; remove deletes both files", () => {
	const meta = create("/w", "old");
	const renamed = rename(meta.id, "new title");
	expect(renamed.title).toBe("new title");
	expect(open(meta.id).meta.title).toBe("new title");
	remove(meta.id);
	expect(list()).toEqual([]);
	expect(() => open(meta.id)).toThrow();
});
