/**
 * The one exit path. Every ending — complete, partial, aborted — writes the report
 * and prints every verdict line, so a truncated audit can never look like a clean one.
 *
 * An unmeasured row fails the run by name. It is counted apart from a violation
 * so a reader can tell "the UI broke" from "the harness could not see the UI".
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { incompleteReason, type Coverage } from "./completeness.ts";
import { renderReport, type SurfaceRun } from "./report.ts";
import { rowLabel, shrinkWarning, tally, unmeasuredReason } from "./verdict.ts";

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
	/** Element counts from the previous committed run, for the shrink warning. */
	previous?: Map<string, number>;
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
export function writeReport(args: PublishArgs): {
	total: number;
	unmeasured: number;
	warnings: number;
	harness: number;
	reason: string;
} {
	const rows = collect(args);
	const previous = args.previous ?? new Map<string, number>();
	const counts = tally(rows, previous);
	const reason = incompleteReason(args.gap);
	mkdirSync(dirname(args.reportPath), { recursive: true });
	writeFileSync(
		args.reportPath,
		renderReport(
			rows,
			args.commit,
			args.flags,
			reason ? { measured: args.gap.measured, expected: args.gap.expected, reason } : undefined,
			previous,
		),
		"utf8",
	);
	return { total: counts.violations, unmeasured: counts.unmeasured, warnings: counts.warnings, harness: counts.harness, reason };
}

export function publish(args: PublishArgs): number {
	const { total, unmeasured, warnings, harness, reason } = writeReport(args);
	const previous = args.previous ?? new Map<string, number>();
	console.log(`report ${args.reportPath}: ${total} violations${reason ? " (partial)" : ""}`);
	for (const run of args.runs) {
		const refused = unmeasuredReason(run);
		if (refused) console.log(refused);
		else {
			const shrink = shrinkWarning(run, previous.get(rowLabel(run)));
			if (shrink) console.log(shrink);
		}
	}
	console.log(
		`rows ${args.gap.measured}/${args.gap.expected}${reason ? ` · ${reason}` : " complete"} · violations ${total} · unmeasured ${unmeasured} · warnings ${warnings} · harness ${harness}`,
	);
	console.log(
		`focus changed: ${args.focusStart === args.focusEnd ? "no" : `yes (${args.focusStart} -> ${args.focusEnd})`}`,
	);
	const code = total || unmeasured || harness || reason ? 1 : 0;
	console.log(`exit ${code}`);
	return code;
}
