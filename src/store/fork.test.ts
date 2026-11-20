// Fork lane: the cut copies raw log lines; the source is only ever read.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentEvent, Item, SessionMeta } from "../protocol.ts";
import { resetDataDir, sessionLogPath, setDataDir } from "./paths.ts";
import { forkSession, openWithSeq } from "./fork.ts";
import { writeMeta } from "./session-files.ts";
import { append, create, list, open, since } from "./session.ts";

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-fork-test-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function seed(): SessionMeta {
	const meta = create("/work/tree", "chat");
	meta.model = "acme/model";
	writeMeta(meta);
	const events: AgentEvent[] = [
		{ seq: 0, at: 1, type: "item", item: { kind: "user", text: "one" } },
		{ seq: 0, at: 1, type: "status", turn: "running" },
		{ seq: 0, at: 1, type: "item", item: { kind: "assistant", text: "two" } },
		{ seq: 0, at: 1, type: "item", item: { kind: "user", text: "three" } },
		{ seq: 0, at: 1, type: "item", item: { kind: "assistant", text: "four" } },
	];
	for (const event of events) append(meta.id, event);
	return meta;
}

test("forking at the third message copies events verbatim and leaves the original byte-identical", () => {
	const meta = seed();
	const sourcePath = sessionLogPath(meta.id);
	const before = readFileSync(sourcePath, "utf8");
	const result = forkSession(meta.id, 4);
	expect(result.ok).toBe(true);
	if (!result.ok) return;
	const copied = readFileSync(sessionLogPath(result.id), "utf8");
	const expected =
		before
			.trim()
			.split("\n")
			.filter((line) => (JSON.parse(line) as AgentEvent).seq <= 4)
			.join("\n") + "\n";
	expect(copied).toBe(expected); // raw lines, including the status row at seq 2
	expect(open(result.id).items).toEqual([
		{ kind: "user", text: "one" },
		{ kind: "assistant", text: "two" },
		{ kind: "user", text: "three" },
	]);
	// The audit trail: the original log is unchanged after a fork.
	expect(readFileSync(sourcePath, "utf8")).toBe(before);
});

test("the fork has a new id, a (fork) title and the source's worktree and model", () => {
	const meta = seed();
	const result = forkSession(meta.id, 4);
	expect(result.ok).toBe(true);
	if (!result.ok) return;
	expect(result.id).not.toBe(meta.id);
	const fork = open(result.id).meta;
	expect(fork.title).toBe("chat (fork)");
	expect(fork.worktree).toBe("/work/tree");
	expect(fork.model).toBe("acme/model");
	expect(list().map((m) => m.id)).toContain(result.id); // the sidebar's session.list
	expect(open(meta.id).meta.title).toBe("chat");
});

test("openWithSeq attaches each message's log seq for the Fork button", () => {
	const meta = seed();
	const seqs = openWithSeq(meta.id).items.map((item) => (item as Item & { seq?: number }).seq);
	expect(seqs).toEqual([1, 3, 4, 5]);
});

test("a status, a usage row and a missing seq refuse with no message at <seq>", () => {
	const meta = seed();
	const usage: AgentEvent = {
		seq: 6,
		at: 1,
		type: "usage",
		usage: { input: 1, cacheRead: 2, output: 3, prompt: 3 },
	};
	appendFileSync(sessionLogPath(meta.id), `${JSON.stringify(usage)}\n`);
	expect(forkSession(meta.id, 2)).toEqual({ ok: false, reason: "no message at 2" });
	expect(forkSession(meta.id, 6)).toEqual({ ok: false, reason: "no message at 6" });
	expect(forkSession(meta.id, undefined)).toEqual({ ok: false, reason: "no message at undefined" });
});

test("a missing id and a running turn refuse before any file is written", () => {
	const meta = seed();
	const before = readFileSync(sessionLogPath(meta.id), "utf8");
	expect(forkSession("", 1)).toEqual({ ok: false, reason: "session.fork needs a session id" });
	expect(forkSession(meta.id, 1, () => true)).toEqual({ ok: false, reason: "a turn is running" });
	expect(list()).toHaveLength(1);
	expect(readFileSync(sessionLogPath(meta.id), "utf8")).toBe(before);
});

test("a new event in the fork continues after the copied seq", () => {
	const meta = seed();
	const result = forkSession(meta.id, 4);
	if (!result.ok) throw new Error(result.reason);
	append(result.id, { seq: 0, at: 1, type: "item", item: { kind: "user", text: "next" } });
	expect(since(result.id, 4).events.map((event) => event.seq)).toEqual([5]);
});
