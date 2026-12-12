/**
 * Observation-only frontmost handling. This harness launches with
 * `testing.activation: "none"` and captures with `window.capture`, so it never
 * activates or moves a window and cannot cause a frontmost change. The restorer
 * therefore only samples and adopts; it never activates.
 */
import { writeSync } from "node:fs";

const FRONTMOST_SCRIPT =
	'tell application "System Events" to get name of first process whose frontmost is true';
const TIMEOUT_MS = 3_000;

async function run(cmd: string[]): Promise<{ code: number; stdout: string }> {
	try {
		const child = Bun.spawn(cmd, { stdout: "pipe", stderr: "ignore", stdin: "ignore" });
		const timer = setTimeout(() => child.kill(), TIMEOUT_MS);
		const stdout = await new Response(child.stdout).text();
		const code = await child.exited;
		clearTimeout(timer);
		return { code, stdout: stdout.trim() };
	} catch {
		return { code: 1, stdout: "" };
	}
}

export type Frontmost = { name: string; bundleId: string };
export type FocusIo = {
	frontmost: () => Promise<Frontmost | null>;
	note: (line: string) => void;
};

/** Read the owner's app; bundle id is evidence only. */
export async function recordFrontmost(): Promise<Frontmost | null> {
	if (process.platform !== "darwin") return null;
	const name = await run(["osascript", "-e", FRONTMOST_SCRIPT]);
	if (name.code !== 0 || !name.stdout) return null;
	let bundle = await run(["lsappinfo", "info", "-only", "bundleid", name.stdout]);
	let bundleId = /bundleID="([^"]+)"/.exec(bundle.stdout)?.[1] ?? "";
	if (!bundleId) {
		const titled = `${name.stdout[0]?.toUpperCase() ?? ""}${name.stdout.slice(1)}`;
		bundle = await run(["lsappinfo", "info", "-only", "bundleid", titled]);
		bundleId = /bundleID="([^"]+)"/.exec(bundle.stdout)?.[1] ?? "";
	}
	return { name: name.stdout, bundleId };
}

export const systemFocus: FocusIo = {
	frontmost: recordFrontmost,
	note: (line) => void writeSync(2, `${new Date().toISOString()} ${line}\n`),
};

export type Restorer = {
	readonly owner: Frontmost | null;
	readonly restores: number;
	/** This harness never activates, so this is always 0. */
	readonly activations: 0;
	readonly switches: number;
	readonly lastSwitchedTo: string | undefined;
	restore: () => Promise<boolean>;
};

export function createRestorer(
	owner: Frontmost | null,
	io: FocusIo = systemFocus,
	seen: Frontmost | null = owner,
): Restorer {
	let current = owner;
	let lastSeen = seen;
	let restores = 0;
	let switches = 0;
	let lastSwitchedTo: string | undefined;
	return {
		get owner() {
			return current;
		},
		get restores() {
			return restores;
		},
		get activations() {
			return 0;
		},
		get switches() {
			return switches;
		},
		get lastSwitchedTo() {
			return lastSwitchedTo;
		},
		async restore(): Promise<boolean> {
			if (!current || process.platform !== "darwin") return false;
			restores += 1;
			const now = await io.frontmost();
			if (!now) return false;
			if (now.name === current.name) {
				lastSeen = now;
				return false;
			}
			current = now;
			lastSeen = now;
			switches += 1;
			lastSwitchedTo = now.name;
			io.note(`frontmost now ${now.name}, this run activated nothing`);
			return false;
		},
	};
}