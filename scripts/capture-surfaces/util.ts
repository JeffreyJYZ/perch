/** Small shared plumbing: command runner, process sweep and the final table. */
import type { Metrics } from "./metrics.ts";

export type Row = {
	surface: string;
	path: string;
	bytes: string;
	dims: string;
	evidence: string;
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

export async function leftoversFor(text: string): Promise<string[]> {
	const proc = Bun.spawn(["ps", "-Ao", "pid=,command="], { stdout: "pipe" });
	const listing = await new Response(proc.stdout).text();
	await proc.exited;
	return listing
		.split("\n")
		.filter((line) => line.includes(text))
		.map((line) => line.trim().split(/\s+/)[0]);
}

export function printTable(rows: Row[]): void {
	const header =
		"surface".padEnd(18) +
		"path".padEnd(46) +
		"bytes".padEnd(8) +
		"dimensions".padEnd(12) +
		"seam evidence";
	console.log(header);
	console.log("-".repeat(Math.min(header.length, 180)));
	for (const row of rows) {
		console.log(
			row.surface.padEnd(18) +
				row.path.padEnd(46) +
				row.bytes.padEnd(8) +
				row.dims.padEnd(12) +
				row.evidence,
		);
	}
}
