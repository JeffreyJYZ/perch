/**
 * One entry point for the repo's gates. Runs them in order, stops at the first
 * failure, and prints a single summary (name, exit code, elapsed ms) so a reader
 * sees which step failed without scrolling.
 *
 *   bun scripts/gate.ts fast   -> test, check, doctor
 *   bun scripts/gate.ts full   -> the above plus the capture matrix and audit
 *
 * The matrix and the audit are never concurrent: they run one after the other.
 */
export type Step = { name: string; args: string[] };
export type StepResult = { name: string; code: number; ms: number };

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

export type Runner = (step: Step) => Promise<number>;

async function defaultRunner(step: Step): Promise<number> {
	const proc = Bun.spawn(step.args, { stdout: "pipe", stderr: "pipe" });
	const [out, err] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
	]);
	const code = await proc.exited;
	if (code !== 0) {
		const tail = (out + "\n" + err).trim().split("\n").slice(-40).join("\n");
		if (tail) console.error(tail);
	}
	return code;
}

export async function runOne(step: Step, runner: Runner): Promise<StepResult> {
	const start = performance.now();
	const code = await runner(step);
	return { name: step.name, code, ms: Math.round(performance.now() - start) };
}

export async function runSteps(steps: Step[], runner: Runner = defaultRunner): Promise<StepResult[]> {
	const results: StepResult[] = [];
	for (const step of steps) {
		const result = await runOne(step, runner);
		results.push(result);
		if (result.code !== 0) break;
	}
	return results;
}

export async function runGate(mode: string, runner: Runner = defaultRunner): Promise<StepResult[]> {
	const results = await runSteps(stepsFor(mode), runner);
	console.log("\nGate summary:");
	for (const r of results) {
		console.log(`  ${r.name.padEnd(20)} exit=${r.code}  ${r.ms}ms  ${r.code === 0 ? "ok" : "FAIL"}`);
	}
	if (results.length < stepsFor(mode).length) {
		const skipped = stepsFor(mode).length - results.length;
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
