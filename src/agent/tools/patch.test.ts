import { afterAll, beforeAll, expect, test } from "bun:test";
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { patchTool } from "./patch.ts";
import { ToolRegistry } from "./registry.ts";
import type { ToolResult } from "./types.ts";

interface Answer {
	ok: boolean;
	reason?: string;
	applied?: number;
	files?: Array<{ path: string; action: string; hunks: number }>;
}

let dir: string;
let outside: string;
const tools = new ToolRegistry().register(patchTool);

beforeAll(() => {
	dir = realpathSync(mkdtempSync(join(tmpdir(), "perch-patch-")));
	outside = realpathSync(mkdtempSync(join(tmpdir(), "perch-patch-out-")));
});
afterAll(() => {
	rmSync(dir, { recursive: true, force: true });
	rmSync(outside, { recursive: true, force: true });
});

async function run(diff: string, worktree = dir): Promise<ToolResult> {
	return await tools.call(
		{ id: "p1", name: "patch", args: JSON.stringify({ diff }) },
		{ signal: new AbortController().signal, worktree },
	);
}

function parsed(result: ToolResult): Answer {
	return JSON.parse(result.output) as Answer;
}

function fresh(name: string, text: string): string {
	const path = join(dir, name);
	writeFileSync(path, text);
	return path;
}

test("updates a file and preserves its trailing newline", async () => {
	const path = fresh("a.txt", "one\ntwo\nthree\n");
	const diff =
		"--- a/a.txt\n+++ b/a.txt\n@@ -1,3 +1,3 @@\n one\n-two\n+TWO\n three\n";
	const result = await run(diff);
	expect(result.failed).toBeUndefined();
	expect(readFileSync(path, "utf8")).toBe("one\nTWO\nthree\n");
	expect(parsed(result)).toMatchObject({
		ok: true,
		applied: 1,
		files: [{ path: "a.txt", action: "updated", hunks: 1 }],
	});
});

test("finds a hunk at an offset from its header line", async () => {
	const path = fresh("offset.txt", "x\ny\ntwo\n");
	const diff =
		"--- a/offset.txt\n+++ b/offset.txt\n@@ -1,1 +1,1 @@\n-two\n+TWO\n";
	expect((await run(diff)).failed).toBeUndefined();
	expect(readFileSync(path, "utf8")).toBe("x\ny\nTWO\n");
});

test("creates a file from /dev/null", async () => {
	const diff =
		"diff --git a/new.txt b/new.txt\nnew file mode 100644\n--- /dev/null\n+++ b/new.txt\n@@ -0,0 +1,2 @@\n+hello\n+world\n";
	const result = await run(diff);
	expect(parsed(result).files?.[0]?.action).toBe("created");
	expect(readFileSync(join(dir, "new.txt"), "utf8")).toBe("hello\nworld\n");
});

test("deletes a file to /dev/null", async () => {
	const path = fresh("gone.txt", "one\n");
	const diff = "--- a/gone.txt\n+++ /dev/null\n@@ -1,1 +0,0 @@\n-one\n";
	const result = await run(diff);
	expect(parsed(result).files?.[0]?.action).toBe("deleted");
	expect(existsSync(path)).toBe(false);
});

test("all-or-nothing: a second bad hunk leaves the first file untouched", async () => {
	const first = fresh("first.txt", "alpha\n");
	const second = fresh("second.txt", "beta\n");
	const diff =
		"--- a/first.txt\n+++ b/first.txt\n@@ -1,1 +1,1 @@\n-alpha\n+ALPHA\n" +
		"--- a/second.txt\n+++ b/second.txt\n@@ -1,1 +1,1 @@\n-not-there\n+Nope\n";
	const result = await run(diff);
	expect(result.failed).toBe(true);
	expect(parsed(result).reason).toBe(
		"patch refused: hunk 1 of second.txt did not match; no files changed",
	);
	expect(readFileSync(first, "utf8")).toBe("alpha\n");
	expect(readFileSync(second, "utf8")).toBe("beta\n");
});

test("refuses a path outside the worktree", async () => {
	const diff =
		"--- a/../escape.txt\n+++ b/../escape.txt\n@@ -1,1 +1,1 @@\n-x\n+y\n";
	const result = await run(diff);
	expect(parsed(result).reason).toBe(
		"patch refused: ../escape.txt is outside the worktree",
	);
	expect(existsSync(join(dir, "..", "escape.txt"))).toBe(false);
});

test("refuses a symlink that walks out of the worktree", async () => {
	const target = join(outside, "target.txt");
	writeFileSync(target, "secret\n");
	symlinkSync(target, join(dir, "link.txt"));
	const diff =
		"--- a/link.txt\n+++ b/link.txt\n@@ -1,1 +1,1 @@\n-secret\n+leak\n";
	const result = await run(diff);
	expect(parsed(result).reason).toBe(
		"patch refused: link.txt escapes the worktree through a symlink",
	);
	expect(readFileSync(target, "utf8")).toBe("secret\n");
});

test("refuses a malformed hunk before writing anything", async () => {
	const path = fresh("malformed.txt", "one\n");
	const diff =
		"--- a/malformed.txt\n+++ b/malformed.txt\n@@ -1,1 +1,2 @@\n-one\n+TWO\n";
	const result = await run(diff);
	expect(parsed(result).reason).toContain(
		"line count mismatch; no files changed",
	);
	expect(readFileSync(path, "utf8")).toBe("one\n");
});

test("refuses a duplicate path", async () => {
	const path = fresh("dup.txt", "one\n");
	const hunk = "@@ -1,1 +1,1 @@\n-one\n+two\n";
	const diff = `--- a/dup.txt\n+++ b/dup.txt\n${hunk}--- a/dup.txt\n+++ b/dup.txt\n${hunk}`;
	expect(parsed(await run(diff)).reason).toBe(
		"patch refused: duplicate path dup.txt; no files changed",
	);
	expect(readFileSync(path, "utf8")).toBe("one\n");
});

test("refuses to update a file that does not exist", async () => {
	const diff =
		"--- a/missing.txt\n+++ b/missing.txt\n@@ -1,1 +1,1 @@\n-x\n+y\n";
	expect(parsed(await run(diff)).reason).toBe(
		"patch refused: missing.txt does not exist; no files changed",
	);
	expect(existsSync(join(dir, "missing.txt"))).toBe(false);
});

test("refuses empty and non-string diffs", async () => {
	const viaTool = { signal: new AbortController().signal, worktree: dir };
	const bad = await tools.call(
		{ id: "p2", name: "patch", args: JSON.stringify({ diff: 42 }) },
		viaTool,
	);
	expect(parsed(bad).reason).toBe("patch needs a unified diff string");
	const empty = await tools.call(
		{ id: "p3", name: "patch", args: JSON.stringify({ diff: "" }) },
		viaTool,
	);
	expect(parsed(empty).reason).toBe("patch needs a unified diff string");
});

test("refuses a missing worktree", async () => {
	const result = await run(
		"--- a/x\n+++ b/x\n@@ -1,0 +1,1 @@\n+y\n",
		"/no/such/worktree",
	);
	expect(parsed(result).reason).toBe(
		"patch needs an existing worktree directory",
	);
});
