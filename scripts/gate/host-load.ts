/**
 * Host-load guard for the full gate. A gate that runs on a saturated host
 * measures the host, not the tree, so it refuses before any step starts.
 *
 * The threshold is derived from the core count, never a fixed load number:
 * a 1-minute average at or above `cores * LOAD_FACTOR` means the machine is
 * oversubscribed. An injected reader makes the decision testable without
 * sleeping or spawning processes.
 */
import { cpus, loadavg } from "node:os";

export type HostLoad = { load1: number; cores: number; top: string };
export type LoadReader = () => HostLoad | Promise<HostLoad>;
export type HostGuardOptions = {
	reader: LoadReader;
	log?: (line: string) => void;
	force?: boolean;
};

/** Load per core above which the host is considered too busy for a full gate. */
export const LOAD_FACTOR = 2;

export function coreCount(): number {
	return Math.max(1, cpus().length);
}

export function loadThreshold(cores: number): number {
	return cores * LOAD_FACTOR;
}

export function loadMessage(load: HostLoad): string {
	const threshold = loadThreshold(load.cores);
	return `host load ${load.load1.toFixed(2)} >= threshold ${threshold.toFixed(2)} (${load.cores} cores * ${LOAD_FACTOR}), top process: ${load.top}; pass --force to run anyway`;
}

/** Real reader: 1-minute load, core count, and the busiest process by CPU. */
export async function systemLoad(): Promise<HostLoad> {
	const proc = Bun.spawn(["ps", "-Ao", "comm=,pcpu=", "-r"], { stdout: "pipe" });
	const text = await new Response(proc.stdout).text();
	await proc.exited;
	const top = text.split("\n").map((line) => line.trim()).find(Boolean) ?? "unknown";
	return { load1: loadavg()[0]!, cores: coreCount(), top };
}

/** True when the run must be refused; logs the one-line reason when it does. */
export async function hostIsBusy(opts: HostGuardOptions): Promise<boolean> {
	if (opts.force) return false;
	const load = await opts.reader();
	if (load.load1 < loadThreshold(load.cores)) return false;
	(opts.log ?? ((line: string) => console.log(line)))(loadMessage(load));
	return true;
}
