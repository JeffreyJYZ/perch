import { afterAll, beforeEach, expect, test } from "bun:test";
import { rmSync } from "node:fs";
import { realpathSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { jobsCommand } from "../jobs/page.ts";
import { jobs } from "../jobs/registry.ts";
import { bashTool } from "./bash.ts";
import { ToolRegistry } from "./registry.ts";
import type { ToolContext } from "./types.ts";

const tools = new ToolRegistry().register(bashTool);
const dir = realpathSync(mkdtempSync(join(tmpdir(), "perch-bg-")));
const ctx = (signal = new AbortController().signal): ToolContext => ({ signal, worktree: dir });

beforeEach(() => jobs.clear());
afterAll(() => {
	rmSync(dir, { recursive: true, force: true });
	rmSync(jobs.tempDir(), { recursive: true, force: true });
});

async function call(args: Record<string, unknown>, signal?: AbortSignal) {
	const result = await tools.call(
		{ id: "c1", name: "bash", args: JSON.stringify(args) },
		ctx(signal),
	);
	return JSON.parse(result.output) as Record<string, unknown>;
}

async function waitFor(done: () => boolean, label: string, ms = 3000): Promise<void> {
	const limit = Date.now() + ms;
	while (!done()) {
		if (Date.now() > limit) throw new Error(`timed out waiting for ${label}`);
		await Bun.sleep(20);
	}
}

test("background returns {jobId,pid} immediately and the job is listed", async () => {
	const startedAt = Date.now();
	const out = await call({ command: "printf bg; sleep 0.2; printf done", background: true });
	expect(Date.now() - startedAt).toBeLessThan(150);
	expect(typeof out.jobId).toBe("string");
	expect(typeof out.pid).toBe("number");
	expect(out).toMatchObject({ ok: true, background: true });
	expect(jobs.list().some((job) => job.id === out.jobId && job.running)).toBe(true);

	await waitFor(() => jobs.get(String(out.jobId))?.running === false, "background finish");
	const read = await jobsCommand({ op: "read", id: String(out.jobId) });
	expect(read.ok).toBe(true);
	if (read.ok && read.op === "read") expect(read.output).toBe("bgdone");
});

test("a background job outlives the tool call's abort signal", async () => {
	const controller = new AbortController();
	const out = await call({ command: "sleep 0.2; echo survived", background: true }, controller.signal);
	controller.abort();
	await waitFor(() => jobs.get(String(out.jobId))?.running === false, "job after abort");
	expect(jobs.get(String(out.jobId))).toMatchObject({ running: false, exitCode: 0 });
});

test("non-zero exit is a finished job with exitCode, not a failed tool call", async () => {
	const out = await call({ command: "exit 7", background: true });
	await waitFor(() => jobs.get(String(out.jobId))?.running === false, "exit 7");
	expect(jobs.get(String(out.jobId))).toMatchObject({ running: false, exitCode: 7 });
});

test("a non-boolean background argument is refused in words", async () => {
	const out = await call({ command: "echo x", background: "yes" });
	expect(out).toEqual({
		ok: false,
		reason: "bash background must be a boolean",
	});
});
