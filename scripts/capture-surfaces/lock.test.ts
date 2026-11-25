/** Exclusive capture: one owner, a bounded wait, stale takeover, no parallel launch. */
import { expect, test } from "bun:test";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CaptureLock, readLock } from "./lock.ts";

const dir = mkdtempSync(join(tmpdir(), "perch-lock-test-"));
let counter = 0;
const fresh = () => join(dir, `.lock-${++counter}`);

test("a normal run creates a lock with pid, label and time, then removes it", async () => {
	const target = fresh();
	const lock = new CaptureLock({
		path: target,
		label: "capture-run-a",
		pid: 101,
		now: () => "2026-11-24T00:00:00.000Z",
	});
	await lock.acquire();
	expect(readLock(target)).toEqual({
		pid: 101,
		label: "capture-run-a",
		since: "2026-11-24T00:00:00.000Z",
	});
	lock.release();
	expect(existsSync(target)).toBe(false);
});

test("a second run waits, prints the owner, times out, and never launches", async () => {
	const target = fresh();
	writeFileSync(target, "pid=111\nlabel=capture-run-b\nsince=2026-11-24T00:00:00.000Z\n");
	const messages: string[] = [];
	let polls = 0;
	let launched = false;
	const second = new CaptureLock({
		path: target,
		label: "capture-run-c",
		pid: 222,
		timeoutMs: 40,
		pollMs: 10,
		progressMs: 0,
		isAlive: () => true,
		sleep: async () => void (polls += 1),
		onMessage: (message) => void messages.push(message),
	});
	try {
		await second.acquire();
		launched = true;
	} catch (error) {
		expect(String(error)).toContain("capture still locked by capture-run-b pid 111 for");
		expect(String(error)).toContain("after waiting 0s");
	}
	expect(launched).toBe(false);
	expect(polls).toBeGreaterThan(1);
	expect(messages[0]).toContain("capture locked by capture-run-b pid 111 since 2026-11-24");
	expect(messages.some((message) => message.includes("waited 0s") && message.includes("held"))).toBe(true);
	expect(readLock(target)?.pid).toBe(111);
});

test("a dead owner's lock is taken over and logged", async () => {
	const target = fresh();
	writeFileSync(target, "pid=999999\nlabel=capture-dead\nsince=2026-11-24T00:00:00.000Z\n");
	const messages: string[] = [];
	const lock = new CaptureLock({
		path: target,
		label: "capture-live",
		pid: 333,
		isAlive: () => false,
		onMessage: (message) => void messages.push(message),
	});
	await lock.acquire();
	expect(messages).toContain("took over stale lock");
	expect(readLock(target)?.pid).toBe(333);
	lock.release();
	expect(existsSync(target)).toBe(false);
});
