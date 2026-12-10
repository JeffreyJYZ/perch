/**
 * The row verdict vocabulary. Three outcomes, never conflated:
 * a clean row, a rule violation (the UI broke), and an unmeasured row
 * (the harness could not see the UI). A shrunken row is a warning, not a pass.
 *
 * Zero elements is the dangerous one: it looks exactly like a pass in every
 * count this audit prints, so it is named and failed here rather than counted.
 */
import type { SurfaceRun } from "./report.ts";

/** Below this share of the previous committed count a row is suspicious. */
export const SHRINK_SHARE = 0.1;

/** Stable row identity, matching `surfaceLabel` without importing the entry. */
export const rowLabel = (run: Pick<SurfaceRun, "surface" | "theme">): string =>
	`${run.surface.replace(/\s+/g, "-")}-${run.theme}`;

/** Zero elements means nothing was measured. Name the signals the harness kept. */
export function unmeasuredReason(run: SurfaceRun): string {
	if (run.surface === "<probe>" || run.count > 0 || run.declared) return "";
	const signals = run.signals?.length ? run.signals : ["no dump"];
	return `unmeasured: ${rowLabel(run)} measured 0 elements · harness refused, not a UI failure: ${signals.join(", ")}`;
}

/**
 * Under 10% of the previous committed count is a broken page or a partial dump.
 * It is reported with both counts and never failed: a real UI change can shrink a surface.
 */
export function shrinkWarning(run: SurfaceRun, previous: number | undefined): string {
	if (run.count <= 0 || previous === undefined || previous <= 0) return "";
	if (run.count >= previous * SHRINK_SHARE) return "";
	const share = Math.round((run.count / previous) * 100);
	return `shrink: ${rowLabel(run)} measured ${run.count} elements, ${share}% of previous ${previous} · broken page or partial dump (warning)`;
}

export type Tally = { violations: number; unmeasured: number; warnings: number; harness: number };

/** The summary counts, in the order the report prints them. */
export function tally(runs: SurfaceRun[], previous: Map<string, number>): Tally {
	let violations = 0;
	let unmeasured = 0;
	let warnings = 0;
	let harness = 0;
	for (const run of runs) {
		harness += run.harness ?? 0;
		if (run.surface === "<probe>") continue;
		violations += run.violations.length;
		if (run.count <= 0) {
			if (!run.declared) unmeasured += 1;
		} else if (shrinkWarning(run, previous.get(rowLabel(run)))) warnings += 1;
	}
	return { violations, unmeasured, warnings, harness };
}
