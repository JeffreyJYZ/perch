import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir } from "../../store/paths.ts";
import { DROPPED_NOTE, EXPIRED_NOTE, REFUSAL } from "./limits.ts";
import { Scheduler, type Timer } from "./scheduler.ts";
import { ScheduleStore } from "./store.ts";

const NOW = 1_700_000_000_000;
let dir: string;
let store: ScheduleStore;

function fakeClock(start: number) {
	let now = start;
	const timers: { at: number; fn: () => void; cleared: boolean }[] = [];
	return {
		now: () => now,
		advance(ms: number) {
			now += ms;
		},
		setTimer(fn: () => void, ms: number): Timer {
			const timer = { at: now + ms, fn, cleared: false };
			timers.push(timer);
			return timer;
		},
		clearTimer(timer: Timer) {
			(timer as { cleared: boolean }).cleared = true;
		},
		runDue(): number {
			let count = 0;
			for (const timer of timers) {
				if (timer.cleared || timer.at > now) continue;
				timer.cleared = true;
				timer.fn();
				count += 1;
			}
			return count;
		},
		pending(): number {
			return timers.filter((timer) => !timer.cleared).length;
		},
	};
}

type Clock = ReturnType<typeof fakeClock>;
type Extra = Partial<{
	sessionExists: (id: string) => boolean;
	defaultSession: () => string;
	note: (id: string, text: string) => void;
}>;

function make(clock: Clock, dispatch: (session: string, prompt: string) => void, extra: Extra = {}) {
	return new Scheduler({
		store,
		now: clock.now,
		setTimer: clock.setTimer,
		clearTimer: clock.clearTimer,
		dispatch,
		sessionExists: () => true,
		defaultSession: () => "s1",
		...extra,
	});
}

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-schedule-test-"));
	setDataDir(dir);
	store = new ScheduleStore();
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("an entry due at the boundary fires once", () => {
	const clock = fakeClock(NOW);
	const calls: string[] = [];
	const scheduler = make(clock, (session, prompt) => calls.push(`${session}:${prompt}`));
	expect(scheduler.add({ when: "+1m", prompt: "run" }).ok).toBe(true);
	expect(clock.pending()).toBe(1);
	clock.advance(60_000);
	expect(clock.runDue()).toBe(1);
	expect(calls).toEqual(["s1:run"]);
	expect(clock.runDue()).toBe(0);
	expect(calls).toHaveLength(1);
	expect(store.all()).toEqual([]);
	scheduler.stop();
});

test("a cancelled entry never fires", () => {
	const clock = fakeClock(NOW);
	let fired = 0;
	const scheduler = make(clock, () => (fired += 1));
	const added = scheduler.add({ when: "+1m", prompt: "run" });
	if (!added.ok) throw new Error("add refused");
	expect(scheduler.cancel(added.entry.id)).toEqual({ ok: true, id: added.entry.id });
	clock.advance(120_000);
	expect(clock.runDue()).toBe(0);
	expect(fired).toBe(0);
	expect(scheduler.cancel(added.entry.id)).toEqual({
		ok: false,
		reason: REFUSAL.unknown(added.entry.id),
	});
});

test("a past time is refused and leaves no entry", () => {
	const clock = fakeClock(NOW);
	let fired = 0;
	const scheduler = make(clock, () => (fired += 1));
	expect(scheduler.add({ when: new Date(NOW - 1).toISOString(), prompt: "late" })).toEqual({
		ok: false,
		reason: REFUSAL.past,
	});
	expect(scheduler.add({ when: "+1m", prompt: "" })).toEqual({
		ok: false,
		reason: REFUSAL.emptyPrompt,
	});
	expect(clock.pending()).toBe(0);
	expect(store.all()).toEqual([]);
	expect(fired).toBe(0);
});

test("a reload re-arms an entry that has not expired", () => {
	const clock = fakeClock(NOW);
	const calls: string[] = [];
	const first = make(clock, (s, p) => calls.push(`${s}:${p}`));
	expect(first.add({ when: "+1m", prompt: "later" }).ok).toBe(true);
	first.stop();
	clock.advance(30_000);
	const second = make(clock, (s, p) => calls.push(`${s}:${p}`));
	expect(clock.pending()).toBe(1);
	clock.advance(30_000);
	expect(clock.runDue()).toBe(1);
	expect(calls).toEqual(["s1:later"]);
});

test("an expired entry is dropped with one note on reload", () => {
	const clock = fakeClock(NOW);
	const notes: string[] = [];
	const calls: string[] = [];
	const first = make(clock, (s, p) => calls.push(`${s}:${p}`));
	expect(first.add({ when: "+1m", prompt: "late" }).ok).toBe(true);
	first.stop();
	clock.advance(60_001);
	const second = make(clock, (s, p) => calls.push(`${s}:${p}`), {
		note: (_id, text) => notes.push(text),
	});
	expect(notes).toEqual([EXPIRED_NOTE]);
	expect(calls).toEqual([]);
	expect(clock.pending()).toBe(0);
	expect(store.all()).toEqual([]);
	second.stop();
});

test("a due entry whose session is gone is dropped with one note", () => {
	const clock = fakeClock(NOW);
	const notes: string[] = [];
	let fired = 0;
	const scheduler = make(clock, () => (fired += 1), {
		sessionExists: () => false,
		note: (id, text) => notes.push(`${id}:${text}`),
	});
	expect(scheduler.add({ when: "+1m", prompt: "gone" }).ok).toBe(true);
	clock.advance(60_000);
	expect(clock.runDue()).toBe(1);
	expect(fired).toBe(0);
	expect(notes).toEqual([`s1:${DROPPED_NOTE}`]);
});

test("a due entry goes through the same prompt function a typed prompt uses", () => {
	const clock = fakeClock(NOW);
	const events: string[] = [];
	const prompt = (session: string, text: string): void => {
		events.push(`${session}:${text}:running`);
		events.push(`${session}:${text}:idle`);
	};
	prompt("s1", "typed");
	const scheduler = make(clock, prompt);
	expect(scheduler.add({ when: "+1m", prompt: "deferred" }).ok).toBe(true);
	clock.advance(60_000);
	expect(clock.runDue()).toBe(1);
	expect(events).toEqual([
		"s1:typed:running",
		"s1:typed:idle",
		"s1:deferred:running",
		"s1:deferred:idle",
	]);
});
