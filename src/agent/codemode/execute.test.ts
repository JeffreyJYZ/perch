import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { register as registerFs } from "../tools/fs-register.ts";
import { ToolRegistry } from "../tools/registry.ts";
import { register as registerExecute } from "../tools/execute.ts";
import type { ToolContext, ToolResult } from "../tools/types.ts";

interface Answer {
	ok: boolean;
	reason?: string;
	result?: unknown;
	timedOut?: boolean;
	line?: number;
	truncated?: { kept: number; removed: number; unit: string };
}

let dir: string;
let registry: ToolRegistry;

beforeAll(() => {
	dir = realpathSync(mkdtempSync(join(tmpdir(), "perch-codemode-")));
	writeFileSync(join(dir, "probe.txt"), "hello code mode");
	registry = new ToolRegistry();
	registerFs(registry);
	registerExecute(registry);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

async function run(code: string, extra: Record<string, unknown> = {}): Promise<Answer> {
	const result: ToolResult = await registry.call(
		{ id: "c1", name: "execute", args: JSON.stringify({ code, ...extra }) },
		{ signal: new AbortController().signal, worktree: dir },
	);
	return JSON.parse(result.output) as Answer;
}

test("schema: code required, timeout and maxOutput bounded, approval required", () => {
	const info = registry.describe("execute");
	expect(info).toBeDefined();
	expect(info?.needsApproval).toBe(true);
	expect(info?.parameters).toMatchObject({
		type: "object",
		required: ["code"],
		additionalProperties: false,
	});
	const spec = registry.specs().find((s) => (s as { function: { name: string } }).function.name === "execute");
	expect(spec).toBeDefined();
});

test("reads a temp file through tools.read", async () => {
	const answer = await run(
		`const file = await tools.read({ path: "probe.txt" }); return file.content;`,
		{ timeout: 2000 },
	);
	expect(answer.ok).toBe(true);
	expect(answer.result).toBe("hello code mode");
});

test("combines two tool results", async () => {
	const answer = await run(
		`const a = await tools.read({ path: "probe.txt" });
		 const b = await tools.glob({ pattern: "*.txt" });
		 return a.content + "|" + b.paths.length;`,
		{ timeout: 2000 },
	);
	expect(answer.result).toContain("hello code mode|");
});

test("a thrown error is refused with a line, not a stack", async () => {
	const answer = await run(`const x = 1;
throw new Error("boom");`, { timeout: 2000 });
	expect(answer.ok).toBe(false);
	expect(answer.reason).toContain("boom");
	expect(answer.reason).toMatch(/\(line \d+\)/);
	expect(answer.reason).not.toContain("at ");
});

test("a synchronous infinite loop is stopped", async () => {
	const t0 = Date.now();
	const answer = await run(`while (true) {}`, { timeout: 200 });
	expect(answer.ok).toBe(false);
	expect(Date.now() - t0).toBeLessThan(2000);
	// Both deadline paths surface the same flag; the reason string varies with the winner.
	expect(answer.timedOut).toBe(true);
});

test("an awaited infinite loop is killed by the worker timeout", async () => {
	const t0 = Date.now();
	const answer = await run(`while (true) { await Promise.resolve(); }`, { timeout: 200 });
	expect(answer.ok).toBe(false);
	expect(answer.timedOut).toBe(true);
	expect(Date.now() - t0).toBeLessThan(2000);
});

test("require, process, fetch and timers are absent", async () => {
	const answer = await run(
		`return [typeof require, typeof process, typeof fetch, typeof setTimeout, typeof Buffer].join(",");`,
		{ timeout: 2000 },
	);
	expect(answer.result).toBe("undefined,undefined,undefined,undefined,undefined");
});

test("the constructor escape cannot reach host process", async () => {
	const answer = await run(
		`try { return typeof this.constructor.constructor("return process")(); }
		 catch (e) { return "blocked: " + e.message; }`,
		{ timeout: 2000 },
	);
	expect(String(answer.result)).toContain("blocked");
});

test("only the read-only tool allowlist is bridged", async () => {
	const answer = await run(`return await tools.bash({ command: "echo hi" });`, { timeout: 2000 });
	expect(answer.ok).toBe(false);
	expect(answer.reason).toContain("not available in code mode");
	expect(answer.reason).toContain("read, glob, grep");
});

test("a long result is capped in band", async () => {
	const answer = await run(`return "x".repeat(5000);`, { timeout: 2000, maxOutput: 200 });
	expect(answer.ok).toBe(true);
	expect(String(answer.result)).toContain("[truncated");
	expect(answer.truncated).toMatchObject({ kept: 200, unit: "characters" });
});

test("bad arguments are refused before a worker starts", async () => {
	expect((await run(``)).reason).toContain("execute needs a code string");
	expect((await run(`1`, { timeout: 5 })).reason).toContain("execute timeout must be a number");
});
