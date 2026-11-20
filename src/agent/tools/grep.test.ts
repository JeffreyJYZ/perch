import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { grepTool } from "./grep.ts";
import type { ToolCall, ToolContext, ToolResult } from "./types.ts";

let dir: string;
let ctx: ToolContext;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-grep-"));
	ctx = { signal: new AbortController().signal, worktree: dir };
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const call = (args: unknown): ToolCall => ({ id: "c1", name: "grep", args: JSON.stringify(args) });
const out = (result: ToolResult) => JSON.parse(result.output) as Record<string, unknown>;
const reason = (result: ToolResult) => out(result).reason;
const put = (path: string, text: string) => {
	mkdirSync(dirname(join(dir, path)), { recursive: true });
	writeFileSync(join(dir, path), text);
};

test("returns path, 1-based line and text, ignoring skipped directories", () => {
	put("a.txt", "alpha\nbeta\nALPHA\n");
	put("sub/b.txt", "no\nalpha two\n");
	put("node_modules/c.txt", "alpha\n");
	const got = out(grepTool.execute!(call({ pattern: "alpha|ALPHA" }), ctx) as ToolResult);
	expect(got.ok).toBe(true);
	expect(got.total).toBe(3);
	expect(got.matches).toEqual([
		{ path: "a.txt", line: 1, text: "alpha" },
		{ path: "a.txt", line: 3, text: "ALPHA" },
		{ path: "sub/b.txt", line: 2, text: "alpha two" },
	]);
});

test("narrows to one file and caps long lines with a size marker", () => {
	put("long.txt", `${"z".repeat(300)}HIT`);
	const got = out(grepTool.execute!(call({ pattern: "HIT", path: "long.txt" }), ctx) as ToolResult);
	const match = (got.matches as { text: string }[])[0] as { text: string };
	expect(match.text).toBe(`${"z".repeat(240)}… [+63 chars]`);
});

test("caps matches and names the cut", () => {
	put("many.txt", Array.from({ length: 250 }, (_, i) => `hit ${i}`).join("\n"));
	const got = out(grepTool.execute!(call({ pattern: "hit" }), ctx) as ToolResult);
	expect(got.total).toBe(250);
	expect((got.matches as unknown[]).length).toBe(200);
	expect(got.note).toBe("grep capped at 200 matches: 50 matches omitted");
});

test("refuses bad patterns and escaping roots without shelling out", () => {
	expect(reason(grepTool.execute!(call({ pattern: "[" }), ctx) as ToolResult)).toContain("invalid pattern \"[\":");
	expect(reason(grepTool.execute!(call({ pattern: "" }), ctx) as ToolResult)).toBe("pattern must be a non-empty string");
	expect(reason(grepTool.execute!(call({ pattern: "x", path: ".." }), ctx) as ToolResult)).toBe(
		'refusing path "..": resolves outside worktree',
	);
	const outside = mkdtempSync(join(tmpdir(), "perch-out-"));
	try {
		writeFileSync(join(outside, "secret.txt"), "needle");
		symlinkSync(outside, join(dir, "link"));
		const got = out(grepTool.execute!(call({ pattern: "needle" }), ctx) as ToolResult);
		expect(got.total).toBe(0);
	} finally {
		rmSync(outside, { recursive: true, force: true });
	}
});
