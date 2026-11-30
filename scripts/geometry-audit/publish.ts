/**
 * The one exit path. Every ending — complete, partial, aborted — writes the report
 * and prints every verdict line, so a truncated audit can never look like a clean one.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { incompleteReason, type Coverage } from "./completeness.ts";
import { renderReport, type SurfaceRun } from "./report.ts";

export type PublishArgs = {
	runs: SurfaceRun[];
	gap: Coverage;
	/** Chain failures only; a focus observation is reported, never scored. */
	failures: string[];
	focusStart: string;
	focusEnd: string;
	reportPath: string;
	commit: string;
	flags: string;
};

/** The rows plus the extra probe row; shared by the print and the file. */
function collect(args: PublishArgs): SurfaceRun[] {
	if (!args.failures.length) return args.runs;
	return [
		...args.runs,
		{
			surface: "<probe>",
			theme: "-",
			count: 0,
			harness: args.failures.length,
			violations: [],
			evidence: args.failures.join(" | "),
		},
	];
}

/** Sync on purpose: a signal handler has no time for an await. */
export function writeReport(args: PublishArgs): { total: number; harness: number; reason: string } {
	const rows = collect(args);
	const total = rows.reduce((sum, row) => sum + row.violations.length, 0);
	const harness = rows.reduce((sum, row) => sum + (row.harness ?? 0), 0);
	const reason = incompleteReason(args.gap);
	mkdirSync(dirname(args.reportPath), { recursive: true });
	writeFileSync(
		args.reportPath,
		renderReport(
			rows,
			args.commit,
			args.flags,
			reason ? { measured: args.gap.measured, expected: args.gap.expected, reason } : undefined,
		),
		"utf8",
	);
	return { total, harness, reason };
}

export function publish(args: PublishArgs): number {
	const { total, harness, reason } = writeReport(args);
	console.log(`report ${args.reportPath}: ${total} violations${reason ? " (partial)" : ""}`);
	console.log(
		`rows ${args.gap.measured}/${args.gap.expected}${reason ? ` · ${reason}` : " complete"} · harness ${harness}`,
	);
	console.log(
		`focus changed: ${args.focusStart === args.focusEnd ? "no" : `yes (${args.focusStart} -> ${args.focusEnd})`}`,
	);
	const code = total || harness || reason ? 1 : 0;
	console.log(`exit ${code}`);
	return code;
}
