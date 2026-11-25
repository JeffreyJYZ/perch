/** Bounded surface attempts, including the hard timeout and its exact-PID cleanup. */
import { expect, test } from "bun:test";
import { runAttempts } from "./attempt.ts";

test("a converging surface stops after one attempt", async () => {
	const lines: string[] = [];
	let calls = 0;
	const result = await runAttempts({
		label: "tabs dark",
		progress: (line) => void lines.push(line),
		success: (row: { ok: boolean }) => row.ok,
		reason: () => "no frame",
		run: async () => {
			calls += 1;
			return { ok: true };
		},
	});
	expect(calls).toBe(1);
	expect(result.attempts).toBe(1);
	expect(result.reason).toBe("");
	expect(lines).toEqual([expect.stringContaining("tabs dark attempt 1/3")]);
});

test("a failed attempt retries and records the count", async () => {
	const lines: string[] = [];
	let calls = 0;
	const result = await runAttempts({
		label: "tabs light",
		progress: (line) => void lines.push(line),
		success: (row: { ok: boolean }) => row.ok,
		reason: () => "convergence: capture preceded dispatch session.new ok",
		run: async () => {
			calls += 1;
			return { ok: calls === 2 };
		},
	});
	expect(calls).toBe(2);
	expect(result.attempts).toBe(2);
	expect(lines.some((line) => line.includes("attempt 1/3 failed"))).toBe(true);
});

test("three failures stop at three with the last reason", async () => {
	let calls = 0;
	const result = await runAttempts({
		label: "tabs dark",
		progress: () => {},
		success: () => false,
		reason: () => "boot timeout: missing dispatch session.new 1/2 within 8000ms",
		run: async () => {
			calls += 1;
			return calls;
		},
	});
	expect(calls).toBe(3);
	expect(result.attempts).toBe(3);
	expect(result.reason).toContain("session.new 1/2");
});

test("a stalled attempt hits the deadline, kills only its PIDs, and reports it", async () => {
	let killed = 0;
	const result = await runAttempts({
		label: "tabs dark",
		budgetMs: 40,
		minAttemptMs: 1,
		progress: () => {},
		success: () => false,
		reason: () => "no frame",
		onTimeout: () => void (killed += 1),
		run: () => new Promise<never>(() => {}),
	});
	expect(killed).toBe(1);
	expect(result.reason).toContain("exceeded the 40ms surface budget");
	expect(result.reason).toContain("budget exhausted");
	expect(result.attempts).toBe(1);
});

test("a budget already spent never launches again", async () => {
	let calls = 0;
	let clock = 0;
	const result = await runAttempts({
		label: "tabs dark",
		budgetMs: 100,
		minAttemptMs: 10,
		now: () => {
			clock += 40;
			return clock;
		},
		progress: () => {},
		success: () => false,
		reason: () => "no frame",
		run: async () => {
			calls += 1;
			return "row";
		},
	});
	expect(calls).toBe(2);
	expect(result.reason).toContain("budget exhausted");
});
