/**
 * Hand the human's own window back after each capture, never fight a human switch. Three observed
 * states: owner still front (no-op), last-seen app still front (we caused it, restore owner), or a
 * different app front (the human chose it, adopt and do not activate anything). The OS calls are
 * probe-run's: timeboxed osascript read and `open -a` on the recorded app.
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
	readonly owner: Frontmost | null;
	/** Restore calls: one per surface. Adoptions and no-ops are not activations. */
	readonly restores: number;
	/** `open -a` calls this run actually made. */
	readonly activations: number;
	/** Human switches adopted this run; the last adopted app names the new owner. */
	readonly switches: number;
	readonly lastSwitchedTo: string | undefined;
	restore: () => Promise<boolean>;
};

export function createRestorer(
	owner: Frontmost | null,
	io: FocusIo = systemFocus,
	/** Injectable for tests; the app starts having seen only its owner. */
	seen: Frontmost | null = owner,
): Restorer {
	let current = owner;
	let lastSeen = seen;
	let activations = 0;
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
			return activations;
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
			if (!now) return false; // an unreadable frontmost is never a reason to call `open -a`
			if (now.name === current.name) {
				lastSeen = now;
				return false;
			}
			if (lastSeen && now.name === lastSeen.name) {
				const ok = await io.focus(current.name);
				if (ok) {
					activations += 1;
					// Keep what we observed: the next surface may show the same probe app again.
					lastSeen = now;
					io.note(`restored frontmost ${current.name}`);
				}
				return ok;
			}
			// Different from both: frontmost changed without this run activating anything,
			// so do not attribute the change to the human. Adopt it as the new owner so
			// nothing fights it, but log the observation and the evidence only.
			if (activations === 0) {
				current = now;
				lastSeen = now;
				switches += 1;
				lastSwitchedTo = now.name;
				io.note(`frontmost now ${now.name}, this run sent 0 activations`);
				return false;
			}
			// Different from both after a restore of ours: the human moved. Their choice
			// becomes the new owner.
			current = now;
			lastSeen = now;
			switches += 1;
			lastSwitchedTo = now.name;
			io.note(`owner switched to ${now.name}; not restoring`);
			return false;
		},
	};
}
