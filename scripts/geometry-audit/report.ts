/** Compact markdown: one table per surface, representative rows, and full counts. */
import type { Violation } from "./dump.ts";

export type SurfaceRun = {
	surface: string;
	theme: string;
	count: number;
	dumpCount?: number;
	ignoredA11y?: number;
	violations: Violation[];
	evidence: string;
};

/** Two example rows per surface keep the whole report under the 200-line cap. */
const LIMIT = 2;
const cell = (value: string): string => value.replace(/\|/g, "\\|").replace(/\n/g, " ");

function breakdown(violations: Violation[]): string {
	const counts = new Map<string, number>();
	for (const violation of violations) counts.set(violation.rule, (counts.get(violation.rule) ?? 0) + 1);
	return [...counts.entries()]
		.map(([rule, count]) => `${rule} ${count}`)
		.join(", ");
}

function row(violation: Violation): string {
	const surface = `${violation.surface} (${violation.theme})`;
	return `| ${cell(surface)} | ${cell(violation.element)} | ${cell(violation.rule)} | ${cell(violation.measured)} | ${cell(violation.expected)} |`;
}

export function renderReport(runs: SurfaceRun[], commit: string): string {
	const total = runs.reduce((sum, run) => sum + run.violations.length, 0);
	const ignored = runs.reduce((sum, run) => sum + (run.ignoredA11y ?? 0), 0);
	const lines = [
		"# Geometry baseline",
		"",
		`Commit \`${commit}\` · \`PERCH_GEOMETRY=1\` seam · \`scripts/geometry-audit.ts\` · ${runs.length} surfaces · **${total} violations** · ignored:a11y-hidden **${ignored}**. Lower is better.`,
		"",
		"Method: offscreen boot via `crust.probe.config.ts` (`activation: \"none\"`, `window.capture`, unchanged focus, process baseline gate scoped to this run's paths); page walks its own DOM and logs one JSON line per element, then `geometry dump <n>`.",
		"Exclusion `ignored:a11y-hidden`: a <=1px box in both axes, a `clip`/`clip-path` mask, or `sr-only`/`visually-hidden` is the standard a11y hiding idiom. It renders no visual geometry, so its offscreen box and -1px margin cannot break grid, spacing, hit-target, overflow, clipping, contrast or type rules. Counted separately, never as a violation or a measured element.",
		"Proxies: grid-edge against a 4px viewport column; prose is an element owning 40+ characters; contrast composites text colour over nearest opaque ancestor. Counts are complete; tables show up to two examples per surface.",
		"",
	];
	for (const run of runs) {
		lines.push(`## ${run.surface} (${run.theme})`, "");
		const detail = run.violations.length ? ` · ${breakdown(run.violations)}` : "";
		lines.push(`Elements ${run.count}${run.dumpCount === undefined ? " / no count line" : ` / reported ${run.dumpCount}`} · ignored:a11y-hidden ${run.ignoredA11y ?? 0} · violations **${run.violations.length}**${detail}. ${run.evidence}`, "");
		if (!run.violations.length) {
			lines.push("No violations.", "");
			continue;
		}
		lines.push("| surface | element | rule | measured | expected |", "| --- | --- | --- | --- | --- |");
		for (const violation of run.violations.slice(0, LIMIT)) lines.push(row(violation));
		lines.push("");
	}
	return `${lines.join("\n")}\n`;
}
