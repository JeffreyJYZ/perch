/**
 * One entry point for the repo's gates. Runs them in order, stops at the first
 * failure, and prints a single summary (name, exit code, elapsed ms) so a reader
 * sees which step failed without scrolling.
 *
 *   bun scripts/gate.ts fast   -> test, check, doctor
 *   bun scripts/gate.ts full   -> the above plus the capture matrix and audit
 *
 * The matrix and the audit are never concurrent: they run one after the other.
 * Every step's stdout and stderr are kept at .crust/gate/<step>.log; a failed
 * step's summary line prints that path so the reason needs no second search.
 */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

export type Step = { name: string; args: string[] };
export type StepResult = { name: string; code: number; ms: number; log: string };
export type StepOutcome = { code: number; stdout?: string; stderr?: string };
export type Runner = (step: Step) => Promise<StepOutcome | number>;

export const GATE_LOG_DIR = resolve(import.meta.dir, "..", ".crust", "gate");

export const FAST_STEPS: Step[] = [
	{ name: "bun test", args: ["bun", "test"] },
	{ name: "bun check", args: ["bun", "check"] },
	{ name: "crust doctor", args: ["crust", "doctor"] },
];

export const FULL_STEPS: Step[] = [
	...FAST_STEPS,
	{ name: "capture matrix", args: ["bun", "scripts/capture-surfaces/cells.ts"] },
	{ name: "geometry audit", args: ["bun", "scripts/geometry-audit.ts"] },
];

export function stepsFor(mode: string): Step[] {
	return mode === "fast" ? FAST_STEPS : FULL_STEPS;
}

export function logPathFor(step: Step, dir: string = GATE_LOG_DIR): string {
	const slug = step.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "step";
	return resolve(dir, `${slug}.log`);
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
): Promise<StepResult[]> {
	const results: StepResult[] = [];
	for (const step of steps) {
		const result = await runOne(step, runner, dir);
		results.push(result);
		if (result.code !== 0) break;
	}
	return results;
}

export async function runGate(
	mode: string,
	runner: Runner = defaultRunner,
	dir: string = GATE_LOG_DIR,
): Promise<StepResult[]> {
	const steps = stepsFor(mode);
	const results = await runSteps(steps, runner, dir);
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
