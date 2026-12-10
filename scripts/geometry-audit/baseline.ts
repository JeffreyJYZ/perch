/**
 * The previous committed run's element counts, read so a shrunken surface is
 * compared against a real measurement rather than nothing.
 *
 * The baseline is read from the audited commit, not the working file: a scratch
 * `--report` run must not become its own reference, and an aborted run may have
 * overwritten the file on disk. A missing baseline is an empty map, never a guess.
 */
import { run } from "../capture-surfaces/util.ts";
import type { SurfaceRun } from "./report.ts";
import { rowLabel } from "./verdict.ts";

const HEADING = /^## (.+) \(([^)]+)\)\s*$/;
const ELEMENTS = /^Elements (\d+)/;

/** Parse one `## surface (theme)` + `Elements N` pair per row out of a report. */
export function previousCounts(reportText: string): Map<string, number> {
	const counts = new Map<string, number>();
	let label: string | undefined;
	for (const line of reportText.split("\n")) {
		const heading = HEADING.exec(line);
		if (heading) {
			label = heading[1].startsWith("<") ? undefined : rowLabel({ surface: heading[1], theme: heading[2] });
			continue;
		}
		const elements = ELEMENTS.exec(line);
		if (label && elements) counts.set(label, Number(elements[1]));
	}
	return counts;
}

/** The counts at `ref`, or an empty map when the baseline does not exist there yet. */
export async function committedCounts(repo: string, ref: string, path: string): Promise<Map<string, number>> {
	try {
		const text = await run("git", ["-C", repo, "show", `${ref}:${path}`]);
		return previousCounts(text);
	} catch {
		return new Map();
	}
}
