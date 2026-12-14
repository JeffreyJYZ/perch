import { expect, test } from "bun:test";
import { reapOrphanRuntimes } from "./reap-orphans.ts";

const REPO = "/repo";
const CONFIG = `${REPO}/crust.probe.config.ts`;
const RUNTIME = `${REPO}/node_modules/crust/src/runtime.ts`;

type Proc = { pid: number; ppid: number; argv: string[] };

test("reaps an orphaned probe runtime", async () => {
	const rows: Proc[] = [
		{ pid: 10, ppid: 999, argv: ["bun", RUNTIME, "--config", CONFIG] },
	];
	const killed: Array<[number, string]> = [];
	const reaped = await reapOrphanRuntimes({
		lister: async () => (rows.length ? [...rows] : []),
		killer: async (pid, signal) => {
			killed.push([pid, signal]);
			// simulate death on TERM
			const i = rows.findIndex((r) => r.pid === pid);
			if (i >= 0) rows.splice(i, 1);
		},
		repoRoot: REPO,
		graceMs: 0,
	});
	expect(reaped).toBe(1);
	expect(killed).toEqual([[10, "SIGTERM"]]);
});

test("leaves a runtime with a live parent alone", async () => {
	const rows: Proc[] = [
		{ pid: 20, ppid: 5, argv: ["bun", RUNTIME, "--config", CONFIG] },
		{ pid: 5, ppid: 1, argv: ["bun", "launcher"] },
	];
	const killed: Array<[number, string]> = [];
	const reaped = await reapOrphanRuntimes({
		lister: async () => [...rows],
		killer: async (pid, signal) => {
			killed.push([pid, signal]);
		},
		repoRoot: REPO,
		graceMs: 0,
	});
	expect(reaped).toBe(0);
	expect(killed).toEqual([]);
});

test("leaves a runtime for a different config or repo alone", async () => {
	const rows: Proc[] = [
		{ pid: 30, ppid: 999, argv: ["bun", "/other/node_modules/crust/src/runtime.ts", "--config", "/other/crust.probe.config.ts"] },
		{ pid: 31, ppid: 999, argv: ["bun", RUNTIME, "--config", `${REPO}/other.config.ts`] },
	];
	const killed: Array<[number, string]> = [];
	const reaped = await reapOrphanRuntimes({
		lister: async () => [...rows],
		killer: async (pid, signal) => {
			killed.push([pid, signal]);
		},
		repoRoot: REPO,
		graceMs: 0,
	});
	expect(reaped).toBe(0);
	expect(killed).toEqual([]);
});

test("reaps with KILL when TERM does not clear it", async () => {
	const rows: Proc[] = [{ pid: 40, ppid: 999, argv: ["bun", RUNTIME, "--config", CONFIG] }];
	const killed: Array<[number, string]> = [];
	const reaped = await reapOrphanRuntimes({
		lister: async () => [...rows],
		killer: async (pid, signal) => {
			killed.push([pid, signal]);
		},
		repoRoot: REPO,
		graceMs: 0,
	});
	expect(reaped).toBe(1);
	expect(killed).toEqual([
		[40, "SIGTERM"],
		[40, "SIGKILL"],
	]);
});