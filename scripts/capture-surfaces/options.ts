/**
 * Argv for the capture matrix. Reuses the geometry audit's `cac` parser so both
 * tools accept the same `--only` / `--themes` / `--report` contract; nothing is
 * launched until these options are validated.
 */
import { resolve } from "node:path";
import { parseOptions as parseGeometryOptions } from "../geometry-audit/options.ts";

export const DEFAULT_REPORT = "docs/design/capture-report.md";

export type CaptureOptions = {
	surfaces: ReturnType<typeof parseGeometryOptions>["surfaces"];
	reportPath: string;
	flags: string;
	/** True when `--report` was given: no frames are copied into the repo. */
	reportOnly: boolean;
};

export function parseCaptureOptions(argv: string[]): CaptureOptions {
	const parsed = parseGeometryOptions(argv, DEFAULT_REPORT, process.cwd());
	const reportPath = resolve(parsed.reportPath);
	return {
		surfaces: parsed.surfaces,
		reportPath,
		flags: parsed.flags,
		reportOnly: reportPath !== resolve(DEFAULT_REPORT),
	};
}

/** Parse once, before a worktree, lock or frame is touched. Bad flags exit 2. */
export function optionsOrExit(argv: string[]): CaptureOptions {
	try {
		return parseCaptureOptions(argv);
	} catch (error) {
		console.error(String(error instanceof Error ? error.message : error));
		process.exit(2);
		throw error;
	}
}

export { VALID_SURFACES } from "../geometry-audit/options.ts";
