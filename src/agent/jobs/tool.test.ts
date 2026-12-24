import { beforeEach, expect, test } from "bun:test";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { jobsCommand } from "./page.ts";
import { jobs } from "./registry.ts";
import { jobsTool } from "./tool.ts";
import { ToolRegistry } from "../tools/registry.ts";
import type { ToolCall, ToolContext } from "../tools/types.ts";

const registry = new ToolRegistry().register(jobsTool);
const ctx: ToolContext = { signal: new AbortController().signal, worktree: tmpdir() };

beforeEach(() => jobs.clear());

function seed(id: string, exitCode: number | null, text: string): string {
	const path = join(jobs.tempDir(), `${id}.log`);
	jobs.add({ id, command: `echo ${id}`, cwd: tmpdir(), pid: 424242, outputPath: path });
	jobs.finish(id, exitCode, null);
	return path;
}

function call(args: Record<string, unknown>): ToolCall {
	return { id: "c1", name: "jobs", args: JSON.stringify(args) };
}

test("list returns the five-field view and no process paths", async () => {
	seed("j1", 3, "");
	const out = await jobsCommand({ op: "list" });
	expect(out.ok).toBe(true);
	if (!out.ok || out.op !== "list") return;
	expect(out.jobs[0]).toMatchObject({ id: "j1", running: false, exitCode: 3 });
	expect(Object.keys(out.jobs[0]).sort()).toEqual(["command", "exitCode", "id", "running", "startedAt"]);
});

test("read reports a finished non-zero job as data, not a failure", async () => {
	const path = seed("j2", 7, "make output\n");
	await Bun.write(path, "make output\n");
	const result = await registry.call(call({ op: "read", id: "j2" }), ctx);
	expect(result.failed).toBeUndefined();
	expect(JSON.parse(result.output)).toMatchObject({
		ok: true,
		id: "j2",
		running: false,
		exitCode: 7,
		output: "make output\n",
	});
});

test("read caps output and names the cut", async () => {
	const path = seed("j3", 0, "x".repeat(400));
	await Bun.write(path, "x".repeat(400));
	const out = await jobsCommand({ op: "read", id: "j3", maxChars: 100 });
	expect(out).toMatchObject({
		ok: true,
		truncated: { kept: 100, removed: 300, unit: "bytes" },
	});
});

test("refusals name the missing id, the bad op and the cap", async () => {
	expect(await jobsCommand({ op: "read" })).toEqual({ ok: false, reason: "jobs read needs an id" });
	expect(await jobsCommand({ op: "kill", id: "" })).toEqual({ ok: false, reason: "jobs kill needs an id" });
	expect(await jobsCommand({ op: "nope" })).toEqual({
		ok: false,
		reason: 'jobs op must be "list", "read" or "kill"',
	});
	expect(await jobsCommand({ op: "read", id: "z", maxChars: 5 })).toEqual({
		ok: false,
		reason: "jobs maxChars must be a number between 100 and 100000 characters",
	});
});

test("kill refuses an unknown id and a finished job in words", async () => {
	expect(await jobsCommand({ op: "kill", id: "ghost" })).toEqual({
		ok: false,
		reason: 'no job "ghost"',
	});
	seed("j4", 0, "");
	expect(await jobsCommand({ op: "kill", id: "j4" })).toEqual({
		ok: false,
		reason: 'job "j4" is not running',
	});
});

test("the tool marks a refusal failed and an answer clean", async () => {
	const refused = await registry.call(call({ op: "bad" }), ctx);
	expect(refused.failed).toBe(true);
	expect(JSON.parse(refused.output).reason).toBe('jobs op must be "list", "read" or "kill"');
	const badArgs = await registry.call({ ...call({ op: "list" }), args: "[1]" }, ctx);
	expect(badArgs.failed).toBe(true);
	expect(JSON.parse(badArgs.output)).toEqual({
		ok: false,
		reason: "jobs arguments must be a JSON object",
	});
	const good = await registry.call(call({ op: "list" }), ctx);
	expect(good.failed).toBeUndefined();
});
