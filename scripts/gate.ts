/**
 * One entry point for the repo's gates. Runs them in order, stops at the first
 * failure, and prints a single summary (name, exit code, elapsed ms) so a reader
 * sees which step failed without scrolling.
 *
 *   bun scripts/gate.ts fast   -> test, check, doctor
 *   bun scripts/gate.ts full   -> the above plus the capture matrix and audit
 *
 * The matrix and the audit are never concurrent: they run one after the other.
 * After the matrix the gate waits for this repo's probe runtimes to exit, so the
 * audit boots on a quiet machine instead of inheriting the matrix's teardown.
 * Every step's stdout and stderr are kept at .crust/gate/<step>.log; a failed
 * step's summary line prints that path so the reason needs no second search.
 */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import {
	systemProcessTable,
	type ProcessLister,
	type ProcInfo,
} from "./capture-surfaces/reap-orphans.ts";

export type Step = { name: string; args: string[] };
export type StepResult = { name: string; code: number; ms: number; log: string };
export type StepOutcome = { code: number; stdout?: string; stderr?: string };
export type Runner = (step: Step) => Promise<StepOutcome | number>;

export const GATE_LOG_DIR = resolve(import.meta.dir, "..", ".crust", "gate");
const REPO_ROOT = resolve(import.meta.dir, "..");
const CONFIG_NAME = "crust.probe.config.ts";
const CONFIG_PATH = resolve(REPO_ROOT, CONFIG_NAME);

export const CAPTURE_MATRIX_STEP: Step = {
	name: "capture matrix",
	args: ["bun", "scripts/capture-surfaces/cells.ts"],
};
export const GEOMETRY_AUDIT_STEP: Step = {
	name: "geometry audit",
	args: ["bun", "scripts/geometry-audit.ts"],
};

export const FAST_STEPS: Step[] = [
	{ name: "bun test", args: ["bun", "test"] },
	{ name: "bun check", args: ["bun", "check"] },
	{ name: "crust doctor", args: ["crust", "doctor"] },
];

export const FULL_STEPS: Step[] = [...FAST_STEPS, CAPTURE_MATRIX_STEP, GEOMETRY_AUDIT_STEP];

export function stepsFor(mode: string): Step[] {
	return mode === "fast" ? FAST_STEPS : FULL_STEPS;
}

export function logPathFor(step: Step, dir: string = GATE_LOG_DIR): string {
	const slug = step.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "step";
	return resolve(dir, `${slug}.log`);
}

/**
 * A runtime belongs to this repo's probe config only when its argv carries the
 * crust runtime and a config resolving to CONFIG_PATH. Mirrors the reaper's
 * matcher, but counts live-parent runtimes too: the audit's reaper deliberately
 * leaves those alone, so the gate is the only place that can wait for them.
 */
export function isProbeRuntime(proc: ProcInfo): boolean {
	const argv = proc.argv;
	if (!argv.some((arg) => /crust[/\\]src[/\\]runtime\.ts\b/.test(arg))) return false;
	const idx = argv.indexOf("--config");
	const arg =
		idx >= 0 && idx + 1 < argv.length
			? argv[idx + 1]!
			: argv.find((value) => value.endsWith(CONFIG_NAME));
	if (!arg) return false;
	return (arg.startsWith("/") ? arg : resolve(REPO_ROOT, arg)) === CONFIG_PATH;
}

export function probeRuntimeCount(rows: ProcInfo[]): number {
	return rows.filter(isProbeRuntime).length;
}

export type QuiescenceOptions = {
	lister?: ProcessLister;
	sleep?: (ms: number) => Promise<void>;
	intervalMs?: number;
	boundMs?: number;
	log?: (line: string) => void;
};
export type QuiescenceResult = { waitedMs: number; timedOut: boolean; count: number };

/**
 * Block after the matrix until no probe runtime remains, bounded by boundMs.
 * Counts by ticks, not wall time, so an injected table proves the bound without
 * sleeping. Logs one line only when it actually had to wait.
 */
export async function waitForQuiescence(opts: QuiescenceOptions = {}): Promise<QuiescenceResult> {
	const lister = opts.lister ?? systemProcessTable;
	const sleep = opts.sleep ?? ((ms: number) => Bun.sleep(ms));
	const intervalMs = opts.intervalMs ?? 250;
	const boundMs = opts.boundMs ?? 15000;
	const log = opts.log ?? ((line: string) => console.log(line));
	const ticks = Math.ceil(boundMs / intervalMs);

	let count = probeRuntimeCount(await lister());
	if (count === 0) return { waitedMs: 0, timedOut: false, count: 0 };

	let waitedTicks = 0;
	for (; count > 0 && waitedTicks < ticks; waitedTicks++) {
		await sleep(intervalMs);
		count = probeRuntimeCount(await lister());
	}
	const timedOut = count > 0;
	const waitedMs = waitedTicks * intervalMs;
	log(
		timedOut
			? `quiescence: bound ${boundMs}ms reached, ${count} probe runtime(s) still alive`
			: `quiescence: waited ${waitedMs}ms for probe runtimes to exit`,
	);
	return { waitedMs, timedOut, count };
}

async function defaultRunner(step: Step): Promise<StepOutcome> {
	const proc = Bun.spawn(step.args, { stdout: "pipe", stderr: "pipe" });
	const [stdout, stderr] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
	]);
	const code = await proc.exited;
	return { code, stdout, stderr };
}

function outcomeOf(value: StepOutcome | number): StepOutcome {
	return typeof value === "number" ? { code: value } : value;
}

export async function runOne(
	step: Step,
	runner: Runner,
	dir: string = GATE_LOG_DIR,
): Promise<StepResult> {
	const start = performance.now();
	const { code, stdout = "", stderr = "" } = outcomeOf(await runner(step));
	const log = logPathFor(step, dir);
	await mkdir(dir, { recursive: true });
	await Bun.write(log, [stdout, stderr].filter(Boolean).join("\n"));
	return { name: step.name, code, ms: Math.round(performance.now() - start), log };
}

export async function runSteps(
	steps: Step[],
	runner: Runner = defaultRunner,
	dir: string = GATE_LOG_DIR,
	quiescence: QuiescenceOptions = {},
): Promise<StepResult[]> {
	const results: StepResult[] = [];
	for (let i = 0; i < steps.length; i++) {
		const step = steps[i]!;
		const result = await runOne(step, runner, dir);
		results.push(result);
		if (result.code !== 0) break;
		if (
			step.name === CAPTURE_MATRIX_STEP.name &&
			steps[i + 1]?.name === GEOMETRY_AUDIT_STEP.name
		) {
			await waitForQuiescence(quiescence);
		}
	}
	return results;
}

export async function runGate(
	mode: string,
	runner: Runner = defaultRunner,
	dir: string = GATE_LOG_DIR,
	quiescence: QuiescenceOptions = {},
): Promise<StepResult[]> {
	const steps = stepsFor(mode);
	const results = await runSteps(steps, runner, dir, quiescence);
	console.log("\nGate summary:");
	for (const r of results) {
		const verdict = r.code === 0 ? "ok" : `FAIL  log=${r.log}`;
		console.log(`  ${r.name.padEnd(20)} exit=${r.code}  ${r.ms}ms  ${verdict}`);
	}
	if (results.length < steps.length) {
		const skipped = steps.length - results.length;
		console.log(`  (${skipped} step(s) skipped after failure)`);
	}
	const failed = results.find((r) => r.code !== 0);
	if (failed) console.log(`FAILED at: ${failed.name}`);
	else console.log("all steps passed");
	return results;
}

if (import.meta.main) {
	const mode = process.argv[2] === "fast" ? "fast" : "full";
	const results = await runGate(mode);
	const failed = results.find((r) => r.code !== 0);
	process.exit(failed ? 1 : 0);
}
