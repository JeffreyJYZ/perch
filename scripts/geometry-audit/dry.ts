/** Test-only seam: exercise flag parsing, lock and report routing without booting a window. */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Options } from "./options.ts";
import { renderReport, type SurfaceRun } from "./report.ts";

export function dryReport(options: Options, commit: string): number {
	const runs: SurfaceRun[] = options.surfaces.map((surface) => ({
		surface: surface.name,
		theme: surface.theme,
		count: 0,
		declared: "dry run — no boot",
		violations: [],
		evidence: "dry run — no boot",
	}));
	mkdirSync(dirname(options.reportPath), { recursive: true });
	writeFileSync(options.reportPath, renderReport(runs, commit, options.flags), "utf8");
	console.log(`report ${options.reportPath}: 0 violations (dry run)`);
	return 0;
}
