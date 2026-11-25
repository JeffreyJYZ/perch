/**
 * Measure the first 300 ms offscreen. Each launch captures one webview frame at a
 * requested delay after the page's bridge `ready`, in one theme, through the dev-only
 * `PERCH_BOOT_FRAME` seam. No OS input, no activation, no display grab. The full launch
 * chain is counted before and after, and only PIDs this run recorded are signalled.
 */
import { copyFileSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { assertNoActivation, frontmost } from "./capture-surfaces/activation.ts";
import { bootSurface, LAUNCHER, png, waitForPng } from "./capture-surfaces/boot.ts";
import { CaptureLock } from "./capture-surfaces/lock.ts";
import { medianLuminance } from "./capture-surfaces/luminance.ts";
import { RuntimeGuard } from "./capture-surfaces/processes.ts";
import { chainCounts, chainProcesses, formatChain } from "./geometry-audit/process-chain.ts";
import { run } from "./capture-surfaces/util.ts";
import { sampleAt } from "./boot-frames/sample.ts";

const REPO = resolve(import.meta.dir, "..");
const RUN = `${Date.now()}-${process.pid}`;
const CACHE = join(homedir(), "Library", "Caches", "perch-boot-frames", RUN);
const WORKTREE = join(homedir(), "dev", "worktrees", "perch-crust", `boot-${RUN}`);
const LOCK_PATH = join(homedir(), "Library", "Caches", "perch-boot-frames", ".lock");
const OVERLAY = [
	"public/index.html",
	"public/ui/app.js",
	"public/ui/boot-shell.css",
	"public/ui/boot-frame-probe.js",
	"src/theme-seam.ts",
	"src/theme-boot-install.ts",
];
const CASES = [
	{ theme: "dark", delay: 0 },
	{ theme: "light", delay: 0 },
	{ theme: "dark", delay: 120 },
	{ theme: "dark", delay: 250 },
	{ theme: "dark", delay: 500 },
	{ theme: "light", delay: 120 },
	{ theme: "light", delay: 250 },
	{ theme: "light", delay: 500 },
] as const;

function timing(text: string): { pageMs: number; askedAt: number; readyAt: number } | undefined {
	const line = text.split("\n").find((item) => item.includes("boot frame "));
	if (!line) return undefined;
	const page = /perf (\d+)/.exec(line);
	const asked = /asked (\d+)/.exec(line);
	const ready = /ready (\d+)/.exec(line);
	if (!page || !asked || !ready) return undefined;
	return { pageMs: Number(page[1]), askedAt: Number(asked[1]), readyAt: Number(ready[1]) };
}

async function main(): Promise<number> {
	mkdirSync(dirname(LOCK_PATH), { recursive: true });
	const lock = new CaptureLock({
		path: LOCK_PATH,
		label: `boot-frames-${RUN}`,
		pid: process.pid,
		onMessage: (message) => console.log(message),
	});
	try {
		await lock.acquire();
	} catch (error) {
		console.error(String(error));
		return 1;
	}
	mkdirSync(CACHE, { recursive: true });
	mkdirSync(join(CACHE, "logs"), { recursive: true });
	mkdirSync(dirname(WORKTREE), { recursive: true });
	writeFileSync(join(CACHE, "launcher.ts"), LAUNCHER, { mode: 0o700 });
	const configUrl = pathToFileURL(join(REPO, "crust.probe.config.ts")).href;
	const config = (await import(configUrl)).default as Parameters<typeof assertNoActivation>[0];
	assertNoActivation(config);
	const markers = { cache: CACHE, worktree: WORKTREE };
	const before = await chainProcesses(markers);
	console.log(`chain baseline ${before.length} ${JSON.stringify(chainCounts(before))}`);
	if (before.length) {
		lock.release();
		console.error(`chain pre-existing: ${formatChain(before)}`);
		return 1;
	}
	const guard = new RuntimeGuard("boot frames process leak");
	guard.install(() => lock.release());
	await run("git", ["-C", REPO, "worktree", "add", "--detach", WORKTREE, "HEAD"]);
	symlinkSync(join(REPO, "node_modules"), join(WORKTREE, "node_modules"), "dir");
	for (const item of OVERLAY) {
		const target = join(WORKTREE, item);
		mkdirSync(dirname(target), { recursive: true });
		copyFileSync(join(REPO, item), target);
	}
	const focusStart = await frontmost();
	const failures: string[] = [];
	const firstFrame: Record<string, { railEdge: number; composerBottom: number }> = {};
	try {
		for (const item of CASES) {
			const name = `${item.theme}-${item.delay}`;
			const home = join(CACHE, "home", name);
			const frames = join(home, "Library", "Caches", "perch-capture");
			mkdirSync(frames, { recursive: true });
			const frame = join(frames, `${name}.png`);
			const boot = await bootSurface({
				launcher: join(CACHE, "launcher.ts"),
				log: join(CACHE, "logs", `${name}.log`),
				pidFile: join(CACHE, "logs", `${name}.launcher.pid`),
				childFile: join(CACHE, "logs", `${name}.crust.pid`),
				home,
				worktree: WORKTREE,
				frame: `${frame}.late.png`,
				env: {
					PERCH_THEME: item.theme,
					PERCH_BOOT_FRAME: `${item.delay}|${frame}`,
				},
				captureMs: 1500,
				track: (pid) => guard.track(pid),
				trackGroup: (pid) => guard.trackGroup(pid),
			});
			const shot = (await waitForPng(frame, 30_000)) ? await png(frame) : undefined;
			const alive = await boot.close();
			const stamps = timing(boot.logText);
			const size = shot ? `${shot.width}x${shot.height}` : "none";
			const drawn = shot ? await medianLuminance(frame) : -1;
			const pixels = shot ? await sampleAt(frame) : undefined;
			console.log(
				`${name} asked=${stamps ? stamps.askedAt - stamps.readyAt : "?"}ms page=${stamps?.pageMs ?? "?"}ms size=${size} lum=${drawn} hash=${shot?.hash ?? "none"} rail=${pixels?.rail ?? "-"} canvas=${pixels?.canvas ?? "-"} composer=${pixels?.composer ?? "-"} colors=${pixels?.colors ?? 0} railEdge=${pixels?.railEdge ?? -1} composerBottom=${pixels?.composerBottom ?? -1}`,
			);
			if (pixels && item.delay === 0)
				firstFrame[item.theme] = {
					railEdge: pixels.railEdge,
					composerBottom: pixels.composerBottom,
				};
			const first = firstFrame[item.theme];
			if (pixels && item.delay > 0 && first) {
				if (Math.abs(pixels.railEdge - first.railEdge) > 2)
					failures.push(`${name}: rail moved ${first.railEdge} -> ${pixels.railEdge}`);
				if (Math.abs(pixels.composerBottom - first.composerBottom) > 2)
					failures.push(
						`${name}: composer moved ${first.composerBottom} -> ${pixels.composerBottom} from bottom`,
					);
			}
			if (boot.error) failures.push(`${name}: ${boot.error}`);
			if (!shot) failures.push(`${name}: no early frame`);
			if (alive.length) failures.push(`${name}: process left ${alive.join(", ")}`);
			if (!stamps) failures.push(`${name}: no capture timing line`);
		}
	} finally {
		try {
			await guard.cleanup();
			await run("git", ["-C", REPO, "worktree", "remove", "--force", WORKTREE]);
		} finally {
			lock.release();
		}
	}
	const after = await chainProcesses(markers);
	console.log(`chain after ${after.length} ${JSON.stringify(chainCounts(after))}`);
	if (after.length) failures.push(`chain left: ${formatChain(after)}`);
	const focusEnd = await frontmost();
	// The launch is activation:none and no OS input is sent, so a frontmost change is
	// the human moving apps, not this probe taking focus. Record it; never fail on it.
	console.log(`focus observation: ${focusStart === focusEnd ? "unchanged" : `${focusStart} -> ${focusEnd}`}`);
	for (const failure of failures) console.error(`FAIL ${failure}`);
	console.log(`exit ${failures.length ? 1 : 0} (${CASES.length} frames)`);
	return failures.length ? 1 : 0;
}

const code = await main();
process.exit(code);
