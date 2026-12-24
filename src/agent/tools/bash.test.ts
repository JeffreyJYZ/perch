import { afterAll, beforeAll, expect, test } from "bun:test";
import { existsSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bashTool } from "./bash.ts";
import { ToolRegistry } from "./registry.ts";
import type { ToolCall, ToolContext, ToolResult } from "./types.ts";

interface Answer {
	ok: boolean;
	reason?: string;
	output?: string;
	exitCode?: number | null;
	truncated?: { kept: number; removed: number; unit: string };
}

let dir: string;
const tools = new ToolRegistry().register(bashTool);

beforeAll(() => {
	dir = realpathSync(mkdtempSync(join(tmpdir(), "perch-bash-")));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function call(args: Record<string, unknown>): ToolCall {
	return { id: "c1", name: "bash", args: JSON.stringify(args) };
}

async function run(
	args: Record<string, unknown>,
	ctx: Partial<ToolContext> = {},
): Promise<ToolResult> {
	return await tools.call(call(args), {
		signal: ctx.signal ?? new AbortController().signal,
		worktree: ctx.worktree ?? dir,
	});
}

function parsed(result: ToolResult): Answer {
	return JSON.parse(result.output) as Answer;
}

test("captures stdout and a zero exit code", async () => {
	const result = await run({ command: "echo hello" });
	expect(result.failed).toBeUndefined();
	expect(parsed(result)).toMatchObject({
		ok: true,
		exitCode: 0,
		output: "hello\n",
	});
});

test("merges stdout and stderr in the order the shell produced them", async () => {
	const result = await run({ command: "printf a; printf b >&2; printf c" });
	expect(parsed(result).output).toBe("abc");
});

test("runs with the worktree as cwd", async () => {
	const result = await run({ command: "pwd" });
	expect(parsed(result).output?.trim()).toBe(dir);
});

test("a non-zero exit is an answer, not a tool failure", async () => {
	const result = await run({ command: "exit 7" });
	expect(result.failed).toBeUndefined();
	expect(parsed(result)).toMatchObject({ ok: true, exitCode: 7 });
});

test("timeout kills the process group, including background children", async () => {
	const marker = join(dir, "must-not-exist.txt");
	const started = Date.now();
	const result = await run({
		command: `(sleep 2; echo survived > must-not-exist.txt) & wait`,
		timeout: 200,
	});
	const answer = parsed(result);
	expect(answer.ok).toBe(false);
	expect(answer.reason).toContain(
		"bash timed out after 200ms; killed process group",
	);
	expect(Date.now() - started).toBeLessThan(1500);
	await Bun.sleep(1300);
	expect(existsSync(marker)).toBe(false);
});

test("refuses an empty command", async () => {
	const result = await run({ command: "   " });
	expect(result.failed).toBe(true);
	expect(parsed(result)).toEqual({
		ok: false,
		reason: "bash needs a command string",
	});
});

test("refuses an invalid timeout", async () => {
	const result = await run({ command: "echo x", timeout: 999999 });
	expect(parsed(result).reason).toBe(
		"bash timeout must be a number between 100 and 60000 milliseconds",
	);
});

test("refuses an invalid output cap", async () => {
	const result = await run({ command: "echo x", maxOutput: 5 });
	expect(parsed(result).reason).toBe(
		"bash maxOutput must be a number between 100 and 100000 characters",
	);
});

test("refuses a missing worktree", async () => {
	const result = await run(
		{ command: "echo x" },
		{ worktree: "/no/such/worktree" },
	);
	expect(parsed(result).reason).toBe(
		"bash needs an existing worktree directory",
	);
});

test("refuses a cancelled signal", async () => {
	const controller = new AbortController();
	controller.abort();
	const result = await run(
		{ command: "echo x" },
		{ signal: controller.signal },
	);
	expect(parsed(result).reason).toBe("bash cancelled");
});

test("names the cut when output exceeds the cap", async () => {
	const result = await run({
		command: "for i in $(seq 1 100); do echo abcdefghij; done",
		maxOutput: 100,
	});
	const answer = parsed(result);
	expect(answer.output).toContain("[truncated ");
	expect(answer.truncated).toMatchObject({ kept: 100, unit: "characters" });
	expect(answer.truncated?.removed).toBeGreaterThan(0);
});

test("refuses non-object arguments", async () => {
	const result = await tools.call(
		{ id: "c2", name: "bash", args: "[1,2]" },
		{ signal: new AbortController().signal, worktree: dir },
	);
	expect(parsed(result).reason).toBe("bash arguments must be a JSON object");
});
