import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { editTool } from "./edit.ts";
import type { ToolCall, ToolContext, ToolResult } from "./types.ts";

let dir: string;
let ctx: ToolContext;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-edit-"));
	ctx = { signal: new AbortController().signal, worktree: dir };
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const call = (args: unknown): ToolCall => ({ id: "c1", name: "edit", args: JSON.stringify(args) });
const out = (result: ToolResult) => JSON.parse(result.output) as Record<string, unknown>;
const reason = (result: ToolResult) => out(result).reason;
const run = (args: unknown) => editTool.execute!(call(args), ctx) as Promise<ToolResult>;

test("replaces exactly once and keeps dollar signs literal", async () => {
	writeFileSync(join(dir, "f.txt"), "alpha beta alpha");
	const got = out(await run({ path: "f.txt", old: "beta", new: "$&-$HOME" }));
	expect(got.ok).toBe(true);
	expect(got.replaced).toBe(1);
	expect(readFileSync(join(dir, "f.txt"), "utf8")).toBe("alpha $&-$HOME alpha");
});

test("refuses zero matches and names the count", async () => {
	writeFileSync(join(dir, "f.txt"), "alpha");
	expect(reason(await run({ path: "f.txt", old: "zzz", new: "x" }))).toBe(
		'old string matched 0 times in "f.txt"; expected exactly 1',
	);
	expect(readFileSync(join(dir, "f.txt"), "utf8")).toBe("alpha");
});

test("refuses more than one match and names the count", async () => {
	writeFileSync(join(dir, "f.txt"), "x x x");
	expect(reason(await run({ path: "f.txt", old: "x", new: "y" }))).toBe(
		'old string matched 3 times in "f.txt"; expected exactly 1',
	);
	expect(readFileSync(join(dir, "f.txt"), "utf8")).toBe("x x x");
});

test("refuses escapes, empty old, wrong types and missing files", async () => {
	const outside = mkdtempSync(join(tmpdir(), "perch-out-"));
	try {
		symlinkSync(outside, join(dir, "link"));
		expect(reason(await run({ path: "link/f.txt", old: "a", new: "b" }))).toContain(
			"symlink resolves outside worktree",
		);
	} finally {
		rmSync(outside, { recursive: true, force: true });
	}
	expect(reason(await run({ path: "missing.txt", old: "a", new: "b" }))).toBe(
		'path "missing.txt" does not exist',
	);
	writeFileSync(join(dir, "f.txt"), "a");
	expect(reason(await run({ path: "f.txt", old: "", new: "b" }))).toBe("old must be a non-empty string");
	expect(reason(await run({ path: "f.txt", old: "a", new: 4 }))).toBe("new must be a string");
});
