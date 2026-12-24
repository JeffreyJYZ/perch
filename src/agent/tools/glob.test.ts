import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { globTool } from "./glob.ts";
import type { ToolCall, ToolContext, ToolResult } from "./types.ts";

let dir: string;
let ctx: ToolContext;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-glob-"));
	ctx = { signal: new AbortController().signal, worktree: dir };
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const call = (args: unknown): ToolCall => ({ id: "c1", name: "glob", args: JSON.stringify(args) });
const out = (result: ToolResult) => JSON.parse(result.output) as Record<string, unknown>;
const reason = (result: ToolResult) => out(result).reason;

test("matches sorted and skips ignored directories and symlinks", () => {
	for (const path of ["src/b.ts", "src/a.ts", "src/deep/c.ts", "node_modules/x.ts", ".git/hooks/y.ts", "dist/z.ts"]) {
		mkdirSync(dirname(join(dir, path)), { recursive: true });
		writeFileSync(join(dir, path), "");
	}
	const outside = mkdtempSync(join(tmpdir(), "perch-out-"));
	try {
		writeFileSync(join(outside, "leak.ts"), "");
		symlinkSync(outside, join(dir, "leak"));
		const got = out(globTool.execute!(call({ pattern: "**/*.ts" }), ctx) as ToolResult);
		expect(got.paths).toEqual(["src/a.ts", "src/b.ts", "src/deep/c.ts"]);
		expect(got.truncated).toBe(false);
	} finally {
		rmSync(outside, { recursive: true, force: true });
	}
});

test("narrows by path and caps with a sized note", () => {
	mkdirSync(join(dir, "a"), { recursive: true });
	mkdirSync(join(dir, "b"), { recursive: true });
	for (let i = 0; i < 600; i++) writeFileSync(join(dir, i % 2 === 0 ? "a" : "b", `f${i}.txt`), "");
	const scoped = out(globTool.execute!(call({ pattern: "*.txt", path: "a" }), ctx) as ToolResult);
	expect(scoped.total).toBe(300);
	expect(String((scoped.paths as string[])[0] ?? "")).toMatch(/^f\d+\.txt$/);
	const capped = out(globTool.execute!(call({ pattern: "**/*.txt" }), ctx) as ToolResult);
	expect(capped.truncated).toBe(true);
	expect((capped.paths as string[]).length).toBe(500);
	expect(capped.note).toBe("glob capped at 500 paths: 100 paths omitted");
});

test("refuses empty patterns and escaping roots", () => {
	expect(reason(globTool.execute!(call({ pattern: "" }), ctx) as ToolResult)).toBe("pattern must be a non-empty string");
	expect(reason(globTool.execute!(call({ pattern: "*", path: ".." }), ctx) as ToolResult)).toBe(
		'refusing path "..": resolves outside worktree',
	);
});
