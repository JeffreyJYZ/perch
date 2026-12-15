/** The audit clears the same orphans the capture matrix clears, before every boot. */
import { expect, test } from "bun:test";
import type { ProcInfo } from "../capture-surfaces/reap-orphans.ts";
import { reapBeforeSurface } from "./reap.ts";

const REPO = "/repo";
const CONFIG = `${REPO}/crust.probe.config.ts`;
const RUNTIME = `${REPO}/node_modules/crust/src/runtime.ts`;
const orphan: ProcInfo = { pid: 10, ppid: 999, argv: ["bun", RUNTIME, "--config", CONFIG] };

test("reaps an orphaned probe runtime before a surface boots", async () => {
	let rows = [orphan];
	const killed: Array<[number, string]> = [];
	const reaped = await reapBeforeSurface(REPO, {
		lister: async () => [...rows],
		killer: async (pid, signal) => {
			killed.push([pid, signal]);
			rows = rows.filter((row) => row.pid !== pid);
		},
	});
	expect(reaped).toBe(1);
	expect(killed).toEqual([[10, "SIGTERM"]]);
});

test("leaves a runtime with a live parent alone", async () => {
	const parent: ProcInfo = { pid: 5, ppid: 1, argv: ["bun", "launcher"] };
	const rows = [{ ...orphan, ppid: 5 }, parent];
	const killed: Array<[number, string]> = [];
	const reaped = await reapBeforeSurface(REPO, {
		lister: async () => rows,
		killer: async (pid, signal) => void killed.push([pid, signal]),
	});
	expect(reaped).toBe(0);
	expect(killed).toEqual([]);
});
