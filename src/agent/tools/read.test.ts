import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readTool } from "./read.ts";
import type { ToolCall, ToolContext, ToolResult } from "./types.ts";

let dir: string;
let ctx: ToolContext;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-read-"));
	ctx = { signal: new AbortController().signal, worktree: dir };
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const call = (args: unknown, raw?: string): ToolCall => ({
	id: "c1",
	name: "read",
	args: raw ?? JSON.stringify(args),
});
const out = (result: ToolResult) => JSON.parse(result.output) as Record<string, unknown>;
const reason = (result: ToolResult) => out(result).reason;

test("reads whole file and a line range", () => {
	writeFileSync(join(dir, "a.txt"), "one\ntwo\nthree\n");
	const all = out(readTool.execute!(call({ path: "a.txt" }), ctx) as ToolResult);
	expect(all.content).toBe("one\ntwo\nthree");
	expect(all.totalLines).toBe(3);
	expect(all.startLine).toBe(1);
	const slice = out(readTool.execute!(call({ path: "a.txt", offset: 2, limit: 1 }), ctx) as ToolResult);
	expect(slice.content).toBe("two");
	expect(slice.startLine).toBe(2);
	expect(slice.endLine).toBe(2);
});

test("caps characters and names the cut with its size", () => {
	writeFileSync(join(dir, "big.txt"), "x".repeat(25000));
	const got = out(readTool.execute!(call({ path: "big.txt" }), ctx) as ToolResult);
	expect(got.truncated).toBe(true);
	expect(String(got.content).length).toBe(20000);
	expect(got.note).toBe("read capped at 20000 characters: 5000 characters omitted");
});

test("refuses paths that escape the worktree or walk a symlink out", () => {
	const outside = mkdtempSync(join(tmpdir(), "perch-out-"));
	try {
		writeFileSync(join(outside, "secret.txt"), "nope");
		symlinkSync(outside, join(dir, "link"));
		expect(reason(readTool.execute!(call({ path: "../escape.txt" }), ctx) as ToolResult)).toBe(
			'refusing path "../escape.txt": resolves outside worktree',
		);
		expect(reason(readTool.execute!(call({ path: "/etc/passwd" }), ctx) as ToolResult)).toContain(
			"resolves outside worktree",
		);
		expect(reason(readTool.execute!(call({ path: "link/secret.txt" }), ctx) as ToolResult)).toBe(
			'refusing path "link/secret.txt": symlink resolves outside worktree',
		);
	} finally {
		rmSync(outside, { recursive: true, force: true });
	}
});

test("refuses missing paths, directories, bad ranges and malformed arguments", () => {
	mkdirSync(join(dir, "sub"));
	writeFileSync(join(dir, "a.txt"), "one\ntwo");
	expect(reason(readTool.execute!(call({ path: "none.txt" }), ctx) as ToolResult)).toBe(
		'path "none.txt" does not exist',
	);
	expect(reason(readTool.execute!(call({ path: "sub" }), ctx) as ToolResult)).toBe('path "sub" is not a file');
	expect(reason(readTool.execute!(call({ path: "a.txt", offset: 0 }), ctx) as ToolResult)).toBe(
		"offset must be a positive integer",
	);
	expect(reason(readTool.execute!(call({ path: "a.txt", limit: 1.5 }), ctx) as ToolResult)).toBe(
		"limit must be a positive integer",
	);
	expect(reason(readTool.execute!(call(undefined, "{oops"), ctx) as ToolResult)).toBe(
		"tool arguments must be a JSON object",
	);
	expect(reason(readTool.execute!(call({}), ctx) as ToolResult)).toBe("path must be a non-empty string");
});

test("real worktree path resolves from a symlinked temp root", () => {
	writeFileSync(join(dir, "a.txt"), "hi");
	expect(realpathSync(dir).startsWith("/private") || realpathSync(dir).startsWith("/var")).toBe(true);
	expect(out(readTool.execute!(call({ path: "a.txt" }), ctx) as ToolResult).ok).toBe(true);
});
