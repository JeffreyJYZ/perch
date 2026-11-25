/**
 * One bounded crust launch. The launcher owns the process group; this module owns
 * the wait/kill discipline and an observable no-focus-change check. Every capture
 * is crust's `window.capture` — no display grab, no focus call, no activation.
 */
import { openSync } from "node:fs";
import { frontmost } from "./activation.ts";
import { BOOT_TIMEOUT_MS, waitForBoot } from "./boot-wait.ts";

export type Boot = {
	log: string;
	frame: string;
	/** The first page error or the named 8 s boot timeout; empty on a clean boot. */
	error: string;
	logText: string;
	focusChanged: boolean;
	focusBefore: string;
	focusDuring: string;
	focusAfter: string;
	close: () => Promise<string[]>;
};

export const LAUNCHER = `#!/usr/bin/env bun
const [pidFile, childFile, home, worktree] = Bun.argv.slice(2);
const child = Bun.spawn(["bun", "run", "dev", "--config", "crust.probe.config.ts"], {
\tcwd: worktree,
\tenv: { ...process.env, HOME: home, CRUST_TEST: "1" },
\tstdout: "inherit", stderr: "inherit", stdin: "ignore",
\tdetached: true,
});
await Bun.write(pidFile, String(child.pid));
await Bun.write(childFile, String(child.pid));
let stopping = false;
async function stop(signal) {
\tif (stopping) return;
\tstopping = true;
\ttry { process.kill(-child.pid, signal); } catch {}
\tawait Bun.sleep(700);
\ttry { if (process.kill(-child.pid, 0)) process.kill(-child.pid, "SIGKILL"); } catch {}
\tprocess.exit(0);
}
process.on("SIGTERM", () => void stop("SIGTERM"));
process.on("SIGINT", () => void stop("SIGINT"));
await child.exited;
process.exit(child.exitCode ?? 0);
`;

async function psGroups(): Promise<Array<{ pid: number; pgid: number; command: string }>> {
	const proc = Bun.spawn(["ps", "-Ao", "pid=,pgid=,command="], { stdout: "pipe" });
	const text = await new Response(proc.stdout).text();
	await proc.exited;
	return text
		.split("\n")
		.map((line) => line.trim().split(/\s+/))
		.filter((parts) => parts.length >= 3)
		.map((parts) => ({
			pid: Number(parts[0]),
			pgid: Number(parts[1]),
			command: parts.slice(2).join(" "),
		}));
}

async function readPid(path: string): Promise<number> {
	return Number((await Bun.file(path).text()).trim());
}

/** Poll a growing log; a timeout is a result, never a silent hang. */
export async function waitForLog(
	path: string,
	needle: string,
	timeoutMs: number,
): Promise<boolean> {
	const until = Date.now() + timeoutMs;
	while (Date.now() < until) {
		if ((await Bun.file(path).text()).includes(needle)) return true;
		await Bun.sleep(250);
	}
	return false;
}

export async function png(
	path: string,
): Promise<{ width: number; height: number; hash: string } | undefined> {
	const file = Bun.file(path);
	if (file.size === 0) return undefined;
	const bytes = Buffer.from(await file.arrayBuffer());
	if (bytes.length < 32 || bytes.subarray(1, 4).toString("ascii") !== "PNG") return undefined;
	if (bytes.subarray(12, 16).toString("ascii") !== "IHDR") return undefined;
	if (bytes.subarray(bytes.length - 8, bytes.length - 4).toString("ascii") !== "IEND")
		return undefined;
	return {
		width: bytes.readUInt32BE(16),
		height: bytes.readUInt32BE(20),
		hash: new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 12),
	};
}

export async function waitForPng(path: string, timeoutMs: number): Promise<boolean> {
	const until = Date.now() + timeoutMs;
	let stable = 0;
	let lastSize = -1;
	while (Date.now() < until) {
		const size = Bun.file(path).size;
		stable = size > 0 && size === lastSize ? stable + 1 : 0;
		if (stable >= 2 && (await png(path))) return true;
		lastSize = size;
		await Bun.sleep(250);
	}
	return Boolean(await png(path));
}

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
	track?: (pid: number) => void;
	trackGroup?: (pid: number) => void;
}): Promise<Boot> {
	const { launcher, log, pidFile, childFile, home, worktree, frame } = options;
	const focusBefore = await frontmost();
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
	// One bounded wait: ui.state is the boot proof, a page error is the reason,
	// and neither one means the 30 s frame poll never starts.
	const boot = await waitForBoot(log, options.bootTimeoutMs ?? BOOT_TIMEOUT_MS);
	const focusDuring = await frontmost();
	const written = boot.state && (await waitForPng(frame, 30_000));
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
	return {
		log,
		frame: written ? frame : "",
		error: boot.state ? "" : boot.error,
		logText: await Bun.file(log).text(),
		focusChanged: focusBefore !== focusDuring || focusBefore !== focusAfter,
		focusBefore,
		focusDuring,
		focusAfter,
		close,
	};
}
