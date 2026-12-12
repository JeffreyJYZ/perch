/**
 * One bounded crust launch. The launcher owns the process group; this module owns
 * the wait/kill discipline and an observable no-focus-change check. Every capture
 * is crust's `window.capture` — no display grab, no focus call, no activation.
 */
import { openSync } from "node:fs";
import { frontmost } from "./activation.ts";
import {
	BOOT_TIMEOUT_MS,
	waitForBoot,
	type DispatchRequirement,
} from "./boot-wait.ts";
import { psGroups, readPid, waitForFrame } from "./launcher.ts";
import { spaceProblem } from "./space.ts";

// Kept for the older imports; the implementations live in launcher.ts.
export { LAUNCHER, png, waitForLog, waitForPng } from "./launcher.ts";

/** Kept free so an attempt can always tear its launcher down inside its budget. */
const CLOSE_RESERVE_MS = 14_000;

export type Boot = {
	log: string;
	frame: string;
	/** The first page error or the named boot timeout; empty on a clean boot. */
	error: string;
	logText: string;
	focusChanged: boolean;
	focusBefore: string;
	focusDuring: string;
	focusAfter: string;
	close: () => Promise<string[]>;
};

export async function bootSurface(options: {
	launcher: string;
	log: string;
	pidFile: string;
	childFile: string;
	home: string;
	worktree: string;
	frame: string;
	env: Record<string, string>;
	captureMs: number;
	bootTimeoutMs?: number;
	/** Hard deadline for this attempt; both waits are shortened to respect it. */
	deadline?: number;
	/** Every backend dispatch that must land before the frame is trusted. */
	required?: DispatchRequirement[];
	/** Runs after boot is proven, before the frame wait and the close. Native captures use it. */
	whileUp?: (logText: string) => Promise<string>;
	/** Skip the webview PNG wait: a native surface photographs the whole window instead. */
	native?: boolean;
	track?: (pid: number) => void;
	trackGroup?: (pid: number) => void;
}): Promise<Boot> {
	const { launcher, log, pidFile, childFile, home, worktree, frame } = options;
	const remaining = options.deadline === undefined ? Infinity : options.deadline - Date.now();
	const focusBefore = await frontmost();
	if (remaining < CLOSE_RESERVE_MS) {
		return {
			log,
			frame,
			error: `budget exhausted: ${Math.max(0, Math.round(remaining))}ms left before launch`,
			logText: "",
			focusChanged: false,
			focusBefore,
			focusDuring: focusBefore,
			focusAfter: focusBefore,
			close: async () => [],
		};
	}
	const fd = openSync(log, "w");
	const proc = Bun.spawn(["bun", launcher, pidFile, childFile, home, worktree], {
		stdout: fd,
		stderr: fd,
		stdin: "ignore",
		env: {
			...process.env,
			...options.env,
			PERCH_CAPTURE: frame,
			PERCH_CAPTURE_MS: String(options.captureMs),
		},
	});
	options.track?.(proc.pid);
	try {
		options.trackGroup?.(await readPid(childFile));
	} catch {
		// The launcher may not have written the child PID yet; `close` re-reads it.
	}
	// One bounded wait: every required dispatch is the boot proof, a page error is
	// the reason, and neither one means the frame poll never starts.
	const bootMs = Math.min(options.bootTimeoutMs ?? BOOT_TIMEOUT_MS, remaining - CLOSE_RESERVE_MS);
	const boot = await waitForBoot(log, bootMs, 100, options.required ?? []);
	const focusDuring = await frontmost();
	// A native surface's own trigger runs here, while the window is up and before it is closed.
	let nativeError = "";
	if (options.whileUp && boot.state) {
		try {
			nativeError = await options.whileUp(await Bun.file(log).text());
		} catch (error) {
			nativeError = `native capture failed: ${error instanceof Error ? error.message : String(error)}`;
		}
	}
	const pngMs = Math.min(
		30_000,
		options.deadline === undefined ? 30_000 : options.deadline - Date.now() - CLOSE_RESERVE_MS,
	);
	const waited =
		!options.native && boot.state && pngMs > 0
			? await waitForFrame(frame, log, pngMs)
			: undefined;
	const written = waited?.frame ?? false;
	const close = async (): Promise<string[]> => {
		try {
			process.kill(await readPid(pidFile), "SIGTERM");
		} catch {
			// The launcher may have exited on its own; the group check below still runs.
		}
		const exited = await Promise.race([
			proc.exited.then(() => true),
			Bun.sleep(12_000).then(() => false),
		]);
		if (!exited) {
			try {
				process.kill(await readPid(pidFile), "SIGKILL");
			} catch {}
			await proc.exited;
		}
		let pgid = -1;
		try {
			pgid = await readPid(childFile);
		} catch {}
		const leftovers = (await psGroups()).filter(
			(entry) => entry.pgid === pgid && entry.pid !== pgid,
		);
		for (const entry of leftovers) {
			try {
				process.kill(entry.pid, "SIGKILL");
			} catch {}
		}
		await Bun.sleep(200);
		return (await psGroups())
			.filter((entry) => entry.pgid === pgid && entry.pid !== pgid)
			.map((entry) => `${entry.pid}:${entry.command}`);
	};
	const focusAfter = await frontmost();
	const logText = await Bun.file(log).text();
	return {
		log,
		frame: written ? frame : "",
		// A Space refusal is the cause, not the page: name it before the boot's own error.
		error: nativeError || spaceProblem(logText, boot.state, options.native) || (boot.state ? (waited?.failure ?? "") : boot.error),
		logText,
		focusChanged: focusBefore !== focusDuring || focusBefore !== focusAfter,
		focusBefore,
		focusDuring,
		focusAfter,
		close,
	};
}
