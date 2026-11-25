/** Small shared plumbing: command runner, process sweep and the final table. */
import type { Metrics } from "./metrics.ts";

export type Row = {
	surface: string;
	theme: string;
	accent: string;
	path: string;
	bytes: string;
	dims: string;
	evidence: string;
	luminance?: number;
	hash?: string;
	metrics?: Metrics;
};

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

export function printTable(rows: Row[]): void {
	const header =
		"surface".padEnd(18) +
		"theme".padEnd(7) +
		"accent".padEnd(9) +
		"path".padEnd(46) +
		"bytes".padEnd(8) +
		"dimensions".padEnd(12) +
		"lum".padEnd(6) +
		"seam evidence";
	console.log(header);
	console.log("-".repeat(Math.min(header.length, 180)));
	for (const row of rows) {
		// A native panel has no accent or path; a failed boot has no frame. Every
		// column survives an absent value instead of throwing mid-table.
		const cell = (value: string | undefined, width: number) =>
			String(value ?? "—").padEnd(width);
		console.log(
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
