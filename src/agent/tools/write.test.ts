import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ToolCall, ToolContext, ToolResult } from "./types.ts";
import { writeTool } from "./write.ts";

let dir: string;
let ctx: ToolContext;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-write-"));
	ctx = { signal: new AbortController().signal, worktree: dir };
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const call = (args: unknown): ToolCall => ({ id: "c1", name: "write", args: JSON.stringify(args) });
const out = (result: ToolResult) => JSON.parse(result.output) as Record<string, unknown>;
const reason = (result: ToolResult) => out(result).reason;
const run = (args: unknown) => writeTool.execute!(call(args), ctx) as Promise<ToolResult>;

test("creates a file and its parent directories", async () => {
	const got = out(await run({ path: "a/b/c.txt", contents: "hello" }));
	expect(got.ok).toBe(true);
	expect(got.created).toBe(true);
	expect(got.bytes).toBe(5);
	expect(readFileSync(join(dir, "a/b/c.txt"), "utf8")).toBe("hello");
});

test("overwrites an existing file and writes shell characters literally", async () => {
	writeFileSync(join(dir, "f.txt"), "old");
	const got = out(await run({ path: "f.txt", contents: "$HOME\n$(echo hi)" }));
	expect(got.created).toBe(false);
	expect(readFileSync(join(dir, "f.txt"), "utf8")).toBe("$HOME\n$(echo hi)");
});

test("refuses escapes, directories and wrong argument types", async () => {
	mkdirSync(join(dir, "sub"));
	expect(reason(await run({ path: "../x.txt", contents: "x" }))).toBe(
		'refusing path "../x.txt": resolves outside worktree',
	);
	expect(reason(await run({ path: "sub", contents: "x" }))).toBe('path "sub" is a directory');
	expect(reason(await run({ path: "f.txt", contents: 7 }))).toBe("contents must be a string");
});

test("refuses a write through a symlinked parent that leaves the worktree", async () => {
	const outside = mkdtempSync(join(tmpdir(), "perch-out-"));
	try {
		symlinkSync(outside, join(dir, "link"));
		expect(reason(await run({ path: "link/new.txt", contents: "x" }))).toBe(
			'refusing path "link/new.txt": symlink resolves outside worktree',
		);
		expect(existsSync(join(outside, "new.txt"))).toBe(false);
	} finally {
		rmSync(outside, { recursive: true, force: true });
	}
});
