/**
 * Shoot every documented surface in both themes from one detached HEAD worktree, with
 * no model call and no focus change: `bun scripts/capture-surfaces.ts`. Frames and
 * worktrees live outside the checkout; only pixel-verified PNGs are copied into
 * docs/design/preview/. `SEAM_FILES` is always overlaid, so an uncommitted seam is
 * framed rather than silently replaced by HEAD. `PERCH_CAPTURE_OVERLAY` adds more paths.
 */
import { copyFileSync, existsSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { assertNoActivation, frontmost } from "./capture-surfaces/activation.ts";
import { LAUNCHER } from "./capture-surfaces/boot.ts";
import { CaptureLock } from "./capture-surfaces/lock.ts";
import { installMetrics } from "./capture-surfaces/metrics.ts";
import { shoot } from "./capture-surfaces/shoot.ts";
import { RuntimeGuard } from "./capture-surfaces/processes.ts";
import { DISTINCT, NATIVE_PANEL, SURFACES } from "./capture-surfaces/surfaces.ts";
import { printTable, run, type Row } from "./capture-surfaces/util.ts";

const REPO = resolve(import.meta.dir, "..");
const RUN = `${Date.now()}-${process.pid}`;
const CACHE = join(homedir(), "Library", "Caches", "perch-capture", RUN);
const WORKTREE = join(homedir(), "dev", "worktrees", "perch-crust", `capture-${RUN}`);
const PREVIEW = join(REPO, "docs", "design", "preview");
const LOCK_PATH = join(homedir(), "Library", "Caches", "perch-capture", ".lock");

/** The theme seam is uncommitted; every run must frame it, not HEAD's dark-only page. */
const SEAM_FILES = [
	"main.ts",
	"crust.config.ts",
	"public/index.html",
	"public/theme-boot.js",
	"public/style.css",
	"public/ui/theme.js",
	"public/ui/tokens.css",
	// Wave 101 accent presets, picker and the two backend reads that re-apply them.
	"public/ui/settings-appearance.js",
	"public/ui/settings-appearance-accent.js",
	"public/ui/settings-appearance.css",
	// Wave 108: the swallowed boot error is now logged, so a probe can read it.
	"public/ui/app.js",
	"public/ui/page-error-report.js",
	"public/ui/overlay.js",
	"src/accent-effective.ts",
	"src/accent-seam.ts",
	"src/protocol.ts",
	"src/rpc/settings-patch.ts",
	"src/store/mcp-servers.ts",
	"src/store/settings-accent.ts",
	"src/store/settings.ts",
	"src/ui-state.ts",
	// Sibling-owned sheets already carry the light dialog ramp; frame them as-is.
	"public/ui/tokens-extra.css",
	"public/ui/shortcuts-dialog.css",
	"src/store/mcp-servers.ts",
	"src/theme-boot-install.ts",
	"src/theme-effective.ts",
	"src/theme-seam.ts",
	"src/ui-state.ts",
];

async function screenActions(worktree: string): Promise<(name: string) => string[]> {
	const url = pathToFileURL(join(worktree, "src", "screens.ts")).href;
	const module = (await import(url)) as {
		screenActions: (name: string, worktree: string) => Array<{ action: string }>;
	};
	return (name: string) => module.screenActions(name, worktree).map((item) => item.action);
}

function overlayWorktree(): number {
	const extra = (process.env.PERCH_CAPTURE_OVERLAY ?? "")
		.split(",")
		.map((item) => item.trim())
		.filter(Boolean);
	const overlay = [...new Set([...SEAM_FILES, ...extra])].filter((item) =>
		existsSync(resolve(REPO, item)),
	);
	for (const item of overlay) {
		const from = resolve(REPO, item);
		const to = resolve(WORKTREE, item);
		if (!from.startsWith(`${REPO}/`) || !to.startsWith(`${WORKTREE}/`))
			throw new Error(`overlay path outside the repo: ${item}`);
		mkdirSync(dirname(to), { recursive: true });
		copyFileSync(from, to);
	}
	return overlay.length;
}

async function main(): Promise<number> {
	// Lock before touching the worktree, cache or app port. A sibling's runtime is
	// never ours to kill; waiting here is what keeps the two runs from clobbering.
	mkdirSync(dirname(LOCK_PATH), { recursive: true });
	const lock = new CaptureLock({
		path: LOCK_PATH,
		label: `capture-${RUN}`,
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
	// Every launch below — each theme HOME and each seam overlay — goes through one
	// guard, so the baseline/after pair covers all of them, not just the first frame.
	const guard = new RuntimeGuard("crust/src/runtime after capture matrix");
	guard.install(() => lock.release());
	const baselineCount = await guard.baseline();
	console.log(`processes crust/src/runtime: baseline ${baselineCount}`);
	await run("git", ["-C", REPO, "worktree", "add", "--detach", WORKTREE, "HEAD"]);
	symlinkSync(join(REPO, "node_modules"), join(WORKTREE, "node_modules"), "dir");
	console.log(`overlay ${overlayWorktree()} working-tree files (theme seam included)`);
	installMetrics(WORKTREE);
	const actions = await screenActions(WORKTREE);
	const focusStart = await frontmost();
	const failures: string[] = [];
	const rows: Row[] = [];
	try {
		for (const surface of SURFACES) {
			const row = await shoot({
				cache: CACHE,
				preview: PREVIEW,
				worktree: WORKTREE,
				surface,
				actions,
				track: (pid) => guard.track(pid),
				trackGroup: (pid) => guard.trackGroup(pid),
			});
			rows.push(row);
			if (row.path === "—" && row.evidence.startsWith("theme-pixel"))
				failures.push(row.evidence);
			else if (
				row.path === "—" &&
				(row.evidence.startsWith("page error:") || row.evidence.startsWith("boot timeout:"))
			)
				failures.push(`${row.surface} ${row.theme}: ${row.evidence}`);
			else if (
				row.path === "—" &&
				!row.evidence.startsWith("no-seam:") &&
				!row.evidence.startsWith(NATIVE_PANEL)
			) {
				failures.push(
					`${row.surface}: ${row.evidence.startsWith("needs-activation") ? "needs-activation" : "no frame"}`,
				);
			}
		}
	} finally {
		// Kill only the PIDs this run recorded. No name-pattern sweep: that reached a
		// live sibling lane. The lock frees only after the worktree is gone.
		try {
			await guard.cleanup();
			await run("git", ["-C", REPO, "worktree", "remove", "--force", WORKTREE]);
		} finally {
			lock.release();
		}
	}
	const { after: afterCount, failure: leak } = await guard.assertClean();
	console.log(`processes crust/src/runtime: baseline ${baselineCount} after ${afterCount}`);
	if (leak) failures.push(leak);
	const focusEnd = await frontmost();
	if (focusStart !== focusEnd) failures.push(`focus changed: ${focusStart} -> ${focusEnd}`);
	const a = rows.find((row) => row.surface === "transcript");
	const b = rows.find((row) => row.surface === "transcript-bottom");
	if (a?.metrics && b?.metrics && a.metrics.scrollHeight <= a.metrics.clientHeight) {
		const note = `fits-viewport (scrollHeight=${a.metrics.scrollHeight} clientHeight=${a.metrics.clientHeight})`;
		if (a) a.evidence += ` | ${note}`;
		if (b) b.evidence += ` | ${note}`;
	} else {
		for (let i = 0; i < rows.length; i += 1) {
			for (let j = i + 1; j < rows.length; j += 1) {
				if (!DISTINCT.includes(rows[i].surface) || !DISTINCT.includes(rows[j].surface)) continue;
				if (rows[i].hash && rows[i].hash === rows[j].hash) {
					failures.push(`${rows[i].surface} and ${rows[j].surface} byte-identical`);
				}
			}
		}
	}
	printTable(rows);
	for (const failure of failures) console.error(`FAIL ${failure}`);
	console.log(
		`focus changed: ${focusStart === focusEnd ? "no" : `yes (${focusStart} -> ${focusEnd})`}`,
	);
	console.log(`exit ${failures.length ? 1 : 0} (${rows.filter((row) => row.hash).length} frames)`);
	return failures.length ? 1 : 0;
}

const code = await main();
process.exit(code);
