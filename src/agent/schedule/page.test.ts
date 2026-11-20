import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir } from "../../store/paths.ts";
import { REFUSAL } from "./limits.ts";
import { scheduleCommand } from "./page.ts";
import { Scheduler, setActiveScheduler } from "./scheduler.ts";
import { ScheduleStore } from "./store.ts";

const NOW = 1_700_000_000_000;
let dir: string;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-schedule-page-"));
	setDataDir(dir);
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

test("list is empty before anything is scheduled", () => {
	expect(scheduleCommand({ op: "list" })).toEqual({ ok: true, op: "list", entries: [] });
});

test("add, list and cancel work through one page command", () => {
	const added = scheduleCommand({ op: "add", when: "+2m", prompt: "page prompt" });
	expect(added.ok).toBe(true);
	if (!added.ok) return;
	const id = "entry" in added ? added.entry.id : "";
	expect(scheduleCommand({ op: "list" })).toEqual({
		ok: true,
		op: "list",
		entries: [{ id, session: "s1", prompt: "page prompt", dueAt: NOW + 120_000 }],
	});
	expect(scheduleCommand({ op: "cancel", id })).toEqual({ ok: true, id });
	expect(scheduleCommand({ op: "list" })).toEqual({ ok: true, op: "list", entries: [] });
});

test("an unknown op and a missing scheduler each refuse in one sentence", () => {
	expect(scheduleCommand({ op: "nope" })).toEqual({ ok: false, reason: REFUSAL.op });
	setActiveScheduler(undefined);
	expect(scheduleCommand({ op: "list" })).toEqual({
		ok: false,
		reason: REFUSAL.noScheduler,
	});
});
