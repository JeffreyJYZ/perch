import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "bun:test";
import { runGate, runSteps, type Step } from "./gate.ts";

function captureLog(): { lines: string[]; restore: () => void } {
	const lines: string[] = [];
	const original = console.log;
	console.log = (...args: unknown[]) => {
		lines.push(args.map(String).join(" "));
	};
	return { lines, restore: () => void (console.log = original) };
}

describe("gate ordering", () => {
	test("stops at first failure and skips the rest", async () => {
		const calls: string[] = [];
		const runner = async (step: Step) => {
			calls.push(step.name);
			return step.name === "middle" ? 1 : 0;
		};
		const steps: Step[] = [
			{ name: "first", args: [] },
			{ name: "middle", args: [] },
			{ name: "last", args: [] },
		];
		const results = await runSteps(steps, runner);
		expect(results.length).toBe(2);
		expect(results.map((r) => r.name)).toEqual(["first", "middle"]);
		expect(results[1]!.code).toBe(1);
		expect(calls).toEqual(["first", "middle"]);
	});

	test("runs every step when all pass", async () => {
		const runner = async () => 0;
		const steps: Step[] = [
			{ name: "a", args: [] },
			{ name: "b", args: [] },
		];
		const results = await runSteps(steps, runner);
		expect(results.length).toBe(2);
		expect(results.every((r) => r.code === 0)).toBe(true);
	});
});

describe("gate logs", () => {
	test("a failing step's output lands in the log its summary line names", async () => {
		const dir = await mkdtemp(join(tmpdir(), "gate-logs-"));
		const captured = captureLog();
		try {
			const runner = async (step: Step) =>
				step.name === "bun check"
					? { code: 2, stdout: "check stdout reason", stderr: "check stderr reason" }
					: { code: 0, stdout: "ok", stderr: "" };
			const results = await runGate("full", runner, dir);

			expect(results.map((r) => r.name)).toEqual(["bun test", "bun check"]);
			const log = join(dir, "bun-check.log");
			const body = await readFile(log, "utf8");
			expect(body).toContain("check stdout reason");
			expect(body).toContain("check stderr reason");
			const summary = captured.lines.find((line) => line.includes("bun check"));
			expect(summary).toContain(`FAIL  log=${log}`);
			expect(captured.lines).toContain("FAILED at: bun check");
		} finally {
			captured.restore();
			await rm(dir, { recursive: true, force: true });
		}
	});

	test("a passing run prints no log paths or other extra noise", async () => {
		const dir = await mkdtemp(join(tmpdir(), "gate-logs-"));
		const captured = captureLog();
		try {
			const results = await runGate("fast", async () => 0, dir);
			expect(results.every((r) => r.code === 0)).toBe(true);
			expect(captured.lines.length).toBe(5);
			expect(captured.lines.some((line) => line.includes("log="))).toBe(false);
			expect(captured.lines.some((line) => line.includes("FAIL"))).toBe(false);
			expect(captured.lines).toContain("all steps passed");
			const body = await readFile(join(dir, "bun-test.log"), "utf8");
			expect(body).toBe("");
		} finally {
			captured.restore();
			await rm(dir, { recursive: true, force: true });
		}
	});
});
