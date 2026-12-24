import { resolve } from "node:path";

export type ProcInfo = { pid: number; ppid: number; argv: string[] };

export type ProcessLister = () => ProcInfo[] | Promise<ProcInfo[]>;

export type Killer = (pid: number, signal: "SIGTERM" | "SIGKILL") => void | Promise<void>;

export type ReaperOptions = {
	lister: ProcessLister;
	killer: Killer;
	repoRoot: string;
	configName?: string;
	graceMs?: number;
	sleep?: (ms: number) => Promise<void>;
};

const CONFIG_NAME = "crust.probe.config.ts";

/** A runtime row belongs to this repo's probe config. */
function isProbeRuntime(proc: ProcInfo, configPath: string): boolean {
	const argv = proc.argv;
	const hasRuntime = argv.some((arg) => /crust[/\\]src[/\\]runtime\.ts\b/.test(arg));
	if (!hasRuntime) return false;
	const configArg = configArgOf(argv);
	if (!configArg) return false;
	return resolvePath(configArg, proc, configPath) === configPath;
}

function configArgOf(argv: string[]): string | undefined {
	const idx = argv.indexOf("--config");
	if (idx >= 0 && idx + 1 < argv.length) return argv[idx + 1];
	return argv.find((arg) => arg.endsWith(CONFIG_NAME));
}

function resolvePath(arg: string, _proc: ProcInfo, configPath: string): string {
	if (arg.startsWith("/")) return arg;
	// Relative config names resolve against this repo root.
	return resolve(configPath, "..", arg);
}

/** A runtime is an orphan when its parent is no longer alive (reparented or gone). */
function isOrphan(proc: ProcInfo, pids: Set<number>): boolean {
	if (proc.ppid <= 1) return true;
	return !pids.has(proc.ppid);
}

export async function reapOrphanRuntimes(options: ReaperOptions): Promise<number> {
	const configName = options.configName ?? CONFIG_NAME;
	const configPath = resolve(options.repoRoot, configName);
	const graceMs = options.graceMs ?? 50;
	const sleep = options.sleep ?? ((ms: number) => Bun.sleep(ms));

	const snapshot = await options.lister();
	const pids = new Set(snapshot.map((p) => p.pid));
	const candidates = snapshot.filter(
		(proc) => isProbeRuntime(proc, configPath) && isOrphan(proc, pids),
	);

	let reaped = 0;
	for (const proc of candidates) {
		try {
			await options.killer(proc.pid, "SIGTERM");
		} catch {}
		await sleep(graceMs);
		const after = await options.lister();
		const stillAlive = after.some((p) => p.pid === proc.pid);
		if (stillAlive) {
			try {
				await options.killer(proc.pid, "SIGKILL");
			} catch {}
		}
		reaped += 1;
	}
	return reaped;
}

/** `ps`-backed lister for the real run. */
export async function systemProcessTable(): Promise<ProcInfo[]> {
	const proc = Bun.spawn(["ps", "-Ao", "pid=,ppid=,args="], { stdout: "pipe" });
	const text = await new Response(proc.stdout).text();
	await proc.exited;
	const rows: ProcInfo[] = [];
	for (const line of text.split("\n")) {
		const match = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line);
		if (!match) continue;
		const pid = Number(match[1]);
		const ppid = Number(match[2]);
		const argv = (match[3] ?? "").trim().split(/\s+/).filter(Boolean);
		if (!Number.isInteger(pid) || pid <= 0) continue;
		rows.push({ pid, ppid, argv });
	}
	return rows;
}