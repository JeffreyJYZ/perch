import { SURFACES } from "./surfaces.ts";
import { runBatch } from "./batch.ts";
import { runFailures } from "./run-check.ts";
import { printSummary } from "./report.ts";
import { reapOrphanRuntimes, systemProcessTable } from "./reap-orphans.ts";
import { installBootRestore } from "./restore-boot.ts";
import { resolve } from "node:path";
import type { Row } from "./util.ts";

const REPO = resolve(import.meta.dir, "..", "..");
const finish = installBootRestore();

const reaped = await reapOrphanRuntimes({
	lister: systemProcessTable,
	killer: (pid, signal) => {
		try {
			process.kill(pid, signal);
		} catch {}
	},
	repoRoot: REPO,
});
console.log(`reaped ${reaped} orphaned crust probe runtime(s)`);

const args = process.argv.slice(2);
const only: string[] = [];
for (let i = 0; i < args.length; i++) {
	if (args[i] === "--only") only.push(args[++i] ?? "");
	else only.push(args[i]!);
}
const targets = only.length ? SURFACES.filter((s) => only.includes(s.name)) : SURFACES;
if (!targets.length) {
	console.error(`unknown surface: ${only.join(", ") || "(none)"}`);
	process.exit(1);
}

const rows: Row[] = [];
const failures: string[] = [];
let code = 1;
try {
	const themes = [...new Set(targets.map((t) => t.theme))];
	for (const theme of themes) {
		const names = targets.filter((t) => t.theme === theme).map((t) => t.name);
		const res = await runBatch(theme, names);
		console.log(`batch ${theme}: ${res.elapsedMs}ms for ${res.surfaces} surfaces`);
		rows.push(...res.rows);
		failures.push(...res.failures);
	}

	failures.push(...(await runFailures(rows)));
	const frames = rows.filter((row) => row.hash).length;
	const verified = rows.filter((row) => row.dest && row.hash).length;
	code = failures.length ? 1 : 0;
	const summary = [
		`surfaces ${targets.length}`,
		`landed ${verified}/${frames} destinations re-read and hash-matched to their source`,
		`exit ${code} (${frames} frames)`,
	];
	printSummary(rows, failures, summary, code, frames);
} finally {
	// Success, a cell failure and an interrupted run all reach here; the signal
	// handlers in installBootRestore cover a process killed before this point.
	finish();
}
process.exit(code);