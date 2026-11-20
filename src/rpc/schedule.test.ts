// The seam: registerCommands is the only place that configures the scheduler. A due entry
// must go through the same prompt handler the page and the HTTP server call.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { App } from "crust";
import type { PromptArgs } from "../agent/loop.ts";
import type { AgentLoop } from "../agent/loop.ts";
import type { McpHost } from "../agent/mcp/host.ts";
import { DROPPED_NOTE } from "../agent/schedule/limits.ts";
import { activeScheduler, setActiveScheduler } from "../agent/schedule/scheduler.ts";
import type { ToolExecutor } from "../agent/tools/types.ts";
import { registerCommands } from "../rpc.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import * as sessions from "../store/session.ts";
import { scheduleCommand } from "./schedule.ts";

let data: string;
let worktree: string;
let prompted: PromptArgs[];
let session: string;

function git(...args: string[]): void {
	const run = Bun.spawnSync(["git", ...args], { cwd: worktree, stdout: "ignore", stderr: "pipe" });
	if (run.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${String(run.stderr)}`);
}

beforeEach(() => {
	data = mkdtempSync(join(tmpdir(), "perch-rpcsched-data-"));
	worktree = mkdtempSync(join(tmpdir(), "perch-rpcsched-wt-"));
	git("init", "-q");
	git("config", "user.email", "probe@local");
	git("config", "user.name", "probe");
	setDataDir(data);
	prompted = [];
	const app = {
		command() {},
		on() {},
		invoke: async () => undefined,
		quit() {},
		run: async () => {},
	} as unknown as App;
	const loop = {
		prompt: (args: PromptArgs) => prompted.push(args),
		cancel() {},
		forget() {},
		running: () => false,
		answer: () => true,
	} as unknown as AgentLoop;
	const mcp = { reconcile: async () => {}, close() {} } as unknown as McpHost;
	registerCommands({ app, loop, mcp, tools: {} as ToolExecutor });
	session = sessions.create(worktree, "scheduled").id;
});

afterEach(() => {
	setActiveScheduler(undefined);
	resetDataDir();
	rmSync(data, { recursive: true, force: true });
	rmSync(worktree, { recursive: true, force: true });
});

async function waitForPrompt(): Promise<void> {
	for (let i = 0; i < 100 && prompted.length === 0; i++) await Bun.sleep(10);
}

test("a due entry reaches the prompt handler with the default session filled in", async () => {
	expect(scheduleCommand({ op: "add", when: "+2m", prompt: "check the build" })).toHaveProperty(
		"ok",
		true,
	);
	const scheduler = activeScheduler();
	expect(scheduler).not.toBeUndefined();
	const entry = scheduler?.list()[0];
	expect(entry?.session).toBe(session);
	scheduler?.fire(entry?.id ?? "");
	await waitForPrompt();
	expect(prompted).toEqual([
		{ session, text: "check the build", worktree, items: [], attachments: [] },
	]);
});

test("a due entry whose session was deleted logs instead of throwing", () => {
	expect(scheduleCommand({ op: "add", when: "+2m", prompt: "orphan" })).toHaveProperty("ok", true);
	const id = activeScheduler()?.list()[0]?.id ?? "";
	sessions.remove(session);
	const lines: string[] = [];
	const log = console.log;
	console.log = (...args: unknown[]) => lines.push(args.join(" "));
	try {
		activeScheduler()?.fire(id);
	} finally {
		console.log = log;
	}
	expect(lines.join(" ")).toContain(DROPPED_NOTE);
	expect(prompted).toHaveLength(0);
});
