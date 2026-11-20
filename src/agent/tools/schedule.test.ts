import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir } from "../../store/paths.ts";
import { REFUSAL } from "../schedule/limits.ts";
import { Scheduler, setActiveScheduler } from "../schedule/scheduler.ts";
import { ScheduleStore } from "../schedule/store.ts";
import { createToolRegistry } from "./index.ts";
import { ToolRegistry } from "./registry.ts";
import { register, scheduleTool } from "./schedule.ts";
import type { ToolContext } from "./types.ts";

const NOW = 1_700_000_000_000;
let dir: string;
let ctx: ToolContext;

function call(args: string) {
	if (!scheduleTool.execute) throw new Error("schedule tool has no executor");
	return scheduleTool.execute(
		{ id: "c1", name: "schedule", args },
		ctx,
	);
}

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-schedule-tool-"));
	setDataDir(dir);
	ctx = { signal: new AbortController().signal, worktree: dir };
	setActiveScheduler(
		new Scheduler({
			store: new ScheduleStore(),
			now: () => NOW,
			setTimer: () => ({}),
			clearTimer: () => {},
			dispatch: () => {},
			sessionExists: () => true,
			defaultSession: () => "s1",
		}),
	);
});
afterEach(() => {
	setActiveScheduler(undefined);
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("the loop is offered the tool through the real registry", () => {
	expect(createToolRegistry().names()).toContain("schedule");
});

test("the tool registers once under its own name", () => {
	const registry = new ToolRegistry();
	register(registry);
	expect(registry.names()).toEqual(["schedule"]);
	expect(() => register(registry)).toThrow('tool "schedule" is already registered');
});

test("a valid call returns the entry id and due time", async () => {
	const result = await call(JSON.stringify({ when: "+30m", prompt: "run later" }));
	expect(result.failed).toBeUndefined();
	const parsed = JSON.parse(result.output);
	expect(parsed.ok).toBe(true);
	expect(parsed.dueAt).toBe(NOW + 1_800_000);
	expect(typeof parsed.id).toBe("string");
});

test("an empty prompt and malformed arguments refuse in one sentence", async () => {
	const empty = await call(JSON.stringify({ when: "+1m", prompt: "  " }));
	expect(empty.failed).toBe(true);
	expect(JSON.parse(empty.output)).toEqual({ ok: false, reason: REFUSAL.emptyPrompt });
	const bad = await call("{not json");
	expect(JSON.parse(bad.output)).toEqual({
		ok: false,
		reason: "schedule arguments must be a JSON object",
	});
});
