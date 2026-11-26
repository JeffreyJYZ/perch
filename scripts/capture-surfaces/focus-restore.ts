/**
 * Hand the human's own window back after each capture. Same two OS calls probe-run uses: a
 * timeboxed osascript read and `open -a` on the recorded app. The probe window is never activated —
 * restoration only targets the app that was frontmost before the run. A restore is skipped when
 * that app is already frontmost, so a run cannot manufacture an activation of its own.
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
	focus: (name: string) => Promise<boolean>;
	note: (line: string) => void;
};

/** Read the owner's app; bundle id is evidence, the name is what `open -a` needs. */
export async function recordFrontmost(): Promise<Frontmost | null> {
	if (process.platform !== "darwin") return null;
	const name = await run(["osascript", "-e", FRONTMOST_SCRIPT]);
	if (name.code !== 0 || !name.stdout) return null;
	let bundle = await run(["lsappinfo", "info", "-only", "bundleid", name.stdout]);
	let bundleId = /bundleID="([^"]+)"/.exec(bundle.stdout)?.[1] ?? "";
	if (!bundleId) {
		// lsappinfo is case-sensitive while osascript can report a lowercase process name.
		const titled = `${name.stdout[0]?.toUpperCase() ?? ""}${name.stdout.slice(1)}`;
		bundle = await run(["lsappinfo", "info", "-only", "bundleid", titled]);
		bundleId = /bundleID="([^"]+)"/.exec(bundle.stdout)?.[1] ?? "";
	}
	return { name: name.stdout, bundleId };
}

export const systemFocus: FocusIo = {
	frontmost: recordFrontmost,
	focus: async (name) => (await run(["open", "-a", name])).code === 0,
	note: (line) => void writeSync(2, `${new Date().toISOString()} ${line}\n`),
};

export type Restorer = {
	owner: Frontmost | null;
	/** Restore calls: one per surface in default mode, one per theme in opt-in mode. */
	readonly restores: number;
	/** Activations this run actually caused; an already-frontmost owner is not one. */
	readonly activations: number;
	restore: () => Promise<boolean>;
};

export function createRestorer(owner: Frontmost | null, io: FocusIo = systemFocus): Restorer {
	let activations = 0;
	let restores = 0;
	return {
		owner,
		get restores() {
			return restores;
		},
		get activations() {
			return activations;
		},
		async restore(): Promise<boolean> {
			if (!owner || process.platform !== "darwin") return false;
			restores += 1;
			io.note(`restored frontmost ${owner.name}`);
			const now = await io.frontmost();
			if (now?.name === owner.name) return false;
			const ok = await io.focus(owner.name);
			if (ok) activations += 1;
			return ok;
		},
	};
}
