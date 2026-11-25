/**
 * The detached launcher, its process-group reads and the two bounded pollers.
 * Split from `boot.ts` so the launch itself stays under the 200-line file cap.
 */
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

export async function psGroups(): Promise<Array<{ pid: number; pgid: number; command: string }>> {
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

export async function readPid(path: string): Promise<number> {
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

/** Wait for a valid frame, but stop the moment the page reports it cannot take one. */
export async function waitForFrame(
	frame: string,
	log: string,
	timeoutMs: number,
): Promise<{ frame: boolean; failure: string }> {
	const until = Date.now() + timeoutMs;
	let stable = 0;
	let lastSize = -1;
	while (Date.now() < until) {
		const text = await Bun.file(log).text();
		const failed = text.split("\n").find((line) => line.includes("capture failed:"));
		if (failed) return { frame: false, failure: failed.trim() };
		const size = Bun.file(frame).size;
		stable = size > 0 && size === lastSize ? stable + 1 : 0;
		if (stable >= 2 && (await png(frame))) return { frame: true, failure: "" };
		lastSize = size;
		await Bun.sleep(250);
	}
	return { frame: Boolean(await png(frame)), failure: "" };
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
