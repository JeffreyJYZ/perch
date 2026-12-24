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
	// A column width is the widest value it must hold plus one space, never a
	// remembered number: an 18-char surface name would otherwise run into its theme.
	const width = (label: string, values: (string | undefined)[], floor: number): number =>
		Math.max(label.length, floor, ...values.map((value) => String(value ?? "—").length)) + 1;
	const surface = width("surface", rows.map((row) => row.surface), 18);
	const theme = width("theme", rows.map((row) => row.theme), 6);
	const accent = width("accent", rows.map((row) => row.accent), 9);
	const path = width("path", rows.map((row) => row.path), 46);
	const bytes = width("bytes", rows.map((row) => row.bytes), 8);
	const dims = width("dimensions", rows.map((row) => row.dims), 12);
	const header =
		"surface".padEnd(surface) +
		"theme".padEnd(theme) +
		"accent".padEnd(accent) +
		"path".padEnd(path) +
		"bytes".padEnd(bytes) +
		"dimensions".padEnd(dims) +
		"lum".padEnd(6) +
		"seam evidence";
	write(header);
	write("-".repeat(Math.min(header.length, 200)));
	for (const row of rows) {
		// A native panel has no accent or path; a failed boot has no frame. Every
		// column survives an absent value instead of throwing mid-table.
		const cell = (value: string | undefined, size: number) => String(value ?? "—").padEnd(size);
		write(
			cell(row.surface, surface) +
				cell(row.theme, theme) +
				cell(row.accent, accent) +
				cell(row.path, path) +
				cell(row.bytes, bytes) +
				cell(row.dims, dims) +
				cell(row.luminance === undefined ? undefined : String(row.luminance), 6) +
				cell(row.evidence, 0),
		);
	}
}
