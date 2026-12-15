import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "bun:test";
import { runGate, type Step } from "../gate.ts";
import { LOAD_FACTOR, loadMessage, loadThreshold, type HostLoad } from "./host-load.ts";

const QUIET: HostLoad = { load1: 1.2, cores: 8, top: "Ghostty 3.1" };
const BUSY: HostLoad = { load1: 24, cores: 8, top: "Xcode 312.4" };
const NO_PROBES = { lister: async () => [] };

async function runWith(
	load: HostLoad,
	extra: { force?: boolean } = {},
): Promise<{ calls: string[]; lines: string[]; results: unknown[] }> {
	const dir = await mkdtemp(join(tmpdir(), "gate-load-"));
	const calls: string[] = [];
	const lines: string[] = [];
	try {
		const results = await runGate(
			"full",
			async (step: Step) => {
				calls.push(step.name);
				return 0;
			},
			dir,
			NO_PROBES,
			{ reader: async () => load, log: (line) => lines.push(line), ...extra },
		);
		return { calls, lines, results };
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
}

describe("host-load guard", () => {
	test("threshold derives from core count, not a fixed load number", () => {
		expect(LOAD_FACTOR).toBe(2);
		expect(loadThreshold(8)).toBe(16);
		expect(loadThreshold(2)).toBe(4);
		expect(loadThreshold(8)).toBeGreaterThan(loadThreshold(2));
	});

	test("quiet host runs every step and prints no refusal", async () => {
		const { calls, lines, results } = await runWith(QUIET);
		expect(results.length).toBe(5);
		expect(calls).toEqual(results.map((result) => (result as { name: string }).name));
		expect(lines).toEqual([]);
	});

	test("busy host exits before any step with one named line", async () => {
		const { calls, lines, results } = await runWith(BUSY);
		expect(results).toEqual([]);
		expect(calls).toEqual([]);
		expect(lines).toEqual([
			"host load 24.00 >= threshold 16.00 (8 cores * 2), top process: Xcode 312.4; pass --force to run anyway",
		]);
		expect(lines[0]).toBe(loadMessage(BUSY));
	});

	test("--force runs every step on a busy host without a refusal", async () => {
		const { calls, lines, results } = await runWith(BUSY, { force: true });
		expect(results.length).toBe(5);
		expect(calls.length).toBe(5);
		expect(lines).toEqual([]);
	});

	test("fast gate never consults the load reader", async () => {
		const dir = await mkdtemp(join(tmpdir(), "gate-fast-load-"));
		let reads = 0;
		try {
			const results = await runGate(
				"fast",
				async () => 0,
				dir,
				{},
				{
					reader: async () => {
						reads++;
						return BUSY;
					},
					log: () => {},
				},
			);
			expect(results.length).toBe(3);
			expect(reads).toBe(0);
		} finally {
			await rm(dir, { recursive: true, force: true });
		}
	});
});
