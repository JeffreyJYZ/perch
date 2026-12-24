/** Count the full offscreen launch chain, never just the app runtime. */
export type ChainProc = { pid: number; ppid: number; pgid: number; age: string; command: string };
export type ChainMarkers = { cache: string; worktree: string };

export const ALLOWED_PATHS = [
	"perch-crust-stable.app/Contents/MacOS",
	"/dist/perch-crust.app/Contents/MacOS",
];

export async function chainListing(): Promise<string> {
	const proc = Bun.spawn(["ps", "-Ao", "pid=,ppid=,pgid=,etime=,command="], { stdout: "pipe" });
	const text = await new Response(proc.stdout).text();
	await proc.exited;
	return text;
}

/** Launcher cache path is the reliable marker; worktree bounds the other three links. */
export function parseChain(listing: string, markers: ChainMarkers, self = process.pid): ChainProc[] {
	const rows: ChainProc[] = [];
	for (const line of listing.split("\n")) {
		const match = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.+)$/.exec(line);
		if (!match) continue;
		const [, pidText, ppidText, pgidText, age, command] = match as unknown as string[];
		const pid = Number(pidText);
		if (pid === self || ALLOWED_PATHS.some((path) => command.includes(path))) continue;
		const launcher = command.includes(`${markers.cache}/launcher.ts`);
		const child = (command.includes(markers.worktree) || command.includes(markers.cache)) &&
			/(?:\.bin\/crust|crust\/src\/runtime(?:-crash-guard)?\.ts)/.test(command);
		if (launcher || child)
			rows.push({ pid, ppid: Number(ppidText), pgid: Number(pgidText), age, command });
	}
	return rows;
}

export async function chainProcesses(markers: ChainMarkers): Promise<ChainProc[]> {
	return parseChain(await chainListing(), markers);
}

export function chainCounts(rows: ChainProc[]): { launchers: number; runtimes: number; other: number } {
	return {
		launchers: rows.filter((row) => row.command.includes("launcher.ts")).length,
		runtimes: rows.filter((row) => /crust\/src\/runtime/.test(row.command)).length,
		other: rows.filter((row) => !row.command.includes("launcher.ts") && !/crust\/src\/runtime/.test(row.command)).length,
	};
}

/** Survivor detail a person can act on: pid, age, parent and the argv that matched. */
export function formatChain(rows: ChainProc[]): string {
	return rows
		.map((row) => `pid ${row.pid} age ${row.age} parent ${row.ppid} group ${row.pgid} ${row.command.trim()}`)
		.join(" | ");
}
