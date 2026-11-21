import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentEvent, SessionMeta } from "../protocol.ts";
import { COMMANDS } from "../protocol.ts";
import { resetDataDir, setDataDir, sessionLogPath } from "../store/paths.ts";
import { appendLine, ensureLog, writeMeta } from "../store/session-files.ts";
import { extraCommands } from "./extra.ts";
import { sessionPeek } from "./session-peek.ts";

let dir: string;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-peek-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function seed(events: AgentEvent[]): SessionMeta {
	const meta: SessionMeta = {
		id: "s1",
		title: "A title",
		worktree: "/tmp/a/project",
		model: "v/m",
		createdAt: 1000,
		updatedAt: 9000,
	};
	writeMeta(meta);
	ensureLog(meta.id);
	for (const [i, event] of events.entries()) appendLine(meta.id, { ...event, seq: i + 1 });
	return meta;
}

const item = (kind: "user" | "assistant", text: string): AgentEvent => ({
	seq: 0,
	at: 0,
	type: "item",
	item: { kind, text },
});

function handlers() {
	return extraCommands(
		{ running: () => false, queueItems: () => [] } as never,
		() => ({ baseUrl: "", apiKey: "", model: "" }) as never,
		{ reconcile: async () => {} } as never,
	);
}

test("an empty id is refused with the one sentence the page keeps", () => {
	expect(() => sessionPeek("")).toThrow("session.peek needs a session id");
	expect(() => handlers()["session.peek"]({})).toThrow("session.peek needs a session id");
});

test("peek answers the meta and the newest assistant text cut to 160 characters", () => {
	const meta = seed([
		item("user", "question"),
		item("assistant", "older answer"),
		item("assistant", `  ${"x".repeat(200)}  `),
	]);
	expect(sessionPeek("s1")).toEqual({
		ok: true,
		title: meta.title,
		worktree: meta.worktree,
		updatedAt: meta.updatedAt,
		last: "x".repeat(160),
	});
});

test("a streaming delta with no final item still gives a last line", () => {
	seed([
		item("assistant", "first"),
		{ seq: 0, at: 0, type: "delta", id: "d1", text: "streamed " },
		{ seq: 0, at: 0, type: "delta", id: "d1", text: "answer" },
	]);
	expect(sessionPeek("s1").last).toBe("streamed answer");
});

test("a session with no assistant item answers an empty last, and notes do not count", () => {
	seed([
		item("user", "question"),
		{ seq: 0, at: 0, type: "note", text: "a note" },
	]);
	expect(sessionPeek("s1").last).toBe("");
});

test("the page command is in the contract and the read leaves the log untouched", () => {
	expect(COMMANDS).toContain("session.peek");
	seed([item("assistant", "answer")]);
	const before = readFileSync(sessionLogPath("s1"), "utf8");
	const answer = handlers()["session.peek"]({ id: "s1" }) as { ok: boolean };
	expect(answer.ok).toBe(true);
	expect(readFileSync(sessionLogPath("s1"), "utf8")).toBe(before);
});
