/** Small shared plumbing: command runner, process sweep and the final table. */
import { NATIVE_PANEL } from "./surfaces.ts";
import type { Metrics } from "./metrics.ts";

export type Row = {
	surface: string;
	theme: string;
	accent: string;
	path: string;
	bytes: string;
	dims: string;
	evidence: string;
	/** Absolute destination this run wrote; the post-run audit re-reads it. */
	dest?: string;
	luminance?: number;
	hash?: string;
	metrics?: Metrics;
};

/** A row that never produced a frame still lands in the table with its reason. */export function failedRow(
	surface: { name: string; theme: string; accent?: string },
	evidence: string,
): Row {
	return {
		surface: surface.name,
		theme: surface.theme,
		accent: surface.accent ?? "green",
		path: "—",
		bytes: "—",
		dims: "—",
		evidence,
	};
}

/** The one classification of a failed row, shared by every caller. */
export function rowFailure(row: Row): string {
	if (row.path !== "—") return "";
	if (row.evidence.startsWith("theme-pixel")) return row.evidence;
	if (
		row.evidence.startsWith("page error:") ||
		row.evidence.startsWith("boot timeout:") ||
		row.evidence.startsWith("budget exhausted:")
	)
		return `${row.surface} ${row.theme}: ${row.evidence}`;
	if (row.evidence.startsWith("no-seam:") || row.evidence.startsWith(NATIVE_PANEL)) return "";
	return `${row.surface}: ${row.evidence.startsWith("needs-activation") ? "needs-activation" : "no frame"}`;
}

export async function run(command: string, args: string[], cwd?: string): Promise<string> {
	const proc = Bun.spawn([command, ...args], { cwd, stdout: "pipe", stderr: "pipe" });
	const [out, err, code] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	]);
	if (code !== 0) throw new Error(`${command} ${args.join(" ")}: ${err.trim() || out.trim()}`);
	return out.trim();
}

/** The same table to stdout or into a report; report mode writes no frames to the repo. */
export function printTable(rows: Row[], write: (line: string) => void = console.log): void {
	const header =
		"surface".padEnd(18) +
		"theme".padEnd(7) +
		"accent".padEnd(9) +
		"path".padEnd(46) +
		"bytes".padEnd(8) +
		"dimensions".padEnd(12) +
		"lum".padEnd(6) +
		"seam evidence";
	write(header);
	write("-".repeat(Math.min(header.length, 180)));
	for (const row of rows) {
		// A native panel has no accent or path; a failed boot has no frame. Every
		// column survives an absent value instead of throwing mid-table.
		const cell = (value: string | undefined, width: number) =>
			String(value ?? "—").padEnd(width);
		write(
			cell(row.surface, 18) +
				cell(row.theme, 7) +
				cell(row.accent, 9) +
				cell(row.path, 46) +
				cell(row.bytes, 8) +
				cell(row.dims, 12) +
				cell(row.luminance === undefined ? undefined : String(row.luminance), 6) +
				cell(row.evidence, 0),
		);
	}
}
