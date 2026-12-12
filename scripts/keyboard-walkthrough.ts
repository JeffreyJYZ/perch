/**
 * Keyboard-only walkthrough. Launches crust with the testing namespace and a
 * query-armed page driver, then reports every assertion from the page's own log.
 * No cursor, no activation, no OS input: `probe-run -c` is the recommended caller.
 */
import { mkdirSync, openSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { RuntimeGuard } from "./capture-surfaces/processes.ts";

/** Read-only frontmost token; `lsappinfo` neither moves nor focuses anything. */
async function frontmost(): Promise<string> {
	const proc = Bun.spawn(["lsappinfo", "front"], { stdout: "pipe", stderr: "ignore" });
	const out = (await new Response(proc.stdout).text()).trim();
	await proc.exited;
	return out;
}

/** Poll a growing log; a timeout is a result, never a silent hang. */
async function waitForLog(path: string, needle: string, timeoutMs: number): Promise<boolean> {
	const until = Date.now() + timeoutMs;
	while (Date.now() < until) {
		if ((await Bun.file(path).text()).includes(needle)) return true;
		await Bun.sleep(250);
	}
	return false;
}

const LAUNCHER = `#!/usr/bin/env bun
const [pidFile, childFile, home, worktree] = Bun.argv.slice(2);
const child = Bun.spawn(["bun", "run", "dev", "--config", "crust.keyboard.config.ts"], {
\tcwd: worktree,
\tenv: { ...process.env, HOME: home, CRUST_TEST: "1" },
\tstdout: "inherit", stderr: "inherit", stdin: "ignore", detached: true,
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

const REPO = join(import.meta.dir, "..");
const CACHE = join(homedir(), "Library", "Caches", "perch-keyboard", `${Date.now()}-${process.pid}`);
const log = join(CACHE, "walkthrough.log");
const launcher = join(CACHE, "launcher.ts");
const pidFile = join(CACHE, "launcher.pid");
const childFile = join(CACHE, "crust.pid");

async function main(): Promise<number> {
	mkdirSync(CACHE, { recursive: true });
	writeFileSync(launcher, LAUNCHER, { mode: 0o700 });
	// The keyboard probe is its own launch path: count crust/src/runtime before and
	// after it, and kill only the PIDs it recorded — never a process-name pattern.
	const guard = new RuntimeGuard("crust/src/runtime after keyboard walkthrough");
	guard.install();
	const baselineCount = await guard.baseline();
	console.log(`processes crust/src/runtime: baseline ${baselineCount}`);
	const before = await frontmost();
	const fd = openSync(log, "w");
	const proc = Bun.spawn(["bun", launcher, pidFile, childFile, join(CACHE, "home"), REPO], {
		stdout: fd,
		stderr: fd,
		stdin: "ignore",
		env: {
			...process.env,
			PERCH_SEED_SESSION: "transcript",
			PERCH_SCREEN: "keyboard",
			PERCH_THEME: "dark",
		},
	});
	guard.track(proc.pid);
	let done = false;
	let lastError = "";
	try {
		const booted = await waitForLog(log, "app.ready ready with", 25_000);
		if (!booted) lastError = "app never became ready";
		else {
			try {
				guard.trackGroup(Number((await Bun.file(childFile).text()).trim()));
			} catch {}
			done = await waitForLog(log, "keyboard DONE", 45_000);
		}
	} finally {
		await guard.cleanup();
		await Promise.race([proc.exited, Bun.sleep(8000)]);
	}
	const after = await frontmost();
	const { after: afterCount, failure: leak } = await guard.assertClean();
	console.log(`processes crust/src/runtime: baseline ${baselineCount} after ${afterCount}`);
	const text = await Bun.file(log).text();
	const lines = text
		.split("\n")
		.filter((line) => /keyboard (PASS|FAIL|DONE)/.test(line) && line.includes("page.console"));
	for (const line of lines) console.log(line.trim());
	const fails = lines.filter((line) => line.includes("keyboard FAIL"));
	const summary = lines.find((line) => line.includes("keyboard DONE")) ?? "";
	console.log(`focus changed: ${before === after ? "no" : `yes (${before} -> ${after})`}`);
	console.log(summary || `keyboard DONE 0/0 FAIL (${lastError || "no driver result"})`);
	if (before !== after) fails.push("focus changed");
	if (leak) fails.push(leak);
	console.log(`log ${log}`);
	return fails.length || !done ? 1 : 0;
}

const code = await main();
process.exit(code);
