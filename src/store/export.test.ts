// Sessions lane: export, stats and move. Every case uses an injected temp dir.

import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentEvent } from "../protocol.ts";
import { exportSession, moveSession, stats } from "./export.ts";
import { resetDataDir, sessionLogPath, sessionsDir, setDataDir } from "./paths.ts";
import { append, create, open } from "./session.ts";

let data: string;
let id: string;

const at = (seq: number, time: number, type: string, extra: Record<string, unknown> = {}) =>
	append(id, { seq: 0, at: time, type, ...extra } as AgentEvent);

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-export-test-"));
	setDataDir(data);
	id = create("/work", "fixture").id;
	at(0, 1000, "item", { item: { kind: "user", text: "hello" } });
	at(0, 2000, "item", { item: { kind: "assistant", text: "hi" } });
	at(0, 3000, "item", {
		item: { kind: "tool", id: "t1", name: "write", status: "failed", output: "boom\nnope", target: "a.txt" },
	});
	at(0, 4000, "item", {
		item: { kind: "tool", id: "t2", name: "grep", status: "ok", output: "1 match", target: "b.txt" },
	});
	at(0, 5000, "status", { turn: "idle" });
	at(0, 6000, "usage", {
		usage: { input: 100, cacheRead: 50, prompt: 150, output: 20 },
	});
	at(0, 7000, "note", { text: "done" });
});

afterEach(() => {
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
});

test("export path sits beside the log and a second export refuses naming the path", () => {
	const first = exportSession(id, "markdown");
	const path = join(sessionsDir(), `${id}.md`);
	expect(first).toEqual({ ok: true, path });
	expect(path).toBe(sessionLogPath(id).replace(/\.jsonl$/, ".md"));
	const refusal = `refusing to export session "${id}": "${path}" already exists; choose another name.`;
	expect(() => exportSession(id, "markdown")).toThrow(refusal);
});

test("markdown is byte-stable for the same log and collapses tool calls to one line", () => {
	const first = exportSession(id, "markdown");
	const bytes = readFileSync(first.path);
	const md = bytes.toString("utf8");
	const tools = md.split("\n").filter((line) => line.startsWith("tool "));
	expect(tools).toHaveLength(2);
	expect(tools[0]).toBe("tool write [failed] a.txt — boom nope");
	expect(md).toContain("user: hello");
	rmSync(first.path);
	const second = exportSession(id, "markdown");
	expect(readFileSync(second.path).equals(bytes)).toBe(true);
});

test("json export is the events as-is, including usage", () => {
	const { path } = exportSession(id, "json");
	const events = JSON.parse(readFileSync(path, "utf8")) as AgentEvent[];
	expect(events).toHaveLength(7);
	expect(events.map((event) => event.type)).toContain("usage");
	expect(events.map((event) => event.seq)).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

test("an id that would leave the data dir is refused in one sentence", () => {
	expect(() => exportSession("../outside", "json")).toThrow(
		'refusing to export session "../outside": the path leaves the data dir.',
	);
});

test("stats count the failed call, tokens and first/last timestamps from the log", () => {
	expect(stats(id)).toEqual({
		turns: 1,
		toolCalls: { write: 1, grep: 1 },
		failedCalls: 1,
		tokensIn: 150,
		tokensOut: 20,
		firstAt: 1000,
		lastAt: 7000,
	});
});

test("move validates the directory, refuses a running turn, and updates the sidebar source", () => {
	const target = join(data, "other-worktree");
	mkdirSync(target);
	expect(() => moveSession(id, target, true)).toThrow("a turn is running");
	const missing = join(data, "missing");
	expect(() => moveSession(id, missing, false)).toThrow(
		`refusing to move session "${id}": directory "${missing}" does not exist.`,
	);
	expect(moveSession(id, target, false).worktree).toBe(target);
	expect(open(id).meta.worktree).toBe(target);
});
