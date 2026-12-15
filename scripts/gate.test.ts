import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, test } from "bun:test";
import { runGate, runSteps, waitForQuiescence, type Step } from "./gate.ts";
import type { ProcInfo } from "./capture-surfaces/reap-orphans.ts";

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

describe("quiescence between capture-shaped steps", () => {
	const REPO = resolve(import.meta.dir, "..");
	const CONFIG = `${REPO}/crust.probe.config.ts`;
	const RUNTIME = `${REPO}/node_modules/crust/src/runtime.ts`;
	const probe = (pid: number, config = CONFIG): ProcInfo => ({
		pid,
		ppid: 5,
		argv: ["bun", RUNTIME, "--config", config],
	});
	// Rows that look close but are not this repo's probe config must not hold the gate.
	const foreign: ProcInfo[] = [
		probe(11, "/other/crust.probe.config.ts"),
		{ pid: 12, ppid: 5, argv: ["bun", RUNTIME, "--config", `${REPO}/other.config.ts`] },
		{ pid: 13, ppid: 5, argv: ["bun", "scripts/other.ts"] },
	];

	test("no wait when no probe runtime for this repo is alive", async () => {
		const sleeps: number[] = [];
		const lines: string[] = [];
		let lists = 0;
		const result = await waitForQuiescence({
			lister: async () => {
				lists++;
				return foreign;
			},
			sleep: async (ms) => void sleeps.push(ms),
			log: (line) => lines.push(line),
		});
		expect(result).toEqual({ waitedMs: 0, timedOut: false, count: 0 });
		expect(lists).toBe(1);
		expect(sleeps).toEqual([]);
		expect(lines).toEqual([]);
	});

	test("wait ends when the injected table reaches zero", async () => {
		let lists = 0;
		const sleeps: number[] = [];
		const lines: string[] = [];
		const result = await waitForQuiescence({
			lister: async () => {
				lists++;
				return lists >= 3 ? [] : [probe(10)];
			},
			sleep: async (ms) => void sleeps.push(ms),
			intervalMs: 100,
			boundMs: 5000,
			log: (line) => lines.push(line),
		});
		expect(result).toEqual({ waitedMs: 200, timedOut: false, count: 0 });
		expect(lists).toBe(3);
		expect(sleeps).toEqual([100, 100]);
		expect(lines.length).toBe(1);
		expect(lines[0]).toContain("waited 200ms");
	});

	test("bounded timeout when the table never clears", async () => {
		const sleeps: number[] = [];
		const lines: string[] = [];
		const result = await waitForQuiescence({
			lister: async () => [probe(10)],
			sleep: async (ms) => void sleeps.push(ms),
			intervalMs: 100,
			boundMs: 300,
			log: (line) => lines.push(line),
		});
		expect(result).toEqual({ waitedMs: 300, timedOut: true, count: 1 });
		expect(sleeps).toEqual([100, 100, 100]);
		expect(lines.length).toBe(1);
		expect(lines[0]).toContain("bound 300ms");
	});

	test("runSteps waits only between the capture matrix and the audit", async () => {
		const dir = await mkdtemp(join(tmpdir(), "gate-quiescence-"));
		const calls: string[] = [];
		try {
			const steps: Step[] = [
				{ name: "capture matrix", args: [] },
				{ name: "geometry audit", args: [] },
			];
			const quiescence = {
				lister: async () => [probe(10)],
				sleep: async () => {},
				intervalMs: 1,
				boundMs: 1,
				log: (line: string) => calls.push(line),
			};
			const results = await runSteps(
				steps,
				async (step) => {
					calls.push(step.name);
					return 0;
				},
				dir,
				quiescence,
			);
			expect(results.every((r) => r.code === 0)).toBe(true);
			expect(calls[0]).toBe("capture matrix");
			expect(calls[1]).toContain("quiescence:");
			expect(calls[2]).toBe("geometry audit");
			expect(calls.length).toBe(3);
		} finally {
			await rm(dir, { recursive: true, force: true });
		}
	});
});
