import { SURFACES } from "./surfaces.ts";
import { runBatch } from "./batch.ts";
import { printSummary } from "./report.ts";
import type { Row } from "./util.ts";

const args = process.argv.slice(2);
const only: string[] = [];
let batch = false;
for (let i = 0; i < args.length; i++) {
	if (args[i] === "--only") only.push(args[++i] ?? "");
	else if (args[i] === "--batch") batch = true;
	else only.push(args[i]!);
}
const targets = only.length ? SURFACES.filter((s) => only.includes(s.name)) : SURFACES;
if (!targets.length) {
	console.error(`unknown surface: ${only.join(", ") || "(none)"}`);
	process.exit(1);
}

const rows: Row[] = [];
const failures: string[] = [];
const themes = [...new Set(targets.map((t) => t.theme))];
for (const theme of themes) {
	const names = targets.filter((t) => t.theme === theme).map((t) => t.name);
	const res = await runBatch(theme, batch ? names : names);
	console.log(`batch ${theme}: ${res.elapsedMs}ms for ${res.surfaces} surfaces`);
	rows.push(...res.rows);
	failures.push(...res.failures);
}

failures.push(...runFailures(rows));
const frames = rows.filter((row) => row.hash).length;
const verified = rows.filter((row) => row.dest && row.hash).length;
const code = failures.length ? 1 : 0;
const summary = [
	`surfaces ${targets.length}`,
	`landed ${verified}/${frames} destinations re-read and hash-matched to their source`,
	`exit ${code} (${frames} frames)`,
];
printSummary(rows, failures, summary, code, frames);
process.exit(code);