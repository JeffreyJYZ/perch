/**
 * Process accounting for every offscreen launch. A dev run's backend is a child whose
 * argv carries `crust/src/runtime`; counting that signature is the only honest measure
 * of "did this probe leave an app behind". Counts happen before the first launch and
 * after the last one; every kill targets a PID we recorded, never a name pattern —
 * a pattern kill once reached a live sibling lane.
 */
export type RuntimeProc = {
	pid: number;
	ppid: number;
	age: string;
	command: string;
};

/** A stand-in for `ps` output, so the gate can be tested without launching an app. */
export type ProcessSource = () => Promise<string>;

export async function systemProcesses(): Promise<string> {
	const proc = Bun.spawn(["ps", "-Ao", "pid=,ppid=,etime=,command="], { stdout: "pipe" });
	const text = await new Response(proc.stdout).text();
	await proc.exited;
	return text;
}

/** Parse a `ps -Ao pid=,ppid=,etime=,command=` listing into runtime rows. */
export function parseRuntime(listing: string, self = process.pid): RuntimeProc[] {
	const rows: RuntimeProc[] = [];
	for (const line of listing.split("\n")) {
		const match = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.+)$/.exec(line);
		if (!match) continue;
		const [, pidText, ppidText, age, command] = match as unknown as [
			string,
			string,
			string,
			string,
			string,
		];
		const pid = Number(pidText);
		if (pid === self || !command.includes("crust/src/runtime")) continue;
		rows.push({ pid, ppid: Number(ppidText), age, command });
	}
	return rows;
}

/** Live runtime processes, excluding this probe itself. */
export async function runtimeProcesses(source: ProcessSource = systemProcesses): Promise<RuntimeProc[]> {
	return parseRuntime(await source());
}

/** PIDs alive before the first launch; a sibling's processes are baseline, never ours to kill. */
export type Baseline = ReadonlySet<number>;

export async function captureBaseline(source?: ProcessSource): Promise<Baseline> {
	return new Set((await runtimeProcesses(source)).map((entry) => entry.pid));
}

/** Rows that appeared during the run. A vanished baseline row is not a leak. */
export function survivors(baseline: Baseline, after: RuntimeProc[]): RuntimeProc[] {
	return after.filter((entry) => !baseline.has(entry.pid));
}

/** One line per surviving PID, with the age and parent the operator needs to find it. */
export function formatSurvivors(rows: RuntimeProc[]): string {
	return rows
		.map(
			(entry) =>
				`pid ${entry.pid} age ${entry.age} parent ${entry.ppid} ${entry.command.trim()}`,
		)
		.join("\n");
}

/**
 * Owns the cleanup contract. Only recorded PIDs (and a recorded group leader) are
 * ever signalled. Signal handlers and an uncaught-error handler run the same cleanup
 * as the success path, so a timeout, Ctrl-C or a throw can never strand a runtime.
 */
export type Kill = (pid: number, signal: NodeJS.Signals) => void;

export class RuntimeGuard {
	private readonly baselinePids: Set<number> = new Set();
	private readonly recorded: Set<number> = new Set();
	private readonly groups: Set<number> = new Set();
	private installed = false;
	private exiting = false;

	constructor(
		private readonly label: string,
		private readonly kill: Kill = (pid, signal) => void process.kill(pid, signal),
		private readonly graceMs = 700,
	) {}

	async baseline(source?: ProcessSource): Promise<number> {
		this.baselinePids.clear();
		for (const pid of await captureBaseline(source)) this.baselinePids.add(pid);
		return this.baselinePids.size;
	}

	/** Record a launcher PID. Plain PIDs are signalled, never their group. */
	track(pid: number | undefined): void {
		if (Number.isInteger(pid) && pid! > 0) this.recorded.add(pid!);
	}

	/** Record a detached child that leads its own process group. */
	trackGroup(pid: number | undefined): void {
		if (Number.isInteger(pid) && pid! > 0) {
			this.recorded.add(pid!);
			this.groups.add(pid!);
		}
	}

	/**
	 * Release the capture lock from the same handlers that kill recorded PIDs.
	 * Importing crust (the probe config, before install runs) registers its own
	 * SIGINT/SIGTERM handlers that `process.exit(0)` at once; listeners run in
	 * registration order, so that handler wins and this cleanup never runs —
	 * measured: a real TERM left the launcher, the worktree and the lock behind
	 * and exited 0. The harness owns both signals, so drop every earlier one.
	 */
	install(onExit?: () => void | Promise<void>): void {
		if (this.installed) return;
		this.installed = true;
		const dropped =
			process.listenerCount("SIGINT") + process.listenerCount("SIGTERM");
		process.removeAllListeners("SIGINT");
		process.removeAllListeners("SIGTERM");
		if (dropped > 0)
			console.error(
				`signal handlers: removed ${dropped} pre-existing SIGINT/SIGTERM listener(s); the harness owns cleanup`,
			);
		const stop = (code: number) =>
			void this.cleanup()
				.then(() => onExit?.())
				.then(() => process.exit(code));
		process.once("SIGINT", () => stop(130));
		process.once("SIGTERM", () => stop(143));
		process.on("uncaughtException", (error) => {
			console.error(error);
			stop(1);
		});
		process.on("unhandledRejection", (error) => {
			console.error(error);
			stop(1);
		});
	}

	/** Signal only PIDs this run recorded; escalate the group after a grace period. */
	async cleanup(): Promise<void> {
		if (this.exiting) return;
		this.exiting = true;
		for (const pid of this.recorded) {
			try {
				this.kill(pid, "SIGTERM");
			} catch {}
		}
		for (const pid of this.groups) {
			try {
				this.kill(-pid, "SIGTERM");
			} catch {}
		}
		await Bun.sleep(this.graceMs);
		for (const pid of this.recorded) {
			try {
				this.kill(pid, "SIGKILL");
			} catch {}
		}
		for (const pid of this.groups) {
			try {
				this.kill(-pid, "SIGKILL");
			} catch {}
		}
	}

	/** After-count gate. Returns one failure line, or empty when no runtime survived. */
	async assertClean(source?: ProcessSource): Promise<{ after: number; failure: string }> {
		const after = await runtimeProcesses(source);
		// Attribute by parent: a sibling's runtime has neither our PID nor our parent,
		// so it can never fail this run. Our own child is recorded directly.
		const leaked = survivors(this.baselinePids, after).filter(
			(entry) => this.recorded.has(entry.pid) || this.recorded.has(entry.ppid),
		);
		if (!leaked.length) return { after: after.length, failure: "" };
		return {
			after: after.length,
			failure: `${this.label}: baseline ${this.baselinePids.size} after ${after.length} | ${formatSurvivors(leaked)}`,
		};
	}
}
