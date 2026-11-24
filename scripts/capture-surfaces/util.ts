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
		console.log(
			row.surface.padEnd(18) +
				row.theme.padEnd(7) +
				row.accent.padEnd(9) +
				row.path.padEnd(46) +
				row.bytes.padEnd(8) +
				row.dims.padEnd(12) +
				String(row.luminance ?? "—").padEnd(6) +
				row.evidence,
		);
	}
}
