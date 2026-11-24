/** Process accounting gate: leak fails, clean run passes, kills stay on recorded PIDs. */
import { expect, test } from "bun:test";
import { parseRuntime, RuntimeGuard, type ProcessSource } from "./processes.ts";

const RUNTIME = "bun /repo/node_modules/crust/src/runtime.ts --config crust.probe.config.ts";

type Proc = { pid: number; ppid: number; age: string; command: string };

const proc = (pid: number): Proc => ({ pid, ppid: pid - 1, age: "00:01:02", command: RUNTIME });
const listing = (rows: Proc[]): string =>
	rows.map((row) => `  ${row.pid}  ${row.ppid}  ${row.age}  ${row.command}`).join("\n");
const source = (rows: Proc[]): ProcessSource => async () => listing(rows);

test("only crust/src/runtime rows count, and this probe is never its own survivor", () => {
	const rows = [
		proc(100),
		proc(process.pid),
		{ pid: 300, ppid: 1, age: "00:00:01", command: "bun scripts/other.ts" },
	];
	expect(parseRuntime(listing(rows)).map((row) => row.pid)).toEqual([100]);
});

/** A fake launcher: it records a launcher PID and a detached child, then either
 * leaves a runtime behind (leak=true) or lets cleanup reap everything it spawned. */
async function fakeRun(leak: boolean) {
	const killed: Array<[number, string]> = [];
	const guard = new RuntimeGuard(
		"fake launcher",
		(pid, signal) => void killed.push([pid, signal]),
		0,
	);
	const baselineRows = [proc(100)];
	const baseline = await guard.baseline(source(baselineRows));
	guard.track(199);
	guard.trackGroup(200);
	await guard.cleanup();
	const afterRows = leak ? [...baselineRows, proc(201)] : baselineRows;
	const result = await guard.assertClean(source(afterRows));
	return { baseline, result, killed };
}

test("fake launcher that cleans up passes; one that leaves a child fails", async () => {
	const clean = await fakeRun(false);
	expect(clean.result.failure).toBe("");
	expect(clean.result.after).toBe(1);

	const leaking = await fakeRun(true);
	expect(leaking.baseline).toBe(1);
	expect(leaking.result.after).toBe(2);
	expect(leaking.result.failure).toContain("pid 201");
	expect(leaking.result.failure).toContain("age 00:01:02");
	expect(leaking.result.failure).toContain("parent 200");
});

test("cleanup signals only recorded PIDs and a recorded group leader", async () => {
	const killed: Array<[number, string]> = [];
	const guard = new RuntimeGuard(
		"recorded only",
		(pid, signal) => void killed.push([pid, signal]),
		0,
	);
	guard.track(199);
	guard.trackGroup(200);
	await guard.cleanup();
	expect(killed.map(([pid]) => pid).sort()).toEqual([-200, -200, 199, 199, 200, 200]);
	expect(new Set(killed.map(([, signal]) => signal))).toEqual(new Set(["SIGTERM", "SIGKILL"]));
});
