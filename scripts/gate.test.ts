import { describe, expect, test } from "bun:test";
import { runSteps } from "./gate.ts";

describe("gate ordering", () => {
	test("stops at first failure and skips the rest", async () => {
		const calls: string[] = [];
		const runner = async (step: { name: string }) => {
			calls.push(step.name);
			return step.name === "middle" ? 1 : 0;
		};
		const steps = [
			{ name: "first", args: [] as string[] },
			{ name: "middle", args: [] as string[] },
			{ name: "last", args: [] as string[] },
		];
		const results = await runSteps(steps, runner);
		expect(results.length).toBe(2);
		expect(results.map((r) => r.name)).toEqual(["first", "middle"]);
		expect(results[1]!.code).toBe(1);
		expect(calls).toEqual(["first", "middle"]);
	});

	test("runs every step when all pass", async () => {
		const runner = async () => 0;
		const steps = [
			{ name: "a", args: [] as string[] },
			{ name: "b", args: [] as string[] },
		];
		const results = await runSteps(steps, runner);
		expect(results.length).toBe(2);
		expect(results.every((r) => r.code === 0)).toBe(true);
	});
});
